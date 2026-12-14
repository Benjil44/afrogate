import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Dock } from '@/components/dock';
import { Hero } from '@/components/hero';
import { ShortcutsDialog } from '@/components/shortcuts-dialog';
import { LibraryState } from '@/components/state-notice';
import { useToast } from '@/components/toast';
import { SEARCH_INPUT_ID, TopBar } from '@/components/top-bar';
import { UpNext } from '@/components/up-next';
import { useDislikeAction, useLikeAction } from '@/components/transport';
import { fill, useLang } from '@/i18n';
import { useCollection } from '@/lib/collection';
import { useCommands } from '@/lib/commands';
import { AD_STATUS_ID, HERO_ID, HERO_PLAY_ID } from '@/lib/ids';
import { usePlayer } from '@/lib/player';
import { routeHref, useHashRoute, type Route } from '@/lib/route';
import { displayArtist, displayTitle } from '@/lib/title';
import { useShortcuts } from '@/lib/use-shortcuts';
import { HomeView, LibraryView, SearchView, StationPage, TrackListView, TrackPage } from '@/pages/views';

/**
 * The page (afrows.com = the radio only), v0.139: ONE document scroll, one centred column
 * (max 1120px, side padding 16px / 24px from 768px). No sidebar, no right panel, no player sheet,
 * no tab bar (spec D3, D4).
 *
 *   TopBar   sticky: brand = Home, search, Library, shortcuts, language
 *   Hero     home route only: the whole player (components/hero.tsx)
 *   UpNext   home route only: five suggestions, up to four picks (components/up-next.tsx)
 *   View     the route's content (home sections, or a sub-route)
 *   Dock     fixed to the bottom on sub-routes, and on home once the hero's transport row is off screen
 *
 * Routes are hash-based (`lib/route.ts`): #/ · #/search?q= · #/library ·
 * #/station/<id> · #/all · #/track/<id> (share links: the track is cued into the hero).
 */
function View({ route }: { route: Route }) {
  switch (route.name) {
    case 'search':
      return <SearchView q={route.q} />;
    case 'library':
      return <LibraryView />;
    case 'station':
      return <StationPage id={route.id} />;
    case 'track':
      return <TrackPage id={route.id} />;
    case 'all':
      return <TrackListView energy={route.energy} />;
    default:
      return <HomeView />;
  }
}

/** Pushes the disliked ids into the engine (the collection provider is a child of the player provider). */
function SkipBridge() {
  const { setSkipIds } = usePlayer();
  const { disliked } = useCollection();
  useEffect(() => setSkipIds(new Set(disliked)), [disliked, setSkipIds]);
  return null;
}

function routeKey(route: Route): string {
  return route.name === 'station' || route.name === 'track' ? `${route.name}:${route.id}` : route.name;
}

/** Focus the hero's PLAY without scrolling. False when the hero is not mounted (a sub-route). */
function focusHeroPlay(): boolean {
  const play = document.getElementById(HERO_PLAY_ID);
  play?.focus({ preventScroll: true });
  return Boolean(play);
}

