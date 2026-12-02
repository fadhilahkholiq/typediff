export type DiffStatus =
  | 'added'
  | 'removed'
  | 'modified'
  | 'type_changed'
  | 'unchanged';

export interface DiffOptions {
  ignoreKeyOrder: boolean;
  ignoreArrayOrder: boolean;
  hideUnchanged: boolean;
}

export const DEFAULT_DIFF_OPTIONS: DiffOptions = {
  ignoreKeyOrder: true,
  ignoreArrayOrder: false,
  hideUnchanged: false,
};

export interface DiffTreeNode {
  id: string; // JSON Pointer path (e.g., "", "/user", "/user/roles/0")
  parentId: string | null;
  key: string;
  depth: number;
  status: DiffStatus;
  isExpandable: boolean;
  childCount: number;
  leftValuePreview?: string;
  rightValuePreview?: string;
  leftType?: string;
  rightType?: string;
}

export interface DiffStats {
  totalNodes: number;
  added: number;
  removed: number;
  modified: number;
  typeChanged: number;
  unchanged: number;
  totalDiffs: number;
}

export interface DiffResult {
  nodes: DiffTreeNode[];
  diffIndices: number[];
  stats: DiffStats;
  delta: unknown;
}
