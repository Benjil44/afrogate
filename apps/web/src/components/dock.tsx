import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { MiniPlayer } from '@/components/mini-player';
import { PlaybackSettingsButton } from '@/components/playback-settings';
import { TransportBar } from '@/components/transport';
import { HERO_STAGE_ID, HERO_TRANSPORT_ID } from '@/lib/ids';
import { usePlayer } from '@/lib/player';
import { cn } from '@/lib/utils';

/** From this width the dock is the 80px `TransportBar`; under it the 64px `MiniPlayer`. */
const WIDE_QUERY = '(min-width: 768px)';
/** A dock that just slid in under a thumb must not take the press meant for what was there (spec 3.3). */
const ARM_MS = 300;
/** Longest leave transition (200 ms) plus a margin: the bar's content stays mounted while it slides out. */
const LEAVE_MS = 240;
/** Class on `<html>` while the hero stage is off screen: CSS pauses the record with it (visual only). */
export const HERO_OFF_CLASS = 'hero-off';

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const onChange = () => setMatches(list.matches);
    onChange();
    list.addEventListener('change', onChange);
    return () => list.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

/**
 * The dock (spec 3.3, 5.8): the one visibility rule for the two existing bars. Fixed to the bottom,
 * SOLID on every tier (D32: it animates in, and an animating surface may not be blurred). Shown when
 * the route is not home, or when the hero's transport row is off screen.
 *
 * ONE IntersectionObserver, no scroll listener. It watches two targets: the hero transport row
 * (drives the dock) and the hero stage (toggles `html.hero-off`, which pauses the record in CSS).
 * Both signals only gate visuals: the hero's own controls, the keyboard and the lock-screen
 * controls never depend on them. Without IntersectionObserver the dock simply stays hidden on home.
 *
 * Not rendered while there is no track.
 */
export function Dock({ home, onBack }: { home: boolean; onBack: () => void }) {
  const { status, track } = usePlayer();
  const wide = useMediaQuery(WIDE_QUERY);
  const hasTrack = status === 'ready' && Boolean(track.src);
  const [rowOnScreen, setRowOnScreen] = useState(true);

  useEffect(() => {
    const root = document.documentElement;
    if (!home || typeof IntersectionObserver === 'undefined') return;
    const row = document.getElementById(HERO_TRANSPORT_ID);
    const stage = document.getElementById(HERO_STAGE_ID);
    if (!row || !stage) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === row) setRowOnScreen(entry.isIntersecting);
          else root.classList.toggle(HERO_OFF_CLASS, !entry.isIntersecting);
        }
      },
      // The sticky top bar (44 / 56px) covers the top of the viewport: a row under it is not "on screen".
      { rootMargin: '-56px 0px 0px 0px' },
    );
    observer.observe(row);
    observer.observe(stage);
    return () => {
      observer.disconnect();
      root.classList.remove(HERO_OFF_CLASS);
      setRowOnScreen(true);
    };
  }, [home]);

  const show = hasTrack && (!home || !rowOnScreen);

  // Keep the bar's content for the leave transition, then unmount it (no hidden progress subscribers).
  const [mounted, setMounted] = useState(show);
  const shownAt = useRef(0);
  useEffect(() => {
    if (show) {
      shownAt.current = performance.now();
      setMounted(true);
      return;
    }
    const timer = window.setTimeout(() => setMounted(false), LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [show]);

  if (!hasTrack) return null;

  // Capture phase: a press in the first 300 ms never reaches the buttons inside.
  const guard = (e: MouseEvent<HTMLDivElement>) => {
    if (performance.now() - shownAt.current < ARM_MS) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <div className={cn('dock', show && 'is-shown')} inert={!show} onClickCapture={guard}>
      {(show || mounted) && (
        <div className="dock-inner">{wide ? <TransportBar onBack={onBack} extra={<PlaybackSettingsButton size="sm" />} /> : <MiniPlayer onBack={onBack} />}</div>
      )}
    </div>
  );
}
