import { diffPayloads } from '../core/diff';
import { generateCode } from '../core/inferrer';
import { parsePayload } from '../core/parser';
import type {
  ComputeCodegenPayload,
  ComputeDiffPayload,
  ComputeRequest,
  ComputeResponse,
} from './protocol';

function measureNow(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

/**
 * Pure worker compute pipeline executed inside `engine.worker.ts` (and testable
 * directly in Vitest without Web Worker globals).
 */
export function executeComputeRequest(request: ComputeRequest): ComputeResponse {
  const start = measureNow();

  try {
    const leftParse = parsePayload(request.leftText, request.leftFormat);
    const rightParse = parsePayload(request.rightText, request.rightFormat);

    const leftDiagnostic = leftParse.diagnostics[0] ?? null;
    const rightDiagnostic = rightParse.diagnostics[0] ?? null;

    let diffResult: ComputeDiffPayload | null = null;
    if (leftParse.ok && rightParse.ok) {
      const diff = diffPayloads(
        leftParse.value,
        rightParse.value,
        request.diffOptions,
      );
      diffResult = {
        nodes: diff.nodes,
        diffIndices: diff.diffIndices,
        stats: diff.stats,
      };
    }

    let codegenResult: ComputeCodegenPayload | null = null;
    const source = request.codegenOptions.source;
    const canGenerateCode =
      (source === 'left' && leftParse.ok) ||
      (source === 'right' && rightParse.ok) ||
      (source === 'merged' && leftParse.ok && rightParse.ok);

    if (canGenerateCode) {
      const generated = generateCode(
        leftParse.value,
        rightParse.value,
        request.codegenOptions,
        {
          leftEmpty: leftParse.isEmpty,
          rightEmpty: rightParse.isEmpty,
        },
      );
      codegenResult = {
        tsCode: generated.tsCode,
        zodCode: generated.zodCode,
      };
    }

    const durationMs = Math.max(
      0,
      Math.round((measureNow() - start) * 100) / 100,
    );

    return {
      type: 'COMPUTE_RESULT',
      requestId: request.requestId,
      durationMs,
      leftFormat: leftParse.format,
      rightFormat: rightParse.format,
      leftDiagnostic,
      rightDiagnostic,
      leftDiagnostics: leftParse.diagnostics,
      rightDiagnostics: rightParse.diagnostics,
      diffResult,
      codegenResult,
      workerError: null,
    };
  } catch (err) {
    const durationMs = Math.max(
      0,
      Math.round((measureNow() - start) * 100) / 100,
    );
    const message =
      err instanceof Error ? err.message : 'Unexpected worker compute error';

    return {
      type: 'COMPUTE_RESULT',
      requestId: request.requestId,
      durationMs,
      leftFormat: request.leftFormat === 'yaml' ? 'yaml' : 'json',
      rightFormat: request.rightFormat === 'yaml' ? 'yaml' : 'json',
      leftDiagnostic: null,
      rightDiagnostic: null,
      leftDiagnostics: [],
      rightDiagnostics: [],
      diffResult: null,
      codegenResult: null,
      workerError: message,
    };
  }
}
