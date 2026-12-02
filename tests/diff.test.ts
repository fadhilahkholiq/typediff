import { describe, expect, it } from 'vitest';
import { diffPayloads, escapeJsonPointer } from '../src/core/diff';
import {
  createLargePayload,
  SPECIAL_KEYS_LEFT,
  SPECIAL_KEYS_RIGHT,
} from './fixtures/payloads';

describe('diff / semantic diff engine and flattener', () => {
  it('handles both inputs empty', () => {
    const result = diffPayloads(undefined, undefined);
    expect(result.nodes).toEqual([]);
    expect(result.diffIndices).toEqual([]);
    expect(result.stats.totalDiffs).toBe(0);
  });

  it('marks everything added when left is empty and everything removed when right is empty', () => {
    const added = diffPayloads(undefined, { a: 1, nested: { b: 'x' } });
    expect(added.stats.added).toBe(2);
    expect(added.stats.totalDiffs).toBe(2);
    expect(added.nodes.every((n) => n.status === 'added')).toBe(true);

    const removed = diffPayloads({ a: 1, nested: { b: 'x' } }, undefined);
    expect(removed.stats.removed).toBe(2);
    expect(removed.stats.totalDiffs).toBe(2);
    expect(removed.nodes.every((n) => n.status === 'removed')).toBe(true);
  });

  it('ignores object key order by default and detects it when ignoreKeyOrder is false', () => {
    const left = { a: 1, b: 2, nested: { x: true, y: false } };
    const right = { b: 2, a: 1, nested: { y: false, x: true } };

    const ignored = diffPayloads(left, right, { ignoreKeyOrder: true });
    expect(ignored.stats.totalDiffs).toBe(0);
    expect(ignored.diffIndices).toEqual([]);

    const strictOrder = diffPayloads(left, right, { ignoreKeyOrder: false });
    expect(strictOrder.stats.totalDiffs).toBeGreaterThan(0);
    expect(strictOrder.diffIndices.length).toBeGreaterThan(0);
  });

  it('respects ignoreArrayOrder option for primitive and object arrays', () => {
    const left = {
      nums: [1, 2, 3],
      objs: [
        { id: 1, name: 'a' },
        { id: 2, name: 'b' },
      ],
    };
    const right = {
      nums: [3, 1, 2],
      objs: [
        { name: 'b', id: 2 },
        { name: 'a', id: 1 },
      ],
    };

    const ordered = diffPayloads(left, right, { ignoreArrayOrder: false });
    expect(ordered.stats.totalDiffs).toBeGreaterThan(0);

    const unordered = diffPayloads(left, right, { ignoreArrayOrder: true });
    expect(unordered.stats.totalDiffs).toBe(0);
    expect(unordered.diffIndices).toEqual([]);
  });

  it('detects added, removed, modified, type_changed, and unchanged nodes with accurate diffIndices', () => {
    const left = {
      same: 'ok',
      changed: 10,
      removedKey: true,
      typeFlip: 42,
      arr: ['a', 'b', 'c'],
    };
    const right = {
      same: 'ok',
      changed: 20,
      addedKey: 'new',
      typeFlip: '42',
      arr: ['b', 'x', 'c'],
    };

    const res = diffPayloads(left, right);
    expect(res.stats.modified).toBeGreaterThanOrEqual(1);
    expect(res.stats.added).toBeGreaterThanOrEqual(2);
    expect(res.stats.removed).toBeGreaterThanOrEqual(2);
    expect(res.stats.typeChanged).toBe(1);
    expect(res.stats.unchanged).toBeGreaterThanOrEqual(3);

    const typeFlipNode = res.nodes.find((n) => n.id === '/typeFlip');
    expect(typeFlipNode?.status).toBe('type_changed');
    expect(typeFlipNode?.leftType).toBe('number');
    expect(typeFlipNode?.rightType).toBe('string');

    for (const idx of res.diffIndices) {
      const node = res.nodes[idx];
      expect(node).toBeDefined();
      expect(node?.status).not.toBe('unchanged');
    }

    // Ensure unique node IDs even across array additions/removals
    const ids = res.nodes.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('supports hideUnchanged filtering while recomputing diffIndices', () => {
    const left = { a: 1, b: 2, c: { d: 3, e: 4 } };
    const right = { a: 1, b: 99, c: { d: 3, e: 4 } };

    const filtered = diffPayloads(left, right, { hideUnchanged: true });
    expect(filtered.nodes.every((n) => n.status !== 'unchanged')).toBe(true);
    expect(filtered.nodes.map((n) => n.id)).toEqual(['', '/b']);
    expect(filtered.diffIndices).toEqual([1]);
    expect(filtered.stats.unchanged).toBe(3);
    expect(filtered.stats.modified).toBe(1);
  });

  it('escapes RFC 6901 JSON Pointer characters and handles special keys safely', () => {
    expect(escapeJsonPointer('a/b~c')).toBe('a~1b~0c');

    const res = diffPayloads(SPECIAL_KEYS_LEFT, SPECIAL_KEYS_RIGHT);
    expect(res.nodes.some((n) => n.id === '/a~1b~0c')).toBe(true);
    expect(res.nodes.some((n) => n.id === '/first-name')).toBe(true);

    const protoAdmin = res.nodes.find((n) => n.id === '/__proto__/admin');
    expect(protoAdmin?.status).toBe('modified');
    expect(
      (Object.prototype as Record<string, unknown>)['admin'],
    ).toBeUndefined();
  });

  it('handles large payloads (1,000+ items / 5,000+ lines) cleanly', () => {
    const left = createLargePayload(700);
    const right = createLargePayload(700);
    (right['items'] as Array<Record<string, unknown>>)[500]!['active'] = false;

    const res = diffPayloads(left, right);
    expect(res.nodes.length).toBeGreaterThan(5000);
    expect(res.stats.modified).toBe(1);
    expect(res.diffIndices.length).toBe(1);
  });
});
