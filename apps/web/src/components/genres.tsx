import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { Equalizer } from '@/components/equalizer';
import { GenreCover, genreGround } from '@/components/genre-art';
import { fill, trackCount, useLang, type Dict, type Lang } from '@/i18n';
import { builtInGenre, mergeGenres, type BuiltInGenre, type GenreTile } from '@/lib/genres';
import { AD_STATUS_ID } from '@/lib/ids';
import { stationName, usePlayer } from '@/lib/player';
import { routeHref } from '@/lib/route';
import type { Category } from '@/lib/tracks';
import { cn } from '@/lib/utils';

/** Phones show this many live tiles until "All genres" is pressed (spec 5.7). */
const PHONE_TILES = 6;

/** Name of a genre in the current language: All music and built-ins without a manifest entry come from i18n. */
export function genreName(category: Category, lang: Lang, t: Dict): string {
  return stationName(category, lang, t);
}

/**
 * A live genre tile (spec 5.7, D29): a square of art with the name at the bottom-start (2 lines
 * max) and the count under it. The BODY is a link to the genre's page; a SIBLING 44px button (dark
 * scrim circle, bottom-end) plays it, or pauses when it is the one playing. Never nested. During an
 * ad the button is ad-disabled (focusable, described by the page's ad line); the link still works.
 * The name sits on a dark scrim, so its contrast never depends on a manifest colour.
 */
export function GenreTileCard({ tile, result = false }: { tile: GenreTile; result?: boolean }) {
  const { t, lang } = useLang();
  const { stationId, playing, wantPlay, ad, toggle, playStation } = usePlayer();
  const { category, builtIn, count } = tile;
  const name = genreName(category, lang, t);
  const current = stationId === category.id;
  const active = current && (playing || wantPlay);
  return (
    <div className="genre-tile">
      <a href={routeHref({ name: 'station', id: category.id })} data-result={result || undefined} className="genre-tile-link">
        <GenreCover ground={genreGround(tile)} motif={builtIn?.motif ?? 'generic'} cover={category.cover} className="genre-tile-cover" />
        <span aria-hidden="true" className="genre-tile-scrim" />
        <span className="genre-tile-text">
          <span className="genre-tile-name">
            <bdi>{name}</bdi>
            {current && playing && <Equalizer active bars={3} className="genre-tile-eq" />}
          </span>
          <span className="genre-tile-count">{trackCount(count, lang, t)}</span>
        </span>
      </a>
      <button
        type="button"
        onClick={ad ? undefined : () => (current ? toggle() : playStation(category.id))}
        aria-label={fill(t.app.playStationNamed, { name })}
        aria-pressed={active}
        aria-disabled={ad || undefined}
        aria-describedby={ad ? AD_STATUS_ID : undefined}
        className={cn('genre-play press', ad && 'is-blocked')}
      >
        {active ? <Pause className="h-5 w-5" fill="currentColor" aria-hidden="true" /> : <Play className="h-5 w-5 translate-x-[6%]" fill="currentColor" aria-hidden="true" />}
      </button>
    </div>
  );
}

/** Tiles for a list of manifest categories (search results, the genres of one track). */
export function GenreTiles({ categories, result = false, className }: { categories: readonly Category[]; result?: boolean; className?: string }) {
  const { library } = usePlayer();
  const tiles = useMemo(() => {
    const { live } = mergeGenres(library);
    const byId = new Map(live.map((tile) => [tile.category.id, tile] as const));
    return categories.map((category) => byId.get(category.id) ?? { category, builtIn: builtInGenre(category.id) ?? null, count: 0 });
  }, [library, categories]);
  if (tiles.length === 0) return null;
  return (
    <ul className={cn('genre-grid', className)}>
      {tiles.map((tile) => (
        <li key={tile.category.id} className="min-w-0">
          <GenreTileCard tile={tile} result={result} />
        </li>
      ))}
    </ul>
  );
}

/**
 * "On the way" (D29): ONE inset panel after the live grid holding the built-in genres that have no
 * tracks yet: small covers at 55% opacity with their names, and an always-visible caption. Its
 * items are not focusable, not links, and have no play button: a group, not seven closed doors.
 */
function SoonPanel({ genres }: { genres: readonly BuiltInGenre[] }) {
  const { t } = useLang();
  return (
    <div className="genre-soon">
      <h3 className="genre-soon-title">{t.genres.soonTitle}</h3>
      <p className="genre-soon-note">{t.genres.soonNote}</p>
      <ul aria-label={t.genres.soonTitle} className="genre-soon-list">
        {genres.map((genre) => {
          const name = t.genres[genre.nameKey];
          return (
            <li key={genre.id} className="genre-soon-item">
              <GenreCover ground={`oklch(0.50 0.13 ${genre.hue})`} motif={genre.motif} className="genre-soon-cover" />
              <span aria-hidden="true" className="genre-soon-name">
                {name}
              </span>
              <span className="sr-only">{fill(t.genres.soonNamed, { name })}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Genres section of home (spec 4.5, 5.7): All music, the built-in genres that have tracks (in
 * catalogue order), then manifest-only categories; after the grid, the "On the way" panel. The
 * client never files a track under a genre (D2): what is live is what the manifest tagged.
 */
export function Genres() {
  const { t } = useLang();
  const { library } = usePlayer();
  const { live, soon } = useMemo(() => mergeGenres(library), [library]);
  const [expanded, setExpanded] = useState(false);
  const gridRef = useRef<HTMLUListElement>(null);
  const focusNew = useRef(false);
  // After "All genres" focus moves to the first newly shown tile (the button itself is gone).
  useLayoutEffect(() => {
    if (!focusNew.current) return;
    focusNew.current = false;
    gridRef.current?.querySelectorAll<HTMLElement>('.genre-tile-link')[PHONE_TILES]?.focus();
  }, [expanded]);
  if (live.length === 0 && soon.length === 0) return null;
  const more = live.length > PHONE_TILES;
  return (
    <section aria-labelledby="genres-title" className="min-w-0">
      <h2 id="genres-title" className="section-title">
        {t.genres.title}
      </h2>
      <ul ref={gridRef} className={cn('genre-grid', more && !expanded && 'is-capped')}>
        {live.map((tile) => (
          <li key={tile.category.id} className="min-w-0">
            <GenreTileCard tile={tile} />
          </li>
        ))}
      </ul>
      {more && !expanded && (
        // Phones only (hidden from 768px in CSS, where every tile is shown).
        <button type="button" onClick={() => {
            focusNew.current = true;
            setExpanded(true);
          }}
          className="more-btn genre-more"
        >
          {t.genres.showAll}
        </button>
      )}
      {soon.length > 0 && <SoonPanel genres={soon} />}
    </section>
  );
}
