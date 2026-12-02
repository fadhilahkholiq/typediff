import { deflateSync, strToU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CODEGEN_OPTIONS } from '../src/core/inferrer';
import {
  base64UrlToBytes,
  bytesToBase64Url,
  decodeShareHash,
  encodeShareHash,
  MAX_SHARE_HASH_LENGTH,
  SHARE_HASH_PREFIX,
} from '../src/core/share/urlCodec';

describe('share / urlCodec', () => {
  it('roundtrips Base64URL bytes cleanly', () => {
    const input = new Uint8Array([0, 1, 2, 127, 128, 254, 255]);
    const encoded = bytesToBase64Url(input);
    expect(encoded).not.toMatch(/[+/=]/);
    expect(base64UrlToBytes(encoded)).toEqual(input);
  });

  it('roundtrips v1 share payloads including UTF-8 and codegen options', () => {
    const encodedRes = encodeShareHash({
      l: '{"greeting": "こんにちは", "n": 1}',
      r: 'greeting: こんにちは\nn: "1"\n',
      lf: 'json',
      rf: 'yaml',
      co: {
        ...DEFAULT_CODEGEN_OPTIONS,
        target: 'zod',
        zodStrict: true,
        rootName: 'GreetingPayload',
      },
    });

    expect(encodedRes.ok).toBe(true);
    if (!encodedRes.ok) return;

    expect(encodedRes.hash.startsWith(SHARE_HASH_PREFIX)).toBe(true);

    const decodedRes = decodeShareHash(encodedRes.hash);
    expect(decodedRes.ok).toBe(true);
    if (!decodedRes.ok) return;

    expect(decodedRes.payload).toEqual({
      v: 1,
      l: '{"greeting": "こんにちは", "n": 1}',
      r: 'greeting: こんにちは\nn: "1"\n',
      lf: 'json',
      rf: 'yaml',
      co: {
        ...DEFAULT_CODEGEN_OPTIONS,
        target: 'zod',
        zodStrict: true,
        rootName: 'GreetingPayload',
      },
    });
  });

  it('enforces the hard 32,768-character guardrail on oversized incompressible payloads', () => {
    // Deterministic pseudo-random incompressible text > 32 KB
    let state = 0x12345678;
    let noisy = '';
    for (let i = 0; i < 45_000; i++) {
      state = (state * 1664525 + 1013904223) >>> 0;
      noisy += String.fromCharCode(33 + (state % 90));
    }

    const res = encodeShareHash({
      l: noisy,
      r: '{}',
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toBe('HASH_TOO_LONG');
      expect(res.hashLength).toBeGreaterThan(MAX_SHARE_HASH_LENGTH);
      expect(res.maxLength).toBe(MAX_SHARE_HASH_LENGTH);
    }
  });

  it('fails gracefully on corrupted, truncated, unsupported-version, and invalid-shape hashes', () => {
    const badInputs = [
      '',
      '#',
      '#other=abc',
      '#s=',
      '#s=not*valid*base64url!',
      '#s=AAAA', // valid base64url, invalid deflate bytes
    ];

    for (const bad of badInputs) {
      const res = decodeShareHash(bad);
      expect(res.ok).toBe(false);
    }

    // Wrong version
    const wrongVersion = bytesToBase64Url(
      deflateSync(
        strToU8(
          JSON.stringify({
            v: 2,
            l: '{}',
            r: '{}',
            lf: 'auto',
            rf: 'auto',
            co: DEFAULT_CODEGEN_OPTIONS,
          }),
        ),
      ),
    );
    const vRes = decodeShareHash(`#s=${wrongVersion}`);
    expect(vRes.ok).toBe(false);
    if (!vRes.ok) {
      expect(vRes.error).toBe('UNSUPPORTED_VERSION');
    }

    // Invalid codegen option shape
    const badShape = bytesToBase64Url(
      deflateSync(
        strToU8(
          JSON.stringify({
            v: 1,
            l: '{}',
            r: '{}',
            lf: 'invalid-format',
            rf: 'auto',
            co: DEFAULT_CODEGEN_OPTIONS,
          }),
        ),
      ),
    );
    const sRes = decodeShareHash(`#s=${badShape}`);
    expect(sRes.ok).toBe(false);
    if (!sRes.ok) {
      expect(sRes.error).toBe('INVALID_PAYLOAD_SHAPE');
    }

    // Non-object JSON
    const nonObj = bytesToBase64Url(deflateSync(strToU8('["array"]')));
    expect(decodeShareHash(`#s=${nonObj}`).ok).toBe(false);
  });
});
