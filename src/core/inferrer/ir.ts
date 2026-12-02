import { safeDefineProperty, safeGetOwn } from '../parser/sanitize';

export type PrimitiveKind =
  | 'string'
  | 'number'
  | 'boolean'
  | 'null'
  | 'unknown';

export interface PrimitiveTypeNode {
  kind: 'primitive';
  type: PrimitiveKind;
}

export interface ArrayTypeNode {
  kind: 'array';
  element: TypeNode;
}

export interface ObjectProperty {
  type: TypeNode;
  optional: boolean;
}

export interface ObjectTypeNode {
  kind: 'object';
  properties: Record<string, ObjectProperty>;
}

export interface UnionTypeNode {
  kind: 'union';
  members: TypeNode[];
}

export type TypeNode =
  | PrimitiveTypeNode
  | ArrayTypeNode
  | ObjectTypeNode
  | UnionTypeNode;

export function primitiveType(type: PrimitiveKind): PrimitiveTypeNode {
  return { kind: 'primitive', type };
}

export function arrayType(element: TypeNode): ArrayTypeNode {
  return { kind: 'array', element };
}

export function objectType(
  properties?: Record<string, ObjectProperty>,
): ObjectTypeNode {
  const safeProps: Record<string, ObjectProperty> = {};
  if (properties) {
    const keys = Object.keys(properties).sort();
    for (const key of keys) {
      const prop = safeGetOwn(properties, key);
      if (prop) {
        safeDefineProperty(safeProps, key, prop);
      }
    }
  }
  return { kind: 'object', properties: safeProps };
}

/**
 * Produces a deterministic structural identity string for a `TypeNode`.
 */
export function typeKey(node: TypeNode): string {
  switch (node.kind) {
    case 'primitive':
      return `p:${node.type}`;
    case 'array':
      return `a:[${typeKey(node.element)}]`;
    case 'object': {
      const keys = Object.keys(node.properties).sort();
      const parts = keys.map((k) => {
        const prop = safeGetOwn(node.properties, k);
        if (!prop) return '';
        return `${JSON.stringify(k)}${prop.optional ? '?' : ''}:${typeKey(prop.type)}`;
      });
      return `o:{${parts.join(',')}}`;
    }
    case 'union': {
      const parts = node.members.map(typeKey).sort();
      return `u:(${parts.join('|')})`;
    }
  }
}

function memberSortRank(node: TypeNode): number {
  if (node.kind === 'primitive') {
    switch (node.type) {
      case 'string':
        return 0;
      case 'number':
        return 1;
      case 'boolean':
        return 2;
      case 'unknown':
        return 5;
      case 'null':
        return 6;
    }
  }
  if (node.kind === 'object') return 3;
  if (node.kind === 'array') return 4;
  return 7;
}

/**
 * Constructs a flattened, deduplicated, deterministically ordered union TypeNode.
 * Unwraps single-member unions back to the underlying node.
 */
export function unionType(members: TypeNode[]): TypeNode {
  const flat: TypeNode[] = [];
  const stack = [...members];

  while (stack.length > 0) {
    const current = stack.shift();
    if (!current) continue;
    if (current.kind === 'union') {
      stack.unshift(...current.members);
    } else {
      flat.push(current);
    }
  }

  const uniqueMap = new Map<string, TypeNode>();
  for (const member of flat) {
    const key = typeKey(member);
    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, member);
    }
  }

  const deduped = Array.from(uniqueMap.values()).sort((a, b) => {
    const rankDiff = memberSortRank(a) - memberSortRank(b);
    if (rankDiff !== 0) return rankDiff;
    const ka = typeKey(a);
    const kb = typeKey(b);
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  });

  if (deduped.length === 0) {
    return primitiveType('unknown');
  }
  if (deduped.length === 1 && deduped[0]) {
    return deduped[0];
  }
  return { kind: 'union', members: deduped };
}
