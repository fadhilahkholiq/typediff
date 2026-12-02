import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
import { type CodegenOptions, DEFAULT_CODEGEN_OPTIONS } from '../inferrer/emitTs';
import { type FormatHint } from '../parser/detect';
import { safeGetOwn, safeHasOwn } from '../parser/sanitize';

export const SHARE_VERSION = 1 as const;
export const SHARE_HASH_PREFIX = '#s=';
export const MAX_SHARE_HASH_LENGTH = 32_768;

export interface SharePayloadV1 {
  v: 1;
  l: string;
  r: string;
  lf: FormatHint;
  rf: FormatHint;
  co: CodegenOptions;
}

export type ShareEncodeErrorCode = 'HASH_TOO_LONG' | 'ENCODE_FAILED';
export type ShareDecodeErrorCode =
  | 'INVALID_FORMAT'
  | 'CORRUPTED_DATA'
  | 'UNSUPPORTED_VERSION'
  | 'INVALID_PAYLOAD_SHAPE';

export type ShareEncodeResult =
  | {
      ok: true;
      hash: string;
      encoded: string;
      hashLength: number;
    }
  | {
      ok: false;
      error: ShareEncodeErrorCode;
      message: string;
      hashLength?: number;
      maxLength?: number;
    };

export type ShareDecodeResult =
  | {
      ok: true;
      payload: SharePayloadV1;
    }
  | {
      ok: false;
      error: ShareDecodeErrorCode;
      message: string;
    };

const BASE64URL_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const BASE64URL_LOOKUP = new Int16Array(128).fill(-1);
for (let i = 0; i < BASE64URL_ALPHABET.length; i++) {
  BASE64URL_LOOKUP[BASE64URL_ALPHABET.charCodeAt(i)] = i;
}

/**
 * Encodes raw bytes to unpadded RFC 4648 Base64URL without relying on DOM/Node globals.
 */
export function bytesToBase64Url(bytes: Uint8Array): string {
  let out = '';
  const len = bytes.length;

  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i] ?? 0;
    const hasB1 = i + 1 < len;
    const hasB2 = i + 2 < len;
    const b1 = hasB1 ? (bytes[i + 1] ?? 0) : 0;
    const b2 = hasB2 ? (bytes[i + 2] ?? 0) : 0;

    const triple = (b0 << 16) | (b1 << 8) | b2;

    out += BASE64URL_ALPHABET[(triple >>> 18) & 0x3f];
    out += BASE64URL_ALPHABET[(triple >>> 12) & 0x3f];
    if (hasB1) {
      out += BASE64URL_ALPHABET[(triple >>> 6) & 0x3f];
    }
    if (hasB2) {
      out += BASE64URL_ALPHABET[triple & 0x3f];
    }
  }

  return out;
}

/**
 * Decodes unpadded RFC 4648 Base64URL into bytes, returning `null` on invalid input.
 */
export function base64UrlToBytes(input: string): Uint8Array | null {
  if (input.length === 0 || input.length % 4 === 1) {
    return null;
  }

  const padding = input.length % 4 === 0 ? 0 : 4 - (input.length % 4);
  const byteLength = ((input.length + padding) * 3) / 4 - padding;
  const out = new Uint8Array(byteLength);

  let outIdx = 0;
  for (let i = 0; i < input.length; i += 4) {
    const c0 = input.charCodeAt(i);
    const c1 = input.charCodeAt(i + 1);
    const c2 = i + 2 < input.length ? input.charCodeAt(i + 2) : -1;
    const c3 = i + 3 < input.length ? input.charCodeAt(i + 3) : -1;

    if (c0 >= 128 || c1 >= 128 || c2 >= 128 || c3 >= 128) {
      return null;
    }

    const v0 = BASE64URL_LOOKUP[c0] ?? -1;
    const v1 = BASE64URL_LOOKUP[c1] ?? -1;
    const v2 = c2 === -1 ? 0 : (BASE64URL_LOOKUP[c2] ?? -1);
    const v3 = c3 === -1 ? 0 : (BASE64URL_LOOKUP[c3] ?? -1);

    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) {
      return null;
    }

    const triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;

    out[outIdx++] = (triple >>> 16) & 0xff;
    if (c2 !== -1 && outIdx < byteLength) {
      out[outIdx++] = (triple >>> 8) & 0xff;
    }
    if (c3 !== -1 && outIdx < byteLength) {
      out[outIdx++] = triple & 0xff;
    }
  }

  return out;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isFormatHint(value: unknown): value is FormatHint {
  return value === 'auto' || value === 'json' || value === 'yaml';
}

function validateCodegenOptions(raw: unknown): CodegenOptions | null {
  if (!isPlainRecord(raw)) {
    return null;
  }

  const target = safeGetOwn(raw, 'target');
  const source = safeGetOwn(raw, 'source');
  const rootName = safeGetOwn(raw, 'rootName');
  const tsStyle = safeGetOwn(raw, 'tsStyle');
  const zodStrict = safeGetOwn(raw, 'zodStrict');
  const zodInferExport = safeGetOwn(raw, 'zodInferExport');
  const exportKeyword = safeGetOwn(raw, 'exportKeyword');
  const inlineNested = safeGetOwn(raw, 'inlineNested');

  if (target !== 'typescript' && target !== 'zod') return null;
  if (source !== 'merged' && source !== 'left' && source !== 'right') {
    return null;
  }
  if (typeof rootName !== 'string') return null;
  if (tsStyle !== 'interface' && tsStyle !== 'type') return null;
  if (typeof zodStrict !== 'boolean') return null;
  if (typeof zodInferExport !== 'boolean') return null;
  if (typeof exportKeyword !== 'boolean') return null;
  if (typeof inlineNested !== 'boolean') return null;

  return {
    target,
    source,
    rootName,
    tsStyle,
    zodStrict,
    zodInferExport,
    exportKeyword,
    inlineNested,
  };
}

