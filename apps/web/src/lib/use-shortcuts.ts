import { useEffect, useRef } from 'react';
import { isOverlayOpen } from '@/components/overlay';
import { forwardIsLeft } from '@/components/seek-bar';
import { runCommand } from './commands';
import { seekStep } from './next';
import { pressPlay } from './play-press';
import { trackDuration, usePlayer } from './player';

/**
 * Global player shortcuts (spec 8.2). Physical keys (`event.code`) for letters, so they work with a
 * Persian keyboard layout too. Arrow keys follow the timeline (D18): the arrow toward inline-end
 * seeks forward, so Left is forward in `fa` (`TIMELINE_FOLLOWS_DIR` in seek-bar.tsx).
 *
 *   Space / K  play-pause        arrows   seek by the track's step (10 s, 30 s in long mixes)
 *   Shift+arrows, P / N          previous / next track (same direction rule)
 *   Up / Down  volume ±5 % (not inside a scrolling list)
 *   M mute · S shuffle · R repeat · / search · ? help
 *   L like · D dislike · Z undo the last dislike · W wheel · 1–5 pick a suggestion · Esc closes the wheel
 *
 * Ignored while typing, with Ctrl/Meta/Alt, and while a dialog is open (it owns Esc and Tab). Space
 * on a focused button/link is left to the browser (it activates that control). During an ad N, P,
 * arrows, L, D, W and 1–5 do nothing; Space and K still toggle.
 */
export function useShortcuts(onHelp: () => void, onSearch?: () => void) {
  const player = usePlayer();
  const ref = useRef(player);
  ref.current = player;
  const helpRef = useRef(onHelp);
  helpRef.current = onHelp;
  const searchRef = useRef(onSearch);
  searchRef.current = onSearch;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isOverlayOpen()) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return;
      const p = ref.current;
      const onControl = Boolean(target?.closest('button, a[href], summary, [role="button"]'));
      const inList = Boolean(target?.closest('[data-scroll-list]'));
      const leftIsForward = forwardIsLeft(document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr');
      const digit = /^(?:Digit|Numpad)([1-5])$/.exec(e.code);

      if (e.key === '?' || (e.code === 'Slash' && e.shiftKey)) {
        helpRef.current();
      } else if (e.code === 'Slash' && searchRef.current) {
        searchRef.current();
      } else if (e.code === 'Space') {
        if (onControl) return;
        pressPlay(p);
      } else if (e.code === 'KeyK') {
        pressPlay(p);
      } else if (e.key === 'Escape') {
        if (!runCommand({ name: 'wheel-close' })) return;
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        if (p.ad) return;
        const forward = (e.key === 'ArrowLeft') === leftIsForward;
        if (e.shiftKey) {
          if (forward) p.next();
          else p.prev();
        } else {
          const { step } = seekStep(trackDuration(p.track, p.durations) || null);
          p.seekBy(forward ? step : -step);
        }
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        if (inList) return;
        p.setVolume((p.muted ? 0 : p.volume) + (e.key === 'ArrowUp' ? 0.05 : -0.05));
      } else if (e.code === 'KeyN') {
        if (p.ad) return;
        p.next();
      } else if (e.code === 'KeyP') {
        if (p.ad) return;
        p.prev();
      } else if (e.code === 'KeyM') {
        p.toggleMute();
      } else if (e.code === 'KeyS') {
        p.toggleShuffle();
      } else if (e.code === 'KeyR') {
        p.cycleRepeat();
      } else if (e.code === 'KeyL') {
        if (p.ad || !runCommand({ name: 'like' })) return;
      } else if (e.code === 'KeyD') {
        if (p.ad || !runCommand({ name: 'dislike' })) return;
      } else if (e.code === 'KeyZ') {
        if (!runCommand({ name: 'undo' })) return;
      } else if (e.code === 'KeyW') {
        if (p.ad || !runCommand({ name: 'wheel' })) return;
      } else if (digit && !e.shiftKey) {
        if (p.ad || !runCommand({ name: 'pick', row: Number(digit[1]) })) return;
      } else {
        return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
