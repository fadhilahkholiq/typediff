import { useState, type RefObject } from 'react';
import { useWorkspaceStore, type FocusedPane } from '../../store/useWorkspaceStore';
import {
  TypeOutputPane,
  type TypeOutputPaneHandle,
} from '../codegen/TypeOutputPane';
import {
  VirtualDiffTree,
  type VirtualDiffTreeHandle,
} from '../diff/VirtualDiffTree';
import {
  PayloadEditor,
  type PayloadEditorHandle,
} from '../editor/PayloadEditor';

export interface SplitWorkspaceProps {
  leftEditorRef: RefObject<PayloadEditorHandle>;
  rightEditorRef: RefObject<PayloadEditorHandle>;
  diffTreeRef: RefObject<VirtualDiffTreeHandle>;
  outputPaneRef: RefObject<TypeOutputPaneHandle>;
}

export function SplitWorkspace({
  leftEditorRef,
  rightEditorRef,
  diffTreeRef,
  outputPaneRef,
}: SplitWorkspaceProps) {
  const leftText = useWorkspaceStore((s) => s.leftText);
  const rightText = useWorkspaceStore((s) => s.rightText);
  const leftFormat = useWorkspaceStore((s) => s.leftFormat);
  const rightFormat = useWorkspaceStore((s) => s.rightFormat);
  const detectedLeftFormat = useWorkspaceStore((s) => s.detectedLeftFormat);
  const detectedRightFormat = useWorkspaceStore((s) => s.detectedRightFormat);
  const leftDiagnostics = useWorkspaceStore((s) => s.leftDiagnostics);
  const rightDiagnostics = useWorkspaceStore((s) => s.rightDiagnostics);
  const focusedPane = useWorkspaceStore((s) => s.focusedPane);
  const diffResult = useWorkspaceStore((s) => s.diffResult);
  const codegenOptions = useWorkspaceStore((s) => s.codegenOptions);
  const workerError = useWorkspaceStore((s) => s.workerError);

  const setLeftText = useWorkspaceStore((s) => s.setLeftText);
  const setRightText = useWorkspaceStore((s) => s.setRightText);
  const setLeftFormat = useWorkspaceStore((s) => s.setLeftFormat);
  const setRightFormat = useWorkspaceStore((s) => s.setRightFormat);
  const setFocusedPane = useWorkspaceStore((s) => s.setFocusedPane);

  const [mobileStackMode, setMobileStackMode] = useState(false);

  const totalDiffs = diffResult?.stats.totalDiffs ?? 0;
  const totalErrors = leftDiagnostics.length + rightDiagnostics.length;

  const mobileTabs: Array<{
    id: FocusedPane;
    label: string;
    badge?: string;
    hasError?: boolean;
  }> = [
    {
      id: 'left',
      label: 'A',
      hasError: leftDiagnostics.length > 0,
    },
    {
      id: 'right',
      label: 'B',
      hasError: rightDiagnostics.length > 0,
    },
    {
      id: 'diff',
      label: 'Diff',
      badge: totalErrors > 0 ? '!' : String(totalDiffs),
    },
    {
      id: 'output',
      label: codegenOptions.target === 'typescript' ? 'TS' : 'Zod',
    },
  ];

  const paneVisibilityClass = (pane: FocusedPane): string => {
    if (mobileStackMode) {
      return 'min-h-[360px] h-[420px] lg:min-h-0 lg:h-auto';
    }
    return focusedPane === pane ? 'flex h-full min-h-0' : 'hidden lg:flex';
  };

  return (
    <main className="relative flex-1 min-h-0 flex flex-col overflow-hidden bg-canvas">
      {/* Mobile / Tablet (< lg) pane switcher bar */}
      <div
        role="tablist"
        aria-label="Workspace Panes"
        className="lg:hidden shrink-0 border-b border-hairline bg-surface-card px-2.5 py-2 flex items-center justify-between gap-1.5"
      >
        <div className="flex items-center gap-1 flex-1 min-w-0">
          {mobileTabs.map((tab) => {
            const isActive = !mobileStackMode && focusedPane === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setMobileStackMode(false);
                  setFocusedPane(tab.id);
                }}
                className={`h-8 flex-1 min-w-0 rounded-md px-2 text-[12px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-primary text-on-primary'
                    : 'bg-canvas-deep text-body border border-hairline hover:text-ink'
                }`}
              >
                <span className="truncate">{tab.label}</span>
                {tab.hasError && (
                  <span className="w-1.5 h-1.5 rounded-full bg-semantic-error shrink-0" />
                )}
                {tab.badge && (
                  <span
                    className={`rounded px-1 font-mono text-[10px] ${
                      isActive
                        ? 'bg-white/15 text-on-primary'
                        : 'bg-surface-card-elevated text-muted'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setMobileStackMode((prev) => !prev)}
          aria-pressed={mobileStackMode}
          title="Stack all panes vertically"
          className={`h-8 shrink-0 rounded-md px-2.5 text-[11px] font-medium border transition-colors cursor-pointer ${
            mobileStackMode
              ? 'bg-surface-card-elevated border-primary-glow text-ink'
              : 'bg-canvas-deep border-hairline text-muted hover:text-ink'
          }`}
        >
          Stack
        </button>
      </div>

      {/* Workspace container */}
      <div
        className={`relative flex-1 min-h-0 p-2.5 sm:p-3 lg:p-4 ${
          mobileStackMode
            ? 'overflow-y-auto lg:overflow-hidden'
            : 'overflow-hidden'
        }`}
      >
        {/* Subtle central electric-blue spotlight glow matching DESIGN.md 4-pane grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <div className="w-[560px] h-[360px] rounded-full bg-primary/15 blur-[120px]" />
        </div>

        {workerError && (
          <div className="relative z-10 mb-3 rounded-lg border border-semantic-error/50 bg-surface-card px-4 py-2 font-mono text-xs text-semantic-error">
            Worker Error: {workerError}
          </div>
        )}

        <div
          className={`relative z-10 min-h-0 grid grid-cols-1 lg:grid-cols-2 lg:grid-rows-2 gap-3 ${
            mobileStackMode ? 'lg:h-full' : 'h-full'
          }`}
        >
          <div className={`min-w-0 min-h-0 flex flex-col ${paneVisibilityClass('left')}`}>
            <PayloadEditor
              ref={leftEditorRef}
              title="Payload A (Left)"
              compactTitle="Payload A"
              paneBadge="1"
              value={leftText}
              formatHint={leftFormat}
              detectedFormat={detectedLeftFormat}
              diagnostics={leftDiagnostics}
              isFocused={focusedPane === 'left'}
              onChange={setLeftText}
              onFormatChange={setLeftFormat}
              onFocusPane={() => setFocusedPane('left')}
            />
          </div>

          <div className={`min-w-0 min-h-0 flex flex-col ${paneVisibilityClass('right')}`}>
            <PayloadEditor
              ref={rightEditorRef}
              title="Payload B (Right)"
              compactTitle="Payload B"
              paneBadge="2"
              value={rightText}
              formatHint={rightFormat}
              detectedFormat={detectedRightFormat}
              diagnostics={rightDiagnostics}
              isFocused={focusedPane === 'right'}
              onChange={setRightText}
              onFormatChange={setRightFormat}
              onFocusPane={() => setFocusedPane('right')}
            />
          </div>

          <div className={`min-w-0 min-h-0 flex flex-col ${paneVisibilityClass('diff')}`}>
            <VirtualDiffTree
              ref={diffTreeRef}
              isFocused={focusedPane === 'diff'}
              onFocusPane={() => setFocusedPane('diff')}
            />
          </div>

          <div className={`min-w-0 min-h-0 flex flex-col ${paneVisibilityClass('output')}`}>
            <TypeOutputPane
              ref={outputPaneRef}
              isFocused={focusedPane === 'output'}
              onFocusPane={() => setFocusedPane('output')}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
