import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useLang } from '@/i18n';

/**
 * One transient confirmation at a time ("Saved to Your library", with an optional link). It answers
 * "where did that go?" right after an action — the heart in particular. Lives at `<body>` level
 * (above the player bar / phone bars) and is announced politely. No store, no history: a newer toast
 * replaces the current one. Everything here is text the caller already resolved for the language.
 */
/** A link (`href`) or an in-place action such as Undo (`onAction`); either one dismisses the toast. */
export type ToastAction = { label: string; href: string } | { label: string; onAction: () => void };
export interface ToastInput {
  message: string;
  action?: ToastAction;
  /** How long it stays (default 4000 ms; the dislike Undo uses 6000). */
  durationMs?: number;
  /** Keep the visible toast's in-place action (Undo) under this new message, e.g. the hand-over note after a dislike. */
  keepAction?: boolean;
}
interface ActiveToast extends ToastInput {
  /** Monotonic id so re-raising the same message still restarts the enter animation + timer. */
  key: number;
}

interface ToastState {
  show: (toast: ToastInput) => void;
  /** Run the visible toast's `onAction` (the Z shortcut). False when there is none. */
  runAction: () => boolean;
}

const ToastContext = createContext<ToastState | null>(null);
const TOAST_MS = 4000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useLang();
  const [toast, setToast] = useState<ActiveToast | null>(null);
  const seq = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  const toastRef = useRef<ActiveToast | null>(null);
  toastRef.current = toast;

  const dismiss = useCallback(() => {
    window.clearTimeout(timer.current);
    setToast(null);
  }, []);

  const show = useCallback((input: ToastInput) => {
    window.clearTimeout(timer.current);
    seq.current += 1;
    const carried = input.keepAction && !input.action && toastRef.current?.action && 'onAction' in toastRef.current.action ? toastRef.current.action : undefined;
    setToast({ ...input, action: input.action ?? carried, key: seq.current });
    timer.current = window.setTimeout(() => setToast(null), input.durationMs ?? TOAST_MS);
  }, []);

  const runAction = useCallback(() => {
    const action = toastRef.current?.action;
    if (!action || !('onAction' in action)) return false;
    dismiss();
    action.onAction();
    return true;
  }, [dismiss]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const value = useMemo<ToastState>(() => ({ show, runAction }), [show, runAction]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(
        <div className="toast-region" role="status" aria-live="polite" aria-atomic="true">
          {toast && (
            <div key={toast.key} className="toast">
              <span className="min-w-0 flex-1 truncate text-sm font-bold">{toast.message}</span>
              {toast.action &&
                ('href' in toast.action ? (
                  <a href={toast.action.href} onClick={dismiss} className="grid min-h-11 shrink-0 place-items-center rounded-full px-3 text-sm font-black text-[var(--accent)] hover:underline">
                    {toast.action.label}
                  </a>
                ) : (
                  <button type="button" onClick={runAction} className="grid min-h-11 shrink-0 place-items-center rounded-full px-3 text-sm font-black text-[var(--accent)] hover:underline">
                    {toast.action.label}
                  </button>
                ))}
              <button type="button" onClick={dismiss} aria-label={t.app.dismiss} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[var(--muted-foreground)] hover:bg-[color-mix(in_oklch,var(--foreground)_10%,transparent)] hover:text-[var(--foreground)]">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastState {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
