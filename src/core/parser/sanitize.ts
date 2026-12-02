/**
 * Keys that can trigger prototype pollution or prototype-chain lookups
 * if assigned/read naively on plain objects.
 */
export const DANGEROUS_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

/**
 * Safely defines an own enumerable data property on a plain object without
 * invoking setters on Object.prototype (such as `__proto__`).
 */
export function safeDefineProperty<T>(
  target: Record<string, T>,
  key: string,
  value: T,
): void {
  Object.defineProperty(target, key, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  });
}

/**
 * Safely reads an own property from an object without traversing prototypes.
 */
export function safeGetOwn<T>(
  target: Record<string, T>,
  key: string,
): T | undefined {
  if (!Object.prototype.hasOwnProperty.call(target, key)) {
    return undefined;
  }
  return Object.getOwnPropertyDescriptor(target, key)?.value as T | undefined;
}

/**
 * Safely checks whether an object has `key` as an own enumerable property.
 */
export function safeHasOwn(target: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(target, key);
}

/**
 * Deep-clones an arbitrary parsed value while guarding against prototype pollution.
 * Literal `__proto__`, `constructor`, and `prototype` keys are preserved as
 * own enumerable data properties without mutating `Object.prototype`.
 */
export function sanitizeValue(value: unknown): unknown {
  if (
    value === null ||
    value === undefined ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }

  if (typeof value === 'bigint') {
    return value.toString();
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item));
  }

  if (value instanceof Set) {
    return Array.from(value, (item) => sanitizeValue(item));
  }

  if (value instanceof Map) {
    const out: Record<string, unknown> = {};
    for (const [rawKey, rawVal] of value.entries()) {
      const key = String(rawKey);
      safeDefineProperty(out, key, sanitizeValue(rawVal));
    }
    return out;
  }

  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      const descriptor = Object.getOwnPropertyDescriptor(record, key);
      if (descriptor && descriptor.enumerable) {
        safeDefineProperty(out, key, sanitizeValue(descriptor.value));
      }
    }
    return out;
  }

  return undefined;
}
