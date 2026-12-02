import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from '@codemirror/commands';
import { json } from '@codemirror/lang-json';
import { yaml } from '@codemirror/lang-yaml';
import {
  bracketMatching,
  foldGutter,
  foldKeymap,
} from '@codemirror/language';
import {
  lintGutter,
  lintKeymap,
  setDiagnostics,
  type Diagnostic,
} from '@codemirror/lint';
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search';
import { Compartment, EditorState } from '@codemirror/state';
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import type {
  DetectedFormat,
  FormatHint,
  ParseDiagnostic,
} from '../../core/parser';
import { typediffEditorExtensions } from './cmTheme';
import { formatPayloadText } from './formatPayload';

export interface PayloadEditorHandle {
  focus: () => void;
  format: () => boolean;
}

export interface PayloadEditorProps {
  title: string;
  compactTitle?: string;
  paneBadge: string;
  value: string;
  formatHint: FormatHint;
  detectedFormat: DetectedFormat;
  diagnostics: ParseDiagnostic[];
  isFocused: boolean;
  onChange: (value: string) => void;
  onFormatChange: (format: FormatHint) => void;
  onFocusPane: () => void;
}

function toCodeMirrorDiagnostics(
  view: EditorView,
  diagnostics: ParseDiagnostic[],
): Diagnostic[] {
  const doc = view.state.doc;
  const maxLine = doc.lines;

  return diagnostics.map((diag) => {
    const lineNum = Math.max(1, Math.min(diag.line, maxLine));
    const lineInfo = doc.line(lineNum);
    const colOffset = Math.max(0, diag.column - 1);
    const from = Math.min(lineInfo.from + colOffset, lineInfo.to);
    const to = Math.min(
      Math.max(from + 1, lineInfo.from + colOffset + 1),
      doc.length,
    );

    return {
      from,
      to: Math.max(from, to),
      severity: 'error',
      source: 'TypeDiff',
      message: diag.message,
    };
  });
}

export const PayloadEditor = forwardRef<
  PayloadEditorHandle,
  PayloadEditorProps
>(function PayloadEditor(
  {
    title,
    compactTitle,
    paneBadge,
    value,
    formatHint,
    detectedFormat,
    diagnostics,
    isFocused,
    onChange,
    onFormatChange,
    onFocusPane,
  },
  ref,
) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const languageCompartmentRef = useRef(new Compartment());

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onFocusPaneRef = useRef(onFocusPane);
  onFocusPaneRef.current = onFocusPane;

  const activeLanguage = formatHint === 'auto' ? detectedFormat : formatHint;

  const handleFormat = useCallback((): boolean => {
    const result = formatPayloadText(value, formatHint);
    if (!result.ok) {
      return false;
    }
    if (result.text !== value) {
      onChangeRef.current(result.text);
    }
    return true;
  }, [value, formatHint]);

  useImperativeHandle(
    ref,
    () => ({
      focus: () => {
        viewRef.current?.focus();
      },
      format: handleFormat,
    }),
    [handleFormat],
  );

  // Mount CodeMirror 6 instance once per pane
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const initialLang = activeLanguage === 'yaml' ? yaml() : json();
    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        history(),
        foldGutter(),
        bracketMatching(),
        highlightSelectionMatches(),
        lintGutter(),
        languageCompartmentRef.current.of(initialLang),
        ...typediffEditorExtensions,
        keymap.of([
          indentWithTab,
          ...defaultKeymap,
          ...historyKeymap,
          ...foldKeymap,
          ...searchKeymap,
          ...lintKeymap,
        ]),
        EditorView.updateListener.of((update) => {
          if (update.focusChanged && update.view.hasFocus) {
            onFocusPaneRef.current();
          }
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: host,
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Intentionally initialize once; external prop updates sync via transactions below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reconfigure JSON / YAML language compartment dynamically
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const langExt = activeLanguage === 'yaml' ? yaml() : json();
    view.dispatch({
      effects: languageCompartmentRef.current.reconfigure(langExt),
    });
  }, [activeLanguage]);

  // Sync external document updates (presets, swap, format, clear) without resetting cursor during typing
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  // Push worker ParseDiagnostic[] into CodeMirror's inline lint markers & gutter
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const cmDiags = toCodeMirrorDiagnostics(view, diagnostics);
    view.dispatch(setDiagnostics(view.state, cmDiags));
  }, [diagnostics]);

  const primaryDiag = diagnostics[0] ?? null;

  return (
    <section
      onMouseDown={() => onFocusPane()}
      className={`flex-1 flex flex-col min-h-0 rounded-lg border bg-surface-card overflow-hidden transition-colors ${
        isFocused
          ? 'border-primary-glow shadow-[0_0_0_1px_rgba(26,38,255,0.35)]'
          : 'border-hairline'
      }`}
    >
      <div className="min-h-10 py-1.5 sm:py-0 sm:h-10 shrink-0 border-b border-hairline px-2.5 sm:px-3 flex flex-wrap items-center justify-between gap-2 bg-surface-card">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <span className="inline-flex h-5 items-center rounded bg-surface-card-elevated px-1.5 font-mono text-[11px] font-medium text-ink">
            {paneBadge}
          </span>
          <h2 className="text-[13px] font-medium text-ink truncate">
            {compactTitle ? (
              <>
                <span className="sm:hidden">{compactTitle}</span>
                <span className="hidden sm:inline">{title}</span>
              </>
            ) : (
              title
            )}
          </h2>
          <span className="rounded-full bg-surface-card-elevated px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.88px] text-accent-cyan">
            {detectedFormat}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <select
            aria-label={`${title} Format`}
            value={formatHint}
            onChange={(e) => onFormatChange(e.target.value as FormatHint)}
            className="h-7 rounded border border-hairline-strong bg-canvas-deep px-2 font-mono text-[11px] text-ink outline-none focus:border-primary-glow"
          >
            <option value="auto">Auto</option>
            <option value="json">JSON</option>
            <option value="yaml">YAML</option>
          </select>

          <button
            type="button"
            onClick={handleFormat}
            disabled={primaryDiag !== null || value.trim().length === 0}
            title="Format / Prettify payload"
            className="h-7 rounded bg-surface-card-elevated px-2.5 text-[11px] font-medium text-ink hover:bg-surface-strong disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            Format
          </button>

          <button
            type="button"
            onClick={() => onChange('')}
            disabled={value.length === 0}
            title="Clear payload"
            className="h-7 rounded border border-hairline-strong px-2.5 text-[11px] font-medium text-body hover:text-ink hover:border-muted-soft disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            Clear
          </button>
        </div>
      </div>

      <div
        ref={hostRef}
        className="flex-1 min-h-0 overflow-hidden bg-canvas-deep"
      />

      {primaryDiag && (
        <div
          role="status"
          className="shrink-0 border-t border-semantic-error/40 bg-canvas-deep px-3 py-1.5 font-mono text-[12px] text-semantic-error truncate"
          title={`Line ${primaryDiag.line}:${primaryDiag.column} — ${primaryDiag.message}`}
        >
          Ln {primaryDiag.line}, Col {primaryDiag.column}: {primaryDiag.message}
        </div>
      )}
    </section>
  );
});
