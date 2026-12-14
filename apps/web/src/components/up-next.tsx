import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, Plus, RefreshCw } from 'lucide-react';
import { TrackArt } from '@/components/art';
import { QueueList } from '@/components/queue-list';
import { fill, formatNumber, formatTime, spokenDuration, trackCount, useLang, type Dict, type Lang } from '@/i18n';
import { useCollection } from '@/lib/collection';
import { useCommands } from '@/lib/commands';
import { AD_STATUS_ID } from '@/lib/ids';
import { MAX_PICKS, stationName, trackDuration, usePlayer } from '@/lib/player';
import { routeHref } from '@/lib/route';
import { suggest, type SuggestTrack, type Suggestion } from '@/lib/suggest';
import { displayArtist, displayTitle, hasLetters, isLong, seriesKey, titleKey } from '@/lib/title';
import { ALL_STATION, type Track } from '@/lib/tracks';
import { cn } from '@/lib/utils';
import { useMotionTier } from '@/motion/provider';

/** Rows shown at most (D1). */
const ROWS = 5;
/** "New suggestions" needs at least this many eligible tracks to have something new to show (5.5). */
const REFRESH_MIN = 6;
/** D9: fade-out of the rows that change; presses are ignored for its length. Must match `.upnext-row.is-leaving`. */
const FADE_OUT_MS = 140;
/** D9: an automatic track change waits this long after the last pointer or key event in the section. */
const QUIET_MS = 1000;
/** A track change this soon after a press or key outside the section was asked for by the listener. */
const MANUAL_MS = 1000;
/** The queue disclosure renders this many rows at a time. */
const QUEUE_PAGE = 60;
/** Set once the listener has picked anything: the "Pick up to 4" hint is for the first visit only. */
const PICKED_ONCE_KEY = 'afrows.pickedOnce';

/** Per page load, in memory only (4.3): the same page shows the same list until it is refreshed. */
const PAGE_SALT = Math.floor(Math.random() * 0x7fffffff);
/** "New suggestions" presses this page load (kept across a visit to a sub-route). */
let refreshes = 0;

interface Row {
  id: string;
  reason: Suggestion['reason'];
}
interface View {
  rows: readonly Row[];
  /** The station is too small: the rest came from All music. */
  widened: boolean;
  /** Tracks that could be suggested right now (rule 1 of `suggest`). */
  eligible: number;
}

/** "Long mix · N min" for a track of `total` seconds (Up next rows and the wheel's result card). */
export function longMixText(total: number, lang: Lang, t: Dict): string {
  return fill(t.upnext.longMix, { time: fill(t.upnext.minutes, { n: formatNumber(Math.max(1, Math.round(total / 60)), lang) }) });
}

/** One short meta line for a track: "Long mix · N min" for a long mix, else the cleaned artist (may be empty). */
export function trackMeta(track: Track, total: number, lang: Lang, t: Dict): string {
  return isLong(total) ? longMixText(total, lang, t) : displayArtist(track.artist, track.title);
}

function readPickedOnce(): boolean {
  try {
    return localStorage.getItem(PICKED_ONCE_KEY) === '1';
  } catch {
    return false;
  }
}
function writePickedOnce() {
  try {
    localStorage.setItem(PICKED_ONCE_KEY, '1');
  } catch {
    /* blocked storage: the hint simply shows again next visit */
  }
}

/** A template with one `{name}` slot whose value is isolated in `<bdi>` (a station name can be either script). */
function withName(template: string, name: string): ReactNode {
  const [before, after = ''] = template.split('{name}');
  return (
    <>
      {before}
      <bdi>{name}</bdi>
      {after}
    </>
  );
}

/**
 * Up next (spec 5.5, D1 / D7 / D8 / D9): up to five suggestion rows directly under the hero. The
 * whole row is ONE toggle (`<button aria-pressed>`): a press picks the track to play next, a second
 * press un-picks it. Up to four picks, in the order chosen; a picked row stays where it is and
 * shows its number; nothing is backfilled at pick time. Personal only: everything is worked out on
 * this device (`lib/suggest.ts`), nothing is sent anywhere, and the vote slot of each row is empty
 * on purpose (D1). The artist field is never used (D34).
 *
 * The rows are STATE, not a derivation of the render: they are recomputed only on a track change, a
 * station change, a dislike and "New suggestions" (D9). A PLAY press, a like or a new duration does
 * not touch them. On an AUTOMATIC track change the visible swap waits while a pointer is down in
 * the section and for 1000 ms after the last pointer or key event there, so a track ending while a
 * thumb travels to row 3 does not change what row 3 is. A swap fades the changing rows out for
 * 140 ms (presses ignored), swaps the content, and fades it in (opacity only; instant on `static`).
 *
 * Row buttons are keyed by position, so the focused button survives a swap ("focus moves to the row
 * now at that index"); only when the list got shorter is focus moved by hand.
 *
 * Timers here (fade, quiet period) only gate what is drawn. Picks are consumed by the engine inside
 * the audio element's own handlers, so the queue advances with the tab hidden or the phone locked.
 */
