import { useEffect, useMemo, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { ChevronDown, Heart, Pause, Play, Search, SearchX, Shuffle, Undo2 } from 'lucide-react';
import { TrackArt } from '@/components/art';
import { TrackCardGrid } from '@/components/cards';
import { GenreCover, genreGround } from '@/components/genre-art';
import { GenreTiles, Genres, genreName } from '@/components/genres';
import { Pill } from '@/components/playback-settings';
import { ShareButton } from '@/components/share-button';
import { NoticeButton, StateNotice } from '@/components/state-notice';
import { SEARCH_INPUT_ID } from '@/components/top-bar';
import { ENERGY_LEVELS, ROWS_PAGE, TrackChips, TrackRows, energyLabel, energyLevel, type EnergyLevel } from '@/components/track-row';
import { fill, formatNumber, trackCount, useLang } from '@/i18n';
import { useCollection } from '@/lib/collection';
import { builtInGenre } from '@/lib/genres';
import { usePlayer } from '@/lib/player';
import { routeHref } from '@/lib/route';
import { matches, normalise, searchLibrary } from '@/lib/search';
import { displayArtist, displayTitle, isLong } from '@/lib/title';
import { ALL_STATION, stationTracks, type Category, type Library, type Track } from '@/lib/tracks';
import { cn } from '@/lib/utils';

/**
 * Route views (v0.139, spec 3.3 / 5.7). Sub-routes start with an `h1` for the view (focused on
 * navigation); on home the hero's `h1` is the page heading and `HomeView` holds the sections under
 * Up next: Genres, DJ mixes, Yours, and one "All {n} tracks" link (D33). No list on any view puts
 * more than 30 rows in the DOM at a time.
 */
/** Rows of "Liked" and "Recently played" shown on home before the link to the library. */
const YOURS_ROWS = 3;

function ViewHeading({ children, sr = false }: { children: ReactNode; sr?: boolean }) {
  return (
    <h1 data-view-heading tabIndex={-1} className={sr ? 'sr-only' : 'view-title'}>
      {children}
    </h1>
  );
}

function byIds(library: Library, ids: readonly string[]): Track[] {
  const map = new Map(library.tracks.map((t) => [t.id, t] as const));
  return ids.map((id) => map.get(id)).filter((t): t is Track => Boolean(t));
}

const PRIMARY_BTN = 'press inline-flex h-12 items-center gap-2 rounded-full bg-[image:var(--brand-gradient)] px-6 text-sm font-bold text-white shadow-lg hover:brightness-110';
const SECONDARY_BTN = 'press inline-flex h-12 items-center gap-2 rounded-full border border-[var(--border)] px-5 text-sm font-bold text-[var(--foreground)] hover:bg-[var(--surface-hover)]';
const LINK_BTN = 'inline-flex h-11 items-center rounded-full border border-[var(--border)] px-5 text-sm font-bold hover:bg-[var(--surface-hover)]';

/** "All {n} tracks": the one way from home to the full list (D33). */
function AllTracksLink() {
  const { t, lang } = useLang();
  const { library } = usePlayer();
  return (
    <a href={routeHref({ name: 'all' })} className="more-btn self-center">
      {fill(t.discover.allTracksLink, { n: formatNumber(library.tracks.length, lang) })}
    </a>
  );
}

/** A heading with an optional "Show all" link at the inline end. */
function SectionHead({ id, title, href, level = 2 }: { id: string; title: string; href?: string; level?: 2 | 3 }) {
  const { t } = useLang();
  const Tag = level === 2 ? 'h2' : 'h3';
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <Tag id={id} className={level === 2 ? 'section-title' : 'subsection-title'}>
        {title}
      </Tag>
      {href && (
        <a href={href} aria-describedby={id} className="inline-flex min-h-11 shrink-0 items-center text-[length:var(--text-meta)] font-bold text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:underline">
          {t.app.showAll}
        </a>
      )}
    </div>
  );
}

