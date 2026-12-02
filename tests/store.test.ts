import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_CODEGEN_OPTIONS } from '../src/core/inferrer';
import {
  PREFS_STORAGE_KEY,
  useWorkspaceStore,
} from '../src/store/useWorkspaceStore';
import { WORKSPACE_PRESETS } from '../src/store/presets';
import { executeComputeRequest } from '../src/workers/compute';

function syncStoreWithWorkerResult(requestId = 1): void {
  const s = useWorkspaceStore.getState();
  s.markComputing(requestId);
  const res = executeComputeRequest({
    type: 'COMPUTE',
    requestId,
    leftText: s.leftText,
    rightText: s.rightText,
    leftFormat: s.leftFormat,
    rightFormat: s.rightFormat,
    diffOptions: s.diffOptions,
    codegenOptions: s.codegenOptions,
  });
  s.applyComputeResponse(res);
}

describe('store / useWorkspaceStore', () => {
  beforeEach(() => {
    useWorkspaceStore.getState().resetPreferences();
    useWorkspaceStore.getState().loadPreset(WORKSPACE_PRESETS[0]!.id);
    useWorkspaceStore.setState({ lastRequestId: 0, activeDiffCursor: -1 });
  });

  it('loads built-in developer presets and swaps payloads cleanly', () => {
    const loaded = useWorkspaceStore.getState().loadPreset('k8s-yaml');
    expect(loaded).toBe(true);

    const beforeSwap = useWorkspaceStore.getState();
    expect(beforeSwap.leftFormat).toBe('yaml');
    const origLeft = beforeSwap.leftText;
    const origRight = beforeSwap.rightText;

    beforeSwap.swapPayloads();
    const afterSwap = useWorkspaceStore.getState();
    expect(afterSwap.leftText).toBe(origRight);
    expect(afterSwap.rightText).toBe(origLeft);
    expect(afterSwap.activePresetId).toBeNull();
  });

  it('supports toggleCollapsePath, expandAll, collapseAll, and diff cursor navigation with ancestor auto-expand', () => {
    useWorkspaceStore.getState().setLeftText(
      JSON.stringify({
        user: { profile: { name: 'Ada', age: 36 } },
        unchanged: true,
      }),
    );
    useWorkspaceStore.getState().setRightText(
      JSON.stringify({
        user: { profile: { name: 'Grace', age: 36 } },
        unchanged: true,
      }),
    );
    syncStoreWithWorkerResult(1);

    useWorkspaceStore.getState().collapseAll();
    const collapsed = useWorkspaceStore.getState().collapsedPaths;
    expect(collapsed.has('/user')).toBe(true);
    expect(collapsed.has('/user/profile')).toBe(true);

    // Jumping to next diff should select the diff and auto-expand its collapsed ancestors
    useWorkspaceStore.getState().jumpNextDiff();
    const afterNext = useWorkspaceStore.getState();
    expect(afterNext.activeDiffCursor).toBe(0);
    expect(afterNext.collapsedPaths.has('/user')).toBe(false);
    expect(afterNext.collapsedPaths.has('/user/profile')).toBe(false);

    useWorkspaceStore.getState().toggleCollapsePath('/user');
    expect(useWorkspaceStore.getState().collapsedPaths.has('/user')).toBe(true);
    useWorkspaceStore.getState().expandAll();
    expect(useWorkspaceStore.getState().collapsedPaths.size).toBe(0);

    // jumpPrevDiff wraps from 0 to last diff
    useWorkspaceStore.getState().jumpPrevDiff();
    expect(useWorkspaceStore.getState().activeDiffCursor).toBe(0);
  });

  it('discards stale out-of-order worker responses based on monotonic requestId', () => {
    const s = useWorkspaceStore.getState();
    s.markComputing(5);

    const stale = executeComputeRequest({
      type: 'COMPUTE',
      requestId: 3,
      leftText: '{"stale": true}',
      rightText: '{"stale": false}',
      leftFormat: 'json',
      rightFormat: 'json',
      diffOptions: s.diffOptions,
      codegenOptions: s.codegenOptions,
    });

    const acceptedStale = useWorkspaceStore.getState().applyComputeResponse(stale);
    expect(acceptedStale).toBe(false);
    expect(useWorkspaceStore.getState().isComputing).toBe(true);

    const fresh = executeComputeRequest({
      type: 'COMPUTE',
      requestId: 5,
      leftText: '{"fresh": true}',
      rightText: '{"fresh": false}',
      leftFormat: 'json',
      rightFormat: 'json',
      diffOptions: s.diffOptions,
      codegenOptions: s.codegenOptions,
    });

    const acceptedFresh = useWorkspaceStore.getState().applyComputeResponse(fresh);
    expect(acceptedFresh).toBe(true);
    expect(useWorkspaceStore.getState().isComputing).toBe(false);
    expect(useWorkspaceStore.getState().diffResult?.nodes.some((n) => n.id === '/fresh')).toBe(true);
  });

  it('persists only lightweight preferences when localStorage is available', () => {
    const storeMap = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => storeMap.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storeMap.set(k, v);
      },
      removeItem: (k: string) => {
        storeMap.delete(k);
      },
    };

    const g = globalThis as unknown as { window?: { localStorage: typeof mockStorage } };
    const prevWindow = g.window;
    g.window = { localStorage: mockStorage };

    try {
      useWorkspaceStore.getState().setCodegenOptions({
        ...DEFAULT_CODEGEN_OPTIONS,
        target: 'zod',
        zodStrict: true,
      });

      const saved = storeMap.get(PREFS_STORAGE_KEY);
      expect(saved).toBeDefined();
      expect(saved).toContain('"target":"zod"');
      expect(saved).toContain('"zodStrict":true');
      expect(saved).not.toContain('leftText');
      expect(saved).not.toContain('rightText');
    } finally {
      g.window = prevWindow;
    }
  });
});
