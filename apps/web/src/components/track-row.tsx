import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ThumbsDown } from 'lucide-react';
import { Equalizer } from '@/components/equalizer';
import { TrackArt } from '@/components/art';
import { NUMBER_LOCALE, fill, formatNumber, formatTime, useLang, type Dict, type Lang } from '@/i18n';
import { useCollection } from '@/lib/collection';
import { trackDuration, usePlayer } from '@/lib/player';
import { displayTitle } from '@/lib/title';
import type { Track } from '@/lib/tracks';
import { cn } from '@/lib/utils';
import { useMotionTier } from '@/motion/provider';

/**
 * Track list rows (genre pages, All tracks, search results, the library): one button per row that
 * plays the track within `stationId` (or pauses it when it is the playing one). Number / equaliser,
 * cover, cleaned title (D19), BPM + energy chips (manifest v2 only), duration. Rows are >= 56px.
 * The artist field is never shown in a row (D34). `result` marks the row for the search arrow-key
 * navigation (`[data-result]`).
 *
 * v0.139 (D33): a list longer than `pageSize` (30) renders 30 rows at a time. "Show n more" is a
 * visible button on every tier (the only way on `static`); on `full` and `lite` a sentinel under
 * the list appends the next page when it scrolls into view. Rows are memoised and get their state
 * as props from ONE subscription in `TrackRows`, so a PLAY press re-renders two rows, not the list.
 */
export type EnergyLevel = 'calm' | 'medium' | 'high';
export const ENERGY_LEVELS: readonly EnergyLevel[] = ['calm', 'medium', 'high'];

/** Rows rendered per page of a long list (D33). */
export const ROWS_PAGE = 30;

/** Manifest energy 1–5 -> Calm (1–2) / Medium (3) / High (4–5). */
export function energyLevel(energy: number | undefined): EnergyLevel | null {
  if (energy === undefined) return null;
  return energy <= 2 ? 'calm' : energy === 3 ? 'medium' : 'high';
}

export function energyLabel(level: EnergyLevel, t: Dict): string {
  return level === 'calm' ? t.app.energyCalm : level === 'medium' ? t.app.energyMedium : t.app.energyHigh;
}

const CHIP = 'inline-flex h-5 shrink-0 items-center rounded-full border border-[var(--border)] px-1.5 text-[11px] font-bold leading-none text-[var(--muted-foreground)]';

/** BPM + energy chips (text, never colour alone). Renders nothing for v1 tracks. */
export function TrackChips({ track, lang, t }: { track: Track; lang: Lang; t: Dict }) {
  const level = energyLevel(track.energy);
  if (track.bpm === undefined && !level) return null;
  return (
    <>
      {track.bpm !== undefined && (
        // Unit number: an LTR island in both directions.
        <span dir="ltr" className={CHIP}>
          {fill(t.app.bpm, { n: new Intl.NumberFormat(NUMBER_LOCALE[lang], { useGrouping: false }).format(track.bpm) })}
        </span>
      )}
      {level && (
        <span className={CHIP}>
          <span className="sr-only">{t.app.energy}: </span>
          {energyLabel(level, t)}
        </span>
      )}
    </>
  );
}

interface RowProps {
  track: Track;
  index: number;
  active: boolean;
  playing: boolean;
  bad: boolean;
  hidden: boolean;
  total: number;
  result: boolean;
  lang: Lang;
  t: Dict;
  onPress: (track: Track, active: boolean) => void;
}

