import { describe, expect, it } from 'vitest';
import {
  computeVisibleDiffNodes,
  getVisibleIndexForDiffCursor,
} from '../src/components/diff/filterVisibleRows';
import { diffPayloads } from '../src/core/diff';
import { createLargePayload } from './fixtures/payloads';

describe('diff / computeVisibleDiffNodes', () => {
  it('filters collapsed subtrees in O(N) while preserving sibling branches', () => {
    const left = {
      user: {
        profile: { name: 'Ada', city: 'London' },
        role: 'admin',
      },
      meta: { version: 1 },
    };
    const right = {
      user: {
        profile: { name: 'Grace', city: 'London' },
        role: 'owner',
      },
      meta: { version: 2 },
    };

    const res = diffPayloads(left, right);

    // Collapse /user/profile only
    const collapsedProfile = computeVisibleDiffNodes(
      res.nodes,
      new Set(['/user/profile']),
      false,
    );
    const ids1 = collapsedProfile.visibleNodes.map((n) => n.id);
    expect(ids1).toContain('/user/profile');
    expect(ids1).not.toContain('/user/profile/name');
    expect(ids1).not.toContain('/user/profile/city');
    expect(ids1).toContain('/user/role');
    expect(ids1).toContain('/meta/version');

    // Collapse entire /user subtree
    const collapsedUser = computeVisibleDiffNodes(
      res.nodes,
      new Set(['/user']),
      false,
    );
    const ids2 = collapsedUser.visibleNodes.map((n) => n.id);
    expect(ids2).toEqual(['', '/user', '/meta', '/meta/version']);
  });

  it('filters unchanged rows when hideUnchanged is enabled and resolves diff cursor visible indices', () => {
    const left = { a: 1, b: { c: 2, d: 3 } };
    const right = { a: 1, b: { c: 99, d: 3 } };

    const res = diffPayloads(left, right);
    const filtered = computeVisibleDiffNodes(res.nodes, new Set(), true);

    expect(filtered.visibleNodes.map((n) => n.id)).toEqual(['', '/b', '/b/c']);

    const visibleIdx = getVisibleIndexForDiffCursor(
      res.nodes,
      res.diffIndices,
      0,
      filtered.visibleIndexById,
    );
    expect(visibleIdx).toBe(2);
    expect(filtered.visibleNodes[visibleIdx]?.id).toBe('/b/c');
  });

  it('handles 10,000+ node trees quickly in O(N)', () => {
    const left = createLargePayload(1200);
    const right = createLargePayload(1200);
    (right['items'] as Array<Record<string, unknown>>)[900]!['active'] = false;

    const res = diffPayloads(left, right);
    expect(res.nodes.length).toBeGreaterThan(10_000);

    const visible = computeVisibleDiffNodes(
      res.nodes,
      new Set(['/items/0', '/items/1']),
      false,
    );
    expect(visible.visibleNodes.length).toBeLessThan(res.nodes.length);
    expect(visible.visibleIndexById.has('/items/900/active')).toBe(true);
  });
});
