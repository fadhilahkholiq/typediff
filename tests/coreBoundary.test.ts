import { describe, expect, it } from 'vitest';

const coreModules = import.meta.glob('../src/core/**/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

describe('architecture / pure core boundary', () => {
  it('contains zero React or DOM imports/references inside src/core/', () => {
    const entries = Object.entries(coreModules);
    expect(entries.length).toBeGreaterThan(0);

    for (const [filePath, content] of entries) {
      expect(content, `${filePath} must not import react`).not.toMatch(
        /from\s+['"]react(-dom)?['"]/,
      );
      expect(content, `${filePath} must not reference window/document`).not.toMatch(
        /\b(window|document)\./,
      );
    }
  });
});