/** DJ mixes: the long tracks (10 minutes or more). A card plays it within All music. */
function DjMixes() {
  const { t } = useLang();
  const { library } = usePlayer();
  const mixes = useMemo(() => library.tracks.filter((track) => isLong(track.durationSec)), [library.tracks]);
  if (mixes.length === 0) return null;
  return (
    <section aria-labelledby="home-mixes-title" className="min-w-0">
      <SectionHead id="home-mixes-title" title={t.discover.djMixes} />
      <TrackCardGrid tracks={mixes} stationId={ALL_STATION} />
    </section>
  );
}

/** Yours: liked and recently played, three rows each with a link to the library. Hidden when both are empty. */
function Yours() {
  const { t } = useLang();
  const { library } = usePlayer();
  const { liked, recent } = useCollection();
  const likedTracks = byIds(library, liked).slice(0, YOURS_ROWS);
  const recentTracks = byIds(library, recent).slice(0, YOURS_ROWS);
  if (likedTracks.length === 0 && recentTracks.length === 0) return null;
  const libraryHref = routeHref({ name: 'library' });
  return (
    <section aria-labelledby="home-yours-title" className="min-w-0">
      <h2 id="home-yours-title" className="section-title flex min-h-11 items-center">
        {t.discover.yours}
      </h2>
      <div className="yours-grid">
        {likedTracks.length > 0 && (
          <div className="min-w-0">
            <SectionHead id="home-liked-title" title={t.app.liked} href={libraryHref} level={3} />
            <TrackRows tracks={likedTracks} stationId={ALL_STATION} auto={false} />
          </div>
        )}
        {recentTracks.length > 0 && (
          <div className="min-w-0">
            <SectionHead id="home-recent-title" title={t.app.recent} href={libraryHref} level={3} />
            <TrackRows tracks={recentTracks} stationId={ALL_STATION} auto={false} />
          </div>
        )}
      </div>
    </section>
  );
}

/** Home, under Up next (D33): Genres, DJ mixes, Yours, the All tracks link. Every section hides itself when empty. */
export function HomeView() {
  return (
    <div className="flex flex-col gap-8">
      <Genres />
      <DjMixes />
      <Yours />
      <AllTracksLink />
    </div>
  );
}

/** Calm / Medium / High toggle chips (single choice; "All" clears). Only when the list has energy data. */
function EnergyFilter({ value, onChange }: { value: EnergyLevel | null; onChange: (level: EnergyLevel | null) => void }) {
  const { t } = useLang();
  const options: (EnergyLevel | null)[] = [null, ...ENERGY_LEVELS];
  return (
    <div role="group" aria-label={t.app.energyFilter} className="flex flex-wrap items-center gap-2">
      <span aria-hidden="true" className="text-sm font-bold text-[var(--muted-foreground)]">
        {t.app.energy}
      </span>
      {options.map((level) => {
        const pressed = value === level;
        return (
          <button
            key={level ?? 'all'}
            type="button"
            aria-pressed={pressed}
            onClick={() => onChange(level)}
            className={cn(
              'inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-bold transition-colors',
              pressed ? 'border-transparent bg-[var(--foreground)] text-[var(--background)]' : 'border-[var(--border)] hover:bg-[var(--surface-hover)]',
            )}
          >
            {level ? energyLabel(level, t) : t.app.energyAll}
          </button>
        );
      })}
    </div>
  );
}

type Kind = 'all' | 'songs' | 'long';

/**
 * A long track list with its controls (spec 5.7): the kind control (All / Songs / Long mixes with
 * counts; hidden when the list has one kind; a native radio group, so arrow keys move), energy
 * chips (only when the list carries energy data), an in-list filter field (lists longer than one
 * page), a status line, and the rows, 30 at a time. Filtering matches the RAW and the cleaned title.
 */
