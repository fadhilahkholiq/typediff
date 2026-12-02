import { WORKSPACE_PRESETS } from '../../store/presets';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { shareWorkspaceLink } from './shareWorkspaceLink';

export interface TopBarProps {
  onOpenCommandPalette: () => void;
  onOpenShortcuts: () => void;
}

export function TopBar({
  onOpenCommandPalette,
  onOpenShortcuts,
}: TopBarProps) {
  const activePresetId = useWorkspaceStore((s) => s.activePresetId);
  const isComputing = useWorkspaceStore((s) => s.isComputing);

  const loadPreset = useWorkspaceStore((s) => s.loadPreset);
  const swapPayloads = useWorkspaceStore((s) => s.swapPayloads);

  return (
    <header className="shrink-0 border-b border-hairline bg-canvas px-3 py-2 lg:h-16 lg:py-0 lg:px-6 flex flex-wrap items-center justify-between gap-2 lg:gap-4">
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          aria-hidden="true"
          className="w-8 h-8 lg:w-9 lg:h-9 shrink-0 rounded-md bg-primary flex items-center justify-center shadow-[0_0_20px_rgba(26,38,255,0.45)] border border-primary-glow/60"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            className="text-on-primary"
          >
            <path
              d="M4 6h7v12H4V6zm9 0h7v5h-7V6zm0 7h7v5h-7v-5z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <div className="flex items-baseline gap-2 min-w-0">
          <h1 className="text-[16px] lg:text-[18px] font-semibold leading-[1.4] tracking-tight text-ink">
            TypeDiff
          </h1>
          <span className="hidden sm:inline-flex items-center rounded-full bg-surface-card-elevated px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.88px] text-muted border border-hairline">
            JSON · YAML · TS/Zod
          </span>
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end">
        <div className="hidden md:flex items-center gap-2">
          <label htmlFor="preset-select" className="text-[12px] text-muted">
            Preset
          </label>
          <select
            id="preset-select"
            aria-label="Sample Preset"
            value={activePresetId ?? ''}
            onChange={(e) => {
              if (e.target.value) {
                loadPreset(e.target.value);
              }
            }}
            className="h-9 rounded-md border border-hairline-strong bg-surface-card px-3 text-[13px] text-ink outline-none focus:border-primary-glow cursor-pointer"
          >
            <option value="" disabled>
              Custom payload
            </option>
            {WORKSPACE_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={swapPayloads}
          title="Swap Left and Right payloads (Cmd/Ctrl+Shift+S)"
          className="h-8 lg:h-9 rounded-md bg-surface-card-elevated border border-hairline-strong px-2.5 lg:px-3 text-[12px] lg:text-[13px] font-medium text-ink hover:bg-surface-strong transition-colors cursor-pointer"
        >
          <span className="sm:hidden">⇄ Swap</span>
          <span className="hidden sm:inline">Swap A ⇄ B</span>
        </button>

        <button
          type="button"
          onClick={() => {
            void shareWorkspaceLink();
          }}
          title="Compress workspace into URL hash and copy link"
          className="h-8 lg:h-9 rounded-md bg-primary hover:bg-primary-active px-2.5 lg:px-3 text-[12px] lg:text-[13px] font-medium text-on-primary transition-colors cursor-pointer"
        >
          <span className="sm:hidden">Share</span>
          <span className="hidden sm:inline">Share Link</span>
        </button>

        <button
          type="button"
          onClick={onOpenCommandPalette}
          title="Open Command Palette (Cmd/Ctrl+K)"
          className="inline-flex items-center gap-1.5 h-8 lg:h-9 rounded-md border border-hairline-strong bg-surface-card px-2.5 text-[12px] text-body hover:text-ink hover:bg-surface-card-elevated transition-colors cursor-pointer"
        >
          <span className="hidden sm:inline">Commands</span>
          <kbd className="rounded bg-canvas-deep border border-hairline px-1.5 py-0.5 font-mono text-[10px] text-muted">
            ⌘K
          </kbd>
        </button>

        <button
          type="button"
          onClick={onOpenShortcuts}
          aria-label="Keyboard Shortcuts"
          title="Keyboard Shortcuts (?)"
          className="hidden sm:inline-flex h-8 lg:h-9 w-8 lg:w-9 items-center justify-center rounded-md border border-hairline-strong bg-surface-card font-mono text-[13px] text-body hover:text-ink hover:bg-surface-card-elevated transition-colors cursor-pointer"
        >
          ?
        </button>

        <div
          className="hidden xl:inline-flex items-center gap-1.5 h-8 rounded-full border border-hairline bg-surface-card px-3 text-[11px] font-medium text-semantic-success"
          title="All parsing, diffing, and type generation run strictly inside a local Web Worker"
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isComputing ? 'bg-accent-cyan animate-pulse' : 'bg-semantic-success'
            }`}
          />
          <span>Local-Only · Zero Egress</span>
        </div>
      </div>

      {/* Compact full-width preset row on mobile/tablet (< md) */}
      <div className="w-full flex md:hidden items-center gap-2">
        <label htmlFor="preset-select-mobile" className="text-[11px] text-muted shrink-0">
          Preset
        </label>
        <select
          id="preset-select-mobile"
          aria-label="Sample Preset Mobile"
          value={activePresetId ?? ''}
          onChange={(e) => {
            if (e.target.value) {
              loadPreset(e.target.value);
            }
          }}
          className="h-8 flex-1 min-w-0 rounded-md border border-hairline-strong bg-surface-card px-2.5 text-[12px] text-ink outline-none focus:border-primary-glow cursor-pointer"
        >
          <option value="" disabled>
            Custom payload
          </option>
          {WORKSPACE_PRESETS.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.label}
            </option>
          ))}
        </select>
      </div>
    </header>
  );
}
