import { useLayoutEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { TrackArt } from '@/components/art';
import { fill, formatNumber, formatTime, useLang } from '@/i18n';
import { trackDuration, usePlayer } from '@/lib/player';
import { displayTitle, isLong } from '@/lib/title';
import type { Track } from '@/lib/tracks';
import { cn } from '@/lib/utils';

/**
 * Track cards (the DJ mixes shelf of home, spec 5.7). ONE component and one DOM at every width:
 * under 768px a card lays out as a 64px row (cover 48, title, duration); from 768px as a tile (square
 * cover on top, title and duration under it), five across. A card is one button: it plays the track
 * within `stationId`, or pauses it when it is the playing one. Titles are cleaned (D19); the artist
 * field is not shown (D34).
 */
export function TrackCard({ track, stationId }: { track: Track; stationId: string }) {
  const { t, lang } = useLang();
  const { track: current, playing, toggle, playStation, durations } = usePlayer();
  const active = current.id === track.id && Boolean(current.src);
  const title = displayTitle(track.title);
  const total = trackDuration(track, durations);
  const meta = total <= 0 ? '' : isLong(total) ? fill(t.upnext.minutes, { n: formatNumber(Math.max(1, Math.round(total / 60)), lang) }) : formatTime(total, lang);
  return (
    <button
      type="button"
      onClick={() => (active ? toggle() : playStation(stationId, track.id))}
      aria-label={fill(active && playing ? t.app.pauseTrack : t.app.playTrack, { title })}
      aria-current={active || undefined}
      className={cn('mix-card', active && 'is-active')}
    >
      <span className="mix-card-art">
        <TrackArt track={track} className="h-full w-full" />
        <span aria-hidden="true" className={cn('mix-card-play', active && 'is-active')}>
          {active && playing ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="h-4 w-4 translate-x-[6%]" fill="currentColor" />}
        </span>
      </span>
      <span className="mix-card-text">
        <span dir="auto" className="mix-card-title title-line">
          <bdi>{title}</bdi>
        </span>
        {meta && (
          <span className="mix-card-meta">
            {isLong(total) ? meta : <bdi dir="ltr">{meta}</bdi>}
          </span>
        )}
      </span>
    </button>
  );
}

/**
 * A grid of track cards. Under 768px only the first `phoneRows` are shown until "Show n more" is
 * pressed (the button exists only there); from 768px every card is shown.
 */
export function TrackCardGrid({ tracks, stationId, phoneRows = 5 }: { tracks: readonly Track[]; stationId: string; phoneRows?: number }) {
  const { t, lang } = useLang();
  const [expanded, setExpanded] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);
  const focusNew = useRef(false);
  // After "Show n more" focus moves to the first newly shown card.
  useLayoutEffect(() => {
    if (!focusNew.current) return;
    focusNew.current = false;
    listRef.current?.querySelectorAll<HTMLElement>('.mix-card')[phoneRows]?.focus();
  }, [expanded, phoneRows]);
  if (tracks.length === 0) return null;
  const rest = tracks.length - phoneRows;
  return (
    <>
      <ul ref={listRef} className={cn('mix-grid', rest > 0 && !expanded && 'is-capped')}>
        {tracks.map((track, i) => (
          <li key={track.id} className={cn('min-w-0', i >= phoneRows && 'is-extra')}>
            <TrackCard track={track} stationId={stationId} />
          </li>
        ))}
      </ul>
      {rest > 0 && !expanded && (
        <button
          type="button"
          onClick={() => {
            focusNew.current = true;
            setExpanded(true);
          }}
          className="more-btn mix-more"
        >
          {fill(t.discover.showMore, { n: formatNumber(rest, lang) })}
        </button>
      )}
    </>
  );
}