function TrackList({ tracks, stationId, name, initialEnergy }: { tracks: readonly Track[]; stationId: string; name: string; initialEnergy?: EnergyLevel }) {
  const { t, lang } = useLang();
  const [kind, setKind] = useState<Kind>('all');
  const [energy, setEnergy] = useState<EnergyLevel | null>(initialEnergy ?? null);
  const [text, setText] = useState('');
  // A new deep link (`#/all?energy=`) carries its own energy; follow it.
  useEffect(() => setEnergy(initialEnergy ?? null), [initialEnergy]);

  const longCount = useMemo(() => tracks.filter((track) => isLong(track.durationSec)).length, [tracks]);
  const songCount = tracks.length - longCount;
  const hasKinds = longCount > 0 && songCount > 0;
  const hasEnergy = useMemo(() => tracks.some((track) => track.energy !== undefined), [tracks]);
  const hasFilter = tracks.length > ROWS_PAGE;
  const query = normalise(text);

  const shown = useMemo(
    () =>
      tracks.filter((track) => {
        if (hasKinds && kind !== 'all' && isLong(track.durationSec) !== (kind === 'long')) return false;
        if (energy && energyLevel(track.energy) !== energy) return false;
        if (query && !matches(normalise(`${track.title} ${displayTitle(track.title)}`), query)) return false;
        return true;
      }),
    [tracks, hasKinds, kind, energy, query],
  );

  const kinds: { value: Kind; label: string; count: number }[] = [
    { value: 'all', label: t.discover.kindAll, count: tracks.length },
    { value: 'songs', label: t.discover.kindSongs, count: songCount },
    { value: 'long', label: t.discover.kindLong, count: longCount },
  ];
  const filterLabel = fill(t.discover.filterIn, { name });

  return (
    <div className="flex flex-col gap-3">
      {(hasKinds || hasEnergy || hasFilter) && (
        <div className="flex flex-col gap-3">
          {hasKinds && (
            <div role="radiogroup" aria-label={t.discover.kindFilter} className="flex flex-wrap gap-2">
              {kinds.map((option) => (
                <Pill key={option.value} name={`kind-${stationId}`} checked={kind === option.value} onChange={() => setKind(option.value)}>
                  {`${option.label} (${formatNumber(option.count, lang)})`}
                </Pill>
              ))}
            </div>
          )}
          {hasEnergy && <EnergyFilter value={energy} onChange={setEnergy} />}
          {hasFilter && (
            <div className="relative w-full max-w-[480px]">
              <Search aria-hidden="true" className="pointer-events-none absolute start-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[var(--muted-foreground)]" />
              <input
                type="search"
                dir="auto"
                autoComplete="off"
                maxLength={80}
                value={text}
                onChange={(e) => setText(e.currentTarget.value)}
                aria-label={filterLabel}
                placeholder={filterLabel}
                className="search-input h-11 w-full rounded-full border border-transparent bg-[var(--surface-active)] ps-11 pe-4 text-sm font-semibold text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] hover:border-[var(--border)] focus:border-[var(--foreground)] focus:outline-none"
              />
            </div>
          )}
        </div>
      )}
      <p role="status" className="text-[length:var(--text-meta)] text-[var(--muted-foreground)]">
        {shown.length ? trackCount(shown.length, lang, t) : query ? fill(t.app.noResults, { q: text.trim() }) : t.app.noEnergyMatch}
      </p>
      <TrackRows key={`${kind}|${energy ?? ''}|${query}`} tracks={shown} stationId={stationId} />
    </div>
  );
}

/** `#/all` (and the retired `#/latest`): every track, in All music order. */
export function TrackListView({ energy }: { energy?: EnergyLevel }) {
  const { t } = useLang();
  const { library } = usePlayer();
  return (
    <div className="flex flex-col gap-4">
      <ViewHeading>{t.app.allTracks}</ViewHeading>
      <TrackList tracks={library.tracks} stationId={ALL_STATION} name={t.app.allTracks} initialEnergy={energy} />
    </div>
  );
}

/**
 * A genre's page (`#/station/<id>`): header (art 128, name, count), "Shuffle play" primary and "Play
 * in order" secondary (no Shuffle under 3 tracks), then the list with its controls. A built-in genre
 * with no tracks yet (a hand-typed link) says it is on the way and offers All music.
 */
