import { describe, expect, it } from 'vitest';
import { getHighlighter } from '../src/hooks/useHighlighter';

const componentModules = import.meta.glob('../src/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

describe('highlighter / zero-WASM Shiki JS engine', () => {
  it('initializes lazy singleton and tokenizes TypeScript/Zod code cleanly', async () => {
    const h1 = await getHighlighter();
    const h2 = await getHighlighter();
    expect(h1).toBe(h2);

    const code = 'export interface RootPayload {\n  id: number;\n}';
    const dark = h1.codeToTokens(code, {
      lang: 'typescript',
      theme: 'github-dark-default',
    });
    expect(dark.tokens.length).toBe(3);
    expect(dark.tokens[0]?.some((t) => t.color !== undefined)).toBe(true);

    const light = h1.codeToTokens(code, {
      lang: 'typescript',
      theme: 'github-light-default',
    });
    expect(light.tokens.length).toBe(3);
  });

  it('never uses dangerouslySetInnerHTML anywhere in src/', () => {
    for (const [filePath, source] of Object.entries(componentModules)) {
      expect(
        source,
        `${filePath} must not use dangerouslySetInnerHTML`,
      ).not.toMatch(/\bdangerouslySetInnerHTML\s*[:=]/);
    }
  });
});
