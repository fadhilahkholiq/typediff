import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { useHighlighter } from '../../hooks/useHighlighter';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { CodegenOptionsBar } from './CodegenOptionsBar';

export interface TypeOutputPaneHandle {
  focus: () => void;
  copyOutput: () => Promise<boolean>;
}

export interface TypeOutputPaneProps {
  isFocused: boolean;
  onFocusPane: () => void;
}

export const TypeOutputPane = forwardRef<
  TypeOutputPaneHandle,
  TypeOutputPaneProps
>(function TypeOutputPane({ isFocused, onFocusPane }, ref) {
  const codegenOptions = useWorkspaceStore((s) => s.codegenOptions);
  const codegenResult = useWorkspaceStore((s) => s.codegenResult);
  const leftDiagnostic = useWorkspaceStore((s) => s.leftDiagnostic);
  const rightDiagnostic = useWorkspaceStore((s) => s.rightDiagnostic);
  const isComputing = useWorkspaceStore((s) => s.isComputing);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [copied, setCopied] = useState(false);

  const activeCode = codegenResult
    ? codegenOptions.target === 'typescript'
      ? codegenResult.tsCode
      : codegenResult.zodCode
    : null;

  const { tokenLines } = useHighlighter(activeCode, 'github-dark-default');

  const handleCopy = useCallback(async (): Promise<boolean> => {
    if (!activeCode) return false;
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 1800);
      return true;
    } catch {
      return false;
    }
  }, [activeCode]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      focus: () => {
        containerRef.current?.focus();
      },
      copyOutput: handleCopy,
    }),
    [handleCopy],
  );

  const relevantParseError =
    (codegenOptions.source === 'left' && leftDiagnostic !== null) ||
    (codegenOptions.source === 'right' && rightDiagnostic !== null) ||
    (codegenOptions.source === 'merged' &&
      (leftDiagnostic !== null || rightDiagnostic !== null));

  const plainLines = activeCode ? activeCode.split('\n') : [];

  return (
    <section
      onMouseDown={() => onFocusPane()}
      className={`flex-1 flex flex-col min-h-0 rounded-lg border bg-surface-card overflow-hidden transition-colors ${
        isFocused
          ? 'border-primary-glow shadow-[0_0_0_1px_rgba(26,38,255,0.35)]'
          : 'border-hairline'
      }`}
    >
      <div className="h-10 shrink-0 border-b border-hairline px-3 flex items-center justify-between gap-2 bg-surface-card">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-5 items-center rounded bg-surface-card-elevated px-1.5 font-mono text-[11px] font-medium text-ink">
            4
          </span>
          <h2 className="text-[13px] font-medium text-ink truncate">
            Type Output
          </h2>
          <span className="rounded-full bg-surface-card-elevated px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.88px] text-accent-violet">
            {codegenOptions.target}
          </span>
          {activeCode && (
            <span className="hidden sm:inline font-mono text-[11px] text-muted">
              {plainLines.length} lines
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            void handleCopy();
          }}
          disabled={!activeCode}
          title="Copy generated output to clipboard"
          className={`h-7 rounded px-3 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
            copied
              ? 'bg-semantic-success/15 text-semantic-success border border-semantic-success/40'
              : 'bg-primary text-on-primary hover:bg-primary-active'
          }`}
        >
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>

      <CodegenOptionsBar />

      <div
        ref={containerRef}
        tabIndex={0}
        onFocus={() => onFocusPane()}
        aria-label="Generated Type Output"
        className="flex-1 min-h-0 overflow-auto bg-canvas-deep outline-none"
      >
        {relevantParseError && !activeCode ? (
          <div className="h-full flex items-center justify-center p-6 text-center">
            <div className="max-w-sm space-y-1">
              <p className="text-sm font-medium text-semantic-error">
                Cannot generate types
              </p>
              <p className="text-xs text-muted">
                Fix the syntax diagnostic in the active source payload (
                {codegenOptions.source}) to emit TypeScript or Zod code.
              </p>
            </div>
          </div>
        ) : !activeCode ? (
          <div className="h-full flex items-center justify-center p-6 text-center">
            <p className="text-xs text-muted">
              {isComputing
                ? 'Generating schema...'
                : 'Paste a JSON or YAML payload to generate TypeScript interfaces or Zod schemas.'}
            </p>
          </div>
        ) : (
          <div className="py-3 font-mono text-[13px] leading-[1.5] min-w-max">
            {tokenLines
              ? tokenLines.map((lineTokens, lineIdx) => (
                  <div
                    key={lineIdx}
                    className="flex px-3 hover:bg-white/[0.025]"
                  >
                    <span
                      aria-hidden="true"
                      className="w-9 pr-3 shrink-0 select-none text-right text-muted-soft"
                    >
                      {lineIdx + 1}
                    </span>
                    <span className="whitespace-pre">
                      {lineTokens.length === 0
                        ? ' '
                        : lineTokens.map((token, tokenIdx) => (
                            <span
                              key={tokenIdx}
                              style={
                                token.color
                                  ? { color: token.color }
                                  : undefined
                              }
                            >
                              {token.content}
                            </span>
                          ))}
                    </span>
                  </div>
                ))
              : plainLines.map((line, lineIdx) => (
                  <div
                    key={lineIdx}
                    className="flex px-3 hover:bg-white/[0.025]"
                  >
                    <span
                      aria-hidden="true"
                      className="w-9 pr-3 shrink-0 select-none text-right text-muted-soft"
                    >
                      {lineIdx + 1}
                    </span>
                    <span className="whitespace-pre text-ink">
                      {line.length === 0 ? ' ' : line}
                    </span>
                  </div>
                ))}
          </div>
        )}
      </div>
    </section>
  );
});
