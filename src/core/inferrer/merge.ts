import { safeDefineProperty, safeGetOwn } from '../parser/sanitize';
import {
  arrayType,
  objectType,
  primitiveType,
  unionType,
  type ArrayTypeNode,
  type ObjectProperty,
  type ObjectTypeNode,
  type TypeNode,
} from './ir';

function mergeObjectNodes(a: ObjectTypeNode, b: ObjectTypeNode): ObjectTypeNode {
  const keySet = new Set<string>([
    ...Object.keys(a.properties),
    ...Object.keys(b.properties),
  ]);
  const sortedKeys = Array.from(keySet).sort();
  const mergedProps: Record<string, ObjectProperty> = {};

  for (const key of sortedKeys) {
    const propA = safeGetOwn(a.properties, key);
    const propB = safeGetOwn(b.properties, key);

    if (propA && propB) {
      safeDefineProperty(mergedProps, key, {
        type: mergeTypeNodes(propA.type, propB.type),
        optional: propA.optional || propB.optional,
      });
    } else if (propA) {
      safeDefineProperty(mergedProps, key, {
        type: propA.type,
        optional: true,
      });
    } else if (propB) {
      safeDefineProperty(mergedProps, key, {
        type: propB.type,
        optional: true,
      });
    }
  }

  return objectType(mergedProps);
}

function collectFlatMembers(node: TypeNode): TypeNode[] {
  return node.kind === 'union' ? node.members : [node];
}

/**
 * Diff-aware IR merger:
 * - Missing keys across A and B become `optional: true`.
 * - Compatible objects merge recursively.
 * - Compatible arrays merge element types recursively.
 * - `unknown` (e.g., from an empty array `[]`) yields to concrete types.
 * - Distinct types flatten and deduplicate into a canonical `union`.
 */
export function mergeTypeNodes(a: TypeNode, b: TypeNode): TypeNode {
  if (a.kind === 'primitive' && a.type === 'unknown') {
    return b;
  }
  if (b.kind === 'primitive' && b.type === 'unknown') {
    return a;
  }

  if (a.kind === 'primitive' && b.kind === 'primitive') {
    return a.type === b.type ? a : unionType([a, b]);
  }

  if (a.kind === 'array' && b.kind === 'array') {
    return arrayType(mergeTypeNodes(a.element, b.element));
  }

  if (a.kind === 'object' && b.kind === 'object') {
    return mergeObjectNodes(a, b);
  }

  // General merge across unions or mixed kinds:
  // Merge all object members together and all array members together so
  // heterogeneous collections like `[{ a: 1 }, null, { b: 2 }]` unify cleanly.
  const rawMembers = [...collectFlatMembers(a), ...collectFlatMembers(b)];
  const objects: ObjectTypeNode[] = [];
  const arrays: ArrayTypeNode[] = [];
  const others: TypeNode[] = [];

  for (const member of rawMembers) {
    if (member.kind === 'primitive' && member.type === 'unknown') {
      continue;
    }
    if (member.kind === 'object') {
      objects.push(member);
    } else if (member.kind === 'array') {
      arrays.push(member);
    } else {
      others.push(member);
    }
  }

  const combined: TypeNode[] = [...others];

  if (objects.length > 0 && objects[0]) {
    let mergedObj = objects[0];
    for (let i = 1; i < objects.length; i++) {
      const next = objects[i];
      if (next) {
        mergedObj = mergeObjectNodes(mergedObj, next);
      }
    }
    combined.push(mergedObj);
  }

  if (arrays.length > 0 && arrays[0]) {
    let mergedEl = arrays[0].element;
    for (let i = 1; i < arrays.length; i++) {
      const next = arrays[i];
      if (next) {
        mergedEl = mergeTypeNodes(mergedEl, next.element);
      }
    }
    combined.push(arrayType(mergedEl));
  }

  if (combined.length === 0) {
    return primitiveType('unknown');
  }

  return unionType(combined);
}