export interface EncodeShareInput {
  l: string;
  r: string;
  lf?: FormatHint;
  rf?: FormatHint;
  co?: Partial<CodegenOptions>;
}

/**
 * Compresses and encodes workspace state into a `#s=<base64url>` hash string
 * using fflate deflate (level 9), enforcing the 32,768-character browser guardrail.
 */
export function encodeShareHash(input: EncodeShareInput): ShareEncodeResult {
  try {
    const payload: SharePayloadV1 = {
      v: SHARE_VERSION,
      l: input.l,
      r: input.r,
      lf: input.lf ?? 'auto',
      rf: input.rf ?? 'auto',
      co: {
        ...DEFAULT_CODEGEN_OPTIONS,
        ...input.co,
      },
    };

    const json = JSON.stringify(payload);
    const compressed = deflateSync(strToU8(json), { level: 9 });
    const encoded = bytesToBase64Url(compressed);
    const hash = `${SHARE_HASH_PREFIX}${encoded}`;

    if (hash.length > MAX_SHARE_HASH_LENGTH) {
      return {
        ok: false,
        error: 'HASH_TOO_LONG',
        message: `Encoded URL hash length (${hash.length}) exceeds the ${MAX_SHARE_HASH_LENGTH}-character limit.`,
        hashLength: hash.length,
        maxLength: MAX_SHARE_HASH_LENGTH,
      };
    }

    return {
      ok: true,
      hash,
      encoded,
      hashLength: hash.length,
    };
  } catch (err) {
    return {
      ok: false,
      error: 'ENCODE_FAILED',
      message:
        err instanceof Error ? err.message : 'Failed to encode share payload.',
    };
  }
}

/**
 * Decodes and strictly validates a `#s=<base64url>` hash (or raw encoded string)
 * without throwing on corrupted, truncated, or tampered inputs.
 */
export function decodeShareHash(hashOrToken: string): ShareDecodeResult {
  let token = hashOrToken.trim();
  if (token.length === 0) {
    return {
      ok: false,
      error: 'INVALID_FORMAT',
      message: 'Share hash is empty.',
    };
  }

  if (token.startsWith('#')) {
    if (!token.startsWith(SHARE_HASH_PREFIX)) {
      return {
        ok: false,
        error: 'INVALID_FORMAT',
        message: 'Share hash must start with "#s=".',
      };
    }
    token = token.slice(SHARE_HASH_PREFIX.length);
  } else if (token.startsWith('s=')) {
    token = token.slice(2);
  }

  const bytes = base64UrlToBytes(token);
  if (!bytes) {
    return {
      ok: false,
      error: 'INVALID_FORMAT',
      message: 'Share hash contains invalid Base64URL data.',
    };
  }

  let parsed: unknown;
  try {
    const decompressed = inflateSync(bytes);
    const json = strFromU8(decompressed);
    parsed = JSON.parse(json);
  } catch {
    return {
      ok: false,
      error: 'CORRUPTED_DATA',
      message: 'Failed to decompress or parse share payload.',
    };
  }

  if (!isPlainRecord(parsed)) {
    return {
      ok: false,
      error: 'INVALID_PAYLOAD_SHAPE',
      message: 'Decoded share payload is not an object.',
    };
  }

  if (!safeHasOwn(parsed, 'v')) {
    return {
      ok: false,
      error: 'INVALID_PAYLOAD_SHAPE',
      message: 'Share payload is missing version field.',
    };
  }

  const version = safeGetOwn(parsed, 'v');
  if (version !== SHARE_VERSION) {
    return {
      ok: false,
      error: 'UNSUPPORTED_VERSION',
      message: `Unsupported share payload version: ${String(version)}.`,
    };
  }

  const l = safeGetOwn(parsed, 'l');
  const r = safeGetOwn(parsed, 'r');
  const lf = safeGetOwn(parsed, 'lf');
  const rf = safeGetOwn(parsed, 'rf');
  const coRaw = safeGetOwn(parsed, 'co');

  if (typeof l !== 'string' || typeof r !== 'string') {
    return {
      ok: false,
      error: 'INVALID_PAYLOAD_SHAPE',
      message: 'Share payload left/right texts must be strings.',
    };
  }

  if (!isFormatHint(lf) || !isFormatHint(rf)) {
    return {
      ok: false,
      error: 'INVALID_PAYLOAD_SHAPE',
      message: 'Share payload format hints are invalid.',
    };
  }

  const co = validateCodegenOptions(coRaw);
  if (!co) {
    return {
      ok: false,
      error: 'INVALID_PAYLOAD_SHAPE',
      message: 'Share payload codegen options are invalid.',
    };
  }

  return {
    ok: true,
    payload: {
      v: SHARE_VERSION,
      l,
      r,
      lf,
      rf,
      co,
    },
  };
}
