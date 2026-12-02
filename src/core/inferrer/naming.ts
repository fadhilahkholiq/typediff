const VALID_IDENTIFIER_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

/**
 * Reserved JS/TS keywords that must be quoted when used as object property keys.
 */
export const RESERVED_KEYWORDS = new Set([
  'break',
  'case',
  'catch',
  'class',
  'const',
  'continue',
  'debugger',
  'default',
  'delete',
  'do',
  'else',
  'enum',
  'export',
  'extends',
  'false',
  'finally',
  'for',
  'function',
  'if',
  'implements',
  'import',
  'in',
  'instanceof',
  'interface',
  'let',
  'new',
  'null',
  'package',
  'private',
  'protected',
  'public',
  'return',
  'static',
  'super',
  'switch',
  'this',
  'throw',
  'true',
  'try',
  'typeof',
  'var',
  'void',
  'while',
  'with',
  'yield',
  'await',
]);

/**
 * Returns true if `key` can be emitted unquoted as a JS/TS property identifier.
 */
export function isValidIdentifier(key: string): boolean {
  return VALID_IDENTIFIER_RE.test(key) && !RESERVED_KEYWORDS.has(key);
}

/**
 * Formats an object property key, quoting invalid JS identifiers or reserved
 * words (e.g. `"first-name"`, `"123key"`, `"class"`) and `__proto__`.
 */
export function formatPropertyKey(key: string): string {
  if (key === '__proto__' || !isValidIdentifier(key)) {
    return JSON.stringify(key);
  }
  return key;
}

/**
 * Converts an arbitrary key or title string into a valid PascalCase identifier.
 */
export function toPascalCase(input: string, fallback = 'Item'): string {
  const spaced = input
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .trim();

  if (spaced.length === 0) {
    return fallback;
  }

  const words = spaced.split(/\s+/);
  const joined = words
    .map((word) => {
      const first = word.charAt(0).toUpperCase();
      return `${first}${word.slice(1)}`;
    })
    .join('');

  if (joined.length === 0) {
    return fallback;
  }

  if (/^[0-9]/.test(joined)) {
    return `T${joined}`;
  }

  return joined;
}

/**
 * Sanitizes a user-provided root type name into a safe PascalCase identifier.
 */
export function sanitizeRootName(rootName: string): string {
  const trimmed = rootName.trim();
  if (trimmed.length === 0) {
    return 'RootPayload';
  }
  return toPascalCase(trimmed, 'RootPayload');
}

/**
 * Deterministic name registry that deduplicates colliding type names
 * (`Address`, `Address2`, `Address3`, ...).
 */
export class NameRegistry {
  private readonly used = new Set<string>();

  reserve(preferred: string): string {
    const base = toPascalCase(preferred, 'Type');
    if (!this.used.has(base)) {
      this.used.add(base);
      return base;
    }

    let suffix = 2;
    while (this.used.has(`${base}${suffix}`)) {
      suffix++;
    }
    const unique = `${base}${suffix}`;
    this.used.add(unique);
    return unique;
  }
}
