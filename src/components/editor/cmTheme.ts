import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import type { Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { tags } from '@lezer/highlight';

/**
 * CodeMirror 6 dark theme anchored strictly to DESIGN.md color & typography tokens.
 */
export const typediffEditorTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: 'var(--color-canvas-deep)',
      color: 'var(--color-ink)',
      fontFamily: 'var(--font-family-2)',
      fontSize: 'var(--text-code)',
      lineHeight: '1.5',
      height: '100%',
    },
    '&.cm-focused': {
      outline: 'none',
    },
    '.cm-scroller': {
      fontFamily: 'var(--font-family-2)',
      lineHeight: '1.5',
      overflow: 'auto',
    },
    '.cm-content': {
      caretColor: 'var(--color-accent-cyan)',
      padding: '12px 0',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: 'var(--color-accent-cyan)',
      borderLeftWidth: '2px',
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection':
      {
        backgroundColor: 'rgba(26, 38, 255, 0.35)',
      },
    '.cm-activeLine': {
      backgroundColor: 'rgba(255, 255, 255, 0.03)',
    },
    '.cm-gutters': {
      backgroundColor: 'var(--color-canvas-deep)',
      color: 'var(--color-muted-soft)',
      borderRight: '1px solid var(--color-hairline-soft)',
      userSelect: 'none',
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'var(--color-surface-card)',
      color: 'var(--color-body-strong)',
    },
    '.cm-foldGutter .cm-gutterElement': {
      padding: '0 4px',
      color: 'var(--color-muted-soft)',
    },
    '.cm-foldGutter .cm-gutterElement:hover': {
      color: 'var(--color-ink)',
    },
    '.cm-matchingBracket': {
      backgroundColor: 'rgba(0, 212, 255, 0.16)',
      outline: '1px solid rgba(0, 212, 255, 0.45)',
      color: 'var(--color-ink)',
    },
    '.cm-selectionMatch': {
      backgroundColor: 'rgba(123, 58, 237, 0.25)',
    },
    '.cm-searchMatch': {
      backgroundColor: 'rgba(0, 212, 255, 0.2)',
      outline: '1px solid var(--color-accent-cyan)',
    },
    '.cm-searchMatch.cm-searchMatch-selected': {
      backgroundColor: 'rgba(26, 38, 255, 0.45)',
    },
    '.cm-panels': {
      backgroundColor: 'var(--color-surface-card)',
      color: 'var(--color-body-strong)',
      borderTop: '1px solid var(--color-hairline)',
    },
    '.cm-panel.cm-search input, .cm-panel.cm-search button': {
      backgroundColor: 'var(--color-canvas-deep)',
      color: 'var(--color-ink)',
      border: '1px solid var(--color-hairline-strong)',
      borderRadius: 'var(--radius-xs)',
    },
    '.cm-lintRange-error': {
      backgroundImage: 'none',
      textDecoration: 'underline wavy var(--color-semantic-error)',
    },
    '.cm-diagnostic-error': {
      borderLeft: '3px solid var(--color-semantic-error)',
      backgroundColor: 'var(--color-surface-card)',
      color: 'var(--color-ink)',
      padding: '6px 10px',
      fontFamily: 'var(--font-family-2)',
      fontSize: '12px',
    },
    '.cm-tooltip': {
      backgroundColor: 'var(--color-surface-card)',
      border: '1px solid var(--color-hairline-strong)',
      borderRadius: 'var(--radius-sm)',
      color: 'var(--color-ink)',
    },
  },
  { dark: true },
);

const typediffHighlightStyle = HighlightStyle.define([
  { tag: tags.propertyName, color: '#00d4ff' },
  { tag: tags.string, color: '#33d17a' },
  { tag: tags.number, color: '#a8a8a8' },
  { tag: [tags.bool, tags.atom], color: '#7b3aed' },
  { tag: tags.null, color: '#888888', fontStyle: 'italic' },
  { tag: tags.keyword, color: '#7b3aed' },
  { tag: tags.comment, color: '#666666', fontStyle: 'italic' },
  { tag: [tags.punctuation, tags.bracket, tags.brace], color: '#888888' },
  { tag: tags.invalid, color: '#ff4d4d' },
]);

export const typediffEditorExtensions: Extension[] = [
  typediffEditorTheme,
  syntaxHighlighting(typediffHighlightStyle),
];
