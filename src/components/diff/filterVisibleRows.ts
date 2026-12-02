import type { DiffTreeNode } from '../../core/diff';

export interface VisibleDiffResult {
  visibleNodes: DiffTreeNode[];
  visibleIndexById: Map<string, number>;
}

/**
 * Filters flat pre-order `DiffTreeNode[]` in O(N) against `collapsedPaths`
 * and `hideUnchanged` before passing rows to `@tanstack/react-virtual`.
 */
export function computeVisibleDiffNodes(
  nodes: DiffTreeNode[],
  collapsedPaths: Set<string>,
  hideUnchanged: boolean,
): VisibleDiffResult {
  const visibleNodes: DiffTreeNode[] = [];
  const visibleIndexById = new Map<string, number>();

  let collapsedDepthThreshold: number | null = null;

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (!node) continue;

    if (collapsedDepthThreshold !== null) {
      if (node.depth > collapsedDepthThreshold) {
        continue;
      }
      collapsedDepthThreshold = null;
    }

    if (hideUnchanged && node.status === 'unchanged') {
      continue;
    }

    const visibleIdx = visibleNodes.length;
    visibleNodes.push(node);
    visibleIndexById.set(node.id, visibleIdx);

    if (node.isExpandable && collapsedPaths.has(node.id)) {
      collapsedDepthThreshold = node.depth;
    }
  }

  return { visibleNodes, visibleIndexById };
}

/**
 * Resolves the visible row index corresponding to `activeDiffCursor`.
 */
export function getVisibleIndexForDiffCursor(
  nodes: DiffTreeNode[],
  diffIndices: number[],
  activeDiffCursor: number,
  visibleIndexById: Map<string, number>,
): number {
  if (activeDiffCursor < 0 || activeDiffCursor >= diffIndices.length) {
    return -1;
  }
  const nodeIndex = diffIndices[activeDiffCursor];
  if (nodeIndex === undefined) return -1;
  const node = nodes[nodeIndex];
  if (!node) return -1;
  return visibleIndexById.get(node.id) ?? -1;
}
