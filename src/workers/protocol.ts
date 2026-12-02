import type { DiffOptions, DiffStats, DiffTreeNode } from '../core/diff';
import type { CodegenOptions } from '../core/inferrer';
import type {
  DetectedFormat,
  FormatHint,
  ParseDiagnostic,
} from '../core/parser';

export interface ComputeRequest {
  type: 'COMPUTE';
  requestId: number;
  leftText: string;
  rightText: string;
  leftFormat: FormatHint;
  rightFormat: FormatHint;
  diffOptions: DiffOptions;
  codegenOptions: CodegenOptions;
}

export interface ComputeDiffPayload {
  nodes: DiffTreeNode[];
  diffIndices: number[];
  stats: DiffStats;
}

export interface ComputeCodegenPayload {
  tsCode: string;
  zodCode: string;
}

export interface ComputeResponse {
  type: 'COMPUTE_RESULT';
  requestId: number;
  durationMs: number;
  leftFormat: DetectedFormat;
  rightFormat: DetectedFormat;
  leftDiagnostic: ParseDiagnostic | null;
  rightDiagnostic: ParseDiagnostic | null;
  leftDiagnostics: ParseDiagnostic[];
  rightDiagnostics: ParseDiagnostic[];
  diffResult: ComputeDiffPayload | null;
  codegenResult: ComputeCodegenPayload | null;
  workerError: string | null;
}

export function isComputeRequest(value: unknown): value is ComputeRequest {
  if (value === null || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    record['type'] === 'COMPUTE' &&
    typeof record['requestId'] === 'number' &&
    typeof record['leftText'] === 'string' &&
    typeof record['rightText'] === 'string'
  );
}

export function isComputeResponse(value: unknown): value is ComputeResponse {
  if (value === null || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    record['type'] === 'COMPUTE_RESULT' &&
    typeof record['requestId'] === 'number' &&
    typeof record['durationMs'] === 'number'
  );
}
