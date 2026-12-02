import { describe, expect, it } from 'vitest';
import indexHtmlRaw from '../index.html?raw';
import {
  isTextEditingTarget,
  SHORTCUT_DEFINITIONS,
} from '../src/hooks/useKeyboardShortcuts';

const srcFiles = import.meta.glob('../src/**/*.{ts,tsx,css}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

describe('keyboard / focus scope awareness', () => {
  it('identifies editable inputs and CodeMirror surfaces without blocking non-editor surfaces', () => {
    expect(isTextEditingTarget(null)).toBe(false);
    expect(
      isTextEditingTarget({
        tagName: 'INPUT',
        isContentEditable: false,
      } as unknown as EventTarget),
    ).toBe(true);
    expect(
      isTextEditingTarget({
        tagName: 'TEXTAREA',
        isContentEditable: false,
      } as unknown as EventTarget),
    ).toBe(true);
    expect(
      isTextEditingTarget({
        tagName: 'DIV',
        isContentEditable: true,
      } as unknown as EventTarget),
    ).toBe(true);
    expect(
      isTextEditingTarget({
        tagName: 'DIV',
        isContentEditable: false,
        closest: (selector: string) =>
          selector.includes('.cm-editor') ? {} : null,
      } as unknown as EventTarget),
    ).toBe(true);
    expect(
      isTextEditingTarget({
        tagName: 'DIV',
        isContentEditable: false,
        closest: () => null,
      } as unknown as EventTarget),
    ).toBe(false);
  });

  it('documents all architecture.md shortcuts across scopes', () => {
    const keys = SHORTCUT_DEFINITIONS.map((s) => s.keys);
    expect(keys.some((k) => k.includes('Cmd/Ctrl + K'))).toBe(true);
    expect(keys.some((k) => k.includes('Alt + ]'))).toBe(true);
    expect(keys.some((k) => k.includes('?'))).toBe(true);
  });
});

describe('security / static CSP, zero-egress & XSS invariants', () => {
  it('contains zero eval(), new Function(), dangerouslySetInnerHTML, or external CDN URLs in src/ and index.html', () => {
    for (const [path, content] of Object.entries(srcFiles)) {
      expect(content, `${path} must not use eval`).not.toMatch(/\beval\s*\(/);
      expect(content, `${path} must not use new Function`).not.toMatch(
        /\bnew\s+Function\s*\(/,
      );
      expect(
        content,
        `${path} must not assign dangerouslySetInnerHTML`,
      ).not.toMatch(/\bdangerouslySetInnerHTML\s*[:=]/);
      expect(
        content,
        `${path} must not perform network requests`,
      ).not.toMatch(
        /\b(fetch\s*\(|XMLHttpRequest|sendBeacon|new\s+WebSocket|new\s+EventSource)\b/,
      );
      if (path.endsWith('.css')) {
        expect(
          content,
          `${path} must not load external fonts or stylesheets`,
        ).not.toMatch(/https?:\/\/[^\s'"]+/);
      }
    }

    expect(
      indexHtmlRaw,
      'index.html must not load external scripts, stylesheets, or assets',
    ).not.toMatch(
      /<(?:script|link|img|iframe|source)\b[^>]*\b(?:src|href)\s*=\s*["']https?:\/\//i,
    );
    expect(indexHtmlRaw).toContain('manifest.webmanifest');
    expect(indexHtmlRaw).toContain('name="description"');
    expect(indexHtmlRaw).toContain('property="og:title"');
    expect(indexHtmlRaw).toContain('name="twitter:card"');
    expect(indexHtmlRaw).toContain('rel="icon"');
    expect(indexHtmlRaw).toContain('application/ld+json');
    expect(indexHtmlRaw).toContain('"@type": "WebApplication"');
  });
});