export function StationPage({ id }: { id: string }) {
  const { t, lang } = useLang();
  const { library, playStation, shuffleStation, stationId, playing, toggle } = usePlayer();
  const category = library.categories.find((c) => c.id === id);
  const builtIn = builtInGenre(id) ?? null;
  const tracks = useMemo(() => stationTracks(library, id), [library, id]);
  if (!category || tracks.length === 0) {
    const title = builtIn ? t.genres[builtIn.nameKey] : t.player.stationEmpty;
    return (
      <div className="grid min-h-[50dvh] place-items-center">
        <ViewHeading sr>{title}</ViewHeading>
        <StateNotice tone="neutral" title={title} body={builtIn ? t.genres.soonBody : t.player.stationEmptyBody}>
          <NoticeButton onClick={() => playStation(ALL_STATION)} primary>
            {t.player.playAll}
          </NoticeButton>
        </StateNotice>
      </div>
    );
  }
  const name = genreName(category, lang, t);
  const current = stationId === id;
  const active = current && playing;
  const canShuffle = tracks.length >= 3;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end gap-5 pt-2">
        <GenreCover ground={genreGround({ category, builtIn })} motif={builtIn?.motif ?? 'generic'} cover={category.cover} className="h-32 w-32 shrink-0 rounded-2xl shadow-2xl shadow-black/50" />
        <div className="min-w-0 flex-1 basis-56">
          <ViewHeading>
            <bdi>{name}</bdi>
          </ViewHeading>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">{trackCount(tracks.length, lang, t)}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {canShuffle && (
              <button type="button" onClick={() => shuffleStation(id)} className={PRIMARY_BTN}>
                <Shuffle className="h-4 w-4" aria-hidden="true" />
                {t.player.shufflePlay}
              </button>
            )}
            <button type="button" onClick={() => (current ? toggle() : playStation(id))} aria-pressed={active} className={canShuffle ? SECONDARY_BTN : PRIMARY_BTN}>
              {active ? <Pause className="h-4 w-4" fill="currentColor" aria-hidden="true" /> : <Play className="h-4 w-4 translate-x-[6%]" fill="currentColor" aria-hidden="true" />}
              {active ? t.player.pause : t.discover.playInOrder}
            </button>
          </div>
        </div>
      </div>
      <section aria-labelledby="station-tracks-title">
        <h2 id="station-tracks-title" className="sr-only">
          {t.app.resultsTracks}
        </h2>
        <TrackList key={id} tracks={tracks} stationId={id} name={name} />
      </section>
    </div>
  );
}

/** Arrow keys move between `[data-result]` controls; Up from the first one returns to the search field. */
function onResultsKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[data-result]'));
  const index = items.findIndex((el) => el === document.activeElement || el.contains(document.activeElement));
  if (index < 0) return;
  e.preventDefault();
  if (e.key === 'ArrowDown') items[Math.min(items.length - 1, index + 1)]?.focus();
  else if (index === 0) document.getElementById(SEARCH_INPUT_ID)?.focus();
  else items[index - 1]?.focus();
}

