import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { fill, formatTime, spokenDuration, useLang } from '@/i18n';
import { AD_STATUS_ID } from '@/lib/ids';
import { seekStep } from '@/lib/next';
import { trackDuration, usePlayer, usePlayerProgress } from '@/lib/player';
import { useMotionTier } from '@/motion/provider';
import { cn } from '@/lib/utils';

/**
 * D18 (v0.139): the timeline follows the writing direction. Forward is inline-end: in `fa` the fill
 * grows from the right, elapsed time sits on the right, and the Left arrow seeks forward. This ONE
 * constant is read by the fill origin, the pointer maths, the seek buttons' order (transport.tsx)
 * and the global arrow keys (use-shortcuts.ts). Set it to `false` to restore the LTR timeline island
 * (media convention); that also un-mirrors the two seek buttons.
 */
export const TIMELINE_FOLLOWS_DIR = true;

/** True when "forward" points to the physical left (Persian layout with the mirrored timeline). */
export function forwardIsLeft(dir: 'rtl' | 'ltr'): boolean {
  return TIMELINE_FOLLOWS_DIR && dir === 'rtl';
}

/**
 * Accessible seek slider (native range = `role="slider"`). Arrow toward inline-end = forward by the
 * track's step (10 s songs, 30 s long mixes), PageUp / PageDown = the page (30 s / 300 s), Home / End.
 * The value text is spoken time ("1 minute 20 seconds of 3 minutes 51 seconds"), never digits with
 * colons. Clock strings stay one LTR run. Only this component re-renders on `timeupdate`.
 *
 * The fill is a `transform: scaleX` that glides with a 250 ms linear CSS transition between the ~4 Hz
 * `timeupdate` ticks: no rAF loop (D26). The transition is off while dragging, for the render of a
 * seek / track change, and on the `static` tier. A drag previews (tooltip above the thumb, touch
 * too) and commits on release. During an ad the bar is frozen and ad-disabled (focusable, inert).
 */
