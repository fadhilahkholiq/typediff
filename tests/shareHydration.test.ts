import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_CODEGEN_OPTIONS } from '../src/core/inferrer';
import { encodeShareHash } from '../src/core/share/urlCodec';
import { DEFAULT_PRESET } from '../src/store/presets';
import { useWorkspaceStore } from '../src/store/useWorkspaceStore';

describe('share / hydrateFromHash', () => {
  beforeEach(() => {
    useWorkspaceStore.getState().resetPreferences();
    useWorkspaceStore.getState().loadPreset(DEFAULT_PRESET.id);
    useWorkspaceStore.getState().setShareNotice(null);
  });

  it('hydrates workspace state from a valid #s= hash', () => {
    const encoded = encodeShareHash({
      l: '{"hello": "world"}',
      r: 'hello: "typediff"\ncount: 2\n',
      lf: 'json',
      rf: 'yaml',
      co: {
        ...DEFAULT_CODEGEN_OPTIONS,
        target: 'zod',
        zodStrict: true,
        rootName: 'SharedModel',
      },
    });

    expect(encoded.ok).toBe(true);
    if (!encoded.ok) return;

    const result = useWorkspaceStore.getState().hydrateFromHash(encoded.hash);
    expect(result).toEqual({ hydrated: true, invalid: false });

    const state = useWorkspaceStore.getState();
    expect(state.leftText).toBe('{"hello": "world"}');
    expect(state.rightText).toBe('hello: "typediff"\ncount: 2\n');
    expect(state.leftFormat).toBe('json');
    expect(state.rightFormat).toBe('yaml');
    expect(state.codegenOptions.target).toBe('zod');
    expect(state.codegenOptions.zodStrict).toBe(true);
    expect(state.codegenOptions.rootName).toBe('SharedModel');
    expect(state.shareNotice).toBeNull();
  });

  it('fails gracefully on malformed #s= hash without overwriting default presets', () => {
    const result = useWorkspaceStore
      .getState()
      .hydrateFromHash('#s=corrupted_payload_123');
    expect(result).toEqual({ hydrated: false, invalid: true });

    const state = useWorkspaceStore.getState();
    expect(state.leftText).toBe(DEFAULT_PRESET.leftText);
    expect(state.rightText).toBe(DEFAULT_PRESET.rightText);
    expect(state.shareNotice?.kind).toBe('warning');
  });

  it('ignores non-share hashes cleanly', () => {
    const result = useWorkspaceStore.getState().hydrateFromHash('#section-1');
    expect(result).toEqual({ hydrated: false, invalid: false });
    expect(useWorkspaceStore.getState().shareNotice).toBeNull();
  });
});
