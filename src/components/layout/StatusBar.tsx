import { useWorkspaceStore } from '../../store/useWorkspaceStore';

export function StatusBar() {
  const isComputing = useWorkspaceStore((s) => s.isComputing);
  const durationMs = useWorkspaceStore((s) => s.durationMs);
  const diffResult = useWorkspaceStore((s) => s.diffResult);
  const leftDiagnostic = useWorkspaceStore((s) => s.leftDiagnostic);
  const rightDiagnostic = useWorkspaceStore((s) => s.rightDiagnostic);

  const stats = diffResult?.stats;
  const errorCount = (leftDiagnostic ? 1 : 0) + (rightDiagnostic ? 1 : 0);

  return (
    <footer className="min-h-8 shrink-0 border-t border-hairline bg-canvas px-3 lg:px-6 py-1 flex items-center justify-between gap-2 font-mono text-[11px] text-muted">
      <div className="flex items-center gap-3 min-w-0">
        <span className="flex items-center gap-1.5 text-body-strong shrink-0">
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isComputing
                ? 'bg-accent-cyan animate-pulse'
                : errorCount > 0
                  ? 'bg-semantic-error'
                  : 'bg-semantic-success'
            }`}
          />
          {isComputing
            ? 'Computing...'
            : `${durationMs !== null ? `${durationMs} ms` : 'Ready'}`}
        </span>

        {stats && (
          <div className="flex items-center gap-2 sm:gap-3 truncate">
            <span className="text-semantic-success">+{stats.added}</span>
            <span className="text-semantic-error">-{stats.removed}</span>
            <span className="text-accent-cyan">~{stats.modified}</span>
            <span className="text-accent-violet">!{stats.typeChanged}</span>
          </div>
        )}

        {errorCount > 0 && (
          <span className="text-semantic-error truncate">
            {errorCount} {errorCount === 1 ? 'error' : 'errors'}
          </span>
        )}
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <span className="hidden md:inline text-muted-soft">
          Tree: j/k · Enter · Alt+[/]
        </span>
        <a
          href="https://github.com/fadhilahkholiq/typediff"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="TypeDiff on GitHub"
          title="View TypeDiff on GitHub"
          className="inline-flex items-center gap-1.5 text-muted hover:text-ink transition-colors rounded"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
            className="shrink-0"
          >
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
            />
          </svg>
          <span className="hidden sm:inline">GitHub</span>
        </a>
      </div>
    </footer>
  );
}
