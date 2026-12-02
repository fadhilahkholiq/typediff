import { describe, expect, it } from 'vitest';
import {
  detectFormat,
  parsePayload,
  sanitizeValue,
} from '../src/core/parser';
import {
  EMPTY_INPUTS,
  JSONC_COMMENTS_ONLY,
  MALFORMED_JSON,
  MALFORMED_YAML,
  PROTO_POLLUTION_JSON,
  PROTO_POLLUTION_YAML,
  VALID_JSONC,
  VALID_YAML,
  YAML_COMMENTS_ONLY,
} from './fixtures/payloads';

describe('parser / detectFormat', () => {
  it('auto-detects JSON/JSONC payloads and comments', () => {
    expect(detectFormat('{"a": 1}')).toBe('json');
    expect(detectFormat('  \n [1, 2, 3]')).toBe('json');
    expect(detectFormat('// comment\n{"a": 1}')).toBe('json');
    expect(detectFormat('/* block */\n{"a": 1}')).toBe('json');
    expect(detectFormat('true')).toBe('json');
    expect(detectFormat('null')).toBe('json');
    expect(detectFormat('42.5')).toBe('json');
  });

  it('auto-detects YAML 1.2 payloads', () => {
    expect(detectFormat(VALID_YAML)).toBe('yaml');
    expect(detectFormat('- one\n- two')).toBe('yaml');
    expect(detectFormat('key: value')).toBe('yaml');
  });

  it('respects explicit format hints', () => {
    expect(detectFormat('key: value', 'json')).toBe('json');
    expect(detectFormat('{"a": 1}', 'yaml')).toBe('yaml');
  });
});

describe('parser / parsePayload', () => {
  it('handles empty and whitespace-only inputs without errors', () => {
    for (const input of EMPTY_INPUTS) {
      const res = parsePayload(input, 'auto');
      expect(res.ok).toBe(true);
      expect(res.isEmpty).toBe(true);
      expect(res.value).toBeUndefined();
      expect(res.diagnostics).toEqual([]);
    }
  });

  it('treats comments-only JSONC and YAML as empty without diagnostics', () => {
    const jsonc = parsePayload(JSONC_COMMENTS_ONLY, 'auto');
    expect(jsonc.ok).toBe(true);
    expect(jsonc.isEmpty).toBe(true);
    expect(jsonc.diagnostics).toEqual([]);

    const yaml = parsePayload(YAML_COMMENTS_ONLY, 'auto');
    expect(yaml.ok).toBe(true);
    expect(yaml.isEmpty).toBe(true);
    expect(yaml.diagnostics).toEqual([]);
  });

  it('distinguishes explicit null from empty input', () => {
    const res = parsePayload('null', 'auto');
    expect(res.ok).toBe(true);
    expect(res.isEmpty).toBe(false);
    expect(res.value).toBeNull();
  });

  it('parses JSONC with line/block comments and trailing commas', () => {
    const res = parsePayload(VALID_JSONC, 'auto');
    expect(res.ok).toBe(true);
    expect(res.format).toBe('json');
    expect(res.isEmpty).toBe(false);
    expect(res.diagnostics).toEqual([]);
    expect(res.value).toEqual({
      id: 42,
      name: 'Ada Lovelace',
      roles: ['admin', 'editor'],
      active: true,
    });
  });

  it('parses YAML 1.2 documents accurately', () => {
    const res = parsePayload(VALID_YAML, 'auto');
    expect(res.ok).toBe(true);
    expect(res.format).toBe('yaml');
    expect(res.isEmpty).toBe(false);
    expect(res.diagnostics).toEqual([]);
    expect(res.value).toEqual({
      id: 42,
      name: 'Ada Lovelace',
      roles: ['admin', 'editor'],
      active: true,
      meta: { nullable: null },
    });
  });

  it('returns 1-indexed line/column diagnostics for malformed JSON without throwing', () => {
    const res = parsePayload(MALFORMED_JSON, 'json');
    expect(res.ok).toBe(false);
    expect(res.format).toBe('json');
    expect(res.diagnostics.length).toBeGreaterThan(0);
    const diag = res.diagnostics[0];
    expect(diag).toBeDefined();
    expect(diag?.line).toBe(3);
    expect(diag?.column).toBeGreaterThan(1);
    expect(diag?.offset).toBeGreaterThan(0);
    expect(diag?.message.length).toBeGreaterThan(0);
  });

  it('returns 1-indexed line/column diagnostics for malformed YAML without throwing', () => {
    const res = parsePayload(MALFORMED_YAML, 'yaml');
    expect(res.ok).toBe(false);
    expect(res.format).toBe('yaml');
    expect(res.diagnostics.length).toBeGreaterThan(0);
    const diag = res.diagnostics[0];
    expect(diag).toBeDefined();
    expect(diag?.line).toBeGreaterThanOrEqual(1);
    expect(diag?.column).toBeGreaterThanOrEqual(1);
    expect(diag?.message.length).toBeGreaterThan(0);
  });
});

describe('parser / prototype pollution sanitization', () => {
  it('preserves __proto__, constructor, and prototype as own data properties in JSON without polluting Object.prototype', () => {
    const res = parsePayload(PROTO_POLLUTION_JSON, 'json');
    expect(res.ok).toBe(true);

    const probe: Record<string, unknown> = {};
    expect(probe['polluted']).toBeUndefined();
    expect(probe['hacked']).toBeUndefined();

    const obj = res.value as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(obj, '__proto__')).toBe(true);
    expect(Object.prototype.hasOwnProperty.call(obj, 'constructor')).toBe(true);
    expect(Object.prototype.hasOwnProperty.call(obj, 'prototype')).toBe(true);

    const protoDesc = Object.getOwnPropertyDescriptor(obj, '__proto__');
    expect(protoDesc?.value).toEqual({ polluted: true });
    expect(Object.getPrototypeOf(obj)).toBe(Object.prototype);
  });

  it('preserves __proto__, constructor, and prototype safely in YAML', () => {
    const res = parsePayload(PROTO_POLLUTION_YAML, 'yaml');
    expect(res.ok).toBe(true);

    const probe: Record<string, unknown> = {};
    expect(probe['polluted']).toBeUndefined();

    const obj = res.value as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(obj, '__proto__')).toBe(true);
    const protoDesc = Object.getOwnPropertyDescriptor(obj, '__proto__');
    expect(protoDesc?.value).toEqual({ polluted: true });
    expect(Object.getOwnPropertyDescriptor(obj, 'prototype')?.value).toBe(
      'literal-value',
    );
  });

  it('sanitizes Maps, Sets, and Dates deterministically', () => {
    const map = new Map<string, unknown>([
      ['__proto__', { safe: true }],
      ['date', new Date('2026-01-01T00:00:00.000Z')],
      ['tags', new Set(['a', 'b'])],
    ]);
    const sanitized = sanitizeValue(map) as Record<string, unknown>;
    expect(Object.getOwnPropertyDescriptor(sanitized, '__proto__')?.value).toEqual({
      safe: true,
    });
    expect(sanitized['date']).toBe('2026-01-01T00:00:00.000Z');
    expect(sanitized['tags']).toEqual(['a', 'b']);
  });
});
