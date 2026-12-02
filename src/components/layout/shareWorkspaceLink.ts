import { encodeShareHash } from '../../core/share/urlCodec';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';

/**
 * Compresses the current workspace state into `#s=...`, updates `location.hash`
 * when within the 32,768-character guardrail, and copies the URL to clipboard.
 */
export async function shareWorkspaceLink(): Promise<void> {
  const {
    leftText,
    rightText,
    leftFormat,
    rightFormat,
    codegenOptions,
    setShareNotice,
  } = useWorkspaceStore.getState();

  const encoded = encodeShareHash({
    l: leftText,
    r: rightText,
    lf: leftFormat,
    rf: rightFormat,
    co: codegenOptions,
  });

  if (!encoded.ok) {
    setShareNotice({
      kind: 'warning',
      message:
        encoded.error === 'HASH_TOO_LONG'
          ? `Payload is too large to share via URL (${encoded.hashLength?.toLocaleString()} / ${encoded.maxLength?.toLocaleString()} chars max).`
          : encoded.message,
    });
    return;
  }

  try {
    window.history.replaceState(null, '', encoded.hash);
  } catch {
    window.location.hash = encoded.hash;
  }

  try {
    await navigator.clipboard.writeText(window.location.href);
    setShareNotice({
      kind: 'success',
      message: `Share link copied to clipboard (${encoded.hashLength.toLocaleString()} chars).`,
    });
  } catch {
    setShareNotice({
      kind: 'success',
      message: 'URL hash updated — copy the link from your address bar.',
    });
  }
}