export function SeekBar({ className, tall = false }: { className?: string; tall?: boolean }) {
  const { t, lang, dir } = useLang();
  const { seek, track, durations, ad } = usePlayer();
  const { currentTime, duration, buffered } = usePlayerProgress();
  const tier = useMotionTier();
  const total = duration || trackDuration(track, durations);
  const max = total > 0 ? Math.floor(total) : 0;
  const unknown = total <= 0;
  const rtl = forwardIsLeft(dir);
  const { step, page } = seekStep(total > 0 ? total : null);

  /** Preview time while scrubbing (null = not scrubbing). */
  const [drag, setDrag] = useState<number | null>(null);
  /** Pointer position over the bar (null = not hovering), for the time tooltip. */
  const [hover, setHover] = useState<{ ratio: number; time: number } | null>(null);
  /** True while a pointer is held on the slider: preview only, commit the seek on release. */
  const draggingRef = useRef(false);

  // A seek or a track change must not glide across the bar: skip the transition for that render.
  const last = useRef({ time: currentTime, id: track.id });
  const jumped = last.current.id !== track.id || currentTime < last.current.time || currentTime - last.current.time > 1.5;
  useEffect(() => {
    last.current = { time: currentTime, id: track.id };
  });

  const shown = ad ? 0 : (drag ?? currentTime);
  const ratio = total > 0 && !ad ? Math.min(1, Math.max(0, shown / total)) : 0;
  const glide = tier !== 'static' && drag == null && !jumped && !ad;
  const bufferedRatio = total > 0 && !ad ? Math.min(1, (buffered ?? 0) / total) : 0;

  const now = ad ? '—' : formatTime(shown, lang);
  const end = total > 0 && !ad ? formatTime(total, lang) : '—';
  const tip = drag != null ? { ratio: total > 0 ? Math.min(1, drag / total) : 0, time: drag } : hover;

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || unknown || ad) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const fromLeft = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const r = rtl ? 1 - fromLeft : fromLeft;
    setHover({ ratio: r, time: r * total });
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const back = rtl ? 'ArrowRight' : 'ArrowLeft';
    let target: number | null = null;
    if (e.key === forward || e.key === 'ArrowUp') target = currentTime + step;
    else if (e.key === back || e.key === 'ArrowDown') target = currentTime - step;
    else if (e.key === 'PageUp') target = currentTime + page;
    else if (e.key === 'PageDown') target = currentTime - page;
    else if (e.key === 'Home') target = 0;
    else if (e.key === 'End') target = total;
    if (target === null) return;
    // The slider owns these keys (no native 1 s step, no second handling by the global shortcuts).
    e.preventDefault();
    e.stopPropagation();
    if (!ad) seek(Math.max(0, Math.min(total, target)));
  };

  return (
    <div dir={TIMELINE_FOLLOWS_DIR ? undefined : 'ltr'} className={cn('flex w-full items-center gap-3', rtl && 'seek-rtl', className)}>
      <span className="w-14 shrink-0 text-end text-xs font-semibold tabular-nums text-[var(--muted-foreground)]">
        <bdi dir="ltr">{now}</bdi>
      </span>
      <div
        className={cn('seek relative w-full', tall ? 'h-11' : 'h-6', drag != null && 'is-dragging')}
        onPointerMove={onPointerMove}
        onPointerLeave={() => setHover(null)}
      >
        <div className="seek-rail pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 overflow-hidden rounded-full bg-[var(--muted)]">
          <div className="seek-buffered absolute inset-0 rounded-full bg-[color-mix(in_oklch,var(--foreground)_16%,transparent)]" style={{ transform: `scaleX(${bufferedRatio})` }} />
          <div
            className={cn('seek-fill absolute inset-0 rounded-full bg-[linear-gradient(90deg,var(--station,var(--primary)),var(--secondary))]', glide && 'seek-glide')}
            style={{ transform: `scaleX(${ratio})` }}
          />
        </div>
        <input
          type="range"
          className={cn('seek-input absolute inset-0 h-full w-full cursor-pointer', ad && 'pointer-events-none opacity-[var(--opacity-disabled)]')}
          min={0}
          max={max}
          step={1}
          value={ad ? 0 : Math.min(Math.floor(shown), max)}
          disabled={unknown && !ad}
          aria-disabled={ad || undefined}
          aria-describedby={ad ? AD_STATUS_ID : undefined}
          aria-label={t.player.seek}
          aria-valuetext={ad || unknown ? undefined : fill(t.player.seekSpoken, { a: spokenDuration(shown, lang, t), b: spokenDuration(total, lang, t) })}
          onKeyDown={onKeyDown}
          onPointerDown={() => {
            if (!ad) draggingRef.current = true;
          }}
          onChange={(e) => {
            if (ad) return;
            // React's onChange fires on every movement: while a pointer is held, only preview; any
            // other change commits at once. The pointer drag commits on release.
            const v = Number(e.currentTarget.value);
            if (draggingRef.current) setDrag(v);
            else {
              seek(v);
              setDrag(null);
            }
          }}
          onPointerUp={(e) => {
            if (!draggingRef.current) return;
            draggingRef.current = false;
            seek(Number(e.currentTarget.value));
            setDrag(null);
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
            setDrag(null);
          }}
          onBlur={() => {
            draggingRef.current = false;
            setDrag(null);
          }}
        />
        {tip && !unknown && !ad && (
          <span aria-hidden="true" className="seek-tip tabular-nums" style={{ insetInlineStart: `${tip.ratio * 100}%` }}>
            <bdi dir="ltr">{formatTime(tip.time, lang)}</bdi>
          </span>
        )}
      </div>
      <span className="w-14 shrink-0 text-xs font-semibold tabular-nums text-[var(--muted-foreground)]">
        <bdi dir="ltr">{end}</bdi>
      </span>
    </div>
  );
}

/** Thin, non-interactive progress line (phone dock). Grows from inline-start like the seek fill. */
export function ProgressHairline() {
  const { dir } = useLang();
  const { track, durations, ad } = usePlayer();
  const { currentTime, duration } = usePlayerProgress();
  const total = duration || trackDuration(track, durations);
  const k = total > 0 && !ad ? Math.min(1, currentTime / total) : 0;
  return (
    <div aria-hidden="true" className={cn('absolute inset-x-0 bottom-0 h-0.5 bg-[var(--muted)]', forwardIsLeft(dir) && 'seek-rtl')}>
      <div className="seek-fill h-full bg-[var(--station,var(--primary))]" style={{ transform: `scaleX(${k})` }} />
    </div>
  );
}
