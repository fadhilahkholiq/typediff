import { create } from 'zustand';
import {
  DEFAULT_DIFF_OPTIONS,
  type DiffOptions,
  type DiffTreeNode,
} from '../core/diff';
import {
  DEFAULT_CODEGEN_OPTIONS,
  type CodegenOptions,
} from '../core/inferrer';
import type {
  DetectedFormat,
  FormatHint,
  ParseDiagnostic,
} from '../core/parser';
import { decodeShareHash } from '../core/share/urlCodec';
import type {
  ComputeCodegenPayload,
  ComputeDiffPayload,
  ComputeResponse,
} from '../workers/protocol';
import { DEFAULT_PRESET, WORKSPACE_PRESETS } from './presets';

export type OutputTab = 'diff' | 'types';
export type FocusedPane = 'left' | 'right' | 'diff' | 'output';
export type AppTheme = 'dark';

export interface ShareNotice {
  kind: 'success' | 'warning' | 'error';
  message: string;
}

export interface HydrateHashResult {
  hydrated: boolean;
  invalid: boolean;
}

export const PREFS_STORAGE_KEY = 'typediff:prefs';

interface PersistedPreferences {
  v: 1;
  theme: AppTheme;
  diffOptions: DiffOptions;
  codegenOptions: CodegenOptions;
  activeOutputTab: OutputTab;
}

