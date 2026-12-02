import { Command } from 'cmdk';
import { WORKSPACE_PRESETS } from '../../store/presets';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onFormatActive: () => void;
  onFormatBoth: () => void;
  onFocusPane: (pane: 'left' | 'right' | 'diff' | 'output') => void;
  onCopyOutput: () => void;
  onShareLink: () => void;
  onOpenShortcuts: () => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  onFormatActive,
  onFormatBoth,
  onFocusPane,
  onCopyOutput,
  onShareLink,
  onOpenShortcuts,
}: CommandPaletteProps) {
  const diffOptions = useWorkspaceStore((s) => s.diffOptions);
  const codegenOptions = useWorkspaceStore((s) => s.codegenOptions);
  const setDiffOptions = useWorkspaceStore((s) => s.setDiffOptions);
  const setCodegenOptions = useWorkspaceStore((s) => s.setCodegenOptions);
  const swapPayloads = useWorkspaceStore((s) => s.swapPayloads);
  const expandAll = useWorkspaceStore((s) => s.expandAll);
  const collapseAll = useWorkspaceStore((s) => s.collapseAll);
  const jumpNextDiff = useWorkspaceStore((s) => s.jumpNextDiff);
  const jumpPrevDiff = useWorkspaceStore((s) => s.jumpPrevDiff);
  const loadPreset = useWorkspaceStore((s) => s.loadPreset);

  const runAndClose = (action: () => void) => {
    action();
    onOpenChange(false);
  };

  return (
    <Command.Dialog
      open={open}
      onOpenChange={onOpenChange}
      label="TypeDiff Command Palette"
      overlayClassName="fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px]"
      contentClassName="fixed top-[6vh] sm:top-[14vh] left-1/2 -translate-x-1/2 z-50 w-full max-w-[580px] px-3 sm:px-4 outline-none"
    >
      <div className="w-full rounded-xl border border-hairline-strong bg-surface-card shadow-[0_24px_80px_rgba(0,0,0,0.8),0_0_40px_rgba(0,7,205,0.25)] overflow-hidden">
        <div className="border-b border-hairline px-3 sm:px-4 py-3 flex items-center gap-2">
          <span className="font-mono text-xs text-accent-cyan">&gt;</span>
          <Command.Input
            autoFocus
            placeholder="Type a command or search workspace actions..."
            className="w-full bg-transparent text-[14px] text-ink placeholder:text-muted outline-none"
          />
          <kbd className="rounded border border-hairline-strong bg-canvas-deep px-1.5 py-0.5 font-mono text-[10px] text-muted">
            ESC
          </kbd>
        </div>

        <Command.List className="max-h-[58dvh] sm:max-h-[380px] overflow-y-auto p-2 space-y-2">
          <Command.Empty className="py-8 text-center text-xs text-muted">
            No matching workspace commands found.
          </Command.Empty>

          <Command.Group
            heading="Workspace & Editors"
            className="px-2 py-1 text-[11px] font-medium uppercase tracking-[0.88px] text-muted"
          >
            <PaletteItem
              shortcut="Cmd/Ctrl+Shift+F"
              onSelect={() => runAndClose(onFormatActive)}
            >
              Format Active Editor
            </PaletteItem>
            <PaletteItem onSelect={() => runAndClose(onFormatBoth)}>
              Format Both Editors (Left &amp; Right)
            </PaletteItem>
            <PaletteItem
              shortcut="Cmd/Ctrl+Shift+S"
              onSelect={() => runAndClose(swapPayloads)}
            >
              Swap Left and Right Payloads
            </PaletteItem>
            <PaletteItem
              shortcut="Cmd/Ctrl+1"
              onSelect={() => runAndClose(() => onFocusPane('left'))}
            >
              Focus Left Editor (Payload A)
            </PaletteItem>
            <PaletteItem
              shortcut="Cmd/Ctrl+2"
              onSelect={() => runAndClose(() => onFocusPane('right'))}
            >
              Focus Right Editor (Payload B)
            </PaletteItem>
            <PaletteItem
              shortcut="Cmd/Ctrl+3"
              onSelect={() => runAndClose(() => onFocusPane('diff'))}
            >
              Focus Diff Tree
            </PaletteItem>
            <PaletteItem
              shortcut="Cmd/Ctrl+4"
              onSelect={() => runAndClose(() => onFocusPane('output'))}
            >
              Focus Type Output Pane
            </PaletteItem>
          </Command.Group>

          <Command.Group
            heading="Diff Tree & Options"
            className="px-2 py-1 text-[11px] font-medium uppercase tracking-[0.88px] text-muted"
          >
            <PaletteItem
              shortcut="Alt+]"
              onSelect={() => runAndClose(jumpNextDiff)}
            >
              Jump to Next Diff Node
            </PaletteItem>
            <PaletteItem
              shortcut="Alt+["
              onSelect={() => runAndClose(jumpPrevDiff)}
            >
              Jump to Previous Diff Node
            </PaletteItem>
            <PaletteItem onSelect={() => runAndClose(expandAll)}>
              Expand All Diff Tree Nodes
            </PaletteItem>
            <PaletteItem onSelect={() => runAndClose(collapseAll)}>
              Collapse All Diff Tree Nodes
            </PaletteItem>
            <PaletteItem
              shortcut="Cmd/Ctrl+Shift+U"
              onSelect={() =>
                runAndClose(() =>
                  setDiffOptions({ hideUnchanged: !diffOptions.hideUnchanged }),
                )
              }
            >
              {diffOptions.hideUnchanged
                ? 'Show Unchanged Nodes'
                : 'Hide Unchanged Nodes (Changes Only)'}
            </PaletteItem>
            <PaletteItem
              onSelect={() =>
                runAndClose(() =>
                  setDiffOptions({
                    ignoreKeyOrder: !diffOptions.ignoreKeyOrder,
                  }),
                )
              }
            >
              {diffOptions.ignoreKeyOrder
                ? 'Disable Ignore Key Order'
                : 'Enable Ignore Key Order'}
            </PaletteItem>
            <PaletteItem
              onSelect={() =>
                runAndClose(() =>
                  setDiffOptions({
                    ignoreArrayOrder: !diffOptions.ignoreArrayOrder,
                  }),
                )
              }
            >
              {diffOptions.ignoreArrayOrder
                ? 'Disable Ignore Array Order'
                : 'Enable Ignore Array Order'}
            </PaletteItem>
          </Command.Group>

          <Command.Group
            heading="Codegen & Sharing"
            className="px-2 py-1 text-[11px] font-medium uppercase tracking-[0.88px] text-muted"
          >
            <PaletteItem
              shortcut="Cmd/Ctrl+Shift+T"
              onSelect={() =>
                runAndClose(() =>
                  setCodegenOptions({
                    target:
                      codegenOptions.target === 'typescript'
                        ? 'zod'
                        : 'typescript',
                  }),
                )
              }
            >
              Switch Output Target (Current:{' '}
              {codegenOptions.target === 'typescript' ? 'TypeScript' : 'Zod'})
            </PaletteItem>
            <PaletteItem
              onSelect={() =>
                runAndClose(() => setCodegenOptions({ source: 'merged' }))
              }
            >
              Inference Source: Merged (Diff-Aware A + B)
            </PaletteItem>
            <PaletteItem
              onSelect={() =>
                runAndClose(() => setCodegenOptions({ source: 'left' }))
              }
            >
              Inference Source: Left Only (Payload A)
            </PaletteItem>
            <PaletteItem
              onSelect={() =>
                runAndClose(() => setCodegenOptions({ source: 'right' }))
              }
            >
              Inference Source: Right Only (Payload B)
            </PaletteItem>
            <PaletteItem
              onSelect={() =>
                runAndClose(() =>
                  setCodegenOptions({
                    tsStyle:
                      codegenOptions.tsStyle === 'interface'
                        ? 'type'
                        : 'interface',
                  }),
                )
              }
            >
              Toggle TypeScript Style (interface / type)
            </PaletteItem>
            <PaletteItem
              onSelect={() =>
                runAndClose(() =>
                  setCodegenOptions({ zodStrict: !codegenOptions.zodStrict }),
                )
              }
            >
              {codegenOptions.zodStrict
                ? 'Disable Zod .strict()'
                : 'Enable Zod .strict()'}
            </PaletteItem>
            <PaletteItem
              onSelect={() =>
                runAndClose(() =>
                  setCodegenOptions({
                    zodInferExport: !codegenOptions.zodInferExport,
                  }),
                )
              }
            >
              {codegenOptions.zodInferExport
                ? 'Disable Zod z.infer Export'
                : 'Enable Zod z.infer Export'}
            </PaletteItem>
            <PaletteItem
              onSelect={() =>
                runAndClose(() =>
                  setCodegenOptions({
                    inlineNested: !codegenOptions.inlineNested,
                  }),
                )
              }
            >
              Toggle Output Structure (Flat Named / Inline)
            </PaletteItem>
            <PaletteItem
              shortcut="Cmd/Ctrl+Shift+C"
              onSelect={() => runAndClose(onCopyOutput)}
            >
              Copy Generated TypeScript / Zod Output
            </PaletteItem>
            <PaletteItem onSelect={() => runAndClose(onShareLink)}>
              Copy Shareable URL Hash Link
            </PaletteItem>
          </Command.Group>

          <Command.Group
            heading="Sample Presets"
            className="px-2 py-1 text-[11px] font-medium uppercase tracking-[0.88px] text-muted"
          >
            {WORKSPACE_PRESETS.map((preset) => (
              <PaletteItem
                key={preset.id}
                onSelect={() => runAndClose(() => loadPreset(preset.id))}
              >
                Load Preset: {preset.label}
              </PaletteItem>
            ))}
          </Command.Group>

          <Command.Group
            heading="Help"
            className="px-2 py-1 text-[11px] font-medium uppercase tracking-[0.88px] text-muted"
          >
            <PaletteItem
              shortcut="?"
              onSelect={() => runAndClose(onOpenShortcuts)}
            >
              Open Keyboard Shortcuts Cheat Sheet
            </PaletteItem>
          </Command.Group>
        </Command.List>
      </div>
    </Command.Dialog>
  );
}

function PaletteItem({
  children,
  shortcut,
  onSelect,
}: {
  children: React.ReactNode;
  shortcut?: string;
  onSelect: () => void;
}) {
  return (
    <Command.Item
      onSelect={onSelect}
      className="flex items-center justify-between gap-3 rounded-md px-3 py-2 text-[13px] font-normal text-body-strong cursor-pointer aria-selected:bg-primary aria-selected:text-on-primary transition-colors"
    >
      <span className="truncate">{children}</span>
      {shortcut && (
        <kbd className="shrink-0 rounded border border-hairline-strong bg-canvas-deep px-1.5 py-0.5 font-mono text-[10px] text-muted">
          {shortcut}
        </kbd>
      )}
    </Command.Item>
  );
}
