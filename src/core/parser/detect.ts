export type FormatHint = 'auto' | 'json' | 'yaml';
export type DetectedFormat = 'json' | 'yaml';

const JSON_NUMBER_RE = /^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

/**
 * Auto-detects whether raw text should be parsed as JSON/JSONC or YAML 1.2.
 * Follows the architecture rule: inputs beginning with `{`, `[`, or JSONC
 * comments (`//`, `/*`) are routed to `jsonc-parser`; others fall back to YAML.
 */
export function detectFormat(
  rawText: string,
  hint: FormatHint = 'auto',
): DetectedFormat {
  if (hint === 'json' || hint === 'yaml') {
    return hint;
  }

  const trimmed = rawText.trimStart();
  if (trimmed.length === 0) {
    return 'json';
  }

  const first = trimmed[0];
  if (
    first === '{' ||
    first === '[' ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/*')
  ) {
    return 'json';
  }

  // Single-line JSON primitives (quoted string, boolean, null, number)
  if (first === '"' && !trimmed.includes('\n')) {
    return 'json';
  }
  if (
    trimmed === 'true' ||
    trimmed === 'false' ||
    trimmed === 'null' ||
    JSON_NUMBER_RE.test(trimmed)
  ) {
    return 'json';
  }

  return 'yaml';
}