export function UpNext() {
  const { t, lang } = useLang();
  const tier = useMotionTier();
  const { library, status, track, station, stationId, picks, togglePick, upNext, failed, ad, durations } = usePlayer();
  const { liked, disliked, recent } = useCollection();

  // The library as `suggest` sees it. Durations come from the manifest only, so a duration learned
  // from the media (`loadedmetadata`) never reshuffles anything.
  const pool = useMemo<SuggestTrack[]>(
    () =>
      library.tracks.map((item) => ({
        id: item.id,
        key: titleKey(item.title),
        series: seriesKey(item.title),
        categories: item.categories,
        long: isLong(item.durationSec),
        lettered: hasLetters(displayTitle(item.title)),
        ...(typeof item.energy === 'number' ? { energy: item.energy } : null),
        ...(typeof item.bpm === 'number' ? { bpm: item.bpm } : null),
      })),
    [library.tracks],
  );
  const byId = useMemo(() => new Map<string, Track>(library.tracks.map((item) => [item.id, item])), [library.tracks]);
  const noSrc = useMemo(() => library.tracks.filter((item) => !item.src).map((item) => item.id), [library.tracks]);
  const stationSize = useMemo(
    () => (stationId === ALL_STATION ? library.tracks.length : library.tracks.filter((item) => item.categories.includes(stationId)).length),
    [library.tracks, stationId],
  );

  // Everything `build` reads, as of the latest render (it runs from timers and event handlers).
  const live = useRef({ pool, byId, noSrc, currentId: track.id, stationId, liked, disliked, recent, picks, failed, ad });
  live.current = { pool, byId, noSrc, currentId: track.id, stationId, liked, disliked, recent, picks, failed, ad };

  /**
   * The next list from the previous one. The track now playing leaves (a consumed pick's row); rows
   * below it move up; picked rows keep their content and order; every unpicked position gets a fresh
   * suggestion; the list refills from the bottom. Never pads, never repeats.
   */
  const build = useCallback((prev: readonly Row[]): View => {
    const l = live.current;
    const picked = new Set(l.picks);
    const unavailable = new Set<string>([...l.failed, ...l.noSrc]);
    const kept = prev.filter((row) => row.id !== l.currentId && l.byId.has(row.id));
    const cells: (Row | null)[] = kept.map((row) => (picked.has(row.id) ? row : null));
    // A pick with no row yet (first render with stored picks): the first free position, in pick order.
    for (const id of l.picks) {
      if (id === l.currentId || !l.byId.has(id) || kept.some((row) => row.id === id)) continue;
      const hole = cells.indexOf(null);
      if (hole >= 0) cells[hole] = { id, reason: 'close' };
      else if (cells.length < ROWS) cells.push({ id, reason: 'close' });
    }
    while (cells.length < ROWS) cells.push(null);
    const slots = cells.filter((cell) => cell === null).length;
    const dislikedSet = new Set(l.disliked);
    const { items, widened } = suggest({
      tracks: l.pool,
      currentId: l.currentId,
      stationId: l.stationId,
      liked: new Set(l.liked),
      disliked: dislikedSet,
      unavailable,
      recent: l.recent,
      picks: l.picks,
      slots,
      salt: PAGE_SALT + refreshes,
    });
    let next = 0;
    const rows = cells.map((cell) => cell ?? items[next++] ?? null).filter((cell): cell is Row => cell !== null);
    // Rule 1 of `suggest`, counted: "New suggestions" is pointless with fewer than six of these.
    const takenKeys = new Set<string>();
    for (const item of l.pool) if (item.id === l.currentId || picked.has(item.id)) takenKeys.add(item.key);
    const eligible = l.pool.filter(
      (item) => item.id !== l.currentId && !picked.has(item.id) && !dislikedSet.has(item.id) && !unavailable.has(item.id) && !takenKeys.has(item.key),
    ).length;
    return { rows, widened, eligible };
  }, []);

  const [view, setView] = useState<View>(() => build([]));
  const viewRef = useRef(view);
  /** Positions fading out (D9); null when no swap is running. Presses are ignored while it is set. */
  const [leaving, setLeaving] = useState<ReadonlySet<number> | null>(null);
  const leavingRef = useRef(false);
  const [refused, setRefused] = useState(false);
  const [popped, setPopped] = useState<string | null>(null);
  const [everPicked, setEverPicked] = useState(readPickedOnce);
  const [queueOpen, setQueueOpen] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const refreshRef = useRef<HTMLButtonElement>(null);
  const timers = useRef({ fade: 0, quiet: 0 });
  const touch = useRef({ down: false, lastIn: -Infinity, lastOut: -Infinity, pending: false });
  const mountedAt = useRef(performance.now());
  /** Row index that had focus when a swap was committed (focus is repaired only if that row is gone). */
  const focusAt = useRef<number | null>(null);
  const tierRef = useRef(tier);
  tierRef.current = tier;

  const commit = useCallback((next: View) => {
    const active = document.activeElement;
    const at = active instanceof HTMLElement && sectionRef.current?.contains(active) ? Number(active.dataset.row ?? -1) : -1;
    focusAt.current = at >= 0 ? at : null;
    viewRef.current = next;
    setView(next);
  }, []);
  useLayoutEffect(() => {
    const at = focusAt.current;
    focusAt.current = null;
    if (at === null || at < view.rows.length) return; // the button at that index is still there, and still focused
    const rows = sectionRef.current?.querySelectorAll<HTMLElement>('[data-row]');
    const target = rows && rows.length ? rows[rows.length - 1] : refreshRef.current;
    target?.focus({ preventScroll: true });
  }, [view]);

  /** Swap now: fade the changing rows out, replace them at the midpoint, let the new ones fade in. */
  const swap = useCallback(() => {
    touch.current.pending = false;
    window.clearTimeout(timers.current.quiet);
    if (leavingRef.current) return; // a fade-out is running: its commit reads the latest state anyway
    const current = viewRef.current.rows;
    const next = build(current);
    const changed = new Set<number>();
    for (let i = 0; i < Math.max(current.length, next.rows.length); i++) if (current[i]?.id !== next.rows[i]?.id) changed.add(i);
    // Instant: nothing visible changes, the static tier, or the first moments after mount (the
    // resume cue lands right after the first render: no point fading a list nobody has read).
    if (changed.size === 0 || tierRef.current === 'static' || performance.now() - mountedAt.current < 400) {
      commit(next);
      return;
    }
    leavingRef.current = true;
    setLeaving(changed);
    timers.current.fade = window.setTimeout(() => {
      leavingRef.current = false;
      setLeaving(null);
      commit(build(viewRef.current.rows));
    }, FADE_OUT_MS);
  }, [build, commit]);

  /** D9: an automatic change waits while a pointer is down here and for 1000 ms after the last event here. */
  const swapWhenQuiet = useCallback(() => {
    const s = touch.current;
    window.clearTimeout(timers.current.quiet);
    s.pending = true;
    if (s.down) return; // the release re-arms the wait
    const wait = QUIET_MS - (performance.now() - s.lastIn);
    if (wait > 0) timers.current.quiet = window.setTimeout(swapWhenQuiet, wait);
    else swap();
  }, [swap]);

  /** A pointer or key event inside the section (also keys 1 to 5): restarts the quiet period. */
  const touched = useCallback(() => {
    const s = touch.current;
    s.lastIn = performance.now();
    if (s.pending && !s.down) {
      window.clearTimeout(timers.current.quiet);
      timers.current.quiet = window.setTimeout(swapWhenQuiet, QUIET_MS);
    }
  }, [swapWhenQuiet]);

  // Presses and keys OUTSIDE the section: a track change right after one was asked for (Next, a
  // list row, dislike), so it is not "automatic". One passive listener; nothing is prevented.
  useEffect(() => {
    const onOutside = (event: Event) => {
      if (event.target instanceof Node && sectionRef.current?.contains(event.target)) return;
      touch.current.lastOut = performance.now();
    };
    window.addEventListener('click', onOutside, true);
    window.addEventListener('keydown', onOutside, true);
    return () => {
      window.removeEventListener('click', onOutside, true);
      window.removeEventListener('keydown', onOutside, true);
    };
  }, []);
  useEffect(() => {
    const held = timers.current;
    return () => {
      window.clearTimeout(held.fade);
      window.clearTimeout(held.quiet);
    };
  }, []);

  // D9 triggers: track change, station change, dislike. (Refresh calls `swap` itself.)
  const seen = useRef({ trackId: track.id, stationId, disliked });
  useEffect(() => {
    const before = seen.current;
    if (before.trackId === track.id && before.stationId === stationId && before.disliked === disliked) return;
    const onlyTrack = before.stationId === stationId && before.disliked === disliked;
    seen.current = { trackId: track.id, stationId, disliked };
    const s = touch.current;
    const now = performance.now();
    // Asked for: the last press or key was outside the section, a moment ago, and nothing is held here.
    const manual = !s.down && now - s.lastOut < MANUAL_MS && s.lastOut > s.lastIn;
    if (onlyTrack && !manual) swapWhenQuiet();
    else swap();
  }, [track.id, stationId, disliked, swap, swapWhenQuiet]);

  // The limit message goes away as soon as there is room again.
  if (refused && picks.length < MAX_PICKS) setRefused(false);

  /** Toggle the row at `index` (a press, or key 1 to 5). False when nothing happened. */
  const press = useCallback(
    (index: number): boolean => {
      touched();
      if (leavingRef.current) return false; // D9: rows ignore presses during the fade-out
      const row = viewRef.current.rows[index];
      if (!row || live.current.ad) return false;
      const result = togglePick(row.id);
      if (result === 'blocked') return false;
      if (result === 'full') {
        setRefused(true);
        return true;
      }
      setRefused(false);
      if (result === 'added') {
        setPopped(row.id);
        setEverPicked((was) => {
          if (!was) writePickedOnce();
          return true;
        });
      }
      return true;
    },
    [togglePick, touched],
  );

  useCommands((command) => (command.name === 'pick' ? press(command.row - 1) : false));

  if (status !== 'ready') return null;

  const { rows, widened, eligible } = view;
  const full = picks.length >= MAX_PICKS;
  const refreshOff = ad || eligible < REFRESH_MIN || rows.length === 0;
  const refresh = () => {
    if (refreshOff || leavingRef.current) return;
    refreshes += 1;
    swap();
  };

  // Header chip, by priority (5.5). Only the pick count is a live region: the ad is announced once
  // by the page, and "widened" is announced by the status line below.
  const pickText = picks.length ? fill(t.upnext.chipPicked, { n: formatNumber(picks.length, lang), max: formatNumber(MAX_PICKS, lang) }) : '';
  const quietChip = ad ? t.player.advertisement : !picks.length && widened ? t.upnext.chipWidened : '';

  // The one status line (refusal, empty, widened, first-visit hint).
  let statusText: ReactNode = null;
  let statusLink: ReactNode = null;
  if (refused && full) statusText = fill(t.upnext.full, { max: formatNumber(MAX_PICKS, lang) });
  else if (rows.length === 0) {
    statusText = t.upnext.empty;
    statusLink = (
      <a href={routeHref({ name: 'all' })} className="hero-status-btn">
        {fill(t.discover.allTracksLink, { n: formatNumber(library.tracks.length, lang) })}
      </a>
    );
  } else if (widened) statusText = withName(fill(t.upnext.widened, { n: trackCount(stationSize, lang, t) }), stationName(station, lang, t));
  else if (!everPicked && picks.length === 0) statusText = fill(t.upnext.hint, { max: formatNumber(MAX_PICKS, lang) });

  // "Then: {name}": what plays after the picks; All music when the station is about to hand over (D24).
  const thenName = upNext?.source === 'all' ? t.player.allMusic : stationName(station, lang, t);

  return (
    <section
      ref={sectionRef}
      aria-labelledby="upnext-title"
      className="upnext"
      onPointerDownCapture={() => {
        const s = touch.current;
        s.down = true;
        touched();
        // The release can happen anywhere (a drag off the row, a scroll that cancels the pointer).
        const up = () => {
          s.down = false;
          window.removeEventListener('pointerup', up, true);
          window.removeEventListener('pointercancel', up, true);
          touched();
        };
        window.addEventListener('pointerup', up, true);
        window.addEventListener('pointercancel', up, true);
      }}
      onKeyDownCapture={touched}
    >
      <div className="upnext-head">
        <h2 id="upnext-title" className="upnext-title">
          {t.player.upNext}
        </h2>
        {/* Always mounted, so assistive tech has the live region before the first pick. */}
        <span role="status" className={cn('upnext-chip', (!pickText || quietChip) && 'sr-only')}>
          {pickText}
        </span>
        {quietChip && <span className="upnext-chip">{quietChip}</span>}
        <button
          ref={refreshRef}
          type="button"
          onClick={refresh}
          aria-label={t.upnext.refresh}
          aria-disabled={refreshOff || undefined}
          aria-describedby={ad ? AD_STATUS_ID : undefined}
          className={cn('upnext-refresh press tip-host tip-end', refreshOff && 'is-blocked')}
        >
          <RefreshCw className="h-[18px] w-[18px]" aria-hidden="true" />
          <span aria-hidden="true" className="upnext-refresh-text">
            {t.upnext.refresh}
          </span>
          <span aria-hidden="true" className="tip">
            {t.upnext.refresh}
          </span>
        </button>
      </div>

      <div className="upnext-grid">
        {rows.map((row, index) => {
          const item = byId.get(row.id);
          if (!item) return null;
          const number = picks.indexOf(row.id) + 1;
          const isPicked = number > 0;
          const title = displayTitle(item.title);
          const total = trackDuration(item, durations);
          const long = isLong(total);
          const longText = longMixText(total, lang, t);
          const gone = failed.has(row.id);
          const wild = row.reason === 'wildcard';
          // Spoken meta: the duration in words (or the long-mix text), plus the wildcard label.
          const spoken = [gone ? t.player.unavailable : long ? longText : total > 0 ? spokenDuration(total, lang, t) : '', wild ? t.upnext.wildcard : '']
            .filter(Boolean)
            .join(' · ');
          const name = (isPicked ? fill(t.upnext.rowPicked, { title, meta: spoken, n: formatNumber(number, lang) }) : fill(t.upnext.rowPick, { title, meta: spoken }))
            // No meta to say (unknown duration): drop the comma that introduced it.
            .replace(/[,،]\s*(?=\.|$)/u, '');
          // Refused: four are picked and this is not one of them. In place, focusable, only the indicator dims.
          const off = ad || (full && !isPicked);
          return (
            <button
              key={index}
              type="button"
              data-row={index}
              aria-pressed={isPicked}
              aria-label={name}
              aria-disabled={off || undefined}
              aria-describedby={ad ? AD_STATUS_ID : off ? 'upnext-full' : undefined}
              onClick={() => press(index)}
              className={cn('upnext-row', isPicked && 'is-picked', off && 'is-off', leaving?.has(index) && 'is-leaving')}
            >
              <span key={row.id} className="upnext-row-body">
                <TrackArt track={item} className="h-12 w-12 shrink-0 rounded-[10px]" />
                <span className="upnext-text">
                  {/* dir="auto": a Latin title in the Persian page is cut at ITS end, not its start. */}
                  <span dir="auto" className="upnext-row-title title-line">
                    <bdi>{title}</bdi>
                  </span>
                  <span className="upnext-meta">
                    <span className="upnext-meta-text">
                      {gone ? (
                        <span className="font-semibold text-[var(--accent)]">{t.player.unavailable}</span>
                      ) : long ? (
                        longText
                      ) : total > 0 ? (
                        <bdi dir="ltr" className="tabular-nums">
                          {formatTime(total, lang)}
                        </bdi>
                      ) : null}
                      {wild && (
                        <>
                          {(gone || total > 0) && ' · '}
                          <span className="upnext-wild">{t.upnext.wildcard}</span>
                        </>
                      )}
                    </span>
                    {/* RESERVED for a future vote count (D1): 44 x 20px, empty on purpose. No zero, no icon, no skeleton. */}
                    <span aria-hidden="true" data-slot="votes" className="upnext-votes" />
                  </span>
                </span>
                <span key={isPicked ? 'on' : 'off'} className={cn('upnext-ind', isPicked && 'is-on', isPicked && popped === row.id && 'like-pop')}>
                  {isPicked ? formatNumber(number, lang) : <Plus className="h-4 w-4" aria-hidden="true" />}
                </span>
              </span>
            </button>
          );
        })}

        <button
          id="upnext-then"
          type="button"
          aria-expanded={queueOpen}
          aria-controls={queueOpen ? 'upnext-queue' : undefined}
          onClick={() => setQueueOpen((open) => !open)}
          className="upnext-then"
        >
          <span className="truncate">{withName(t.upnext.then, thenName)}</span>
          <ChevronDown className={cn('h-4 w-4 shrink-0', queueOpen && 'rotate-180')} aria-hidden="true" />
        </button>

        <div className="upnext-status">
          <p role="status" className="upnext-status-line">
            {statusText}
          </p>
          {statusLink}
        </div>

        {/* Rendered only while open (3.4): the one nested scroll area of the page, max 320px. */}
        {queueOpen && <QueueList id="upnext-queue" labelledBy="upnext-then" pageSize={QUEUE_PAGE} className="upnext-queue" />}
      </div>

      {/* The reason an unpicked row is disabled while four are picked. */}
      <span id="upnext-full" hidden>
        {fill(t.upnext.full, { max: formatNumber(MAX_PICKS, lang) })}
      </span>
    </section>
  );
}