const Row = memo(function Row({ track, index, active, playing, bad, hidden, total, result, lang, t, onPress }: RowProps) {
  return (
    <button
      type="button"
      data-result={result || undefined}
      data-track-row={index}
      onClick={() => onPress(track, active)}
      aria-current={active || undefined}
      className={cn('track-row', active && 'is-active')}
    >
      <span className="grid w-6 shrink-0 place-items-center text-xs font-bold tabular-nums text-[var(--muted-foreground)]">
        {active ? <Equalizer active={playing} bars={3} className="h-3.5 text-[var(--accent)]" /> : formatNumber(index + 1, lang)}
      </span>
      <TrackArt track={track} className="h-11 w-11 rounded-md" />
      <span className="min-w-0 flex-1">
        <span dir="auto" className={cn('title-line block truncate text-[length:var(--text-row)] font-semibold', active && 'text-[var(--accent)]')}>
          <span className="sr-only">{active && playing ? t.player.pause : t.player.play}: </span>
          <bdi>{displayTitle(track.title)}</bdi>
        </span>
        {(bad || hidden || track.bpm !== undefined || track.energy !== undefined) && (
          <span className="flex min-w-0 items-center gap-1.5 text-[length:var(--text-meta)] text-[var(--muted-foreground)]">
            {bad && <span className="truncate font-semibold text-[var(--accent)]">{t.player.unavailable}</span>}
            {hidden && (
              // Disliked: still plays when asked for by name; the marker says why it never comes up by itself.
              <span className="inline-flex shrink-0 items-center">
                <ThumbsDown className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true" />
                <span className="sr-only">{t.app.dislikedPausedToast}</span>
              </span>
            )}
            <TrackChips track={track} lang={lang} t={t} />
          </span>
        )}
      </span>
      <bdi dir="ltr" className="shrink-0 text-xs tabular-nums text-[var(--muted-foreground)]">
        {total > 0 ? (
          <>
            <span className="sr-only">{t.app.duration}: </span>
            {formatTime(total, lang)}
          </>
        ) : null}
      </bdi>
    </button>
  );
});

/**
 * A list of rows (`<ol>` keeps the position for screen readers), `pageSize` at a time. Give it a
 * `key` that changes with the filter so a new list starts again from one page.
 */
export function TrackRows({
  tracks,
  stationId,
  result = false,
  id,
  pageSize = ROWS_PAGE,
  auto = true,
}: {
  tracks: readonly Track[];
  stationId: string;
  result?: boolean;
  id?: string;
  pageSize?: number;
  /** Append the next page when the end of the list scrolls into view (never on `static`). */
  auto?: boolean;
}) {
  const { t, lang } = useLang();
  const tier = useMotionTier();
  const { track: current, playing, toggle, playStation, durations, failed } = usePlayer();
  const { disliked } = useCollection();
  const [shown, setShown] = useState(pageSize);
  const listRef = useRef<HTMLOListElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const focusAt = useRef<number | null>(null);

  const end = Math.min(tracks.length, shown);
  const rest = tracks.length - end;
  const hiddenIds = disliked.length ? new Set(disliked) : null;

  // The latest handlers behind one stable callback, so memoised rows do not re-render for it.
  const live = useRef({ toggle, playStation, stationId });
  live.current = { toggle, playStation, stationId };
  const onPress = useRef((track: Track, active: boolean) => {
    if (active) live.current.toggle();
    else live.current.playStation(live.current.stationId, track.id);
  }).current;

  // "Show n more": focus moves to the first new row once it exists.
  useLayoutEffect(() => {
    if (focusAt.current === null) return;
    listRef.current?.querySelector<HTMLElement>(`[data-track-row="${focusAt.current}"]`)?.focus();
    focusAt.current = null;
  }, [shown]);

  // Sentinel: the next page arrives as the end of the list comes near. Lists only; playback never depends on it.
  useEffect(() => {
    const node = sentinelRef.current;
    if (!auto || tier === 'static' || rest <= 0 || !node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setShown((n) => n + pageSize);
      },
      { rootMargin: '0px 0px 240px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [auto, tier, rest, pageSize]);

  return (
    <>
      <ol id={id} ref={listRef} className="flex flex-col gap-0.5">
        {tracks.slice(0, end).map((track, i) => {
          const active = current.id === track.id && Boolean(current.src);
          return (
            <li key={track.id} className="track-row-item">
              <Row
                track={track}
                index={i}
                active={active}
                playing={active && playing}
                bad={failed.has(track.id)}
                hidden={hiddenIds?.has(track.id) ?? false}
                total={trackDuration(track, durations)}
                result={result}
                lang={lang}
                t={t}
                onPress={onPress}
              />
            </li>
          );
        })}
      </ol>
      {rest > 0 && (
        <div className="flex flex-col items-center gap-1 pt-2">
          <div ref={sentinelRef} aria-hidden="true" />
          <button
            type="button"
            onClick={() => {
              focusAt.current = end;
              setShown((n) => n + pageSize);
            }}
            className="more-btn"
          >
            {fill(t.discover.showMore, { n: formatNumber(Math.min(pageSize, rest), lang) })}
          </button>
          <p className="text-[length:var(--text-meta)] text-[var(--muted-foreground)]">
            {fill(t.discover.shownOf, { a: formatNumber(end, lang), b: formatNumber(tracks.length, lang) })}
          </p>
        </div>
      )}
    </>
  );
}
