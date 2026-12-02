import { memo } from 'react';
import type { DiffStatus, DiffTreeNode } from '../../core/diff';

export interface DiffRowProps {
  node: DiffTreeNode;
  virtualStart: number;
  rowHeight: number;
  isCollapsed: boolean;
  isSelected: boolean;
  isActiveJump: boolean;
  onSelect: () => void;
  onToggleCollapse: (id: string) => void;
}

const STATUS_STYLE: Record<
  DiffStatus,
  { symbol: string; badgeClass: string; keyClass: string; rowAccent: string }
> = {
  added: {
    symbol: '+',
    badgeClass: 'text-semantic-success border-semantic-success/40 bg-semantic-success/10',
    keyClass: 'text-semantic-success',
    rowAccent: 'border-l-2 border-l-semantic-success',
  },
  removed: {
    symbol: '-',
    badgeClass: 'text-semantic-error border-semantic-error/40 bg-semantic-error/10',
    keyClass: 'text-semantic-error',
    rowAccent: 'border-l-2 border-l-semantic-error',
  },
  modified: {
    symbol: '~',
    badgeClass: 'text-accent-cyan border-accent-cyan/40 bg-accent-cyan/10',
    keyClass: 'text-ink',
    rowAccent: 'border-l-2 border-l-accent-cyan',
  },
  type_changed: {
    symbol: '!',
    badgeClass: 'text-accent-violet border-accent-violet/40 bg-accent-violet/15',
    keyClass: 'text-accent-violet',
    rowAccent: 'border-l-2 border-l-accent-violet',
  },
  unchanged: {
    symbol: '=',
    badgeClass: 'text-muted-soft border-hairline bg-transparent',
    keyClass: 'text-body',
    rowAccent: 'border-l-2 border-l-transparent',
  },
};

export const DiffRow = memo(function DiffRow({
  node,
  virtualStart,
  rowHeight,
  isCollapsed,
  isSelected,
  isActiveJump,
  onSelect,
  onToggleCollapse,
}: DiffRowProps) {
  const style = STATUS_STYLE[node.status];
  const indentPx = 8 + node.depth * 16;

  return (
    <div
      role="treeitem"
      aria-expanded={node.isExpandable ? !isCollapsed : undefined}
      aria-selected={isSelected}
      onClick={onSelect}
      style={{
        height: `${rowHeight}px`,
        transform: `translateY(${virtualStart}px)`,
        paddingLeft: `${indentPx}px`,
      }}
      className={`absolute top-0 left-0 w-full pr-3 flex items-center gap-2 font-mono text-[13px] leading-[1.5] border-b border-hairline-soft select-none cursor-pointer transition-colors ${style.rowAccent} ${
        isActiveJump
          ? 'bg-primary/25 ring-1 ring-inset ring-primary-glow'
          : isSelected
            ? 'bg-surface-card-elevated'
            : 'hover:bg-surface-card'
      }`}
    >
      {node.isExpandable ? (
        <button
          type="button"
          tabIndex={-1}
          aria-label={isCollapsed ? 'Expand branch' : 'Collapse branch'}
          onClick={(e) => {
            e.stopPropagation();
            onToggleCollapse(node.id);
          }}
          className="w-4 h-4 shrink-0 inline-flex items-center justify-center rounded text-muted hover:text-ink hover:bg-surface-strong cursor-pointer"
        >
          <span
            className={`inline-block text-[10px] transition-transform ${
              isCollapsed ? '' : 'rotate-90'
            }`}
          >
            ▶
          </span>
        </button>
      ) : (
        <span className="w-4 h-4 shrink-0" aria-hidden="true" />
      )}

      <span
        className={`w-4 h-4 shrink-0 inline-flex items-center justify-center rounded border text-[10px] font-semibold ${style.badgeClass}`}
      >
        {style.symbol}
      </span>

      <span className={`shrink-0 font-medium ${style.keyClass}`}>
        {node.key}
      </span>

      <span className="text-muted-soft shrink-0">:</span>

      <div className="flex-1 min-w-0 flex items-center gap-1.5 truncate text-[12px]">
        {node.status === 'added' && (
          <span className="truncate text-semantic-success">
            {node.rightValuePreview ?? ''}
          </span>
        )}

        {node.status === 'removed' && (
          <span className="truncate text-semantic-error line-through">
            {node.leftValuePreview ?? ''}
          </span>
        )}

        {node.status === 'modified' && (
          <>
            {node.isExpandable ? (
              <span className="truncate text-muted">
                {node.rightValuePreview ?? node.leftValuePreview ?? ''}
              </span>
            ) : (
              <>
                <span className="truncate text-semantic-error/90">
                  {node.leftValuePreview ?? ''}
                </span>
                <span className="shrink-0 text-muted-soft">→</span>
                <span className="truncate text-semantic-success">
                  {node.rightValuePreview ?? ''}
                </span>
              </>
            )}
          </>
        )}

        {node.status === 'type_changed' && (
          <>
            <span className="truncate text-semantic-error/90">
              {node.leftValuePreview ?? ''}{' '}
              <span className="text-muted">({node.leftType})</span>
            </span>
            <span className="shrink-0 text-accent-violet">→</span>
            <span className="truncate text-semantic-success">
              {node.rightValuePreview ?? ''}{' '}
              <span className="text-muted">({node.rightType})</span>
            </span>
          </>
        )}

        {node.status === 'unchanged' && (
          <span className="truncate text-muted">
            {node.rightValuePreview ?? node.leftValuePreview ?? ''}
          </span>
        )}
      </div>
    </div>
  );
});
