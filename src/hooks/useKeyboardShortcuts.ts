import { useEffect } from 'react';
import { tinykeys } from 'tinykeys';

export interface ShortcutDefinition {
  keys: string;
  label: string;
  scope: 'Global' | 'Editors' | 'Diff Tree' | 'Output & Sharing';
}

export const SHORTCUT_DEFINITIONS: readonly ShortcutDefinition[] = [
  { keys: 'Cmd/Ctrl + K', label: 'Open Command Palette', scope: 'Global' },
  {
    keys: 'Cmd/Ctrl + 1 / 2 / 3 / 4',
    label: 'Focus Left Editor / Right Editor / Diff Tree / Type Output',
    scope: 'Global',
  },
  {
    keys: 'Alt + ] / Alt + [',
    label: 'Jump to Next / Previous diff node',
    scope: 'Global',
  },
  { keys: '?', label: 'Open Keyboard Shortcut Reference', scope: 'Global' },
  {
    keys: 'Cmd/Ctrl + Shift + F',
    label: 'Format / Prettify active (or both) editors',
    scope: 'Editors',
  },
  {
    keys: 'Cmd/Ctrl + Shift + S',
    label: 'Swap Left and Right payloads',
    scope: 'Editors',
  },
  {
    keys: 'j / k (or ↑ / ↓)',
    label: 'Move selection down / up in Diff Tree',
    scope: 'Diff Tree',
  },
  {
    keys: 'Enter / Space',
    label: 'Expand or collapse selected branch',
    scope: 'Diff Tree',
  },
  {
    keys: 'Cmd/Ctrl + Shift + U',
    label: 'Toggle "Changes Only" (Hide Unchanged)',
    scope: 'Diff Tree',
  },
  {
    keys: 'Cmd/Ctrl + Shift + C',
    label: 'Copy active TypeScript / Zod output',
    scope: 'Output & Sharing',
  },
  {
    keys: 'Cmd/Ctrl + Shift + T',
    label: 'Toggle output target (TypeScript / Zod)',
    scope: 'Output & Sharing',
  },
];

/**
 * Returns true if the event target is an editable field or CodeMirror surface
 * where unmodified shortcuts (such as `?`, `j`, `k`) must never hijack typing.
 */
export function isTextEditingTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as {
    tagName?: string;
    isContentEditable?: boolean;
    closest?: (selector: string) => unknown;
  };

  const tag = el.tagName?.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  if (el.isContentEditable) {
    return true;
  }
  if (typeof el.closest === 'function') {
    return (
      el.closest('.cm-editor, [contenteditable="true"], [contenteditable=""]') !==
      null
    );
  }
  return false;
}

export interface KeyboardShortcutHandlers {
  isModalOpen: boolean;
  onToggleCommandPalette: () => void;
  onOpenShortcutSheet: () => void;
  onCloseModals: () => void;
  onFormatEditors: () => void;
  onSwapPayloads: () => void;
  onFocusPane: (pane: 'left' | 'right' | 'diff' | 'output') => void;
  onJumpNextDiff: () => void;
  onJumpPrevDiff: () => void;
  onCopyOutput: () => void;
  onToggleOutputTarget: () => void;
  onToggleHideUnchanged: () => void;
}

export function useKeyboardShortcuts(
  handlers: KeyboardShortcutHandlers,
): void {
  useEffect(() => {
    const unsubscribe = tinykeys(
      window,
      {
        '$mod+KeyK': (e) => {
          e.preventDefault();
          handlers.onToggleCommandPalette();
        },
        '$mod+Shift+KeyF': (e) => {
          e.preventDefault();
          handlers.onFormatEditors();
        },
        '$mod+Shift+KeyS': (e) => {
          e.preventDefault();
          handlers.onSwapPayloads();
        },
        '$mod+Digit1': (e) => {
          e.preventDefault();
          handlers.onFocusPane('left');
        },
        '$mod+Digit2': (e) => {
          e.preventDefault();
          handlers.onFocusPane('right');
        },
        '$mod+Digit3': (e) => {
          e.preventDefault();
          handlers.onFocusPane('diff');
        },
        '$mod+Digit4': (e) => {
          e.preventDefault();
          handlers.onFocusPane('output');
        },
        'Alt+BracketRight': (e) => {
          e.preventDefault();
          handlers.onJumpNextDiff();
        },
        'Alt+BracketLeft': (e) => {
          e.preventDefault();
          handlers.onJumpPrevDiff();
        },
        '$mod+Shift+KeyC': (e) => {
          e.preventDefault();
          handlers.onCopyOutput();
        },
        '$mod+Shift+KeyT': (e) => {
          e.preventDefault();
          handlers.onToggleOutputTarget();
        },
        '$mod+Shift+KeyU': (e) => {
          e.preventDefault();
          handlers.onToggleHideUnchanged();
        },
        '[Shift]+?': (e) => {
          if (isTextEditingTarget(e.target)) {
            return;
          }
          e.preventDefault();
          handlers.onOpenShortcutSheet();
        },
        Escape: (e) => {
          if (!handlers.isModalOpen) return;
          e.preventDefault();
          handlers.onCloseModals();
        },
      },
      {
        capture: true,
        ignore: (e) => e.repeat || e.isComposing,
      },
    );

    return () => {
      unsubscribe();
    };
  }, [handlers]);
}
