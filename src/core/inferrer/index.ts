import {
  primitiveType,
  type TypeNode,
} from './ir';
import { inferType } from './infer';
import { mergeTypeNodes } from './merge';
import {
  DEFAULT_CODEGEN_OPTIONS,
  emitTypeScript,
  type CodegenOptions,
} from './emitTs';
import { emitZod } from './emitZod';

export {
  arrayType,
  objectType,
  primitiveType,
  typeKey,
  unionType,
  type ArrayTypeNode,
  type ObjectProperty,
  type ObjectTypeNode,
  type PrimitiveKind,
  type PrimitiveTypeNode,
  type TypeNode,
  type UnionTypeNode,
} from './ir';
export { inferType } from './infer';
export { mergeTypeNodes } from './merge';
export {
  formatPropertyKey,
  isValidIdentifier,
  NameRegistry,
  RESERVED_KEYWORDS,
  sanitizeRootName,
  toPascalCase,
} from './naming';
export {
  DEFAULT_CODEGEN_OPTIONS,
  emitTypeScript,
  type CodegenOptions,
} from './emitTs';
export { emitZod } from './emitZod';

export interface InferSourceOptions {
  leftEmpty?: boolean;
  rightEmpty?: boolean;
}

/**
 * Infers a `TypeNode` IR from left and/or right payloads according to `source`.
 */
export function inferSchemaIR(
  leftValue: unknown,
  rightValue: unknown,
  source: CodegenOptions['source'] = 'merged',
  options?: InferSourceOptions,
): TypeNode {
  const leftEmpty = options?.leftEmpty ?? leftValue === undefined;
  const rightEmpty = options?.rightEmpty ?? rightValue === undefined;

  if (source === 'left') {
    return leftEmpty ? primitiveType('unknown') : inferType(leftValue);
  }
  if (source === 'right') {
    return rightEmpty ? primitiveType('unknown') : inferType(rightValue);
  }

  if (leftEmpty && rightEmpty) {
    return primitiveType('unknown');
  }
  if (leftEmpty) {
    return inferType(rightValue);
  }
  if (rightEmpty) {
    return inferType(leftValue);
  }

  return mergeTypeNodes(inferType(leftValue), inferType(rightValue));
}

export interface GeneratedCodeResult {
  ir: TypeNode;
  tsCode: string;
  zodCode: string;
}

/**
 * Runs the full Infer -> Merge -> Emit pipeline for both TypeScript and Zod.
 */
export function generateCode(
  leftValue: unknown,
  rightValue: unknown,
  partialOptions?: Partial<CodegenOptions>,
  sourceOptions?: InferSourceOptions,
): GeneratedCodeResult {
  const options: CodegenOptions = {
    ...DEFAULT_CODEGEN_OPTIONS,
    ...partialOptions,
  };
  const ir = inferSchemaIR(leftValue, rightValue, options.source, sourceOptions);
  return {
    ir,
    tsCode: emitTypeScript(ir, options),
    zodCode: emitZod(ir, options),
  };
}
