import { memo, type CSSProperties } from 'react';
import { coverHue } from '@/lib/player';
import { displayArtist, displayTitle, hasLetters, hashIndex, seriesKey, titleKey } from '@/lib/title';
import type { Track } from '@/lib/tracks';
import { cn } from '@/lib/utils';

/**
 * Generated track covers, v2 (spec 10.3, D22). There are no cover images in the catalogue, so the
 * generated art carries every cover and has to stay distinguishable across 145 rows. Three CSS
 * axes, all keyed by the track's SERIES (so "Vibes 1…5" look alike), otherwise by its id:
 *
 *   hue    `coverHue(track)`: ten slots, the amber band left out (amber means "playing")
 *   tone   0 = the ground runs to near-black; 1 = it runs to the neighbouring hue at lightness 0.34
 *   motif  one of six faint ground figures (ring, bars, half sun, dot grid, quarters, band)
 *
 * A category's manifest colour is NOT an input (it colours the genre tile and nothing else), and
 * neither is the artist field (D34). Words: at 112px and above a cover shows the series or title
 * line, the hero (episode number or first word) and the artist line when `displayArtist` keeps one;
 * under 112px it shows the episode number if there is one, otherwise the motif only (CSS container
 * query). It is wordless at every size when the cleaned title has no letters or equals the artist
 * field. All text is the cleaned title (D19). Purely decorative: always `aria-hidden`; the
 * accessible name lives on the control around it. No request, no image, no dependency.
 */

const MOTIFS = 6;

/** Typographic parts of a cover: the trailing episode number, or the first word when there is none. */
export function coverParts(title: string): { line: string; hero: string; numbered: boolean } {
  const trimmed = title.trim();
  const match = trimmed.match(/(\d{1,4})\s*$/u);
  if (match && match.index !== undefined) {
    const line = trimmed.slice(0, match.index).replace(/[\s._#:·—–-]+$/u, '').trim();
    const num = match[1];
    return { line, hero: num.length < 2 ? num.padStart(2, '0') : num, numbered: true };
  }
  const words = trimmed.split(/\s+/).filter(Boolean);
  const first = words[0] ?? trimmed;
  const chars = Array.from(first);
  // The title line repeats nothing when the title is that one word.
  return { line: words.length > 1 ? trimmed : '', hero: chars.length <= 8 ? first : `${chars.slice(0, 7).join('')}…`, numbered: false };
}

interface CoverLook {
  /** Class list: tone and motif. */
  className: string;
  style: CSSProperties;
}

/** Hue, tone and motif of a track's cover (also the record label). */
function coverLook(track: Pick<Track, 'id' | 'title'>): CoverLook {
  const hash = hashIndex(seriesKey(track.title) || track.id);
  const hue = coverHue(track);
  const tone = (hash >> 4) & 1;
  const motif = (hash >> 5) % MOTIFS;
  // Tone 1 runs to the neighbouring hue; never into the amber band (55 to 105).
  const next = hue + 36;
  const neighbour = next >= 55 && next <= 105 ? hue - 36 : next;
  return {
    className: `art-track art-t${tone} art-m${motif}`,
    style: { '--h': hue, '--h2': neighbour, '--mx': `${hash % 100}%`, '--my': `${(hash * 37) % 100}%` } as CSSProperties,
  };
}

/** Wordless at every size: nothing readable in the cleaned title, or it only repeats the artist field. */
function isWordless(track: Pick<Track, 'title' | 'artist'>, title: string): boolean {
  return !hasLetters(title) || (track.artist.trim() !== '' && titleKey(track.title) === titleKey(track.artist));
}

export const TrackArt = memo(function TrackArt({
  track,
  className,
  variant,
}: {
  track: Track;
  className?: string;
  /** 'label' = the centre label of the hero record. */
  variant?: 'label';
}) {
  if (variant === 'label') return <LabelArt track={track} className={className} />;
  const look = coverLook(track);
  const title = displayTitle(track.title);
  const wordless = isWordless(track, title);
  const { line, hero, numbered } = coverParts(title);
  const artist = displayArtist(track.artist, track.title);
  return (
    <span aria-hidden="true" className={cn('art relative block shrink-0 overflow-hidden', look.className, className)} style={look.style}>
      {track.cover ? (
        <img key={track.cover} src={track.cover} alt="" loading="lazy" decoding="async" className="cover-in h-full w-full object-cover" />
      ) : (
        <span className="art-gen absolute inset-0">
          <span className="art-motif" />
          {!wordless && hero && (
            <span className="art-cover">
              {line && (
                <span className="art-series">
                  <bdi>{line}</bdi>
                </span>
              )}
              <span className={cn('art-hero', numbered ? 'is-num' : 'is-word')}>{hero}</span>
              {artist && (
                <span className="art-sub">
                  <bdi>{artist}</bdi>
                </span>
              )}
            </span>
          )}
        </span>
      )}
    </span>
  );
});

/**
 * Record label (spec 10.3): circular, nothing in the middle 16% (the spindle sits there), the hero
 * word or number in the upper half, the cleaned title in the lower half (2 lines), motif behind.
 * Decorative. It never shows the raw manifest title.
 */
function LabelArt({ track, className }: { track: Track; className?: string }) {
  const look = coverLook(track);
  const title = displayTitle(track.title);
  const { hero, numbered } = coverParts(title);
  return (
    <span aria-hidden="true" className={cn('art art-label relative block overflow-hidden rounded-full', look.className, className)} style={look.style}>
      {track.cover ? (
        <img key={track.cover} src={track.cover} alt="" decoding="async" className="h-full w-full object-cover" />
      ) : (
        <span className="art-gen absolute inset-0">
          <span className="art-motif" />
          {!isWordless(track, title) && hero ? (
            <>
              {/* A number reads large; a word (up to 8 letters) needs the smaller size to fit the label's upper half. */}
              <span className={cn('art-label-hero', !numbered && 'is-word')}>{hero}</span>
              <span className="art-label-title">
                <bdi>{title}</bdi>
              </span>
            </>
          ) : null}
        </span>
      )}
    </span>
  );
}
