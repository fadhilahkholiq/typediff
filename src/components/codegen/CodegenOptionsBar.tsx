import { useWorkspaceStore } from '../../store/useWorkspaceStore';

export function CodegenOptionsBar() {
  const codegenOptions = useWorkspaceStore((s) => s.codegenOptions);
  const setCodegenOptions = useWorkspaceStore((s) => s.setCodegenOptions);

  const isTs = codegenOptions.target === 'typescript';

  return (
    <div className="shrink-0 border-b border-hairline bg-surface-card px-3 py-2 flex flex-wrap items-center gap-2">
      {/* Target: TypeScript | Zod */}
      <div
        role="group"
        aria-label="Output target"
        className="inline-flex rounded border border-hairline-strong bg-canvas-deep overflow-hidden"
      >
        <button
          type="button"
          onClick={() => setCodegenOptions({ target: 'typescript' })}
          aria-pressed={isTs}
          className={`h-6 px-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
            isTs
              ? 'bg-primary text-on-primary'
              : 'text-body hover:text-ink hover:bg-surface-card-elevated'
          }`}
        >
          TypeScript
        </button>
        <button
          type="button"
          onClick={() => setCodegenOptions({ target: 'zod' })}
          aria-pressed={!isTs}
          className={`h-6 px-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
            !isTs
              ? 'bg-primary text-on-primary'
              : 'text-body hover:text-ink hover:bg-surface-card-elevated'
          }`}
        >
          Zod
        </button>
      </div>

      {/* Source: Merged | Left | Right */}
      <select
        aria-label="Inference source"
        value={codegenOptions.source}
        onChange={(e) =>
          setCodegenOptions({
            source: e.target.value as 'merged' | 'left' | 'right',
          })
        }
        className="h-6 rounded border border-hairline-strong bg-canvas-deep px-2 font-mono text-[11px] text-ink outline-none focus:border-primary-glow cursor-pointer"
      >
        <option value="merged">Merged (Diff-Aware)</option>
        <option value="left">Left (A)</option>
        <option value="right">Right (B)</option>
      </select>

      {/* Root type name */}
      <div className="flex items-center gap-1">
        <label
          htmlFor="root-type-name"
          className="text-[11px] text-muted hidden sm:inline"
        >
          Root
        </label>
        <input
          id="root-type-name"
          type="text"
          aria-label="Root type name"
          value={codegenOptions.rootName}
          placeholder="RootPayload"
          onChange={(e) => setCodegenOptions({ rootName: e.target.value })}
          className="h-6 w-28 rounded border border-hairline-strong bg-canvas-deep px-2 font-mono text-[11px] text-ink outline-none focus:border-primary-glow"
        />
      </div>

      {/* Target-specific toggles */}
      {isTs ? (
        <>
          <div
            role="group"
            aria-label="TypeScript declaration style"
            className="inline-flex rounded border border-hairline-strong bg-canvas-deep overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setCodegenOptions({ tsStyle: 'interface' })}
              aria-pressed={codegenOptions.tsStyle === 'interface'}
              className={`h-6 px-2 font-mono text-[11px] transition-colors cursor-pointer ${
                codegenOptions.tsStyle === 'interface'
                  ? 'bg-surface-card-elevated text-ink'
                  : 'text-muted hover:text-ink'
              }`}
            >
              interface
            </button>
            <button
              type="button"
              onClick={() => setCodegenOptions({ tsStyle: 'type' })}
              aria-pressed={codegenOptions.tsStyle === 'type'}
              className={`h-6 px-2 font-mono text-[11px] transition-colors cursor-pointer ${
                codegenOptions.tsStyle === 'type'
                  ? 'bg-surface-card-elevated text-ink'
                  : 'text-muted hover:text-ink'
              }`}
            >
              type
            </button>
          </div>
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={() =>
              setCodegenOptions({ zodStrict: !codegenOptions.zodStrict })
            }
            aria-pressed={codegenOptions.zodStrict}
            title="Append .strict() to z.object() schemas"
            className={`h-6 rounded px-2 font-mono text-[11px] border transition-colors cursor-pointer ${
              codegenOptions.zodStrict
                ? 'bg-primary border-primary-glow text-on-primary'
                : 'bg-canvas-deep border-hairline-strong text-muted hover:text-ink'
            }`}
          >
            .strict()
          </button>

          <button
            type="button"
            onClick={() =>
              setCodegenOptions({
                zodInferExport: !codegenOptions.zodInferExport,
              })
            }
            aria-pressed={codegenOptions.zodInferExport}
            title="Export z.infer type alias"
            className={`h-6 rounded px-2 font-mono text-[11px] border transition-colors cursor-pointer ${
              codegenOptions.zodInferExport
                ? 'bg-surface-card-elevated border-hairline-strong text-ink'
                : 'bg-canvas-deep border-hairline text-muted hover:text-ink'
            }`}
          >
            z.infer
          </button>
        </>
      )}

      {/* Export keyword toggle */}
      <button
        type="button"
        onClick={() =>
          setCodegenOptions({ exportKeyword: !codegenOptions.exportKeyword })
        }
        aria-pressed={codegenOptions.exportKeyword}
        title="Include export keyword"
        className={`h-6 rounded px-2 font-mono text-[11px] border transition-colors cursor-pointer ${
          codegenOptions.exportKeyword
            ? 'bg-surface-card-elevated border-hairline-strong text-ink'
            : 'bg-canvas-deep border-hairline text-muted hover:text-ink'
        }`}
      >
        export
      </button>

      {/* Structure: Flat named types vs Inline */}
      <button
        type="button"
        onClick={() =>
          setCodegenOptions({ inlineNested: !codegenOptions.inlineNested })
        }
        aria-pressed={codegenOptions.inlineNested}
        title="Toggle between flat named types and nested inline blocks"
        className={`h-6 rounded px-2 text-[11px] font-medium border transition-colors cursor-pointer ${
          codegenOptions.inlineNested
            ? 'bg-primary border-primary-glow text-on-primary'
            : 'bg-canvas-deep border-hairline-strong text-body hover:text-ink'
        }`}
      >
        {codegenOptions.inlineNested ? 'Inline' : 'Flat Named'}
      </button>
    </div>
  );
}