export function Home() {
  const { t } = useLang();
  const player = usePlayer();
  const { status, track, playing, started, ad, handoverSeq, resumePoint, selectStation, cueTrack } = player;
  const { addRecent } = useCollection();
  const toast = useToast();
  const [route, navigate] = useHashRoute();
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const home = route.name === 'home';
  const ready = status === 'ready';

  // Legacy hashes: `#station=<id>` -> `#/station/<id>`; old landing anchors (`#vpn`, `#pricing`, …) -> home.
  useEffect(() => {
    const hash = window.location.hash;
    if (hash && !hash.startsWith('#/')) window.history.replaceState(window.history.state, '', routeHref(route));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Route change: the document goes back to the top and focus moves to the new view's heading (on
  // home that is the hero's h1). Search keeps focus in its field instead; "back to the player" from
  // the dock asks for PLAY. Runs after the commit, so the new view is in the DOM: no rAF needed.
  const lastRoute = useRef<string>(routeKey(route));
  const wantPlayFocus = useRef(false);
  useEffect(() => {
    const key = routeKey(route);
    if (key === lastRoute.current) return;
    lastRoute.current = key;
    window.scrollTo({ top: 0 });
    if (route.name === 'search') {
      document.getElementById(SEARCH_INPUT_ID)?.focus({ preventScroll: true });
      return;
    }
    if (wantPlayFocus.current && focusHeroPlay()) {
      wantPlayFocus.current = false;
      return;
    }
    wantPlayFocus.current = false;
    document.querySelector<HTMLElement>('#content [data-view-heading]')?.focus({ preventScroll: true });
  }, [route]);

  // Dock title area: go to the player, scroll to the top, focus PLAY (spec 3.3).
  const backToPlayer = useCallback(() => {
    window.scrollTo({ top: 0 });
    if (focusHeroPlay()) return; // already on home
    wantPlayFocus.current = true;
    navigate({ name: 'home' });
  }, [navigate]);

  // Spec 3.4 (the old "Continue listening" card): before the first play the hero shows last
  // session's track; PLAY then continues from the saved position (`lib/play-press.ts`). Once per
  // load, and never over a share link (`#/track/<id>` cues its own track in TrackPage). Cueing loads
  // no audio.
  const resumeCued = useRef(false);
  useEffect(() => {
    if (resumeCued.current || !ready) return;
    resumeCued.current = true;
    if (!resumePoint || started || playing || route.name === 'track') return;
    selectStation(resumePoint.stationId);
    cueTrack(resumePoint.track.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, resumePoint]);

  // Recently played (this browser only).
  useEffect(() => {
    if (playing && track.src) addRecent(track.id);
  }, [playing, track, addRecent]);

  const openShortcuts = useCallback(() => setShortcutsOpen(true), []);
  // `/`: focus the field where it is visible (from 768px, or on the search route); otherwise open search.
  const focusSearch = useCallback(() => {
    const input = document.getElementById(SEARCH_INPUT_ID);
    if (input && input.offsetParent !== null) input.focus();
    else navigate({ name: 'search', q: '' });
  }, [navigate]);
  useShortcuts(openShortcuts, focusSearch);

  // Polite announcements: one live region for the whole page (track change, ad start, wheel opened).
  const [announcement, setAnnouncement] = useState('');
  /** D-13: the wheel's own words for the track it is about to start; used once, cleared by any track announcement. */
  const announceAs = useRef<{ trackId: string; text: string } | null>(null);

  // Commands owned by the shell: L, D, Z from the keyboard; `focus-play` and `announce` from the wheel.
  const like = useLikeAction();
  const dislike = useDislikeAction();
  useCommands((command) => {
    switch (command.name) {
      case 'like':
        return like();
      case 'dislike':
        return dislike();
      case 'undo':
        return toast.runAction();
      case 'focus-play':
        return focusHeroPlay();
      case 'announce':
        // The same sentence twice in a row (the wheel opened again) must still be spoken: a
        // zero-width space makes the text differ without changing what is read.
        setAnnouncement((current) => (current === command.text ? `${command.text}\u200B` : command.text));
        return true;
      case 'announce-as':
        announceAs.current = { trackId: command.trackId, text: command.text };
        return true;
      default:
        return false;
    }
  });

  // A station handed over to All music (D24): say so, keeping a dislike's Undo. Not on mount.
  const seenHandover = useRef(handoverSeq);
  useEffect(() => {
    if (handoverSeq === seenHandover.current) return;
    seenHandover.current = handoverSeq;
    toast.show({ message: t.player.playingFromAll, keepAction: true, durationMs: 6000 });
  }, [handoverSeq, toast, t]);

  // Polite announcement on track change only (not on load, not on progress). Cleaned title (D19).
  const lastAnnounced = useRef<string | null>(null);
  useEffect(() => {
    if (!started || !playing || track.id === lastAnnounced.current || !track.src) return;
    lastAnnounced.current = track.id;
    const own = announceAs.current;
    announceAs.current = null;
    if (own && own.trackId === track.id) {
      setAnnouncement((current) => (current === own.text ? `${own.text}\u200B` : own.text));
      return;
    }
    const title = displayTitle(track.title);
    const artist = displayArtist(track.artist, track.title);
    setAnnouncement(artist ? fill(t.player.nowPlayingAnnounce, { title, artist }) : fill(t.player.nowPlayingTitle, { title }));
  }, [started, playing, track, t]);
  // An ad break: say so once (the music track did not change, so the effect above stays quiet).
  useEffect(() => {
    if (ad) {
      lastAnnounced.current = null; // the track after the break is announced again
      setAnnouncement(t.player.advertisement);
    }
  }, [ad, t]);

  return (
    <div className="app text-foreground">
      <SkipBridge />
      <a
        href="#content"
        className="skip-link"
        onClick={(e) => {
          // Home: the hero (the player). Sub-routes: the view.
          e.preventDefault();
          (document.getElementById(HERO_ID) ?? document.getElementById('content'))?.focus();
        }}
      >
        {t.app.skipToContent}
      </a>

      <TopBar route={route} navigate={navigate} onOpenShortcuts={openShortcuts} />

      <main id="content" tabIndex={-1} className="page-col page-main outline-none">
        {home && <Hero />}

        {/* Up next: directly under the hero, on the home route only, once the library is ready (5.5). */}
        {home && ready && <UpNext />}

        {ready ? (
          <div className={home ? 'page-sections' : 'page-view'}>
            <View route={route} />
          </div>
        ) : (
          // Home shows the library state inside the hero (5.1) and no sections below it.
          !home && (
            <div className="grid min-h-[60dvh] place-items-center py-8">
              <LibraryState />
            </div>
          )
        )}
      </main>

      <Dock home={home} onBack={backToPlayer} />

      {/* The one line every ad-disabled control is described by (hero and dock, every route). */}
      <p id={AD_STATUS_ID} className="sr-only">
        {t.player.adStatus}
      </p>

      {/* At <body> level so it is still heard while a dialog makes the app root inert. */}
      {createPortal(
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {announcement}
        </p>,
        document.body,
      )}

      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
