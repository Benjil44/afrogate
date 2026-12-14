import { memo, useEffect, useLayoutEffect, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { coverHue, usePlayer } from '@/lib/player';
import { cn } from '@/lib/utils';
import { useMotionTier } from '@/motion/provider';

/**
 * The "light wall" (spec v0.140 section 8, D-18): a fixed layer behind the whole shell with four
 * edge-anchored light pools whose hues come from the current track's cover hue. Purely decorative:
 * `aria-hidden`, `pointer-events: none`, opacity only.
 *
 *   .backdrop [.is-playing]
 *     .bg-set  key = track     one or two during a track change (800 ms opacity cross-fade)
 *       .bg-pool-tl .bg-pool-tr .bg-pool-bl .bg-pool-br
 *     .backdrop-grain
 *
 * `full`: the pools' opacity follows the bass / mids / highs (`--bg-lo/mid/hi`, written on <html> by
 * the player's existing analyser loop, smoothed and slew-limited there); drift and pointer parallax
 * move the set. `lite`: drift plus a slow cross-breathe while playing, never an analyser. `static`: a
 * still picture. The Calm switch (`html.bg-calm`, `afrows.bgCalm` in localStorage, this device only)
 * holds every pool at .55 with nothing animating, on any tier (WCAG 2.2.2).
 *
 * Parallax is pointer-driven and written straight to CSS custom properties on <html> (never React
 * state), rAF-throttled, and attached ONLY on the full tier. It only moves pixels: playback never reads it.
 */

const CALM_KEY = 'afrows.bgCalm';
/** The track-change cross-fade. Must match `.bg-set.is-in` (`--dur-3`). */
const SET_FADE_MS = 800;
/** Neutral hue while there is no track (the brand's plum). */
const NEUTRAL_HUE = 330;

function readCalm(): boolean {
  try {
    return localStorage.getItem(CALM_KEY) === '1';
  } catch {
    return false;
  }
}

let calm = typeof window === 'undefined' ? false : readCalm();
const calmListeners = new Set<() => void>();

function setCalm(next: boolean) {
  calm = next;
  try {
    if (next) localStorage.setItem(CALM_KEY, '1');
    else localStorage.removeItem(CALM_KEY);
  } catch {
    /* private mode / blocked storage: the choice lasts for this page only */
  }
  calmListeners.forEach((listener) => listener());
}

function subscribeCalm(listener: () => void) {
  calmListeners.add(listener);
  return () => {
    calmListeners.delete(listener);
  };
}

/** The Calm background choice (stored on this device only) and its setter. */
export function useCalmBackground(): [boolean, (calm: boolean) => void] {
  const value = useSyncExternalStore(subscribeCalm, () => calm, () => false);
  return [value, setCalm];
}

/** Hue in [0, 360); ambient light never sits in the amber band (amber means "playing"). */
function poolHue(h: number): number {
  const hue = ((Math.round(h) % 360) + 360) % 360;
  return hue >= 60 && hue <= 100 ? 110 : hue;
}

function poolStyle(h: number): CSSProperties {
  const hue = poolHue(h);
  return { '--ph': hue, '--pc': hue <= 40 ? 0.09 : 'var(--pool-c)' } as CSSProperties;
}

/** One set of four pools for a cover hue: tl = h, tr = h + 40, bl = h - 50, br = violet 290. Memoised by hue. */
const PoolSet = memo(function PoolSet({ hue, entering }: { hue: number; entering: boolean }) {
  return (
    <span className={cn('bg-set', entering && 'is-in')}>
      <span className="bg-pool bg-pool-tl" style={poolStyle(hue)} />
      <span className="bg-pool bg-pool-tr" style={poolStyle(hue + 40)} />
      <span className="bg-pool bg-pool-bl" style={poolStyle(hue - 50)} />
      <span className="bg-pool bg-pool-br" style={poolStyle(290)} />
    </span>
  );
});

export function Backdrop() {
  const tier = useMotionTier();
  const { track, playing, status } = usePlayer();
  const [isCalm] = useCalmBackground();
  const hasTrack = status === 'ready' && Boolean(track.src);
  const hue = hasTrack ? coverHue(track) : NEUTRAL_HUE;
  const id = hasTrack ? track.id : 'none';

  // The AmbientTint pattern: the new set fades in over the old one, which is dropped after the fade.
  // Decided during render so the outgoing set is under the incoming one from its first frame.
  const [sets, setSets] = useState<{ cur: { id: string; hue: number }; prev: { id: string; hue: number } | null }>({ cur: { id, hue }, prev: null });
  if (sets.cur.id !== id) setSets({ cur: { id, hue }, prev: tier === 'static' || sets.cur.hue === hue ? null : sets.cur });
  const hasPrev = sets.prev !== null;
  useEffect(() => {
    if (!hasPrev) return;
    const timer = window.setTimeout(() => setSets((s) => ({ cur: s.cur, prev: null })), SET_FADE_MS);
    return () => window.clearTimeout(timer);
  }, [hasPrev, sets.cur.id]);

  // `html.bg-calm`: applied before paint so a stored Calm never flashes the animated wall.
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('bg-calm', isCalm);
  }, [isCalm]);

  useEffect(() => {
    if (tier !== 'full') return;
    const root = document.documentElement;
    let px = 0;
    let py = 0;
    let raf = 0;
    const apply = () => {
      raf = 0;
      root.style.setProperty('--px', px.toFixed(3));
      root.style.setProperty('--py', py.toFixed(3));
    };
    const onMove = (e: PointerEvent) => {
      px = (e.clientX / window.innerWidth) * 2 - 1;
      py = (e.clientY / window.innerHeight) * 2 - 1;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    const recenter = () => {
      px = 0;
      py = 0;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', recenter);
    window.addEventListener('blur', recenter);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', recenter);
      window.removeEventListener('blur', recenter);
      if (raf) cancelAnimationFrame(raf);
      root.style.setProperty('--px', '0');
      root.style.setProperty('--py', '0');
    };
  }, [tier]);

  return (
    <div className={cn('backdrop', playing && 'is-playing')} aria-hidden="true">
      {sets.prev && <PoolSet key={sets.prev.id} hue={sets.prev.hue} entering={false} />}
      <PoolSet key={sets.cur.id} hue={sets.cur.hue} entering={hasPrev} />
      <span className="backdrop-grain" />
    </div>
  );
}
