import { describe, expect, it } from 'vitest';
import { formatPayloadText } from '../src/components/editor/formatPayload';

describe('editor / formatPayloadText', () => {
  it('formats minified JSON cleanly', () => {
    const res = formatPayloadText('{"b":2,"a":[1,2]}', 'json');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.text).toBe('{\n  "b": 2,\n  "a": [\n    1,\n    2\n  ]\n}');
    }
  });

  it('formats JSONC while preserving comments', () => {
    const input = '{// keep comment\n"a":1,"b":2}';
    const res = formatPayloadText(input, 'auto');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.text).toContain('// keep comment');
      expect(res.text).toContain('"a": 1');
    }
  });

  it('formats YAML while preserving comments', () => {
    const input = '# yaml comment\nuser:\n    name:   Ada\n    roles:\n      - admin\n';
    const res = formatPayloadText(input, 'yaml');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.text).toContain('# yaml comment');
      expect(res.text).toContain('name: Ada');
    }
  });

  it('returns ok: false for malformed JSON or YAML without mutating input', () => {
    expect(formatPayloadText('{"broken": }', 'json')).toEqual({ ok: false });
    expect(formatPayloadText('a: [1, 2\nb: 3', 'yaml')).toEqual({ ok: false });
  });
});