export function SearchView({ q }: { q: string }) {
  const { t, lang } = useLang();
  const { library, stations } = usePlayer();
  const results = useMemo(() => searchLibrary(library, stations, q, t.player.allMusic), [library, stations, q, t]);

  // No query yet: the search landing is a place to browse: the genres, then every track (30 at a time).
  if (!results) {
    return (
      <div className="flex flex-col gap-8">
        <ViewHeading sr>{t.app.search}</ViewHeading>
        <Genres />
        <section aria-labelledby="search-all-title" className="min-w-0">
          <SectionHead id="search-all-title" title={t.app.allTracks} />
          <TrackRows tracks={library.tracks} stationId={ALL_STATION} />
        </section>
      </div>
    );
  }
  const total = results.stations.length + results.tracks.length;
  const count = total === 1 ? t.app.resultsOne : fill(t.app.resultsMany, { n: formatNumber(total, lang) });
  return (
    <div className="flex flex-col gap-8">
      <ViewHeading sr>{t.app.search}</ViewHeading>
      <p role="status" className="sr-only">
        {total ? count : fill(t.app.noResults, { q: q.trim() })}
      </p>
      {total === 0 ? (
        <div className="grid place-items-center py-10">
          <span aria-hidden="true" className="mb-3 text-[var(--muted-foreground)]">
            <SearchX className="h-10 w-10" />
          </span>
          <StateNotice tone="neutral" title={fill(t.app.noResults, { q: q.trim() })} body={t.app.noResultsHint}>
            <a href={routeHref({ name: 'search', q: '' })} className={LINK_BTN}>
              {t.app.browseAll}
            </a>
          </StateNotice>
        </div>
      ) : (
        <div id="search-results" onKeyDown={onResultsKeyDown} data-scroll-list className="flex flex-col gap-8">
          {results.tracks.length > 0 && (
            <section aria-labelledby="search-tracks-title" className="min-w-0">
              <SectionHead id="search-tracks-title" title={t.app.resultsTracks} />
              <TrackRows key={q} tracks={results.tracks} stationId={ALL_STATION} result />
            </section>
          )}
          {results.stations.length > 0 && (
            <section aria-labelledby="search-genres-title" className="min-w-0">
              <SectionHead id="search-genres-title" title={t.genres.title} />
              <GenreTiles categories={results.stations} result />
            </section>
          )}
        </div>
      )}
    </div>
  );
}

/** Shared track link (`#/track/<id>`): the track is cued (no autoplay); the first tap on Play starts it. */
export function TrackPage({ id }: { id: string }) {
  const { t, lang } = useLang();
  const { library, track: current, playing, toggle, cueTrack, playStation } = usePlayer();
  const track = library.tracks.find((x) => x.id === id);
  const found = Boolean(track);

  // Cue once per opened link (never interrupts music that is already playing).
  useEffect(() => {
    if (found) cueTrack(id);
  }, [id, found, cueTrack]);

  const genresOf = useMemo(
    () => (track ? track.categories.map((cid) => library.categories.find((c) => c.id === cid)).filter((c): c is Category => Boolean(c)) : []),
    [track, library.categories],
  );

  if (!track) {
    return (
      <div className="grid min-h-[50dvh] place-items-center">
        <ViewHeading sr>{t.app.trackNotFound}</ViewHeading>
        <StateNotice tone="neutral" title={t.app.trackNotFound} body={t.app.trackNotFoundBody}>
          <a href={routeHref({ name: 'search', q: '' })} className={LINK_BTN}>
            {t.app.browseAll}
          </a>
        </StateNotice>
      </div>
    );
  }
  const isCurrent = current.id === track.id && Boolean(current.src);
  const active = isCurrent && playing;
  const title = displayTitle(track.title);
  const artist = displayArtist(track.artist, track.title);
  const raw = track.title.trim();
  // "Original title: …": the raw manifest title stays reachable when the cleanup changed it (D19).
  const [rawBefore, rawAfter = ''] = t.app.originalTitle.split('{title}');
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-5 pt-2">
        <TrackArt track={track} className="aspect-square w-40 rounded-2xl shadow-2xl shadow-black/50 sm:w-52" />
        <div className="min-w-0 flex-1 basis-56">
          <p className="text-[length:var(--text-meta)] font-bold text-[var(--muted-foreground)]">{t.app.trackPage}</p>
          <ViewHeading>
            <bdi>{title}</bdi>
          </ViewHeading>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-[var(--muted-foreground)]">
            {artist && <bdi>{artist}</bdi>}
            <TrackChips track={track} lang={lang} t={t} />
          </p>
          {raw !== title && (
            <p className="mt-1 text-[length:var(--text-meta)] text-[var(--muted-foreground)] [overflow-wrap:anywhere]">
              {rawBefore}
              <bdi>{raw}</bdi>
              {rawAfter}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => (isCurrent ? toggle() : playStation(ALL_STATION, track.id))} aria-pressed={active} className={PRIMARY_BTN}>
              {active ? <Pause className="h-4 w-4" fill="currentColor" aria-hidden="true" /> : <Play className="h-4 w-4 translate-x-[6%]" fill="currentColor" aria-hidden="true" />}
              {active ? t.player.pause : t.app.playThisTrack}
            </button>
            <ShareButton track={track} />
          </div>
        </div>
      </div>
      {genresOf.length > 0 && (
        <section aria-labelledby="track-genres-title" className="min-w-0">
          <SectionHead id="track-genres-title" title={t.genres.title} />
          <GenreTiles categories={genresOf} />
        </section>
      )}
    </div>
  );
}

