import { useEffect, useMemo, useState } from 'react';
import {
  createHighlighterCore,
  type HighlighterCore,
  type ThemedToken,
} from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';

export type ShikiThemeName = 'github-dark-default' | 'github-light-default';

let singletonHighlighter: HighlighterCore | null = null;
let singletonPromise: Promise<HighlighterCore> | null = null;

/**
 * Lazily initializes a singleton zero-WASM Shiki highlighter bundling only the
 * TypeScript grammar and minimal light/dark themes.
 */
export function getHighlighter(): Promise<HighlighterCore> {
  if (singletonHighlighter) {
    return Promise.resolve(singletonHighlighter);
  }
  if (singletonPromise) {
    return singletonPromise;
  }

  singletonPromise = Promise.all([
    import('@shikijs/langs/typescript'),
    import('@shikijs/themes/github-dark-default'),
    import('@shikijs/themes/github-light-default'),
  ])
    .then(([tsLang, darkTheme, lightTheme]) =>
      createHighlighterCore({
        langs: [tsLang.default],
        themes: [darkTheme.default, lightTheme.default],
        engine: createJavaScriptRegexEngine(),
      }),
    )
    .then((instance) => {
      singletonHighlighter = instance;
      return instance;
    })
    .catch((err) => {
      singletonPromise = null;
      throw err;
    });

  return singletonPromise;
}

export interface HighlightResult {
  tokenLines: ThemedToken[][] | null;
  isReady: boolean;
}

/**
 * Tokenizes TypeScript / Zod code via Shiki's JS regex engine so React can
 * render token spans directly without `dangerouslySetInnerHTML`.
 */
export function useHighlighter(
  code: string | null,
  theme: ShikiThemeName = 'github-dark-default',
): HighlightResult {
  const [highlighter, setHighlighter] = useState<HighlighterCore | null>(
    () => singletonHighlighter,
  );

  useEffect(() => {
    if (highlighter) return;
    let cancelled = false;

    void getHighlighter()
      .then((instance) => {
        if (!cancelled) {
          setHighlighter(instance);
        }
      })
      .catch(() => {
        // Fallback to plain text rendering if highlighter fails to load
      });

    return () => {
      cancelled = true;
    };
  }, [highlighter]);

  const tokenLines = useMemo(() => {
    if (!highlighter || code === null || code.length === 0) {
      return null;
    }
    try {
      const result = highlighter.codeToTokens(code, {
        lang: 'typescript',
        theme,
      });
      return result.tokens;
    } catch {
      return null;
    }
  }, [highlighter, code, theme]);

  return {
    tokenLines,
    isReady: highlighter !== null,
  };
}
