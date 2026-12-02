import { safeDefineProperty, safeGetOwn } from '../parser/sanitize';
import {
  arrayType,
  objectType,
  primitiveType,
  type ObjectProperty,
  type TypeNode,
} from './ir';
import { mergeTypeNodes } from './merge';

/**
 * Infers a deterministic `TypeNode` IR from a single sanitized JS value.
 * Heterogeneous arrays merge all element shapes into a unified element type.
 */
export function inferType(value: unknown): TypeNode {
  if (value === null) {
    return primitiveType('null');
  }
  if (value === undefined) {
    return primitiveType('unknown');
  }
  if (typeof value === 'string') {
    return primitiveType('string');
  }
  if (typeof value === 'number') {
    return primitiveType('number');
  }
  if (typeof value === 'boolean') {
    return primitiveType('boolean');
  }
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return arrayType(primitiveType('unknown'));
    }
    let mergedElement = inferType(value[0]);
    for (let i = 1; i < value.length; i++) {
      mergedElement = mergeTypeNodes(mergedElement, inferType(value[i]));
    }
    return arrayType(mergedElement);
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    const props: Record<string, ObjectProperty> = {};
    for (const key of keys) {
      const childVal = safeGetOwn(record, key);
      safeDefineProperty(props, key, {
        type: inferType(childVal),
        optional: false,
      });
    }
    return objectType(props);
  }

  return primitiveType('unknown');
}
