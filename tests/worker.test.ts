import { describe, expect, it } from 'vitest';
import { DEFAULT_DIFF_OPTIONS } from '../src/core/diff';
import { DEFAULT_CODEGEN_OPTIONS } from '../src/core/inferrer';
import {
  FAST_DEBOUNCE_MS,
  getComputeDebounceMs,
  LARGE_DEBOUNCE_MS,
  LARGE_PAYLOAD_THRESHOLD_BYTES,
  shouldAcceptWorkerResponse,
} from '../src/hooks/useEngineWorker';
import { executeComputeRequest } from '../src/workers/compute';
import {
  isComputeRequest,
  isComputeResponse,
  type ComputeRequest,
} from '../src/workers/protocol';

function makeRequest(overrides?: Partial<ComputeRequest>): ComputeRequest {
  return {
    type: 'COMPUTE',
    requestId: 1,
    leftText: '{"id": 1, "name": "Ada"}',
    rightText: '{"id": "1", "name": "Ada", "active": true}',
    leftFormat: 'auto',
    rightFormat: 'auto',
    diffOptions: { ...DEFAULT_DIFF_OPTIONS },
    codegenOptions: { ...DEFAULT_CODEGEN_OPTIONS },
    ...overrides,
  };
}

describe('worker / protocol & compute pipeline', () => {
  it('validates ComputeRequest and ComputeResponse type guards', () => {
    const req = makeRequest();
    expect(isComputeRequest(req)).toBe(true);
    expect(isComputeRequest(null)).toBe(false);
    expect(isComputeRequest({ type: 'OTHER' })).toBe(false);

    const res = executeComputeRequest(req);
    expect(isComputeResponse(res)).toBe(true);
    expect(isComputeResponse({ type: 'COMPUTE_RESULT' })).toBe(false);
  });

  it('computes diffResult and codegenResult for valid JSON/YAML payloads', () => {
    const res = executeComputeRequest(
      makeRequest({
        requestId: 7,
        leftText: 'id: 1\nrole: admin\n',
        rightText: '{"id": "1", "role": "owner", "mfa": true}',
      }),
    );

    expect(res.requestId).toBe(7);
    expect(res.workerError).toBeNull();
    expect(res.leftFormat).toBe('yaml');
    expect(res.rightFormat).toBe('json');
    expect(res.leftDiagnostic).toBeNull();
    expect(res.rightDiagnostic).toBeNull();
    expect(res.durationMs).toBeGreaterThanOrEqual(0);

    expect(res.diffResult).not.toBeNull();
    expect(res.diffResult?.stats.typeChanged).toBe(1);
    expect(res.diffResult?.stats.modified).toBe(1);
    expect(res.diffResult?.stats.added).toBe(1);

    expect(res.codegenResult?.tsCode).toContain('id: string | number;');
    expect(res.codegenResult?.tsCode).toContain('mfa?: boolean;');
    expect(res.codegenResult?.zodCode).toContain('z.union([z.string(), z.number()])');
  });

  it('surfaces per-pane ParseDiagnostic without crashing when one pane is malformed', () => {
    const res = executeComputeRequest(
      makeRequest({
        leftText: '{"valid": true}',
        rightText: '{"broken": }',
        codegenOptions: { ...DEFAULT_CODEGEN_OPTIONS, source: 'merged' },
      }),
    );

    expect(res.workerError).toBeNull();
    expect(res.leftDiagnostic).toBeNull();
    expect(res.rightDiagnostic).not.toBeNull();
    expect(res.rightDiagnostic?.line).toBe(1);
    expect(res.diffResult).toBeNull();
    expect(res.codegenResult).toBeNull();

    // When source is 'left', valid left pane still emits types even if right has syntax errors
    const leftOnly = executeComputeRequest(
      makeRequest({
        leftText: '{"valid": true}',
        rightText: '{"broken": }',
        codegenOptions: { ...DEFAULT_CODEGEN_OPTIONS, source: 'left' },
      }),
    );
    expect(leftOnly.diffResult).toBeNull();
    expect(leftOnly.codegenResult?.tsCode).toContain('valid: boolean;');
  });
});

describe('worker / adaptive debounce & stale requestId guard', () => {
  it('uses 120ms debounce below 100 KB and 250ms at or above 100 KB', () => {
    expect(getComputeDebounceMs('{"a":1}', '{"a":2}')).toBe(FAST_DEBOUNCE_MS);
    const large = 'x'.repeat(LARGE_PAYLOAD_THRESHOLD_BYTES);
    expect(getComputeDebounceMs(large, '')).toBe(LARGE_DEBOUNCE_MS);
  });

  it('accepts only responses matching the latest monotonic requestId', () => {
    expect(shouldAcceptWorkerResponse(5, 5)).toBe(true);
    expect(shouldAcceptWorkerResponse(5, 4)).toBe(false);
    expect(shouldAcceptWorkerResponse(5, 6)).toBe(false);
  });
});
