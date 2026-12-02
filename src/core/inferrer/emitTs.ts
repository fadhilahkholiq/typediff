import { safeGetOwn } from '../parser/sanitize';
import { type ObjectTypeNode, type TypeNode } from './ir';
import {
  formatPropertyKey,
  NameRegistry,
  sanitizeRootName,
  toPascalCase,
} from './naming';

export interface CodegenOptions {
  target: 'typescript' | 'zod';
  source: 'merged' | 'left' | 'right';
  rootName: string;
  tsStyle: 'interface' | 'type';
  zodStrict: boolean;
  zodInferExport: boolean;
  exportKeyword: boolean;
  inlineNested: boolean;
}

export const DEFAULT_CODEGEN_OPTIONS: CodegenOptions = {
  target: 'typescript',
  source: 'merged',
  rootName: 'RootPayload',
  tsStyle: 'interface',
  zodStrict: false,
  zodInferExport: true,
  exportKeyword: true,
  inlineNested: false,
};

interface ExtractedObject {
  name: string;
  node: ObjectTypeNode;
}

function collectNestedObjects(
  node: TypeNode,
  hint: string,
  registry: NameRegistry,
  namedMap: WeakMap<ObjectTypeNode, string>,
  extracted: ExtractedObject[],
  isRoot = false,
): void {
  switch (node.kind) {
    case 'primitive':
      return;
    case 'array': {
      collectNestedObjects(
        node.element,
        isRoot ? `${hint}Item` : `${hint}Item`,
        registry,
        namedMap,
        extracted,
      );
      return;
    }
    case 'union': {
      const objectCount = node.members.filter((m) => m.kind === 'object').length;
      for (const member of node.members) {
        const memberHint =
          member.kind === 'object' && objectCount > 1
            ? `${hint}Variant`
            : hint;
        collectNestedObjects(member, memberHint, registry, namedMap, extracted);
      }
      return;
    }
    case 'object': {
      const assignedName = isRoot
        ? registry.reserve(hint)
        : registry.reserve(hint);
      namedMap.set(node, assignedName);
      if (!isRoot) {
        extracted.push({ name: assignedName, node });
      }
      const keys = Object.keys(node.properties).sort();
      for (const key of keys) {
        const prop = safeGetOwn(node.properties, key);
        if (!prop) continue;
        collectNestedObjects(
          prop.type,
          toPascalCase(key, 'Nested'),
          registry,
          namedMap,
          extracted,
        );
      }
    }
  }
}

function emitTsTypeExpr(
  node: TypeNode,
  indentLevel: number,
  namedMap: WeakMap<ObjectTypeNode, string> | null,
): string {
  switch (node.kind) {
    case 'primitive':
      return node.type;
    case 'array': {
      const inner = emitTsTypeExpr(node.element, indentLevel, namedMap);
      return node.element.kind === 'union' ? `(${inner})[]` : `${inner}[]`;
    }
    case 'union':
      return node.members
        .map((m) => emitTsTypeExpr(m, indentLevel, namedMap))
        .join(' | ');
    case 'object': {
      if (namedMap) {
        const refName = namedMap.get(node);
        if (refName) {
          return refName;
        }
      }
      return emitTsObjectBlock(node, indentLevel, namedMap);
    }
  }
}

function emitTsObjectBlock(
  node: ObjectTypeNode,
  indentLevel: number,
  namedMap: WeakMap<ObjectTypeNode, string> | null,
): string {
  const keys = Object.keys(node.properties).sort();
  if (keys.length === 0) {
    return '{}';
  }

  const indent = '  '.repeat(indentLevel + 1);
  const closingIndent = '  '.repeat(indentLevel);
  const lines = keys.map((key) => {
    const prop = safeGetOwn(node.properties, key);
    if (!prop) return '';
    const formattedKey = formatPropertyKey(key);
    const optMark = prop.optional ? '?' : '';
    const typeStr = emitTsTypeExpr(prop.type, indentLevel + 1, namedMap);
    return `${indent}${formattedKey}${optMark}: ${typeStr};`;
  });

  return `{\n${lines.join('\n')}\n${closingIndent}}`;
}

function emitTsDeclaration(
  name: string,
  node: TypeNode,
  options: CodegenOptions,
  namedMap: WeakMap<ObjectTypeNode, string> | null,
): string {
  const exportPrefix = options.exportKeyword ? 'export ' : '';

  if (node.kind === 'object' && options.tsStyle === 'interface') {
    const block = emitTsObjectBlock(node, 0, namedMap);
    return `${exportPrefix}interface ${name} ${block}`;
  }

  const expr =
    node.kind === 'object'
      ? emitTsObjectBlock(node, 0, namedMap)
      : emitTsTypeExpr(node, 0, namedMap);
  return `${exportPrefix}type ${name} = ${expr};`;
}

/**
 * Emits formatted TypeScript interfaces or type aliases from a `TypeNode` IR.
 */
export function emitTypeScript(
  root: TypeNode,
  partialOptions?: Partial<CodegenOptions>,
): string {
  const options: CodegenOptions = {
    ...DEFAULT_CODEGEN_OPTIONS,
    ...partialOptions,
  };
  const rootName = sanitizeRootName(options.rootName);

  if (options.inlineNested) {
    return emitTsDeclaration(rootName, root, options, null);
  }

  const registry = new NameRegistry();
  const namedMap = new WeakMap<ObjectTypeNode, string>();
  const extracted: ExtractedObject[] = [];

  if (root.kind === 'object') {
    collectNestedObjects(root, rootName, registry, namedMap, extracted, true);
    const rootDecl = emitTsDeclaration(rootName, root, options, null);
    // Root declaration must inline its own top-level properties while referencing nested types
    const rootBody = emitTsObjectBlock(root, 0, namedMap);
    const exportPrefix = options.exportKeyword ? 'export ' : '';
    const topDecl =
      options.tsStyle === 'interface'
        ? `${exportPrefix}interface ${rootName} ${rootBody}`
        : `${exportPrefix}type ${rootName} = ${rootBody};`;

    if (extracted.length === 0) {
      return topDecl || rootDecl;
    }

    const nestedDecls = extracted.map((item) => {
      const body = emitTsObjectBlock(item.node, 0, namedMap);
      return options.tsStyle === 'interface'
        ? `${exportPrefix}interface ${item.name} ${body}`
        : `${exportPrefix}type ${item.name} = ${body};`;
    });

    return [topDecl, ...nestedDecls].join('\n\n');
  }

  // Non-object root (array, union, primitive): reserve rootName first so nested
  // objects never collide with the root type alias.
  registry.reserve(rootName);
  collectNestedObjects(root, rootName, registry, namedMap, extracted, false);

  const topDecl = emitTsDeclaration(rootName, root, options, namedMap);
  if (extracted.length === 0) {
    return topDecl;
  }

  const exportPrefix = options.exportKeyword ? 'export ' : '';
  const nestedDecls = extracted.map((item) => {
    const body = emitTsObjectBlock(item.node, 0, namedMap);
    return options.tsStyle === 'interface'
      ? `${exportPrefix}interface ${item.name} ${body}`
      : `${exportPrefix}type ${item.name} = ${body};`;
  });

  return [topDecl, ...nestedDecls].join('\n\n');
}
