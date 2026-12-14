import { useEffect, useRef } from 'react';

/**
 * Tiny in-page command channel between the global keyboard shortcuts (`use-shortcuts.ts`) and the
 * components that own the behaviour (hero: like / dislike / undo; Up next: pick row n; wheel: open
 * / close). No store, no events on `window`: a module-level set of listeners. A handler returns
 * `true` when it acted, so the shortcut only swallows the key when something happened.
 *
 * `announce` goes the other way: a component (the wheel) asks the shell to say one sentence through
 * the page's single polite live region (spec 8.4), instead of adding a second one. `announce-as`
 * replaces the shell's own "Now playing" line once, for one track (the wheel's landing, D-13).
 */
export type Command =
  | { name: 'like' }
  | { name: 'dislike' }
  | { name: 'undo' }
  | { name: 'wheel' }
  | { name: 'wheel-close' }
  | { name: 'pick'; row: number }
  | { name: 'focus-play' }
  | { name: 'announce'; text: string }
  /** v0.140 (D-13): say `text` instead of "Now playing" when `trackId` next becomes the playing track. */
  | { name: 'announce-as'; trackId: string; text: string };

type Listener = (command: Command) => boolean;
const listeners = new Set<Listener>();

/** Run a command; true when a mounted component handled it. */
export function runCommand(command: Command): boolean {
  let handled = false;
  for (const listener of Array.from(listeners)) handled = listener(command) || handled;
  return handled;
}

/** Subscribe a component to commands for as long as it is mounted (the latest handler is used). */
export function useCommands(handler: Listener) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const listener: Listener = (command) => ref.current(command);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
}
