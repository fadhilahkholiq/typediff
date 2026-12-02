import { DANGEROUS_KEYS, safeGetOwn, safeHasOwn } from '../parser/sanitize';
import {
  computeRawDelta,
  isPlainObject,
  type EngineDeltaResult,
} from './engine';
import {
  DEFAULT_DIFF_OPTIONS,
  type DiffOptions,
  type DiffResult,
  type DiffStats,
  type DiffStatus,
  type DiffTreeNode,
} from './types';

const MAX_PREVIEW_LENGTH = 80;

/**
 * Escapes a segment per RFC 6901 JSON Pointer (`~` -> `~0`, `/` -> `~1`).
 */
export function escapeJsonPointer(segment: string): string {
  return segment.replace(/~/g, '~0').replace(/\//g, '~1');
}

export function getValueType(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

export function formatValuePreview(value: unknown): string {
  if (value === undefined) return '';
  if (value === null) return 'null';
  if (typeof value === 'string') {
    const quoted = JSON.stringify(value);
    return quoted.length > MAX_PREVIEW_LENGTH
      ? `${quoted.slice(0, MAX_PREVIEW_LENGTH - 4)}..."`
      : quoted;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.length === 0 ? '[]' : `[${value.length} items]`;
  }
  if (isPlainObject(value)) {
    const count = Object.keys(value).length;
    return count === 0 ? '{}' : `{${count} keys}`;
  }
  return String(value);
}

function isArrayDelta(delta: unknown): delta is Record<string, unknown> {
  return (
    isPlainObject(delta) && safeGetOwn(delta, '_t') === 'a'
  );
}

function isAddedDeltaTuple(val: unknown): val is [unknown] {
  return Array.isArray(val) && val.length === 1;
}

function isModifiedDeltaTuple(val: unknown): val is [unknown, unknown] {
  return Array.isArray(val) && val.length === 2;
}

function isRemovedDeltaTuple(val: unknown): val is [unknown, 0, 0] {
  return Array.isArray(val) && val.length === 3 && val[2] === 0;
}

interface BuildContext {
  nodes: DiffTreeNode[];
  seenIds: Set<string>;
  ignoreKeyOrder: boolean;
}

function allocateNodeId(
  seenIds: Set<string>,
  parentId: string | null,
  segment: string,
  suffix = '',
): string {
  const base =
    parentId === null
      ? ''
      : `${parentId}/${escapeJsonPointer(segment)}`;
  let candidate = suffix ? `${base}${suffix}` : base;
  if (!seenIds.has(candidate)) {
    seenIds.add(candidate);
    return candidate;
  }
  let counter = 2;
  while (seenIds.has(`${candidate}#${counter}`)) {
    counter++;
  }
  candidate = `${candidate}#${counter}`;
  seenIds.add(candidate);
  return candidate;
}

function emitUniformBranch(
  ctx: BuildContext,
  parentId: string | null,
  key: string,
  depth: number,
  value: unknown,
  status: 'added' | 'removed' | 'unchanged',
): void {
  const id = allocateNodeId(
    ctx.seenIds,
    parentId,
    key,
    status === 'removed' ? '' : '',
  );
  const type = getValueType(value);
  const preview = formatValuePreview(value);

  const leftFields =
    status === 'added'
      ? {}
      : { leftValuePreview: preview, leftType: type };
  const rightFields =
    status === 'removed'
      ? {}
      : { rightValuePreview: preview, rightType: type };

  if (Array.isArray(value) && value.length > 0) {
    ctx.nodes.push({
      id,
      parentId,
      key,
      depth,
      status,
      isExpandable: true,
      childCount: value.length,
      ...leftFields,
      ...rightFields,
    });
    for (let i = 0; i < value.length; i++) {
      emitUniformBranch(ctx, id, String(i), depth + 1, value[i], status);
    }
    return;
  }

  if (isPlainObject(value)) {
    const keys = Object.keys(value);
    if (keys.length > 0) {
      ctx.nodes.push({
        id,
        parentId,
        key,
        depth,
        status,
        isExpandable: true,
        childCount: keys.length,
        ...leftFields,
        ...rightFields,
      });
      for (const childKey of keys) {
        emitUniformBranch(
          ctx,
          id,
          childKey,
          depth + 1,
          safeGetOwn(value, childKey),
          status,
        );
      }
      return;
    }
  }

  ctx.nodes.push({
    id,
    parentId,
    key,
    depth,
    status,
    isExpandable: false,
    childCount: 0,
    ...leftFields,
    ...rightFields,
  });
}

function computeReorderedKeys(
  leftObj: Record<string, unknown>,
  rightObj: Record<string, unknown>,
): Set<string> {
  const leftKeys = Object.keys(leftObj);
  const rightKeys = Object.keys(rightObj);
  const rightSet = new Set(rightKeys);
  const leftSet = new Set(leftKeys);

  const commonLeft = leftKeys.filter((k) => rightSet.has(k));
  const commonRight = rightKeys.filter((k) => leftSet.has(k));

  const reordered = new Set<string>();
  for (let i = 0; i < commonLeft.length; i++) {
    const lk = commonLeft[i];
    const rk = commonRight[i];
    if (lk !== undefined && rk !== undefined && lk !== rk) {
      reordered.add(lk);
      reordered.add(rk);
    }
  }
  return reordered;
}

function walkCompare(
  ctx: BuildContext,
  parentId: string | null,
  key: string,
  depth: number,
  left: unknown,
  right: unknown,
  delta: unknown,
  forceModified = false,
): DiffStatus {
  const leftType = getValueType(left);
  const rightType = getValueType(right);

  // Type mismatch at this node (e.g. number -> string, object -> null, array -> object)
  if (leftType !== rightType) {
    const id = allocateNodeId(ctx.seenIds, parentId, key);
    ctx.nodes.push({
      id,
      parentId,
      key,
      depth,
      status: 'type_changed',
      isExpandable: false,
      childCount: 0,
      leftValuePreview: formatValuePreview(left),
      rightValuePreview: formatValuePreview(right),
      leftType,
      rightType,
    });
    return 'type_changed';
  }

  // Both are plain objects
  if (isPlainObject(left) && isPlainObject(right)) {
    const leftKeys = Object.keys(left);
    const rightKeys = Object.keys(right);
    const orderedKeys: string[] = [...leftKeys];
    const seen = new Set(leftKeys);
    for (const rk of rightKeys) {
      if (!seen.has(rk)) {
        orderedKeys.push(rk);
        seen.add(rk);
      }
    }

    if (orderedKeys.length === 0) {
      const id = allocateNodeId(ctx.seenIds, parentId, key);
      const status: DiffStatus = forceModified ? 'modified' : 'unchanged';
      ctx.nodes.push({
        id,
        parentId,
        key,
        depth,
        status,
        isExpandable: false,
        childCount: 0,
        leftValuePreview: '{}',
        rightValuePreview: '{}',
        leftType: 'object',
        rightType: 'object',
      });
      return status;
    }

    const id = allocateNodeId(ctx.seenIds, parentId, key);
    const nodeIndex = ctx.nodes.length;
    ctx.nodes.push({
      id,
      parentId,
      key,
      depth,
      status: 'unchanged',
      isExpandable: true,
      childCount: orderedKeys.length,
      leftValuePreview: formatValuePreview(left),
      rightValuePreview: formatValuePreview(right),
      leftType: 'object',
      rightType: 'object',
    });

    const reorderedKeys = ctx.ignoreKeyOrder
      ? new Set<string>()
      : computeReorderedKeys(left, right);

    const deltaObj = isPlainObject(delta) ? delta : undefined;
    let hasChanges = forceModified || reorderedKeys.size > 0;

    for (const childKey of orderedKeys) {
      const inLeft = safeHasOwn(left, childKey);
      const inRight = safeHasOwn(right, childKey);
      const leftVal = safeGetOwn(left, childKey);
      const rightVal = safeGetOwn(right, childKey);
      let subDelta = deltaObj ? safeGetOwn(deltaObj, childKey) : undefined;
      if (subDelta === undefined && DANGEROUS_KEYS.has(childKey)) {
        subDelta = computeRawDelta(leftVal, rightVal, {
          ignoreKeyOrder: ctx.ignoreKeyOrder,
          ignoreArrayOrder: false,
          hideUnchanged: false,
        }).delta;
      }

      if (!inLeft && inRight) {
        emitUniformBranch(ctx, id, childKey, depth + 1, rightVal, 'added');
        hasChanges = true;
      } else if (inLeft && !inRight) {
        emitUniformBranch(ctx, id, childKey, depth + 1, leftVal, 'removed');
        hasChanges = true;
      } else {
        const childForceModified = reorderedKeys.has(childKey);
        const childStatus = walkCompare(
          ctx,
          id,
          childKey,
          depth + 1,
          leftVal,
          rightVal,
          subDelta,
          childForceModified,
        );
        if (childStatus !== 'unchanged') {
          hasChanges = true;
        }
      }
    }

    const finalStatus: DiffStatus = hasChanges ? 'modified' : 'unchanged';
    const currentNode = ctx.nodes[nodeIndex];
    if (currentNode) {
      currentNode.status = finalStatus;
    }
    return finalStatus;
  }

  // Both are arrays
  if (Array.isArray(left) && Array.isArray(right)) {
    if (left.length === 0 && right.length === 0) {
      const id = allocateNodeId(ctx.seenIds, parentId, key);
      const status: DiffStatus = forceModified ? 'modified' : 'unchanged';
      ctx.nodes.push({
        id,
        parentId,
        key,
        depth,
        status,
        isExpandable: false,
        childCount: 0,
        leftValuePreview: '[]',
        rightValuePreview: '[]',
        leftType: 'array',
        rightType: 'array',
      });
      return status;
    }

    const id = allocateNodeId(ctx.seenIds, parentId, key);
    const nodeIndex = ctx.nodes.length;
    ctx.nodes.push({
      id,
      parentId,
      key,
      depth,
      status: 'unchanged',
      isExpandable: true,
      childCount: 0,
      leftValuePreview: formatValuePreview(left),
      rightValuePreview: formatValuePreview(right),
      leftType: 'array',
      rightType: 'array',
    });

    const arrDelta = isArrayDelta(delta) ? delta : undefined;
    let li = 0;
    let ri = 0;
    let childCount = 0;
    let hasChanges = forceModified;

    while (li < left.length || ri < right.length) {
      const leftRemovedEntry = arrDelta
        ? safeGetOwn(arrDelta, `_${li}`)
        : undefined;
      if (li < left.length && isRemovedDeltaTuple(leftRemovedEntry)) {
        emitUniformBranch(ctx, id, String(li), depth + 1, left[li], 'removed');
        childCount++;
        hasChanges = true;
        li++;
        continue;
      }

      const rightDeltaEntry = arrDelta
        ? safeGetOwn(arrDelta, String(ri))
        : undefined;
      if (ri < right.length && isAddedDeltaTuple(rightDeltaEntry)) {
        emitUniformBranch(ctx, id, String(ri), depth + 1, right[ri], 'added');
        childCount++;
        hasChanges = true;
        ri++;
        continue;
      }

      if (li < left.length && ri < right.length) {
        const subDelta =
          rightDeltaEntry !== undefined ? rightDeltaEntry : undefined;
        const childStatus = walkCompare(
          ctx,
          id,
          String(ri),
          depth + 1,
          left[li],
          right[ri],
          subDelta,
        );
        if (childStatus !== 'unchanged') {
          hasChanges = true;
        }
        childCount++;
        li++;
        ri++;
        continue;
      }

      if (li < left.length) {
        emitUniformBranch(ctx, id, String(li), depth + 1, left[li], 'removed');
        childCount++;
        hasChanges = true;
        li++;
      } else if (ri < right.length) {
        emitUniformBranch(ctx, id, String(ri), depth + 1, right[ri], 'added');
        childCount++;
        hasChanges = true;
        ri++;
      }
    }

    const finalStatus: DiffStatus = hasChanges ? 'modified' : 'unchanged';
    const currentNode = ctx.nodes[nodeIndex];
    if (currentNode) {
      currentNode.status = finalStatus;
      currentNode.childCount = childCount;
    }
    return finalStatus;
  }

  // Primitives of the same type
  const id = allocateNodeId(ctx.seenIds, parentId, key);
  const changed =
    forceModified ||
    isModifiedDeltaTuple(delta) ||
    !Object.is(left, right);
  const status: DiffStatus = changed ? 'modified' : 'unchanged';

  ctx.nodes.push({
    id,
    parentId,
    key,
    depth,
    status,
    isExpandable: false,
    childCount: 0,
    leftValuePreview: formatValuePreview(left),
    rightValuePreview: formatValuePreview(right),
    leftType,
    rightType,
  });
  return status;
}

function computeStatsAndIndices(nodes: DiffTreeNode[]): {
  diffIndices: number[];
  stats: DiffStats;
} {
  const diffIndices: number[] = [];
  let added = 0;
  let removed = 0;
  let modified = 0;
  let typeChanged = 0;
  let unchanged = 0;

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (!node) continue;

    // Count leaf/boundary nodes so ancestor containers don't inflate diff counts
    if (!node.isExpandable) {
      switch (node.status) {
        case 'added':
          added++;
          break;
        case 'removed':
          removed++;
          break;
        case 'modified':
          modified++;
          break;
        case 'type_changed':
          typeChanged++;
          break;
        case 'unchanged':
          unchanged++;
          break;
      }

      if (node.status !== 'unchanged') {
        diffIndices.push(i);
      }
    }
  }

  return {
    diffIndices,
    stats: {
      totalNodes: nodes.length,
      added,
      removed,
      modified,
      typeChanged,
      unchanged,
      totalDiffs: added + removed + modified + typeChanged,
    },
  };
}

/**
 * Filters out unchanged nodes (and recalculates `diffIndices`) while preserving
 * container hierarchy for modified branches.
 */
export function filterUnchangedNodes(nodes: DiffTreeNode[]): DiffTreeNode[] {
  return nodes.filter((node) => node.status !== 'unchanged');
}

/**
 * Converts a raw `EngineDeltaResult` into flat virtualizable `DiffTreeNode[]` rows,
 * precomputed `diffIndices` for keyboard jumping, and summary `DiffStats`.
 */
export function flattenDiffTree(engineResult: EngineDeltaResult): DiffResult {
  const { left, right, delta, options } = engineResult;
  const ctx: BuildContext = {
    nodes: [],
    seenIds: new Set<string>(),
    ignoreKeyOrder: options.ignoreKeyOrder,
  };

  if (left === undefined && right === undefined) {
    return {
      nodes: [],
      diffIndices: [],
      stats: {
        totalNodes: 0,
        added: 0,
        removed: 0,
        modified: 0,
        typeChanged: 0,
        unchanged: 0,
        totalDiffs: 0,
      },
      delta,
    };
  }

  if (left === undefined) {
    emitUniformBranch(ctx, null, '(root)', 0, right, 'added');
  } else if (right === undefined) {
    emitUniformBranch(ctx, null, '(root)', 0, left, 'removed');
  } else {
    walkCompare(ctx, null, '(root)', 0, left, right, delta);
  }

  const fullStats = computeStatsAndIndices(ctx.nodes);
  const visibleNodes = options.hideUnchanged
    ? filterUnchangedNodes(ctx.nodes)
    : ctx.nodes;

  const diffIndices = options.hideUnchanged
    ? computeStatsAndIndices(visibleNodes).diffIndices
    : fullStats.diffIndices;

  return {
    nodes: visibleNodes,
    diffIndices,
    stats: fullStats.stats,
    delta,
  };
}

/**
 * High-level semantic diff function combining delta computation and tree flattening.
 */
export function diffPayloads(
  left: unknown,
  right: unknown,
  options?: Partial<DiffOptions>,
): DiffResult {
  const resolvedOptions: DiffOptions = {
    ...DEFAULT_DIFF_OPTIONS,
    ...options,
  };
  const engineResult = computeRawDelta(left, right, resolvedOptions);
  return flattenDiffTree(engineResult);
}
