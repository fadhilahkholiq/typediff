import { safeGetOwn } from '../parser/sanitize';
import { DEFAULT_CODEGEN_OPTIONS, type CodegenOptions } from './emitTs';
import { type ObjectTypeNode, type TypeNode } from './ir';
import {
  formatPropertyKey,
  NameRegistry,
  sanitizeRootName,
  toPascalCase,
} from './naming';

interface ExtractedZodObject {
  typeName: string;
  schemaName: string;
  node: ObjectTypeNode;
}

function collectZodObjectsPostOrder(
  node: TypeNode,
  hint: string,
  registry: NameRegistry,
  namedMap: WeakMap<ObjectTypeNode, string>,
  extracted: ExtractedZodObject[],
  isRoot = false,
): void {
  switch (node.kind) {
    case 'primitive':
      return;
    case 'array':
      collectZodObjectsPostOrder(
        node.element,
        `${hint}Item`,
        registry,
        namedMap,
        extracted,
      );
      return;
    case 'union': {
      const objectCount = node.members.filter((m) => m.kind === 'object').length;
      for (const member of node.members) {
        const memberHint =
          member.kind === 'object' && objectCount > 1
            ? `${hint}Variant`
            : hint;
        collectZodObjectsPostOrder(
          member,
          memberHint,
          registry,
          namedMap,
          extracted,
        );
      }
      return;
    }
    case 'object': {
      const typeName = registry.reserve(hint);
      const schemaName = `${typeName}Schema`;
      namedMap.set(node, schemaName);

      // Post-order: emit child schemas before parents to avoid TDZ ReferenceErrors
      const keys = Object.keys(node.properties).sort();
      for (const key of keys) {
        const prop = safeGetOwn(node.properties, key);
        if (!prop) continue;
        collectZodObjectsPostOrder(
          prop.type,
          toPascalCase(key, 'Nested'),
          registry,
          namedMap,
          extracted,
        );
      }

      if (!isRoot) {
        extracted.push({ typeName, schemaName, node });
      }
    }
  }
}

function emitZodExpr(
  node: TypeNode,
  indentLevel: number,
  zodStrict: boolean,
  namedMap: WeakMap<ObjectTypeNode, string> | null,
): string {
  switch (node.kind) {
    case 'primitive': {
      switch (node.type) {
        case 'string':
          return 'z.string()';
        case 'number':
          return 'z.number()';
        case 'boolean':
          return 'z.boolean()';
        case 'null':
          return 'z.null()';
        case 'unknown':
          return 'z.unknown()';
      }
    }
    case 'array': {
      const inner = emitZodExpr(node.element, indentLevel, zodStrict, namedMap);
      return `z.array(${inner})`;
    }
    case 'union': {
      const members = node.members
        .map((m) => emitZodExpr(m, indentLevel, zodStrict, namedMap))
        .join(', ');
      return `z.union([${members}])`;
    }
    case 'object': {
      if (namedMap) {
        const refName = namedMap.get(node);
        if (refName) {
          return refName;
        }
      }
      return emitZodObjectBlock(node, indentLevel, zodStrict, namedMap);
    }
  }
}

function emitZodObjectBlock(
  node: ObjectTypeNode,
  indentLevel: number,
  zodStrict: boolean,
  namedMap: WeakMap<ObjectTypeNode, string> | null,
): string {
  const keys = Object.keys(node.properties).sort();
  const strictSuffix = zodStrict ? '.strict()' : '';

  if (keys.length === 0) {
    return `z.object({})${strictSuffix}`;
  }

  const indent = '  '.repeat(indentLevel + 1);
  const closingIndent = '  '.repeat(indentLevel);
  const lines = keys.map((key) => {
    const prop = safeGetOwn(node.properties, key);
    if (!prop) return '';
    const formattedKey = formatPropertyKey(key);
    const baseExpr = emitZodExpr(
      prop.type,
      indentLevel + 1,
      zodStrict,
      namedMap,
    );
    const propExpr = prop.optional ? `${baseExpr}.optional()` : baseExpr;
    return `${indent}${formattedKey}: ${propExpr},`;
  });

  return `z.object({\n${lines.join('\n')}\n${closingIndent}})${strictSuffix}`;
}

/**
 * Emits formatted Zod schema code from a `TypeNode` IR.
 */
export function emitZod(
  root: TypeNode,
  partialOptions?: Partial<CodegenOptions>,
): string {
  const options: CodegenOptions = {
    ...DEFAULT_CODEGEN_OPTIONS,
    ...partialOptions,
  };

  const rootTypeName = sanitizeRootName(options.rootName);
  const rootSchemaName = `${rootTypeName}Schema`;
  const exportPrefix = options.exportKeyword ? 'export ' : '';

  const blocks: string[] = ["import { z } from 'zod';"];

  if (options.inlineNested) {
    const expr = emitZodExpr(root, 0, options.zodStrict, null);
    blocks.push(`${exportPrefix}const ${rootSchemaName} = ${expr};`);
  } else {
    const registry = new NameRegistry();
    const namedMap = new WeakMap<ObjectTypeNode, string>();
    const extracted: ExtractedZodObject[] = [];

    if (root.kind === 'object') {
      collectZodObjectsPostOrder(
        root,
        rootTypeName,
        registry,
        namedMap,
        extracted,
        true,
      );

      for (const item of extracted) {
        const body = emitZodObjectBlock(
          item.node,
          0,
          options.zodStrict,
          namedMap,
        );
        blocks.push(`${exportPrefix}const ${item.schemaName} = ${body};`);
      }

      const rootBody = emitZodObjectBlock(
        root,
        0,
        options.zodStrict,
        namedMap,
      );
      blocks.push(`${exportPrefix}const ${rootSchemaName} = ${rootBody};`);
    } else {
      registry.reserve(rootTypeName);
      collectZodObjectsPostOrder(
        root,
        rootTypeName,
        registry,
        namedMap,
        extracted,
        false,
      );

      for (const item of extracted) {
        const body = emitZodObjectBlock(
          item.node,
          0,
          options.zodStrict,
          namedMap,
        );
        blocks.push(`${exportPrefix}const ${item.schemaName} = ${body};`);
      }

      const rootExpr = emitZodExpr(root, 0, options.zodStrict, namedMap);
      blocks.push(`${exportPrefix}const ${rootSchemaName} = ${rootExpr};`);
    }
  }

  if (options.zodInferExport) {
    blocks.push(
      `${exportPrefix}type ${rootTypeName} = z.infer<typeof ${rootSchemaName}>;`,
    );
  }

  return blocks.join('\n\n');
}
