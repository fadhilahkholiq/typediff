import { applyEdits, format as formatJsonc } from 'jsonc-parser';
import { parseDocument } from 'yaml';
import { detectFormat, parsePayload, type FormatHint } from '../../core/parser';

export type FormatPayloadResult =
  | { ok: true; text: string }
  | { ok: false };

/**
 * Formats/prettifies a JSON, JSONC, or YAML 1.2 payload while preserving
 * comments and refusing to mangle invalid syntax.
 */
export function formatPayloadText(
  text: string,
  formatHint: FormatHint = 'auto',
): FormatPayloadResult {
  if (text.trim().length === 0) {
    return { ok: true, text };
  }

  const resolved = detectFormat(text, formatHint);

  if (resolved === 'json') {
    const parsed = parsePayload(text, 'json');
    if (!parsed.ok) {
      return { ok: false };
    }
    const edits = formatJsonc(text, undefined, {
      tabSize: 2,
      insertSpaces: true,
      eol: '\n',
    });
    return { ok: true, text: applyEdits(text, edits) };
  }

  try {
    const doc = parseDocument(text, { prettyErrors: false });
    if (doc.errors.length > 0 || doc.contents === null) {
      return { ok: false };
    }
    return { ok: true, text: doc.toString({ indent: 2 }) };
  } catch {
    return { ok: false };
  }
}
