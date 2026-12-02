import {
  parseTree,
  printParseErrorCode,
  type Node as JsoncNode,
  type ParseError,
} from 'jsonc-parser';
import { parseDocument } from 'yaml';
import { detectFormat, type DetectedFormat, type FormatHint } from './detect';
import { safeDefineProperty, sanitizeValue } from './sanitize';

export interface ParseDiagnostic {
  message: string;
  line: number;   // 1-indexed
  column: number; // 1-indexed
  offset: number;
}

export interface ParseResult {
  ok: boolean;
  format: DetectedFormat;
  isEmpty: boolean;
  value: unknown;
  diagnostics: ParseDiagnostic[];
}

/**
 * Converts a 0-based character offset in `text` to 1-indexed line and column.
 */
export function offsetToLineColumn(
  text: string,
  offset: number,
): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(offset, text.length));
  let line = 1;
  let lastLineStart = 0;

  for (let i = 0; i < clamped; i++) {
    const ch = text.charCodeAt(i);
    if (ch === 10 /* \n */) {
      line++;
      lastLineStart = i + 1;
    } else if (ch === 13 /* \r */) {
      if (text.charCodeAt(i + 1) === 10) {
        i++;
      }
      line++;
      lastLineStart = i + 1;
    }
  }

  return {
    line,
    column: clamped - lastLineStart + 1,
  };
}

function jsoncNodeToSafeValue(node: JsoncNode): unknown {
  switch (node.type) {
    case 'object': {
      const obj: Record<string, unknown> = {};
      for (const propNode of node.children ?? []) {
        if (propNode.type !== 'property') continue;
        const keyNode = propNode.children?.[0];
        const valNode = propNode.children?.[1];
        if (!keyNode || typeof keyNode.value !== 'string' || !valNode) {
          continue;
        }
        safeDefineProperty(obj, keyNode.value, jsoncNodeToSafeValue(valNode));
      }
      return obj;
    }
    case 'array':
      return (node.children ?? []).map((child) => jsoncNodeToSafeValue(child));
    case 'string':
    case 'number':
    case 'boolean':
    case 'null':
      return node.value;
    default:
      return undefined;
  }
}

function parseAsJsonc(text: string): ParseResult {
  const errors: ParseError[] = [];
  const root = parseTree(text, errors, {
    allowTrailingComma: true,
    disallowComments: false,
    allowEmptyContent: true,
  });

  if (errors.length > 0) {
    const diagnostics: ParseDiagnostic[] = errors.map((err) => {
      const { line, column } = offsetToLineColumn(text, err.offset);
      return {
        message: printParseErrorCode(err.error),
        line,
        column,
        offset: err.offset,
      };
    });

    return {
      ok: false,
      format: 'json',
      isEmpty: false,
      value: undefined,
      diagnostics,
    };
  }

  if (!root) {
    return {
      ok: true,
      format: 'json',
      isEmpty: true,
      value: undefined,
      diagnostics: [],
    };
  }

  return {
    ok: true,
    format: 'json',
    isEmpty: false,
    value: jsoncNodeToSafeValue(root),
    diagnostics: [],
  };
}

function parseAsYaml(text: string): ParseResult {
  try {
    const doc = parseDocument(text, { prettyErrors: false });

    if (doc.errors.length > 0) {
      const diagnostics: ParseDiagnostic[] = doc.errors.map((err) => {
        const offset = err.pos?.[0] ?? 0;
        const firstLinePos = err.linePos?.[0];
        if (firstLinePos) {
          return {
            message: err.message,
            line: firstLinePos.line,
            column: firstLinePos.col,
            offset,
          };
        }
        const { line, column } = offsetToLineColumn(text, offset);
        return {
          message: err.message,
          line,
          column,
          offset,
        };
      });

      return {
        ok: false,
        format: 'yaml',
        isEmpty: false,
        value: undefined,
        diagnostics,
      };
    }

    if (doc.contents === null) {
      return {
        ok: true,
        format: 'yaml',
        isEmpty: true,
        value: undefined,
        diagnostics: [],
      };
    }

    // Use mapAsMap: true so YAML keys like `__proto__` never touch Object.prototype
    // before sanitizeValue safely constructs plain objects via Object.defineProperty.
    const jsValue = doc.toJS({ mapAsMap: true });

    return {
      ok: true,
      format: 'yaml',
      isEmpty: false,
      value: sanitizeValue(jsValue),
      diagnostics: [],
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unexpected YAML parsing error';
    return {
      ok: false,
      format: 'yaml',
      isEmpty: false,
      value: undefined,
      diagnostics: [{ message, line: 1, column: 1, offset: 0 }],
    };
  }
}

/**
 * Parses a raw JSON, JSONC, or YAML 1.2 payload safely without throwing.
 */
export function parsePayload(
  rawText: string,
  formatHint: FormatHint = 'auto',
): ParseResult {
  const format = detectFormat(rawText, formatHint);

  if (rawText.trim().length === 0) {
    return {
      ok: true,
      format,
      isEmpty: true,
      value: undefined,
      diagnostics: [],
    };
  }

  return format === 'json' ? parseAsJsonc(rawText) : parseAsYaml(rawText);
}
