import { useWorkspaceStore } from '../../store/useWorkspaceStore';

export function DiffSummaryBar() {
  const diffResult = useWorkspaceStore((s) => s.diffResult);
  const diffOptions = useWorkspaceStore((s) => s.diffOptions);
  const activeDiffCursor = useWorkspaceStore((s) => s.activeDiffCursor);
  const setDiffOptions = useWorkspaceStore((s) => s.setDiffOptions);
  const jumpPrevDiff = useWorkspaceStore((s) => s.jumpPrevDiff);
  const jumpNextDiff = useWorkspaceStore((s) => s.jumpNextDiff);
  const expandAll = useWorkspaceStore((s) => s.expandAll);
  const collapseAll = useWorkspaceStore((s) => s.collapseAll);

  const stats = diffResult?.stats;
  const totalJumps = diffResult?.diffIndices.length ?? 0;

  return (
    <div className="shrink-0 border-b border-hairline bg-surface-card px-3 py-2 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <h2 className="text-[13px] font-medium text-ink">Diff Tree</h2>
        {stats ? (
          <div className="flex items-center gap-1.5 font-mono text-[11px]">
            <span
              className="rounded bg-canvas-deep px-1.5 py-0.5 text-semantic-success border border-hairline"
              title="Added nodes"
            >
              +{stats.added}
            </span>
            <span
              className="rounded bg-canvas-deep px-1.5 py-0.5 text-semantic-error border border-hairline"
              title="Removed nodes"
            >
              -{stats.removed}
            </span>
            <span
              className="rounded bg-canvas-deep px-1.5 py-0.5 text-accent-cyan border border-hairline"
              title="Modified nodes"
            >
              ~{stats.modified}
            </span>
            <span
              className="rounded bg-canvas-deep px-1.5 py-0.5 text-accent-violet border border-hairline"
              title="Type-changed nodes"
            >
              !{stats.typeChanged}
            </span>
          </div>
        ) : (
          <span className="font-mono text-[11px] text-muted">waiting</span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <div className="inline-flex items-center rounded border border-hairline-strong bg-canvas-deep overflow-hidden">
          <button
            type="button"
            onClick={jumpPrevDiff}
            disabled={totalJumps === 0}
            title="Previous diff (Alt + [)"
            className="h-6 px-2 text-[11px] font-medium text-ink hover:bg-surface-card-elevated disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            Prev
          </button>
          <span className="px-1.5 font-mono text-[11px] text-muted border-x border-hairline">
            {totalJumps > 0 && activeDiffCursor >= 0
              ? `${activeDiffCursor + 1}/${totalJumps}`
              : `0/${totalJumps}`}
          </span>
          <button
            type="button"
            onClick={jumpNextDiff}
            disabled={totalJumps === 0}
            title="Next diff (Alt + ])"
            className="h-6 px-2 text-[11px] font-medium text-ink hover:bg-surface-card-elevated disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            Next
          </button>
        </div>

        <button
          type="button"
          onClick={expandAll}
          disabled={!diffResult}
          className="h-6 rounded bg-surface-card-elevated px-2 text-[11px] font-medium text-body hover:text-ink hover:bg-surface-strong disabled:opacity-40 cursor-pointer"
        >
          Expand
        </button>
        <button
          type="button"
          onClick={collapseAll}
          disabled={!diffResult}
          className="h-6 rounded bg-surface-card-elevated px-2 text-[11px] font-medium text-body hover:text-ink hover:bg-surface-strong disabled:opacity-40 cursor-pointer"
        >
          Collapse
        </button>

        <button
          type="button"
          onClick={() =>
            setDiffOptions({ hideUnchanged: !diffOptions.hideUnchanged })
          }
          aria-pressed={diffOptions.hideUnchanged}
          className={`h-6 rounded px-2 text-[11px] font-medium border transition-colors cursor-pointer ${
            diffOptions.hideUnchanged
              ? 'bg-primary border-primary-glow text-on-primary'
              : 'bg-canvas-deep border-hairline-strong text-body hover:text-ink'
          }`}
        >
          Changes Only
        </button>

        <button
          type="button"
          onClick={() =>
            setDiffOptions({ ignoreKeyOrder: !diffOptions.ignoreKeyOrder })
          }
          aria-pressed={diffOptions.ignoreKeyOrder}
          title="Ignore object key order differences"
          className={`h-6 rounded px-2 text-[11px] font-medium border transition-colors cursor-pointer ${
            diffOptions.ignoreKeyOrder
              ? 'bg-surface-card-elevated border-hairline-strong text-ink'
              : 'bg-canvas-deep border-hairline text-muted hover:text-ink'
          }`}
        >
          Ignore Key Order
        </button>

        <button
          type="button"
          onClick={() =>
            setDiffOptions({ ignoreArrayOrder: !diffOptions.ignoreArrayOrder })
          }
          aria-pressed={diffOptions.ignoreArrayOrder}
          title="Ignore array element order differences"
          className={`h-6 rounded px-2 text-[11px] font-medium border transition-colors cursor-pointer ${
            diffOptions.ignoreArrayOrder
              ? 'bg-primary border-primary-glow text-on-primary'
              : 'bg-canvas-deep border-hairline text-muted hover:text-ink'
          }`}
        >
          Ignore Array Order
        </button>
      </div>
    </div>
  );
}
