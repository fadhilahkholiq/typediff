/// <reference lib="webworker" />

import { executeComputeRequest } from './compute';
import { isComputeRequest, type ComputeResponse } from './protocol';

declare const self: DedicatedWorkerGlobalScope;

self.onmessage = (event: MessageEvent<unknown>): void => {
  const data = event.data;
  if (!isComputeRequest(data)) {
    return;
  }

  try {
    const response = executeComputeRequest(data);
    self.postMessage(response);
  } catch (err) {
    const fallback: ComputeResponse = {
      type: 'COMPUTE_RESULT',
      requestId: data.requestId,
      durationMs: 0,
      leftFormat: data.leftFormat === 'yaml' ? 'yaml' : 'json',
      rightFormat: data.rightFormat === 'yaml' ? 'yaml' : 'json',
      leftDiagnostic: null,
      rightDiagnostic: null,
      leftDiagnostics: [],
      rightDiagnostics: [],
      diffResult: null,
      codegenResult: null,
      workerError:
        err instanceof Error ? err.message : 'Unhandled Web Worker exception',
    };
    self.postMessage(fallback);
  }
};