function getSafeLocalStorage(): Storage | null {
  try {
    if (
      typeof window !== 'undefined' &&
      typeof window.localStorage !== 'undefined'
    ) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadPersistedPreferences(): Partial<PersistedPreferences> {
  const storage = getSafeLocalStorage();
  if (!storage) return {};

  try {
    const raw = storage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const record = parsed as Record<string, unknown>;
    if (record['v'] !== 1) return {};

    const result: Partial<PersistedPreferences> = {
      v: 1,
      theme: 'dark',
    };

    if (record['activeOutputTab'] === 'diff' || record['activeOutputTab'] === 'types') {
      result.activeOutputTab = record['activeOutputTab'];
    }

    const rawDiff = record['diffOptions'];
    if (rawDiff && typeof rawDiff === 'object' && !Array.isArray(rawDiff)) {
      const d = rawDiff as Record<string, unknown>;
      result.diffOptions = {
        ignoreKeyOrder:
          typeof d['ignoreKeyOrder'] === 'boolean'
            ? d['ignoreKeyOrder']
            : DEFAULT_DIFF_OPTIONS.ignoreKeyOrder,
        ignoreArrayOrder:
          typeof d['ignoreArrayOrder'] === 'boolean'
            ? d['ignoreArrayOrder']
            : DEFAULT_DIFF_OPTIONS.ignoreArrayOrder,
        hideUnchanged:
          typeof d['hideUnchanged'] === 'boolean'
            ? d['hideUnchanged']
            : DEFAULT_DIFF_OPTIONS.hideUnchanged,
      };
    }

    const rawCodegen = record['codegenOptions'];
    if (
      rawCodegen &&
      typeof rawCodegen === 'object' &&
      !Array.isArray(rawCodegen)
    ) {
      const c = rawCodegen as Record<string, unknown>;
      result.codegenOptions = {
        target:
          c['target'] === 'typescript' || c['target'] === 'zod'
            ? c['target']
            : DEFAULT_CODEGEN_OPTIONS.target,
        source:
          c['source'] === 'merged' ||
          c['source'] === 'left' ||
          c['source'] === 'right'
            ? c['source']
            : DEFAULT_CODEGEN_OPTIONS.source,
        rootName:
          typeof c['rootName'] === 'string' && c['rootName'].trim().length > 0
            ? c['rootName']
            : DEFAULT_CODEGEN_OPTIONS.rootName,
        tsStyle:
          c['tsStyle'] === 'interface' || c['tsStyle'] === 'type'
            ? c['tsStyle']
            : DEFAULT_CODEGEN_OPTIONS.tsStyle,
        zodStrict:
          typeof c['zodStrict'] === 'boolean'
            ? c['zodStrict']
            : DEFAULT_CODEGEN_OPTIONS.zodStrict,
        zodInferExport:
          typeof c['zodInferExport'] === 'boolean'
            ? c['zodInferExport']
            : DEFAULT_CODEGEN_OPTIONS.zodInferExport,
        exportKeyword:
          typeof c['exportKeyword'] === 'boolean'
            ? c['exportKeyword']
            : DEFAULT_CODEGEN_OPTIONS.exportKeyword,
        inlineNested:
          typeof c['inlineNested'] === 'boolean'
            ? c['inlineNested']
            : DEFAULT_CODEGEN_OPTIONS.inlineNested,
      };
    }

    return result;
  } catch {
    return {};
  }
}

function savePersistedPreferences(state: {
  theme: AppTheme;
  diffOptions: DiffOptions;
  codegenOptions: CodegenOptions;
  activeOutputTab: OutputTab;
}): void {
  const storage = getSafeLocalStorage();
  if (!storage) return;

  try {
    const prefs: PersistedPreferences = {
      v: 1,
      theme: state.theme,
      diffOptions: state.diffOptions,
      codegenOptions: state.codegenOptions,
      activeOutputTab: state.activeOutputTab,
    };
    storage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function expandAncestorsForNode(
  nodes: DiffTreeNode[],
  targetNodeIndex: number,
  currentCollapsed: Set<string>,
): Set<string> {
  if (currentCollapsed.size === 0) return currentCollapsed;
  const targetNode = nodes[targetNodeIndex];
  if (!targetNode) return currentCollapsed;

  const byId = new Map<string, DiffTreeNode>();
  for (const node of nodes) {
    byId.set(node.id, node);
  }

  let nextCollapsed: Set<string> | null = null;
  let parentId = targetNode.parentId;
  while (parentId !== null) {
    if (currentCollapsed.has(parentId)) {
      if (!nextCollapsed) {
        nextCollapsed = new Set(currentCollapsed);
      }
      nextCollapsed.delete(parentId);
    }
    parentId = byId.get(parentId)?.parentId ?? null;
  }

  return nextCollapsed ?? currentCollapsed;
}

export interface WorkspaceState {
  leftText: string;
  rightText: string;
  leftFormat: FormatHint;
  rightFormat: FormatHint;
  detectedLeftFormat: DetectedFormat;
  detectedRightFormat: DetectedFormat;
  theme: AppTheme;
  diffOptions: DiffOptions;
  codegenOptions: CodegenOptions;
  activeOutputTab: OutputTab;
  collapsedPaths: Set<string>;
  activeDiffCursor: number;
  activePresetId: string | null;
  focusedPane: FocusedPane;
  isComputing: boolean;
  durationMs: number | null;
  leftDiagnostic: ParseDiagnostic | null;
  rightDiagnostic: ParseDiagnostic | null;
  leftDiagnostics: ParseDiagnostic[];
  rightDiagnostics: ParseDiagnostic[];
  diffResult: ComputeDiffPayload | null;
  codegenResult: ComputeCodegenPayload | null;
  workerError: string | null;
  lastRequestId: number;
  shareNotice: ShareNotice | null;

  // Actions
  setLeftText: (text: string) => void;
  setRightText: (text: string) => void;
  setLeftFormat: (format: FormatHint) => void;
  setRightFormat: (format: FormatHint) => void;
  setDiffOptions: (partial: Partial<DiffOptions>) => void;
  setCodegenOptions: (partial: Partial<CodegenOptions>) => void;
  setActiveOutputTab: (tab: OutputTab) => void;
  setFocusedPane: (pane: FocusedPane) => void;
  swapPayloads: () => void;
  toggleCollapsePath: (path: string) => void;
  expandAll: () => void;
  collapseAll: () => void;
  jumpNextDiff: () => void;
  jumpPrevDiff: () => void;
  loadPreset: (presetId: string) => boolean;
  markComputing: (requestId: number) => void;
  applyComputeResponse: (response: ComputeResponse) => boolean;
  setWorkerError: (message: string | null) => void;
  setShareNotice: (notice: ShareNotice | null) => void;
  hydrateFromHash: (hash: string) => HydrateHashResult;
  resetPreferences: () => void;
}

const initialPrefs = loadPersistedPreferences();

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  leftText: DEFAULT_PRESET.leftText,
  rightText: DEFAULT_PRESET.rightText,
  leftFormat: DEFAULT_PRESET.leftFormat,
  rightFormat: DEFAULT_PRESET.rightFormat,
  detectedLeftFormat: 'json',
  detectedRightFormat: 'json',
  theme: initialPrefs.theme ?? 'dark',
  diffOptions: initialPrefs.diffOptions ?? { ...DEFAULT_DIFF_OPTIONS },
  codegenOptions: initialPrefs.codegenOptions ?? { ...DEFAULT_CODEGEN_OPTIONS },
  activeOutputTab: initialPrefs.activeOutputTab ?? 'diff',
  collapsedPaths: new Set<string>(),
  activeDiffCursor: -1,
  activePresetId: DEFAULT_PRESET.id,
  focusedPane: 'left',
  isComputing: false,
  durationMs: null,
  leftDiagnostic: null,
  rightDiagnostic: null,
  leftDiagnostics: [],
  rightDiagnostics: [],
  diffResult: null,
  codegenResult: null,
  workerError: null,
  lastRequestId: 0,
  shareNotice: null,

  setLeftText: (text) =>
    set({
      leftText: text,
      activePresetId: null,
    }),

  setRightText: (text) =>
    set({
      rightText: text,
      activePresetId: null,
    }),

  setLeftFormat: (format) => set({ leftFormat: format }),

  setRightFormat: (format) => set({ rightFormat: format }),

  setDiffOptions: (partial) =>
    set((state) => {
      const diffOptions = { ...state.diffOptions, ...partial };
      savePersistedPreferences({
        theme: state.theme,
        diffOptions,
        codegenOptions: state.codegenOptions,
        activeOutputTab: state.activeOutputTab,
      });
      return { diffOptions };
    }),

  setCodegenOptions: (partial) =>
    set((state) => {
      const codegenOptions = { ...state.codegenOptions, ...partial };
      savePersistedPreferences({
        theme: state.theme,
        diffOptions: state.diffOptions,
        codegenOptions,
        activeOutputTab: state.activeOutputTab,
      });
      return { codegenOptions };
    }),

  setActiveOutputTab: (tab) =>
    set((state) => {
      savePersistedPreferences({
        theme: state.theme,
        diffOptions: state.diffOptions,
        codegenOptions: state.codegenOptions,
        activeOutputTab: tab,
      });
      return { activeOutputTab: tab };
    }),

  setFocusedPane: (pane) => set({ focusedPane: pane }),

  swapPayloads: () =>
    set((state) => ({
      leftText: state.rightText,
      rightText: state.leftText,
      leftFormat: state.rightFormat,
      rightFormat: state.leftFormat,
      detectedLeftFormat: state.detectedRightFormat,
      detectedRightFormat: state.detectedLeftFormat,
      leftDiagnostic: state.rightDiagnostic,
      rightDiagnostic: state.leftDiagnostic,
      leftDiagnostics: state.rightDiagnostics,
      rightDiagnostics: state.leftDiagnostics,
      collapsedPaths: new Set<string>(),
      activeDiffCursor: -1,
      activePresetId: null,
    })),

  toggleCollapsePath: (path) =>
    set((state) => {
      const next = new Set(state.collapsedPaths);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return { collapsedPaths: next };
    }),

  expandAll: () => set({ collapsedPaths: new Set<string>() }),

  collapseAll: () =>
    set((state) => {
      const nodes = state.diffResult?.nodes;
      if (!nodes || nodes.length === 0) {
        return { collapsedPaths: new Set<string>() };
      }

      const next = new Set<string>();
      for (const node of nodes) {
        if (node.isExpandable && node.depth >= 1) {
          next.add(node.id);
        }
      }
      // If only root is expandable, collapse root
      if (next.size === 0) {
        for (const node of nodes) {
          if (node.isExpandable) {
            next.add(node.id);
          }
        }
      }
      return { collapsedPaths: next };
    }),

  jumpNextDiff: () =>
    set((state) => {
      const diffResult = state.diffResult;
      if (!diffResult || diffResult.diffIndices.length === 0) {
        return { activeDiffCursor: -1 };
      }
      const len = diffResult.diffIndices.length;
      const nextCursor =
        state.activeDiffCursor < 0 ? 0 : (state.activeDiffCursor + 1) % len;
      const targetNodeIdx = diffResult.diffIndices[nextCursor];
      const nextCollapsed =
        targetNodeIdx !== undefined
          ? expandAncestorsForNode(
              diffResult.nodes,
              targetNodeIdx,
              state.collapsedPaths,
            )
          : state.collapsedPaths;

      return {
        activeDiffCursor: nextCursor,
        collapsedPaths: nextCollapsed,
      };
    }),

  jumpPrevDiff: () =>
    set((state) => {
      const diffResult = state.diffResult;
      if (!diffResult || diffResult.diffIndices.length === 0) {
        return { activeDiffCursor: -1 };
      }
      const len = diffResult.diffIndices.length;
      const prevCursor =
        state.activeDiffCursor < 0
          ? len - 1
          : (state.activeDiffCursor - 1 + len) % len;
      const targetNodeIdx = diffResult.diffIndices[prevCursor];
      const nextCollapsed =
        targetNodeIdx !== undefined
          ? expandAncestorsForNode(
              diffResult.nodes,
              targetNodeIdx,
              state.collapsedPaths,
            )
          : state.collapsedPaths;

      return {
        activeDiffCursor: prevCursor,
        collapsedPaths: nextCollapsed,
      };
    }),

  loadPreset: (presetId) => {
    const preset = WORKSPACE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return false;
    set({
      leftText: preset.leftText,
      rightText: preset.rightText,
      leftFormat: preset.leftFormat,
      rightFormat: preset.rightFormat,
      collapsedPaths: new Set<string>(),
      activeDiffCursor: -1,
      activePresetId: preset.id,
    });
    return true;
  },

  markComputing: (requestId) =>
    set((state) => ({
      isComputing: true,
      lastRequestId: Math.max(state.lastRequestId, requestId),
    })),

  applyComputeResponse: (response) => {
    const currentLastId = get().lastRequestId;
    if (response.requestId < currentLastId) {
      return false;
    }

    set((state) => {
      const diffCount = response.diffResult?.diffIndices.length ?? 0;
      const clampedCursor =
        diffCount === 0
          ? -1
          : state.activeDiffCursor >= diffCount
            ? 0
            : state.activeDiffCursor;

      return {
        isComputing: false,
        lastRequestId: response.requestId,
        durationMs: response.durationMs,
        detectedLeftFormat: response.leftFormat,
        detectedRightFormat: response.rightFormat,
        leftDiagnostic: response.leftDiagnostic,
        rightDiagnostic: response.rightDiagnostic,
        leftDiagnostics: response.leftDiagnostics,
        rightDiagnostics: response.rightDiagnostics,
        diffResult: response.diffResult,
        codegenResult: response.codegenResult,
        workerError: response.workerError,
        activeDiffCursor: clampedCursor,
      };
    });

    return true;
  },

  setWorkerError: (message) =>
    set({
      isComputing: false,
      workerError: message,
    }),

  setShareNotice: (notice) => set({ shareNotice: notice }),

  hydrateFromHash: (hash) => {
    const trimmed = hash.trim();
    if (!trimmed.startsWith('#s=')) {
      return { hydrated: false, invalid: false };
    }

    const decoded = decodeShareHash(trimmed);
    if (!decoded.ok) {
      set({
        shareNotice: {
          kind: 'warning',
          message: `Could not load shared link (${decoded.message}) — showing default workspace.`,
        },
      });
      return { hydrated: false, invalid: true };
    }

    set({
      leftText: decoded.payload.l,
      rightText: decoded.payload.r,
      leftFormat: decoded.payload.lf,
      rightFormat: decoded.payload.rf,
      codegenOptions: decoded.payload.co,
      collapsedPaths: new Set<string>(),
      activeDiffCursor: -1,
      activePresetId: null,
      shareNotice: null,
    });
    return { hydrated: true, invalid: false };
  },

  resetPreferences: () => {
    const storage = getSafeLocalStorage();
    if (storage) {
      try {
        storage.removeItem(PREFS_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    set({
      theme: 'dark',
      diffOptions: { ...DEFAULT_DIFF_OPTIONS },
      codegenOptions: { ...DEFAULT_CODEGEN_OPTIONS },
      activeOutputTab: 'diff',
    });
  },
}));
