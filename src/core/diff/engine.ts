import { create } from 'jsondiffpatch';
import { safeDefineProperty, safeGetOwn } from '../parser/sanitize';
import { DEFAULT_DIFF_OPTIONS, type DiffOptions } from './types';

const differ = create({
  arrays: {
    detectMove: false,
    includeValueOnMove: false,
  },
});

export function isPlainObject(
  value: unknown,
): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Produces a deterministic structural sort key for arbitrary JSON values.
 * Object keys are always sorted in the key string so unordered-array matching
 * works cleanly for arrays of objects regardless of key order.
 */
function canonicalSortKey(value: unknown): string {
  if (value === null) return '0:null';
  if (value === undefined) return '0:undefined';
  if (typeof value === 'boolean') return `1:${value ? '1' : '0'}`;
  if (typeof value === 'number') return `2:${String(value)}`;
  if (typeof value === 'string') return `3:${JSON.stringify(value)}`;
  if (Array.isArray(value)) {
    return `4:[${value.map((item) => canonicalSortKey(item)).join(',')}]`;
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value).sort();
    const entries = keys.map(
      (k) => `${JSON.stringify(k)}:${canonicalSortKey(safeGetOwn(value, k))}`,
    );
    return `5:{${entries.join(',')}}`;
  }
  return `9:${String(value)}`;
}

/**
 * Recursively sorts arrays deterministically for `ignoreArrayOrder: true`.
 * Preserves own enumerable property order on objects so `ignoreKeyOrder: false`
 * continues to work independently.
 */
export function normalizeArrayOrder(value: unknown): unknown {
  if (Array.isArray(value)) {
    const normalizedItems = value.map((item) => normalizeArrayOrder(item));
    return normalizedItems
      .map((item) => ({ item, key: canonicalSortKey(item) }))
      .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
      .map((entry) => entry.item);
  }

  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      safeDefineProperty(out, key, normalizeArrayOrder(safeGetOwn(value, key)));
    }
    return out;
  }

  return value;
}

export interface EngineDeltaResult {
  left: unknown;
  right: unknown;
  delta: unknown;
  options: DiffOptions;
}

/**
 * Computes a semantic delta between `left` and `right` using `jsondiffpatch`
 * with normalized array order when `ignoreArrayOrder` is enabled.
 */
export function computeRawDelta(
  left: unknown,
  right: unknown,
  options?: Partial<DiffOptions>,
): EngineDeltaResult {
  const resolvedOptions: DiffOptions = {
    ...DEFAULT_DIFF_OPTIONS,
    ...options,
  };

  const normalizedLeft =
    resolvedOptions.ignoreArrayOrder && left !== undefined
      ? normalizeArrayOrder(left)
      : left;
  const normalizedRight =
    resolvedOptions.ignoreArrayOrder && right !== undefined
      ? normalizeArrayOrder(right)
      : right;

  const delta =
    normalizedLeft === undefined && normalizedRight === undefined
      ? undefined
      : differ.diff(normalizedLeft, normalizedRight);

  return {
    left: normalizedLeft,
    right: normalizedRight,
    delta,
    options: resolvedOptions,
  };
}
