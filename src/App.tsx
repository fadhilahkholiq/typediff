import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TypeOutputPaneHandle } from './components/codegen/TypeOutputPane';
import { CommandPalette } from './components/command/CommandPalette';
import { ShortcutCheatSheet } from './components/command/ShortcutCheatSheet';
import type { VirtualDiffTreeHandle } from './components/diff/VirtualDiffTree';
import type { PayloadEditorHandle } from './components/editor/PayloadEditor';
import { shareWorkspaceLink } from './components/layout/shareWorkspaceLink';
import { SplitWorkspace } from './components/layout/SplitWorkspace';
import { StatusBar } from './components/layout/StatusBar';
import { TopBar } from './components/layout/TopBar';
import { useEngineWorker } from './hooks/useEngineWorker';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useWorkspaceStore } from './store/useWorkspaceStore';

export function App() {
  const hydratedRef = useRef(false);
  if (!hydratedRef.current) {
    hydratedRef.current = true;
    if (typeof window !== 'undefined' && window.location.hash) {
      useWorkspaceStore.getState().hydrateFromHash(window.location.hash);
    }
  }

  useEngineWorker();

  const shareNotice = useWorkspaceStore((s) => s.shareNotice);
  const setShareNotice = useWorkspaceStore((s) => s.setShareNotice);
  const setFocusedPane = useWorkspaceStore((s) => s.setFocusedPane);

  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const leftEditorRef = useRef<PayloadEditorHandle>(null);
  const rightEditorRef = useRef<PayloadEditorHandle>(null);
  const diffTreeRef = useRef<VirtualDiffTreeHandle>(null);
  const outputPaneRef = useRef<TypeOutputPaneHandle>(null);

  const focusPane = useCallback(
    (pane: 'left' | 'right' | 'diff' | 'output') => {
      setFocusedPane(pane);
      switch (pane) {
        case 'left':
          leftEditorRef.current?.focus();
          break;
        case 'right':
          rightEditorRef.current?.focus();
          break;
        case 'diff':
          diffTreeRef.current?.focus();
          break;
        case 'output':
          outputPaneRef.current?.focus();
          break;
      }
    },
    [setFocusedPane],
  );

  const formatActiveEditors = useCallback(() => {
    const focused = useWorkspaceStore.getState().focusedPane;
    if (focused === 'left') {
      leftEditorRef.current?.format();
      return;
    }
    if (focused === 'right') {
      rightEditorRef.current?.format();
      return;
    }
    leftEditorRef.current?.format();
    rightEditorRef.current?.format();
  }, []);

  const formatBothEditors = useCallback(() => {
    leftEditorRef.current?.format();
    rightEditorRef.current?.format();
  }, []);

  const shortcutHandlers = useMemo(
    () => ({
      isModalOpen: commandPaletteOpen || shortcutsOpen,
      onToggleCommandPalette: () => {
        setShortcutsOpen(false);
        setCommandPaletteOpen((prev) => !prev);
      },
      onOpenShortcutSheet: () => {
        setCommandPaletteOpen(false);
        setShortcutsOpen(true);
      },
      onCloseModals: () => {
        setCommandPaletteOpen(false);
        setShortcutsOpen(false);
      },
      onFormatEditors: formatActiveEditors,
      onSwapPayloads: () => useWorkspaceStore.getState().swapPayloads(),
      onFocusPane: focusPane,
      onJumpNextDiff: () => useWorkspaceStore.getState().jumpNextDiff(),
      onJumpPrevDiff: () => useWorkspaceStore.getState().jumpPrevDiff(),
      onCopyOutput: () => {
        void outputPaneRef.current?.copyOutput();
      },
      onToggleOutputTarget: () => {
        const current = useWorkspaceStore.getState().codegenOptions.target;
        useWorkspaceStore.getState().setCodegenOptions({
          target: current === 'typescript' ? 'zod' : 'typescript',
        });
      },
      onToggleHideUnchanged: () => {
        const current =
          useWorkspaceStore.getState().diffOptions.hideUnchanged;
        useWorkspaceStore.getState().setDiffOptions({
          hideUnchanged: !current,
        });
      },
    }),
    [commandPaletteOpen, shortcutsOpen, formatActiveEditors, focusPane],
  );

  useKeyboardShortcuts(shortcutHandlers);

  useEffect(() => {
    if (!shareNotice || shareNotice.kind !== 'success') return;
    const timer = setTimeout(() => {
      setShareNotice(null);
    }, 3500);
    return () => clearTimeout(timer);
  }, [shareNotice, setShareNotice]);

  return (
    <div className="h-dvh w-full overflow-hidden bg-canvas text-body flex flex-col">
      <TopBar
        onOpenCommandPalette={() => {
          setShortcutsOpen(false);
          setCommandPaletteOpen(true);
        }}
        onOpenShortcuts={() => {
          setCommandPaletteOpen(false);
          setShortcutsOpen(true);
        }}
      />

      {shareNotice && (
        <div
          role="status"
          className={`shrink-0 border-b px-4 lg:px-6 py-2 flex items-center justify-between gap-4 text-xs ${
            shareNotice.kind === 'success'
              ? 'border-semantic-success/40 bg-surface-card text-semantic-success'
              : 'border-semantic-error/40 bg-surface-card text-semantic-error'
          }`}
        >
          <span>{shareNotice.message}</span>
          <button
            type="button"
            onClick={() => setShareNotice(null)}
            aria-label="Dismiss notification"
            className="text-muted hover:text-ink font-mono text-xs cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      <SplitWorkspace
        leftEditorRef={leftEditorRef}
        rightEditorRef={rightEditorRef}
        diffTreeRef={diffTreeRef}
        outputPaneRef={outputPaneRef}
      />
      <StatusBar />

      <CommandPalette
        open={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
        onFormatActive={formatActiveEditors}
        onFormatBoth={formatBothEditors}
        onFocusPane={focusPane}
        onCopyOutput={() => {
          void outputPaneRef.current?.copyOutput();
        }}
        onShareLink={() => {
          void shareWorkspaceLink();
        }}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      <ShortcutCheatSheet
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
    </div>
  );
}

export default App;