/**
 * "Hidden from rotation ({n})" (spec 5.2): the disliked tracks, a collapsed disclosure at the end of
 * the library. Each row has a restore button; nothing here deletes anything.
 */
function HiddenList() {
  const { t, lang } = useLang();
  const { library } = usePlayer();
  const { disliked, setDisliked } = useCollection();
  const [open, setOpen] = useState(false);
  const tracks = byIds(library, disliked);
  if (tracks.length === 0) return null;
  return (
    <section className="min-w-0">
      <h2 className="m-0">
        <button type="button" aria-expanded={open} aria-controls={open ? 'hidden-list' : undefined} onClick={() => setOpen((v) => !v)} className="disclosure-btn">
          <span>{fill(t.app.hiddenList, { n: formatNumber(tracks.length, lang) })}</span>
          <ChevronDown className={cn('h-4 w-4 shrink-0', open && 'rotate-180')} aria-hidden="true" />
        </button>
      </h2>
      {open && (
        <ul id="hidden-list" className="mt-1 flex flex-col gap-0.5">
          {tracks.map((track) => {
            const title = displayTitle(track.title);
            return (
              <li key={track.id} className="flex min-h-14 items-center gap-3 rounded-lg px-2 py-1.5">
                <TrackArt track={track} className="h-11 w-11 rounded-md" />
                <span dir="auto" className="title-line min-w-0 flex-1 truncate text-[length:var(--text-row)] font-semibold">
                  <bdi>{title}</bdi>
                </span>
                <button
                  type="button"
                  onClick={() => setDisliked(track.id, false)}
                  aria-label={fill(t.app.restore, { title })}
                  className="press tip-host tip-end relative grid h-11 w-11 shrink-0 place-items-center rounded-full text-[var(--foreground)] hover:bg-[var(--surface-hover)]"
                >
                  <Undo2 className="h-5 w-5" aria-hidden="true" />
                  <span aria-hidden="true" className="tip">
                    {t.app.undislike}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/**
 * "Your library": liked tracks first (where the heart sends them), then Recently played, then the
 * tracks hidden from rotation. Everything stays on this device.
 */
export function LibraryView() {
  const { t } = useLang();
  const { library } = usePlayer();
  const { liked, recent } = useCollection();
  const likedTracks = byIds(library, liked);
  const recentTracks = byIds(library, recent);
  const empty = likedTracks.length === 0 && recentTracks.length === 0;
  return (
    <div className="flex flex-col gap-8">
      <ViewHeading>{t.app.library}</ViewHeading>
      {empty ? (
        <div className="grid place-items-center py-10">
          <span aria-hidden="true" className="mb-3 text-[var(--muted-foreground)]">
            <Heart className="h-10 w-10" />
          </span>
          <StateNotice tone="neutral" title={t.app.libraryEmpty} body={t.app.libraryEmptyHint} />
        </div>
      ) : (
        <>
          <section aria-labelledby="lib-liked-title" className="min-w-0">
            <SectionHead id="lib-liked-title" title={t.app.liked} />
            {likedTracks.length > 0 ? <TrackRows tracks={likedTracks} stationId={ALL_STATION} /> : <p className="text-sm text-[var(--muted-foreground)]">{t.app.noLikedYet}</p>}
          </section>
          {recentTracks.length > 0 && (
            <section aria-labelledby="lib-recent-title" className="min-w-0">
              <SectionHead id="lib-recent-title" title={t.app.recent} />
              <TrackRows tracks={recentTracks} stationId={ALL_STATION} />
            </section>
          )}
        </>
      )}
      <HiddenList />
    </div>
  );
}
