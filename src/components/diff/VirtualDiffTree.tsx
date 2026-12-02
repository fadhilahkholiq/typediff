import { useVirtualizer } from '@tanstack/react-virtual';
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { DiffRow } from './DiffRow';
import { DiffSummaryBar } from './DiffSummaryBar';
import {
  computeVisibleDiffNodes,
  getVisibleIndexForDiffCursor,
} from './filterVisibleRows';

const DIFF_ROW_HEIGHT = 32;

export interface VirtualDiffTreeHandle {
  focus: () => void;
}

export interface VirtualDiffTreeProps {
  isFocused: boolean;
  onFocusPane: () => void;
}

export const VirtualDiffTree = forwardRef<
  VirtualDiffTreeHandle,
  VirtualDiffTreeProps
>(function VirtualDiffTree({ isFocused, onFocusPane }, ref) {
  const diffResult = useWorkspaceStore((s) => s.diffResult);
  const diffOptions = useWorkspaceStore((s) => s.diffOptions);
  const collapsedPaths = useWorkspaceStore((s) => s.collapsedPaths);
  const activeDiffCursor = useWorkspaceStore((s) => s.activeDiffCursor);
  const leftDiagnostic = useWorkspaceStore((s) => s.leftDiagnostic);
  const rightDiagnostic = useWorkspaceStore((s) => s.rightDiagnostic);
  const toggleCollapsePath = useWorkspaceStore((s) => s.toggleCollapsePath);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [selectedVisibleIdx, setSelectedVisibleIdx] = useState<number>(0);

  useImperativeHandle(
    ref,
    () => ({
      focus: () => {
        scrollRef.current?.focus();
      },
    }),
    [],
  );

  const rawNodes = diffResult?.nodes ?? [];
  const diffIndices = diffResult?.diffIndices ?? [];

  const { visibleNodes, visibleIndexById } = useMemo(
    () =>
      computeVisibleDiffNodes(
        rawNodes,
        collapsedPaths,
        diffOptions.hideUnchanged,
      ),
    [rawNodes, collapsedPaths, diffOptions.hideUnchanged],
  );

  const activeJumpVisibleIdx = useMemo(
    () =>
      getVisibleIndexForDiffCursor(
        rawNodes,
        diffIndices,
        activeDiffCursor,
        visibleIndexById,
      ),
    [rawNodes, diffIndices, activeDiffCursor, visibleIndexById],
  );

  const virtualizer = useVirtualizer({
    count: visibleNodes.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => DIFF_ROW_HEIGHT,
    overscan: 16,
  });

  // Scroll cleanly to active jump target whenever Next/Prev diff cursor advances
  useEffect(() => {
    if (activeJumpVisibleIdx >= 0 && activeJumpVisibleIdx < visibleNodes.length) {
      setSelectedVisibleIdx(activeJumpVisibleIdx);
      virtualizer.scrollToIndex(activeJumpVisibleIdx, { align: 'center' });
    }
  }, [activeJumpVisibleIdx, visibleNodes.length, virtualizer]);

  // Keep selected index clamped when list shrinks
  useEffect(() => {
    if (visibleNodes.length === 0) {
      setSelectedVisibleIdx(0);
    } else if (selectedVisibleIdx >= visibleNodes.length) {
      setSelectedVisibleIdx(visibleNodes.length - 1);
    }
  }, [visibleNodes.length, selectedVisibleIdx]);

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (visibleNodes.length === 0) return;

    if (e.key === 'j' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = Math.min(visibleNodes.length - 1, selectedVisibleIdx + 1);
      setSelectedVisibleIdx(next);
      virtualizer.scrollToIndex(next, { align: 'auto' });
      return;
    }

    if (e.key === 'k' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = Math.max(0, selectedVisibleIdx - 1);
      setSelectedVisibleIdx(prev);
      virtualizer.scrollToIndex(prev, { align: 'auto' });
      return;
    }

    const currentNode = visibleNodes[selectedVisibleIdx];
    if (!currentNode) return;

    if (e.key === 'Enter' || e.key === ' ') {
      if (currentNode.isExpandable) {
        e.preventDefault();
        toggleCollapsePath(currentNode.id);
      }
      return;
    }

    if (e.key === 'ArrowRight') {
      if (currentNode.isExpandable && collapsedPaths.has(currentNode.id)) {
        e.preventDefault();
        toggleCollapsePath(currentNode.id);
      }
      return;
    }

    if (e.key === 'ArrowLeft') {
      if (currentNode.isExpandable && !collapsedPaths.has(currentNode.id)) {
        e.preventDefault();
        toggleCollapsePath(currentNode.id);
      } else if (currentNode.parentId !== null) {
        const parentVisIdx = visibleIndexById.get(currentNode.parentId);
        if (parentVisIdx !== undefined) {
          e.preventDefault();
          setSelectedVisibleIdx(parentVisIdx);
          virtualizer.scrollToIndex(parentVisIdx, { align: 'auto' });
        }
      }
    }
  };

  const hasParseError = leftDiagnostic !== null || rightDiagnostic !== null;

  return (
    <section
      onMouseDown={() => onFocusPane()}
      className={`flex-1 flex flex-col min-h-0 rounded-lg border bg-surface-card overflow-hidden transition-colors ${
        isFocused
          ? 'border-primary-glow shadow-[0_0_0_1px_rgba(26,38,255,0.35)]'
          : 'border-hairline'
      }`}
    >
      <DiffSummaryBar />

      <div
        ref={scrollRef}
        tabIndex={0}
        role="tree"
        aria-label="Semantic Diff Tree"
        onFocus={() => onFocusPane()}
        onKeyDown={handleKeyDown}
        className="flex-1 min-h-0 overflow-auto bg-canvas-deep outline-none relative"
      >
        {hasParseError && !diffResult ? (
          <div className="h-full flex items-center justify-center p-6 text-center">
            <div className="max-w-sm space-y-1">
              <p className="text-sm font-medium text-semantic-error">
                Syntax error in input payload
              </p>
              <p className="text-xs text-muted">
                Fix the highlighted diagnostic in Payload A or Payload B to
                render the semantic diff tree.
              </p>
            </div>
          </div>
        ) : visibleNodes.length === 0 ? (
          <div className="h-full flex items-center justify-center p-6 text-center">
            <p className="text-xs text-muted">
              {rawNodes.length === 0
                ? 'Paste JSON or YAML payloads above to inspect differences.'
                : 'No differences match the current filter (payloads are semantically identical).'}
            </p>
          </div>
        ) : (
          <div
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              width: '100%',
              position: 'relative',
            }}
          >
            {virtualizer.getVirtualItems().map((virtualRow) => {
              const node = visibleNodes[virtualRow.index];
              if (!node) return null;

              return (
                <DiffRow
                  key={node.id}
                  node={node}
                  virtualStart={virtualRow.start}
                  rowHeight={DIFF_ROW_HEIGHT}
                  isCollapsed={collapsedPaths.has(node.id)}
                  isSelected={virtualRow.index === selectedVisibleIdx}
                  isActiveJump={virtualRow.index === activeJumpVisibleIdx}
                  onSelect={() => {
                    setSelectedVisibleIdx(virtualRow.index);
                    scrollRef.current?.focus();
                  }}
                  onToggleCollapse={toggleCollapsePath}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
});
