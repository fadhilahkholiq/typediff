import { useEffect, useRef } from 'react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { isComputeResponse, type ComputeRequest } from '../workers/protocol';

export const LARGE_PAYLOAD_THRESHOLD_BYTES = 100 * 1024; // 100 KB
export const FAST_DEBOUNCE_MS = 120;
export const LARGE_DEBOUNCE_MS = 250;

/**
 * Computes adaptive debounce delay based on combined payload size.
 */
export function getComputeDebounceMs(
  leftText: string,
  rightText: string,
): number {
  const combinedLength = leftText.length + rightText.length;
  return combinedLength < LARGE_PAYLOAD_THRESHOLD_BYTES
    ? FAST_DEBOUNCE_MS
    : LARGE_DEBOUNCE_MS;
}

/**
 * Enforces monotonic request ordering so stale out-of-order responses are discarded.
 */
export function shouldAcceptWorkerResponse(
  latestRequestId: number,
  responseRequestId: number,
): boolean {
  return responseRequestId === latestRequestId;
}

/**
 * Manages the dedicated TypeDiff Web Worker lifecycle with adaptive debouncing
 * and monotonic `requestId` stale-response protection.
 */
export function useEngineWorker(): void {
  const leftText = useWorkspaceStore((s) => s.leftText);
  const rightText = useWorkspaceStore((s) => s.rightText);
  const leftFormat = useWorkspaceStore((s) => s.leftFormat);
  const rightFormat = useWorkspaceStore((s) => s.rightFormat);
  const diffOptions = useWorkspaceStore((s) => s.diffOptions);
  const codegenOptions = useWorkspaceStore((s) => s.codegenOptions);
  const markComputing = useWorkspaceStore((s) => s.markComputing);
  const applyComputeResponse = useWorkspaceStore((s) => s.applyComputeResponse);
  const setWorkerError = useWorkspaceStore((s) => s.setWorkerError);

  const workerRef = useRef<Worker | null>(null);
  const latestRequestIdRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasDispatchedInitialRef = useRef<boolean>(false);

  useEffect(() => {
    const worker = new Worker(
      new URL('../workers/engine.worker.ts', import.meta.url),
      { type: 'module' },
    );
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<unknown>) => {
      if (!isComputeResponse(event.data)) {
        return;
      }
      if (
        !shouldAcceptWorkerResponse(
          latestRequestIdRef.current,
          event.data.requestId,
        )
      ) {
        return;
      }
      applyComputeResponse(event.data);
    };

    worker.onerror = (event: ErrorEvent) => {
      setWorkerError(
        event.message || 'Web Worker encountered an unexpected error.',
      );
    };

    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      worker.terminate();
      workerRef.current = null;
    };
  }, [applyComputeResponse, setWorkerError]);

  useEffect(() => {
    const worker = workerRef.current;
    if (!worker) return;

    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const dispatchCompute = () => {
      const activeWorker = workerRef.current;
      if (!activeWorker) return;

      const requestId = latestRequestIdRef.current + 1;
      latestRequestIdRef.current = requestId;
      markComputing(requestId);

      const payload: ComputeRequest = {
        type: 'COMPUTE',
        requestId,
        leftText,
        rightText,
        leftFormat,
        rightFormat,
        diffOptions,
        codegenOptions,
      };
      activeWorker.postMessage(payload);
    };

    if (!hasDispatchedInitialRef.current) {
      hasDispatchedInitialRef.current = true;
      dispatchCompute();
      return;
    }

    const delayMs = getComputeDebounceMs(leftText, rightText);
    timerRef.current = setTimeout(dispatchCompute, delayMs);

    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [
    leftText,
    rightText,
    leftFormat,
    rightFormat,
    diffOptions,
    codegenOptions,
    markComputing,
  ]);
}
