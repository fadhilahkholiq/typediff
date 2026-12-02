import { SHORTCUT_DEFINITIONS } from '../../hooks/useKeyboardShortcuts';

export interface ShortcutCheatSheetProps {
  open: boolean;
  onClose: () => void;
}

const SCOPES = [
  'Global',
  'Editors',
  'Diff Tree',
  'Output & Sharing',
] as const;

export function ShortcutCheatSheet({ open, onClose }: ShortcutCheatSheetProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard Shortcuts Reference"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-[640px] rounded-xl border border-hairline-strong bg-surface-card shadow-[0_24px_80px_rgba(0,0,0,0.85),0_0_40px_rgba(0,7,205,0.25)] overflow-hidden">
        <div className="border-b border-hairline px-5 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-[16px] font-semibold text-ink">
              Keyboard Shortcuts
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Unmodified keys like <kbd className="font-mono text-ink">?</kbd>{' '}
              and <kbd className="font-mono text-ink">j/k</kbd> stay scoped
              outside text editors.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts dialog"
            className="h-8 rounded-md border border-hairline-strong bg-canvas-deep px-2.5 font-mono text-xs text-body hover:text-ink cursor-pointer"
          >
            ESC
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5 max-h-[70vh] overflow-y-auto">
          {SCOPES.map((scope) => {
            const items = SHORTCUT_DEFINITIONS.filter(
              (item) => item.scope === scope,
            );
            return (
              <div key={scope} className="space-y-2">
                <h3 className="text-[11px] font-medium uppercase tracking-[0.88px] text-accent-cyan">
                  {scope}
                </h3>
                <div className="rounded-lg border border-hairline bg-canvas-deep divide-y divide-hairline-soft">
                  {items.map((item) => (
                    <div
                      key={item.keys}
                      className="px-3 py-2 flex items-center justify-between gap-3"
                    >
                      <span className="text-xs text-body">{item.label}</span>
                      <kbd className="shrink-0 rounded border border-hairline-strong bg-surface-card px-2 py-0.5 font-mono text-[11px] text-ink">
                        {item.keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
