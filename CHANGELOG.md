# Changelog

## Unreleased

- **Radio e2e suite is green: 130 of 130** (`tests/radio-e2e/`, test code only, nothing deployed). 125 browser tests (2 workers, 23 min) and the 5 `drawWheel` fairness tests (100,000 seeded runs each) pass. Harness fixes: Up next row titles read through a `rowTitle` helper (the "Play next:" prefix and the Persian "،" separator); picked rows compared by title, not position; aria-disabled rows and Spin pressed with `force` (a normal click waited for the spin to end and spun again); only playing audio counts as a track change (the crossfade element preloads while paused); wheel size from the layout box (a turned square's bounding box grows); exact seek-button names; Tab-order test reads focus in one round trip per Tab; messy-title and long-mix tests cue on the track page and check the hero on home; fairness loops count mismatches instead of calling expect() 200,000 times. No app bug was found.

## 0.140.0 - 2026-12-14

- **afrows.com radio: the wheel becomes the Dial, a light wall behind the page, and warm Next (`apps/web` only; spec `docs/design/radio-v0140-wheel/03-final-spec.md`, build log `docs/design/radio-v0140-wheel/04-build-log.md`).** Not deployed by this entry.
  - **Music never stops on a locked phone (owner rule).** The wheel still lands from a timer created in the Spin press. Warm next runs only from media events and one debounced timer: no rAF, `transitionend`, `animationend`, `IntersectionObserver` or visibility in any playback path. The e2e harness now also swallows `animationend` / `animationcancel`.
  - **The Dial** (`components/wheel.tsx`, `styles.css`): a turntable platter 2S wide seen through the record's window.
    - 12 sectors carry their names on the spokes and a label-art medallion each.
    - A stylus lifts and drops, and a two-shot camera pulls wide for the middle of the spin (`wheel-spin` / `wheel-shot` / `wheel-fades` keyframes, 3.2 s on `full`, 2.4 s on `lite`).
    - On landing, a winner outline, a ping and a pop.
    - Open, cancel and hand-back camera moves carry the winner's cover back onto the record.
    - On phones Close is a 44 px chip in thumb reach.
    - On `static` everything is a plain swap.
    - The draw (`lib/wheel.ts`) is unchanged.
  - **Wheel logic.**
    - Result card: "The wheel picked" with the artist or long-mix length, and the title.
    - One live announcement in the wheel's own words.
    - Pause during the spin cues the winner ("Ready · press Play").
    - A winner that is already playing is not restarted.
    - Spin again is guarded for 600 ms and always draws fresh.
    - A failed winner says so and the wheel closes.
    - An ad mid-spin cancels without a result.
    - A short haptic on touch landings.
  - **The light wall** (`components/backdrop.tsx`, `lib/player.tsx`, `components/playback-settings.tsx`): four light pools at the window's edges, coloured from the cover hue (never amber).
    - On desktop they follow bass, mids and highs through a smoothed, slew-limited follower inside the existing analyser frame: opacity only, at most .80.
    - Phones get a slow breathe and no analyser.
    - A new **Background: Animated / Calm** setting (`afrows.bgCalm`, this device only) holds the wall still on any tier.
  - **Warm next** (`lib/warm.ts`, `lib/player.tsx`): once the current track is 30 s ahead (or fully buffered), the spare `<audio>` element loads what Next would play.
    - It uses `preload="auto"`, or metadata only for long mixes and iOS, and is never played early.
    - Manual Next, picks and wheel plays swap to it and start at once.
    - Off with Data Saver, during ads, crossfades and pauses, and while the current track runs low.
    - **`WARM_SWAP_ON_AUTO` ships `false`:** automatic advances keep the cold path or the crossfade (which reuses the warmed element without reloading) until a real locked-phone check on Android and iOS.
  - **Player-wide motion:** the buffering ring breathes and a like sends one ring ping; press feedback was audited (all transport buttons and the pill).
  - i18n: `wheel.picked`, `again`, `pickedAnnounce`, `cued`, `cuedAnnounce`, `failedAfter`, `player.background`, `bgAnimated`, `bgCalm` in fa + en; new `announce-as` command.
  - Tests:
    - e2e W1 to W13, B1 to B4 (`backdrop.spec.ts`, new) and P1 to P7.
    - Unit tests: `apps/web/test/warm.test.ts` (8 cases).
    - Bundle (gzip): JS 51.5 kB, CSS 16.5 kB (v0.139.1: 48.1 / 14.8).

## 0.139.1 - 2026-12-13

- **Radio: the "track unavailable" notice fits a 360 px phone** (`apps/web/src/i18n/en.ts`, `fa.ts`). The hero status line is one 20 px line and truncated the old sentence; the copy is now "Track unavailable. Skipping in 3 s…" / "قطعه در دسترس نیست؛ ۳ ثانیه تا بعدی…" (measured 211 / 217 px of 337 px at 360 px wide).
- **Radio e2e harness repairs** (`tests/radio-e2e/`): the seek slider is located by name (the volume slider is a second one); the first PLAY label is "Start the music"; a `partRe` helper builds regexes from i18n copy with placeholders or "(" safely; Previous is pressed before the 3 s restart point; the long-mix and station tests start on their sub-page and return home to the hero; the Hidden list disclosure is opened before looking for Restore. Timing-sensitive tests still fail under parallel load; the suite is not yet a release gate.

## 0.139.0 - 2026-12-12

- **afrows.com radio redesign: one page built around a record (`apps/web` only; spec `docs/design/radio-v0139/03-final-spec.md`, build log `docs/design/radio-v0139/04-build-log.md`).** The three-panel shell is gone. The page is one centred column that scrolls as a document: a hero player with a spinning record, "Up next" directly under it, a wheel for a random track, then genres and DJ mixes. Not committed or deployed by this entry.
  - **Music never stops in the background (owner rule).** Nothing playback-critical depends on `requestAnimationFrame`, `transitionend`, `IntersectionObserver` or page visibility: auto-advance, picks, dislike-skip, the hand-over of a small station to All music and ads run inside the audio element's own events; the wheel lands by a timer created in the Spin press. Those signals only pause visuals (record, equaliser, backdrop).
  - **Shell and hero** (`pages/home.tsx`, `components/hero.tsx`, `disc.tsx`, `dock.tsx`, `top-bar.tsx`, `seek-bar.tsx`, `transport.tsx`, `mini-player.tsx`, `lib/play-press.ts`, `lib/ids.ts`): document scroll, sticky top bar, the record as a play / pause control with a label that cross-fades on a track change, title, one status line, seek bar (mirrors in Persian), transport, and an action row with dislike, Random and like. The old transport bar and mini bar survive only as a dock that appears when the hero's transport is off screen or on a sub-page.
  - **Up next** (`components/up-next.tsx`, `lib/next.ts`, `lib/player.tsx`): five suggestions worked out on the device; tap up to four to play next, in order. One rule (`peekNext`) answers "what plays next" for auto-advance, Next, the crossfade preload and the "Then:" line. The queue is a disclosure that shows 60 rows at a time.
  - **Random wheel** (`components/wheel.tsx`, `lib/wheel.ts`): borrows the record's place, draws with `crypto.getRandomValues` without modulo bias, never shows one title twice, widens to All music when a station has fewer than eight titles, cancels cleanly for an ad, and is a plain swap on reduced motion.
  - **Like / dislike** (`lib/collection.tsx`, `lib/commands.ts`, `components/toast.tsx`): dislike skips and hides a track on this device, with Undo and a "Hidden" list in Your library to restore from.
  - **Genres** (`lib/genres.ts`, `components/genres.tsx`, `genre-art.tsx`): seven built-in genres (Persian dance, International dance, Love, Hip-Hop, Deep House, Gym, Instrumental) merged with the manifest categories. A genre with tracks is a live tile (open it, or play it with the separate 44px play button); a genre without tracks waits in one quiet "On the way" panel and lights up by itself when the manifest tags a track. Original SVG motifs, no images.
  - **Lists** (`components/track-row.tsx`, `cards.tsx`, `pages/views.tsx`): home no longer renders the 200-row list (it links to "All n tracks"); every list shows 30 rows and grows by 30; rows are memoised and no cover subscribes to the player. Titles are cleaned for display everywhere (the track page keeps the original under "Original title"); station pages offer Shuffle play and Play in order.
  - **Covers v2** (`components/art.tsx`, `styles.css`): CSS-only covers from ten hues, two tones and six ground motifs keyed by series; thumbnails show the episode number or the motif only, never a clipped word.
  - **Motion tiers** (`motion/tier.ts`): `static` is now only for prefers-reduced-motion; Save-Data and low-memory devices get `lite` (the record still spins, CSS only, no glass, no analyser). The ambient colour animates on `full` only.
  - **Removed:** `components/sidebar.tsx`, `now-playing.tsx`, `player-sheet.tsx`, the shelf / card components, the `#/latest` view (it opens All tracks), the old shell CSS, twelve retired copy keys, and the unused `react-router-dom` dependency (routing is the small hash router in `lib/route.ts`).
  - **Settings popover** (`components/playback-settings.tsx`): under 1024px it also holds Shuffle and Repeat, and it says once that suggestions are worked out on this device.
  - i18n: `upnext.*`, `wheel.*`, `genres.*` and the like / dislike copy added in fa + en; `discover.playInOrder` added.

## 0.138.0 - 2026-11-27

- **afrows.com discovery + favourites UX pass (`apps/web` only, deployed to afrows.com).** Makes the player's existing depth engine *feel* as capable as it is: surfaces that were built but hidden now appear, and the heart finally tells you where it put things. Engine, manifest loader, Media Session and motion tiers unchanged; every new surface is self-hiding, so the small live catalogue never shows an empty row.
  - **Favourite confirmation** (`components/toast.tsx` (new), `main.tsx`, `components/transport.tsx`): tapping the heart now raises one transient toast — "Saved to Your library" with a **View** link to `#/library`, or "Removed from Your library". One at a time, announced politely (`role="status"`), auto-dismiss 4 s, centred above the player bar (and the phone mini/tab bars). Glass on the `full` tier, solid card elsewhere; no animation on `static`/reduced-motion. Fired from the single shared `LikeButton`, so it covers the player bar, now-playing panel and phone sheet alike.
  - **"Your library" is now the one home for a listener's tracks** (`pages/views.tsx` `LibraryView`): liked mixes first (the heart's destination), then **Recently played** below. Empty only when both are; when nothing is liked yet it shows a short hint instead of a bare page.
  - **Browse by mood on Home** (`pages/views.tsx` `HomeView` + `MoodBrowse`): a coloured tile per energy band (Calm / Medium / High) that has at least one track, linking to the All-tracks view pre-filtered to it. Hidden entirely when the catalogue carries no energy data. Deep-linkable + shareable via `#/all?energy=<band>` (`lib/route.ts` gains `energy` on the `all` route; `TrackListView` seeds its filter from it).
  - **Stations row returns, but only when earned** (`pages/views.tsx` `StationsShelf`): a category browse row on Home that renders nothing until the Borjino manifest publishes real categories (`stations` minus the synthetic "All music"). It lights up automatically the moment tagging flows through — no further radio change needed.
  - i18n: `savedToLibrary` / `removedFromLibrary` / `view` / `dismiss` / `noLikedYet` / `browseMood` added in fa + en.

## 0.137.0 - 2026-11-26

- **afrows.com "Spatial Depth" redesign (2030 direction; `apps/web` only, deployed to afrows.com).** A living, depth-based interface where the playing track drives the whole environment. All new motion is gated by the existing tier system (`full` / `lite` / `static`) — the glass blur renders only on the `full` tier (capable desktops); tablets, phones and reduced-motion/low-power keep the solid `--card` panels, so none of them pay for `backdrop-filter`. Engine, routing, manifest loader, Media Session and i18n unchanged.
  - **Living backdrop** (`components/backdrop.tsx`, `styles.css`): a fixed layer behind the shell, two large radial washes derived from the current `--station` colour that slowly drift (42s / 54s) and breathe faintly with the analyser `--level` on the full tier. The `--station` colour already animates (800ms), so the room re-tints as one calm sweep on every track change. Pure CSS/compositor (no WebGL). `static` tier = one still gradient.
  - **Glass panels** (`styles.css` `html.motion-full .panel` + player bar + overlays): translucent, blurred surfaces (two elevations) that sample the backdrop through `backdrop-filter`, with a top-edge light catch and depth shadow. `background-color` (not the `background` shorthand) so the `--station` radial wash on the now-playing column / bar is preserved. Solid `--card` fallback on lite/static.
  - **Pointer parallax**: `--px`/`--py` written to `<html>` by a single rAF-throttled `pointermove` listener (full tier only, off the React render path); backdrop layers lean via the `translate` property while the drift rides `transform`, so the two compose. `--rtl-sign` flips the horizontal lean for RTL; the washes mirror.
  - **Now-playing cover**: floats on a depth shadow plus a soft halo of the current `--station` colour that recolours with the track (box-shadow, so it spills past the cover's clip).
  - **Fix**: big covers (now-playing / player sheet) wrap the series name to two balanced lines instead of truncating to "ROKOSHAA VIB…" (`.art-big .art-series`).

## 0.136.0 - 2026-11-23

- **Voice ads between tracks on afrows.com (Borjino plan `music-v2/06_ADS_AND_PLACES_PLAN.md` §3, Builder B).** `apps/web` only; not built on the authoring laptop, not deployed. With no feed (404 / invalid / `enabled:false` / empty `ads`) the player behaves exactly as 0.135.0.
  - **Feed** (`lib/tracks.ts` `loadAdFeed`, `VITE_ADS_URL` override): `https://media.borjino.com/music/ads.v1.json`, fetched with the library and every 15 min; any failure clears it (stale ads never keep playing). Validated in `lib/ad-schedule.ts`: settings `every_n_tracks` 1–20, `min_minutes_between` 1–120 (required), `per_break` 1–3 (default 1), `max_per_hour` 0–12 (default 4, 0 = no ads at all), `max_duration_s` 5–60; ads `{id, url|file, duration_ms|duration_s, gain_db -30..12, active_from, active_until}`. URLs must be `ads/<name>.<audio ext>` under the media base or absolute on the media host; titles are never read; ads over `max_duration_s` (hard 60 s) are dropped.
  - **Rule** (pure functions, `lib/ad-schedule.ts`): a break is considered only after a track ends naturally (or auto-advances through a crossfade), never after Next / Previous / a pick and never before the first track. Due when tracks since the last break >= `every_n_tracks`, or one track has ended and `min_minutes_between` passed since the last break (or since listening started); needs fewer than `max_per_hour` ads in the last 60 min and an ad inside its date window. `per_break` distinct ads, round-robin. Counters in localStorage `afrows.ads` (try/catch), so cadence and hourly cap survive a reload.
  - **Playback** (`lib/player.tsx`): when a break is due the crossfade is skipped so the track ends; the ad plays on the active element at user volume x `gain_db` (same gain path as the music, no fades); then the next track starts. During an ad the UI shows "Advertisement" / «آگهی» with "The music continues after this message"; Next, Previous, seek (buttons, keyboard, lock screen) and Like are disabled; pause / resume work; picking a track or station ends the break. Media Session shows "Advertisement" with only play / pause. An ad that errors, is refused or makes no progress for 5 s is skipped and the music continues. Screen readers hear "Advertisement" once per break. No analytics or beacons.
  - Tests: `node --test apps/web/test/ad-schedule.test.ts` (10 cases: cadence 2/4/6, max_per_hour 0 = no ads, nothing before the first track, minutes rule, hourly cap across a reload, per-break round-robin, date window, empty / invalid / disabled feed, URL and length validation, corrupt storage).

## 0.135.0 - 2026-11-23

- **Afrows Radio phase 2 (design `afrows-player/01_PLAYER_UX.md` P2).** `apps/web` only; not built on the authoring laptop, not deployed. Manifest v2 fields are used when present; the v1 `tracks.json` fallback keeps working (no chips / energy filter then).
  - **Search** (`lib/search.ts`, `components/top-bar.tsx`, `pages/views.tsx`): instant results grouped Tracks (rows) then Stations; normalisation folds case, Arabic/Persian letter variants (ي/ى->ی, ك->ک, ة->ه, hamza/madda forms), diacritics, tatweel, ZWNJ/ZWJ/bidi marks and Persian/Arabic-Indic digits; every query word must match (also across removed spaces). Title-prefix matches rank first. Keyboard: `/` focuses, Esc clears, Down moves into the results, Up/Down move between them (Up from the first returns to the field), Enter in the field plays the first track (or opens the first station). Result count is a polite status; empty state kept.
  - **Station pages**: hero tinted with the category colour (fades into the panel so text stays on the dark card), Play / Pause and Shuffle play (`shuffleStation`), numbered track list (`components/track-row.tsx`) with duration, BPM and energy chips (text labels, BPM as an LTR island). **All tracks** is now a list with Energy quick filters (All / Calm 1–2 / Medium 3 / High 4–5), shown only when the manifest has energy.
  - **Continue listening**: station, track and position saved to `afrows.resume` (every 5 s while playing, on pause, on pagehide; try/catch, validated on read). Home shows a Continue card until something plays; it resumes at the saved second (from the start if within 10 s of the end).
  - **Share links**: `#/track/<id>` route opens a track page and cues the track without autoplay (never interrupts music already playing); the first tap plays it. Share button (now-playing panel, phone sheet, track page): `navigator.share`, else copy the link (Clipboard API, then a textarea fallback), else the link is shown to copy by hand; feedback is a visible bubble that is also a status region.
  - **Crossfade**: two audio elements, volume ramps over 3 s or 6 s; setting off / 3 s / 6 s stored in `afrows.crossfade` (default 3 s on the desktop `full` tier, off elsewhere). Not offered where element volume is read-only (iOS). Skipped for repeat-one and the end-of-track sleep timer; if the browser refuses the second element's play() the fade is undone and the normal advance runs. With the desktop analyser each element has its own GainNode (level applied once in every browser). Media Session metadata / position follow the active element.
  - **Sleep timer**: 15 / 30 / 60 min or end of track (this session only), with the crossfade setting in one dialog behind a moon button (player bar, phone sheet header); the button shows the remaining time in its label.
  - New fa + en strings in the typed i18n layer; all new controls are >= 44px with accessible names; track-change live region unchanged.

## 0.134.0 - 2026-11-22

- **afrows.com redesigned as a streaming-app shell (original Afrows design; other apps were inspiration only — no copied logos, names, colours, artwork or copy).** `apps/web` only; not deployed. Engine, manifest v2/v1 loader, Media Session, shortcuts, library/playback states and the reduced-motion tier are unchanged.
  - **Shell** (`pages/home.tsx`, `styles.css`): `100dvh` grid of rounded panels (12px radius, 8px gaps); the page never scrolls, only the main panel and side lists do. >= 1280: sidebar (nav + "Your library") | main | now-playing column over an 80px player bar. 768–1279: icon-only sidebar (labels as accessible names + focus tooltips), now playing opens as an end-side sheet from the bar. < 768: main panel, mini player (opens the full player sheet; Back / swipe close kept) and a bottom tab bar (Home, Search, Library).
  - **Routes** (`lib/route.ts`, hash only): `#/`, `#/browse`, `#/search?q=`, `#/library`, `#/station/<id>`, `#/all`, `#/latest`; legacy `#station=<id>` is mapped, old landing anchors go home. Focus moves to the view heading on navigation (not while typing a search); the panel scrolls back to the top.
  - **Search** (`components/top-bar.tsx`): big rounded field, client-side filter over title / artist / category names in both languages (case-insensitive, Persian/Arabic letter variants and ZWNJ folded), `/` focuses it, Esc clears; results as station + track grids, or "Browse all" when empty, "Nothing found" with a hint.
  - **Rows** (`components/cards.tsx`, `pages/views.tsx`): Recently played, Stations (only when the manifest has real categories), Latest mixes (manifest order reversed — assumed publish order), All tracks (only when there are more than 10). Empty rows are hidden and a single card is never shown as a row (grid instead); "Show all" opens the grid view. Track cards are one button (play / pause); station cards are links to the station page plus a separate always-visible play button; names sit on a dark scrim for contrast.
  - **Art** (`components/art.tsx`): covers are mostly null, so cards use a generated gradient from the category colour (or a palette slot picked from the id) with the title initials.
  - **Your library** (`lib/collection.tsx`): liked tracks and recently played (20) in this browser's localStorage only (try/catch; works in memory when storage is blocked); heart toggles in the bar, now-playing panel and phone sheet; empty state with a hint in the sidebar and the library view.
  - Removed the old single-screen station rail / chips / grid / station view and header components. Page title / description now say "Afrows Radio" / «رادیو افروز».

## 0.133.0 - 2026-11-22

- **afrows.com is the radio only (owner decision 2026-11-22: "afrows.com is radio, app.afrows.com is the VPN").** `apps/web` only; app.afrows.com and everything else untouched. Not deployed.
  - Removed the "Get Afrows VPN" header button, the VPN sheet and everything only it used: promo bar, pricing, apps and FAQ sections, section heading, collapse, the rail's VPN line, the empty-library VPN button, the `side` overlay variant, their CSS, and the i18n `promo` / `radio` / `pricing` / `apps` / `faq` blocks, the VPN player strings and the unused brand strings.
  - Header is now minimal: equalizer logo + "Afrows Radio" / «رادیو افروز» (new `brandRadio`), keyboard-shortcut help, language toggle. Document title follows (`Afrows Radio — Persian music and DJ mixes` / `رادیو افروز — موسیقی فارسی و میکس‌های دی‌جی`).
  - Legacy `#vpn` / `#pricing` (and other old landing anchors) land on the player and are cleared from the URL; `#station=<id>` is unchanged.
  - Verified by search: the only network call in `apps/web` is the manifest fetch from `https://media.borjino.com/music/` (audio and covers from the same host); nothing calls or links app.afrows.com.

## 0.132.1 - 2026-11-22

- **Player P1 fixes from the Test PC render (apps/web, not deployed).**
  - Phone (390x844) library error / empty notice no longer overflows the inline-end edge: the phone state container is a centred flex box with `min-width: 0` and inline padding, the notice is `width: 100%` capped at `max-w-sm` with `mx-auto`, and its title / body wrap (`overflow-wrap: anywhere`). Same guard on the tablet/desktop notice wrapper.
  - Phone mini bar stays hidden while the library is loading / failed / empty, per the design (it appears once a track exists; no dead control under the Retry notice).
  - The phone player sheet now closes with the Back button (it pushes its own history entry; URL rewrites keep `history.state`) and with a downward swipe on its header or cover (the seek bar and queue keep their own gestures; no drag motion on the `static` tier).

## 0.132.0 - 2026-11-22

- **afrows.com becomes a one-screen music player (P1 of design `afrows-player/01_PLAYER_UX.md`); the scrolling landing is gone.** `apps/web` only, NOT built or deployed from this change (typecheck/build pending on the Test PC).
  - **Shell:** `100dvh` grid, document never scrolls; only the station list and the queue scroll (`overscroll-behavior: contain`). >= 1280px: stations rail | now playing | up next over an 80px transport bar; 1024-1279: station chips + queue column; 640-1023: chips + "Up next" toggle panel; < 640: station grid -> station list, 64px mini bar -> full player sheet. v1 / no categories: rail and chips hidden, hero widens.
  - **Manifest v1 + v2** (`lib/tracks.ts`): fetches `tracks.v2.json` first (Borjino contract: categories with `{fa,en}` names, `#RRGGBB` colour, key-slug ids <= 40 chars, <= 50 categories, <= 5 per track, optional integer `bpm` 40-250 / `energy` 1-5) and falls back to the v1 `tracks.json` array on 404 / invalid / empty. Defensive validation: types, lengths, `#RRGGBB` only, media URLs = safe file names or http(s) on the media host only (no credentials). A synthetic "All music" station is always first; empty categories are hidden.
  - **Player** (`lib/player.tsx`): station, queue, shuffle (current first), repeat off/all/one, volume + mute (localStorage), previous restarts after 3 s, autoplay-blocked first-tap Start, buffering spinner inside Play only, track error -> "Unavailable" + one auto-skip after 3 s then an inline Retry, offline notice + resume on `online`, manifest auto-retry on `online`. Media Session: artwork, album = station, `seekto` / `seekbackward` / `seekforward`, `setPositionState` <= 1/s. Analyser still `full` tier only (phones keep plain `<audio>` for lock-screen playback).
  - **Keyboard:** Space/K, Left/Right +-10 s (Right is always forward, also in RTL), Shift+arrows or N/P tracks, Up/Down volume, M, S, R, `?` opens the shortcuts dialog; physical key codes so a Persian layout works; inactive while typing or while a sheet/dialog is open.
  - **"Get Afrows VPN"** header button (secondary) opens a full-height sheet with the existing promo bar, pricing, apps and FAQ sections (moved; scroll-driven gsap effects removed because the sheet scrolls in its own container). `#vpn` / `#pricing` deep links open it; music keeps playing. `#station=<id>` selects a station.
  - **Removed:** fake radio dial, hero / radio / deck / features / CTA sections, footer, nav, scroll progress, Lenis and the gsap engine (no "fx" chunk is built any more; `gsap` / `lenis` remain in `package.json` until the lockfile can be regenerated).
  - **a11y / i18n:** all copy in the typed `player` namespace (fa + en); logical CSS; seek / volume / clocks and key names are LTR islands; titles in `<bdi>`; sheets are portalled with focus trap, Esc, focus restore and an inert app root; polite live region for track changes; 44px touch targets; focus tooltips for icon buttons; `static` tier / reduced motion disable transitions and loops.

## 0.131.2 - 2026-11-21

- **Billing-safety fix (fail-closed): the "Germany Fast x2" (DEF) subscription link is now emitted ONLY when the DEF 2x meter is enabled.** Flagged in the Stage-1 review. `buildEntryLinkSet` emitted the direct DEF REALITY entry whenever `AFROWS_DEF_DIRECT_ENABLED` was truthy (via `readAfrowsGermanyFastEnv`), without requiring `AFROWS_DEF_MGMT_ENABLED` (the flag that drives both DEF provisioning and 2x metering). An operator who set `AFROWS_DEF_DIRECT_ENABLED=true` WITHOUT the meter would have shipped the fast link to every entitled customer while their 2x usage went uncounted → free (unmetered) premium traffic. The link emission is now gated on the DEF-meter predicate (inline equivalent of `isDefMgmtEnabled`, same `AFROWS_DEF_MGMT_ENABLED` truthy semantics). This is the first true link-layer meter coupling — the `isUsMgmtEnabled` check in `billing.service.getConfiguredServers` is an admin-write / dashboard-readout guard that does not gate the subscription link. Before: `AFROWS_DEF_DIRECT_ENABLED=true` alone ⇒ fast link present, no meter. After: fast link present **iff** both `AFROWS_DEF_DIRECT_ENABLED` AND `AFROWS_DEF_MGMT_ENABLED` are truthy. No change to the meter logic, the 2x multiplier, enforcement latency, or any other entry. The meter env (`AFROWS_DEF_MGMT_ENABLED`) still defaults off; nothing deployed.
  - **Known gap routed to a separate follow-up (CTO, not fixed here):** the USA subscription link in `buildEntryLinkSet` is emitted on `readAfrowsUsEntryEnv(env)` alone and is NOT yet gated on `isUsMgmtEnabled`, so it carries the same latent unmetered-link risk (USA entry on + USA mgmt off). Latent, not an active incident (USA is slated to be disabled in the pending deploy). To be fixed the same fail-closed way under its own change.
  - Tests: `test/afrows-entry-link.test.ts` gains two cases proving DIRECT on + meter off ⇒ no `Germany Fast x2` link, DIRECT on + meter on ⇒ link present (right after the Cloudflare Germany entry). Updated the pre-existing `test/germany-fast-def.test.ts` link-set case to enable the meter (it previously encoded the pre-fix behavior). Full backend suite **1120 pass**, typecheck clean.

## 0.131.1 - 2026-11-21

- **Stage-1 readiness sweep of the money-maker bundle (0.126-0.131) - one real migration bug fixed, runbook + env docs added.**
  - **Fix: migration `0070_monetization_levers.sql` backfills were not re-run safe.** The deploy runner re-applies every `.sql` on every deploy (no ledger), so the one-time backfills (grace cap, `cycle_start_used_bytes` estimate, `lapsed_at`, `renewal_notice_mask`) would have re-run on the NEXT deploy, overwriting live cycle anchors and masks (wrong cycle-%, silently suppressed or re-armed notices). They are now guarded by a first-run flag computed before the ALTERs (`renewal_notice_mask` column absent). Schema DDL is unchanged. Not exercised against a live Postgres here (none available); verify with the runbook query.
  - Documented the money-lever kill-switches (`AFROWS_GRACE_ENABLED`, `AFROWS_USAGE_RECEIPT_*`, `AFROWS_RENEWAL_LADDER_ENABLED`, four `*_BONUS_ENABLED`, `AFROWS_MONTHLY_EXPIRY_ENABLED`, `AFROWS_LOW_QUOTA_ALERT_LEGACY`) in `.env.example` and `infra/ubuntu/afrows.env.sample` (all default on).
  - Added `.claude/stage1-deploy-runbook.md` (ordered deploy + staged Germany Fast x2 enablement + rollback).

## 0.131.0 - 2026-11-21

- **Refined the two customer renewal-nudge messages to the owner's exact intent (copy only — no billing-logic change).** Persian-only, short, warm, Persian digits; all strings stay in the typed i18n layer (`telegram/telegram-i18n.ts`), none hardcoded. No new placeholders were introduced (the renderer leaves an unknown `{token}` literal, so every token used is one the builder provides).
  - **`notify.usageReceipt` (50%-used, not-renewed receipt notice).** Rewrote the Persian body to the owner's intent "you've used {percent} of your {plan} and haven't renewed yet — to stay connected, pay card-to-card, then send the receipt photo". Keeps the warm named greeting, the tap-to-copy `<code>{card}</code>` + holder, the `پرداخت کردم — ارسال رسید 🧾` button (unchanged → drops into the existing `afws:buy` receipt→approve flow), and the "stays active for 24h" grace reassurance. Now names the package-pick step ("دکمه پایین رو بزن، بسته‌ات رو انتخاب کن و عکس رسید رو بفرست") so a notice-initiated renewal isn't surprised by the picker. Dropped the unused `{remaining}` token from the template (still passed as a raw var; harmless).
  - **`notify.renew.expiry3d` / `notify.renew.expiry1d` (pre-expiry T-3d / T-1d reminders).** Tightened to "your subscription is almost up, renew now to keep your data and connection" and added a soft early-renewal bonus nudge (`🎁 با تمدید زودهنگام هدیه هم می‌گیری` / "renew early and get a bonus too"). Both rungs fire inside the early-renewal window (expiry ≤ 72h ⇒ `nearExpiry`), where a prior-paid renewal with headroom is +10% eligible (`billing/approval-bonuses.decideEarlyRenewal`); wording is kept SOFT ("a bonus", not "10%") because a never-paid account near expiry is not percentage-eligible, so no hard number is promised. **Flagged for CTO check** before deploy.
  - **Verified the Telegram receipt-image flow is end-to-end for notice-initiated payments — no code gap.** Both notices carry a tappable `afws:buy` button → `screenBuy` (package list) → `handleBuyPick` sets the per-user pending-charge state → payment screen (re-shows the card) → the customer sends the receipt **photo** → `handlePhoto` sees `awaitingCharge(state)` and calls `createPendingTopupInTransaction` (status `pending`, `receipt_file_id` stored, 24h capped grace granted) → pushed to the superadmin (or seller) approval queue → approve credits quota + clears grace. The notice path shares the identical menu flow; the only nuance (the customer must pick a package after tapping, since the notice pre-selects none) is now covered by the copy. No state/handler change was needed.
  - Tests: extended `test/usage-receipt.test.ts` to assert the refined intent (used-% + "هنوز تمدیدش نکردی" + card-to-card + "عکس رسید رو بفرست", still Persian-only). Full backend suite **1118 pass**, typecheck clean. Nothing deployed; no Telegram messages sent.

## 0.130.0 - 2026-11-21

- **New customer exit "Germany Fast x2" — a direct VLESS+REALITY entry on a Germany VPS (46.249.98.221:8443), metered 2x (billing-critical).** It appears in every entitled customer's subscription labelled exactly `Germany Fast x2`, directly after the Cloudflare Germany entry, and burns the customer's GB quota at double rate. Cloned from the USA direct-REALITY 2x exit pattern end to end — no new mechanisms. Reuses the `germany` link kind + `access_germany` gate (no new `CustomerServerKind`, no shared/dashboard/migration for access). REALITY params: SNI `www.speedtest.net`, **fp `chrome`** (the box runs xray 26.11.9, where the `ios` uTLS fingerprint fails the REALITY handshake), `PBK`/`SID` public, server private key never leaves the box. Default FP, multiplier and all flags default **off/safe**; nothing deployed, `db:migrate` not run.
  - **Distinct ledger (never collides with the Cloudflare Germany meter):** ledger source `de-fast-xray`, baseline table `client_usage_def_baseline`, inbound `afrows-def-reality:8443`. Reusing `germany-xray` / `client_usage_de_baseline` would corrupt both Germany baselines; the two counters are fully independent. The 2x lives only in `applyRemoteUserUsage` via `site.multiplier` (default 2, clamp 1..10, env `AFROWS_DEF_USAGE_MULTIPLIER`); the idempotency key stays `${clientConfigId}:${cumulative}` scoped by the new source, so the `(source, idempotency_key)` unique index keeps the three exits' identical keys apart. Migration `0071_client_usage_def_baseline.sql` adds the baseline table and `'de-fast-xray'` to the `client_usage_events.source` CHECK (idempotent, keeps every older source).
  - **Gating (billing-critical):** the entry env (`AFROWS_DEF_DIRECT_ENABLED`, prefix `AFROWS_DEF_DIRECT_*`) and the mgmt/meter env (`AFROWS_DEF_MGMT_ENABLED`, which drives BOTH provisioning and metering) both default off and the deploy enables them together — never the link alone, or Germany-Fast traffic is free. New `DefMgmtService` (SSH forced-command channel to `afrows-def-reality:8443` over the `afrows-def-mgmt` alias, own circuit breaker) provisions every active under-quota config and is wired into the provisioning sweep (3rd remote exit, kind `germany`), the usage meter (3rd metered site, 2x), and every enforcement cut-site (`revokeClientConfig` + over-quota/inactive `rmu`), so an over-quota or deleted user is cut on the DEF box too. **Enforcement latency:** recorder tick (30 s) + `AFROWS_DEF_USAGE_INTERVAL_SECONDS` (default 60 s, clamp 15..3600) + one `rmu` ≈ 95 s worst case while the link is up; a DEF outage never delays Germany or the USA (independent timer/breaker/baseline per site).
  - **Infra kit `infra/germany-fast/`** (cloned from `infra/usa/`): the `afrows-def-reality:8443` REALITY inbound config (private key rendered on-box, never in the repo), the `afrows-def-mgmt-cmd` forced-command wrapper (`read-usage`/`rmu`/`adu`, maintains the inbound's clients + mirrors to `config.json`, only touches `cc_<uuid>@afrows`), `afrows-def-usage-recorder.service` reusing `scripts/afrows-de-usage-recorder.py` → `/var/lib/afrows/def-usage.json`, `install.sh`, a tcp/8443 firewall note, and the `61-afrows-def-mgmt.conf` ssh alias for the backend host. New `AFROWS_DEF_*` keys documented (default off) in `.env.example` and `infra/ubuntu/afrows.env.sample`.
  - Tests: new `test/germany-fast-def.test.ts` (13: the REALITY env reader incl. fp-default-chrome and the exact label, the 2x multiplier delta→billed, the distinct source/baseline with no collision vs germany-xray/usa-xray, the mgmt alias/adu contract, and the migration). Full backend suite **1118 pass**, typecheck clean.

## 0.129.0 - 2026-11-14

- **Germany (DE) VLESS entry is now self-healing — it can no longer silently die on a reboot or drift.** Root cause of the 2026-11-14 outage: Germany customers were provisioned to the DE xray runtime-only (`xray api adu`), the box rebooted and wiped them, and the backend's push channels were dead — the SSH mgmt path is `port 22: connection refused` from the backend (the shared Hexogate box firewalls the backend's source IP; Afrows must never touch that firewall), and the direct-API endpoint was unset. The only thing left was a stale hand-edited `config.json` from Oct-5, so every post-Oct-5 customer got "connects, zero internet" (WS/TLS handshake OK via Cloudflare, VLESS UUID unknown to xray → dropped). Immediate fix: resynced `config.json` to the 22 authoritative entitled UUIDs (backup `config.json.bak-20261114-112419`). Durable fix below.
  - **Enable the on-box Germany edge agent** (`scripts/afrows-de-edge-agent.py`, new install kit `infra/germany/`). It pulls `GET /api/edge/de/clients` from the backend **over Cloudflare** (`https://app.afrows.com`) — the one path the Hexogate firewall does not block — reconciles the local `afrows-de-ws` + `afrows-de-xhttp` inbounds, and **mirrors the set into `config.json`** (atomic), so a reboot/restart reloads the correct allow-list and any drift self-heals within one interval (~60s). The backend half (`EdgeController`/`EdgeService`, `EdgeTokenGuard`) was already live.
  - **Agent fixes (were latent, chain/billing-critical):** it now manages ONLY `cc_<id>@afrows` customer users and **preserves every other client** (critically `afrows-chain@afrows`, the Iran→DE relay) on **both** inbounds; and a mandatory **empty-pull guard** + **shrink cap** refuse to act when a 200 returns zero or a suspiciously collapsed set (a backend blip would otherwise `rmu` every customer and rewrite config to empty). Reviewed by the CTO agent (NO-GO→conditional GO; the empty-pull guard was a blocking finding, now applied).
  - **Metering single-path (billing):** the agent reports Germany usage over Cloudflare (`POST /api/edge/de/usage`) — which also fixes billing, since the old SSH `read-usage` pull is dead and Germany traffic was going uncounted. On deploy the box's `afrows-de-usage-recorder.service` is stopped (it `-reset`s the same xray counters the agent reads) and the backend's `AFROWS_DE_USAGE_ENABLED` is set false (so a future firewall reopen can't double-count or retroactively over-bill the frozen buffer). No customer-facing change; nothing Hexogate touched (Afrows paths only: `/usr/local/bin`, `/etc/afrows`, `/etc/systemd/system`).

## 0.128.0 - 2026-11-13

- **Three approved revenue levers for the Telegram bot, shipped as one batch (billing-critical).** Decimal GB throughout (1 GB = 1e9); `quota_limit_bytes` NULL = UNLIMITED (never cut, never bonus). Nothing fires outreach at deploy — the `0070` mask + `lapsed_at` backfills pre-arm every already-crossed rung. Each lever is behind its own `AFROWS_*_ENABLED` kill-switch (default on). Reviewed and locked by the CTO acceptance review; C1–C6 + the HARD GATE applied.
  - **Lever A — capped receipt grace + early renewal.** Receipt grace (migration `0068`) now has a byte CAP = min(10% of the plan, 3 GB) so it can no longer be farmed for unlimited free data. The shared fail-closed enforcement fragment (`billing/grace.ts` `inGraceAllowanceSql`) replaces all SIX grace clauses in `xray-usage-metering`, `wireguard-metering` and `xray-provisioning`: in grace only while `used_bytes < quota_limit_bytes + COALESCE(grace_cap_bytes, 0)` — a NULL cap grants ZERO overage, so the migration backfills `grace_cap_bytes` for every in-flight grace row BEFORE deploy (HARD GATE). A penalized reject sets `grace_blocked_until = now()+30d` (no new grace while locked); an operator pardon (`reject penalize=false`) clears it. **Early renewal (Q1):** a renewal inside the early-renewal window (cycle ≥80% used OR expiry ≤72h, Q2) EXTENDS the month (`expires_at = old_end + durationDays`) and carries the leftover instead of forfeiting it, and grants **+10%** — gated to the eligible path only; every other top-up keeps the default keep-end-date/forfeiture rule.
  - **Lever B — renewal ladder + cycle-anchored usage receipt.** New `RenewalLadderNoticeService` (5-min tick, mirrors `LowQuotaAlertService`) nudges Telegram-linked accounts up a per-cycle ladder — usage 80/95/100% and expiry T-3d/T-1d, each rung once per cycle via `customer_accounts.renewal_notice_mask` (reset to 0 on purchase); it also owns `lapsed_at` maintenance (C3, the only place). Cycle usage = `(used − cycle_start) / (quota − cycle_start)`. The existing 50% usage receipt moved to the SAME cycle percentage. The low-quota `low`+`exhausted` pushes and the monthly **T-1d reminder** are RETIRED (C6, Telegram-linked only — the ladder supersedes them); the monthly **forfeiture sweep** and the post-expiry **`ended`** notice are kept.
  - **Lever C — buyer approval bonuses.** On a Telegram top-up approval the BUYER can get a percentage bonus — **first_purchase 20%** XOR **early_renewal 10%** XOR **win-back 15/20/25%** (lapse d14-29 / d30-59 / ≥60; requires a prior approved PAID top-up, once per 90 days; never-paid trial lapsers excluded, Q5) — PLUS a fixed **invitee_referral 2 GB** (referred buyer's first paid, once ever, stacks). Total buyer bonus is capped at 100% of the package (percentage clamped first, then invitee; Q9). The prior-paid check looks beyond `telegram_topup_requests` across EVERY paid-credit seam — paid `payment_orders` (payment-order allocation + reseller package sales), the reseller GB-charge `reseller_wallet_ledger` `sale_debit` row, and the admin `quota_charge_events` volume-charge ledger — so any prior paid acquisition disqualifies `first_purchase`/`invitee_referral` and a self-paid top-up can't farm them within 72h. The inviter DATA reward (`0069`) is unchanged and credited separately. Reseller-settled approvals are excluded from ALL buyer bonuses and the invitee bonus (Q7).
  - **C1 — one cycle anchor, hooked on real purchases only.** `billing/cycle-anchor.resetCycleOnPaidCredit` (sets `cycle_start_used_bytes = LEAST(used, quotaAfter)`, `renewal_notice_mask = 0`, `lapsed_at = NULL`) is hooked at the payment-order allocation, reseller package sale, reseller GB charge, admin paid charge and the Telegram approval base credit — NOT on the rewarded-ad grant, the inviter referral reward, account merge, or the monthly forfeiture sweep. **C2 — merge:** target inherits `GREATEST(grace_blocked_until)` and the source's `bonus_grants` re-point with once-ever kinds skipped on conflict; the target keeps its own cycle anchor. **C4:** the decision snapshot (`telegram_topup_requests.snap_*`) is frozen at receipt upload. **C5:** CHECK constraints on `bonus_grants.kind`/`.status`.
  - Migration `0070_monetization_levers.sql` (new columns on `customer_accounts` + `telegram_topup_requests`, `bonus_grants` table with once-ever + once-per-request unique indexes, all backfills HARD-GATE-first), mirrored in `schema.ts`. Pure decision modules `billing/grace.ts`, `billing/approval-bonuses.ts`, `billing/cycle-anchor.ts`, `notifications/renewal-ladder.ts` with full `node --test` coverage. Full backend suite **1105 pass**, typecheck clean. Not deployed; `db:migrate` not run; no Telegram messages sent.

## 0.127.0 - 2026-11-12

- **Referral reward is now paid in DATA (1.5 GB), not gems.** When a customer who was invited (`customer_accounts.referred_by`) makes their **first approved paid top-up**, the inviter gets **1.5 GB** added to their `quota_limit_bytes` (decimal `1,500,000,000`, configurable via `telegram_bot_settings.referral_reward_bytes`), credited in the SAME transaction as the approval and pushed to the inviter as a Persian notice (`notify.referralReward`). This **replaces** the old gems referral rewards: when the data reward is active (`> 0`) the gem signup bonus and the gem purchase commission are short-circuited in code (no double-pay); gems stay usable for everything else and existing balances are untouched.
  - Migration `0069`: `referral_rewards` ledger (`UNIQUE(invited_account_id)` = one reward per invitee ever + idempotency; stores the **resolved** `inviter_account_id` at credit time so an account merge re-pointing `referred_by` can't misattribute; `status` `granted|pending_review|reversed`) + `telegram_bot_settings.referral_reward_bytes`.
  - Guards (CTO-reviewed, GO-WITH-FIXES applied): self-referral blocked; `amount_minor > 0` required (a free/gift approval rewards nothing); inviter must be `status='active'` and not past `expires_at` else skipped (so the monthly-expiry sweep can't claw it back); **an UNLIMITED (NULL-quota) inviter is skipped entirely** — crediting a finite 1.5 GB would have capped/cut an uncapped account (e.g. the owner's own account); per-inviter cap of **20 granted rewards / rolling 30 days**, above which the row is recorded `pending_review` with no quota credit for the operator to review. No auto-clawback in v1 (Telegram top-ups have no reversal path); `reversed` reserved. Reseller-settled approvals out of scope for v1.
  - Tests: `test/telegram-topup-referral-reward.test.ts` (18, incl. the unlimited-inviter skip) + self-service edit; full suite **1056 pass**, typecheck clean. Admin dashboard control for `referral_reward_bytes` is a follow-up (settable via the settings API; shared type in place).

## 0.126.0 - 2026-11-12

- **Automatic "usage receipt" renewal nudge + a 24h receipt grace, so customers on bigger plans are reminded to renew before they run out and are never cut off while a payment is under review.**
  - **Usage receipt notice** (`apps/backend/src/notifications/usage-receipt.ts` + `.service.ts`, modelled on `LowQuotaAlertService`): every ~5 min, any active, non-deleted, unexpired account on a plan **≥ 50 GB** (`AFROWS_USAGE_RECEIPT_MIN_PLAN_GB`) that has crossed **50% used** (`AFROWS_USAGE_RECEIPT_PCT`) and is linked to the bot gets a one-time Persian-only receipt showing plan / used / remaining / percent (Persian digits, "گیگ") and the card-to-card number (tap-to-copy `<code>`) from `telegram_bot_settings.card_to_card_info`, with an "پرداخت کردم — ارسال رسید" button that drops them into the existing receipt→approve flow (`afws:buy`). Dedupe is an `audit_logs` row keyed by (account, `quota_limit_bytes`); a top-up raises the quota and re-arms the notice for the next cycle. No card configured → the tick no-ops. `AFROWS_USAGE_RECEIPT_ENABLED` (default on). The owner's filter decision: nudge **50 GB and larger**, skip the 25 GB plans.
  - **24h receipt grace** (migration `0068`, `customer_accounts.grace_until`): uploading a payment receipt (`createPendingTopupInTransaction`) sets `grace_until = now()+24h` (extend-only via `GREATEST`). Quota enforcement now treats an account in grace as under-quota: the two cut predicates (`xray-usage-metering`, `wireguard-metering` `enforceQuota`) skip `grace_until > now()`, and all four restore predicates (`xray-provisioning` reconcile/recovery/remote-exit + the WG restore) re-arm it — so a customer who paid keeps working (or is restored within a reconcile tick if already cut) until the operator approves/rejects or 24h elapses. Grace forgives **quota only**: deactivated/suspended/expired-status accounts are still cut (the account-status sweep has no grace clause). On approve/reject the grace is **recomputed** from any still-open receipts for that account (CTO fix B1: resolving one of several pending receipts never cuts an account that still has another under review), clearing to NULL only when none remain.
  - Reviewed by the CTO agent (GO-WITH-FIXES; B1 applied). New unit tests `test/usage-receipt.test.ts` (22) + grace-wiring assertions in `test/telegram-topup.test.ts`; full suite 1037 pass, typecheck clean.

## 0.125.0 - 2026-11-10

- **Afrows customers can exit through the operator's own Hexogate capacity, per country, still metered by Afrows.** The chain is `customer → Afrows Iran inbound (bytes metered here, as today) → Hexogate .ir front → exit country`. Customers get new **Afrows** entries named `Hexo <CC>` (DE, NL, SE, TR, US, AM, RO by default); the operator's Hexogate UUID/subscription token never appears in any customer-facing output or in the repo.
  - `scripts/afrows-hexo-egress-sync.py` (new, companion to the egress reconciler) fetches the sharded, rotating Hexogate subscription from `AFROWS_HEXO_SUB_URL` (env only, never logged/committed), base64-decodes it, and picks one best front per country: `.ir` REALITY > `.ir` TLS(VIP) > Shadowsocks (HTTP last), skipping the throttled `*.clients.your-server.de` Hetzner-direct links and preferring primary country tags over secondaries. It emits `hexo-<cc>` outbounds, clones a REALITY inbound `hexo-in-<cc>` per country (so the same customer uuid/email meters), wires `hexo-in-<cc> → hexo-<cc>`, reconciles idempotently with an `xray -test` keep-last-good guard, and keeps a country's previous good outbound when it is absent from the current shard. `--dry-run`/`--from-file` print the chosen endpoints and config diff with every secret redacted. Shipped with a systemd service + timer (~every 4 min, offset from the egress reconciler) and a scoped sudoers trigger.
  - The subscription builder gained a `hexo` entry kind. Each `Hexo <CC>` link is the native "Afrows Shatel" VLESS+WS+TLS entry (nginx `app.afrows.com:443` → WS) reused verbatim with ONLY a per-country ws path `/afrowsws-<cc>` — the live Afrows box has no REALITY inbound, so the links inherit the WS entry's host/sni/fp/ech (read from `readAfrowsInboundEnv`) and never carry a separate REALITY identity. Countries are enumerated parametrically from `AFROWS_HEXO_ENTRY_PORTS` (shared verbatim with the reconciler; its per-country port is the INTERNAL `hexo-in-<cc>` listener nginx maps that path to, not the customer-facing port, which stays 443). `ClientEntryLinkKind` splits from `CustomerServerKind`, so the three-flag server-access shape is unchanged. Contract: `scripts/hexo-egress/CONTRACT.md`.
  - **Hexo is now a DEDICATED, opt-in paid entitlement with its own on/off toggle, enforced at BOTH the visibility layer and the data plane** (replacing the interim `germany || usa` gate, which only hid the links while the per-country ws paths and shared WS identity stayed reachable — a customer who was not *shown* the link could hand-build it and egress anyway). Migration `0067` adds `customer_accounts.access_hexo boolean NOT NULL DEFAULT false` (every existing customer opt-OUT; independent of the three base servers, so excluded from the "at least one server on" rule). `access_hexo` flows end-to-end: `entryAccessFromRow`/`gateEntryLinks` hide every `Hexo <CC>` link unless the flag is on, and `partitionEndpointsByAccess` now DENIES the `hexo-in-<cc>` inbounds (matched by the `hexo-in-` tag prefix) unless `access_hexo` is on — so `XrayProvisioningService` never `adu`s a non-entitled customer onto a hexo inbound and `rmu`s any that is there (symmetric with the base-server gate; enforcement latency = the 60 s reconcile tick / instant on an access change). All 7 countries (DE, NL, SE, TR, US, AM, RO) are offered.
  - **No dead links (Finding 6):** a `Hexo <CC>` entry is emitted only for a country with a live listener. The backend reads the reconciler's resolved-countries state from `AFROWS_HEXO_RESOLVED_PATH` (default `/var/lib/afrows/hexo-resolved.json`, shape `{"countries":[…],"updated_at":<unix>}`); when present and `updated_at` is within 30 min it filters the Hexo links to those CCs, otherwise it falls back to the configured `AFROWS_HEXO_COUNTRIES`.
  - Dashboard: the per-customer server-access control gains an independent **Hexo** toggle (not subject to the base-server "last one on" lock; shown/enabled only when Hexo is configured on the deployment, via the new `hexoConfigured` list-response flag); en + fa labels/hints in the typed multilingual layer. Sellers cannot change it (operator-only, same as the base servers).

## 0.124.1 - 2026-11-04

- **Direct USA links, round 2, after the operator's tests on MCI, Irancell 5G and Shatel FTTH.** Direct 1 (REALITY) worked on all three networks (Shatel 93 Mbps down, Irancell 90 down / 12 up), and so did Direct 3 (HTTP + encryption; MCI 17.7 down). Direct 2 (XHTTP over REALITY) failed everywhere. Upload stayed near zero on Shatel and MCI: Iranian DPI cuts long upload flows.
  - Direct 2 is now **XHTTP packet-up + VLESS Encryption without TLS**, the recipe that fixed upload on the Iran→USA chain. The link carries `extra` with xmux one POST per connection. It passed 5/5 from the Iranian datacenter, where the old version managed 2/5.
  - The links have fixed numbers per transport and come best-first: Direct 1, Direct 3, Direct 2, then the Cloudflare USA link last (MCI throttles Cloudflare).
## 0.124.0 - 2026-11-04

- **Direct USA links that skip Cloudflare.** On MCI (Hamrah-e Avval) the "USA AI Support 2x" link pinged at ~224 ms but loaded nothing: MCI throttles Cloudflare once data starts flowing, while the USA box itself was fine (6/6 Google/YouTube and 5.5 MB/s through the same Cloudflare path from the server side). The subscription now also carries up to three links straight to the USA box, Hexogate-style, named "USA AI Support 2x · Direct 1/2/3":
  1. VLESS + REALITY (fp ios, SNI www.speedtest.net) on :443;
  2. VLESS + XHTTP packet-up over REALITY (SNI dl.google.com) on :8080;
  3. VLESS over a plain-HTTP request header (decoy Host) with VLESS Encryption (mlkem768x25519plus) on :2095. This is the only one that also passed 5/5 from the heavily filtered Iranian datacenter.
  They use the same customer uuid and the same per-user metering, so usage still counts 2x. Configured with `AFROWS_US_DIRECT_*` (off by default). On the USA box, `infra/usa/afrows-us-direct.py` adds the inbounds, `afrows-us-direct-fw.service` sends public :443 to the REALITY inbound (the Iran server's own :443 path is unchanged), and `afrows-us-mgmt-cmd` now syncs customers onto them.
## 0.123.1 - 2026-11-03

- **The USA link is now called "USA AI Support 2x"**, so VPN apps such as NPV Tunnel show the 2x price right in the config name (subscription, dashboard, bot; Persian "آمریکا · پشتیبانی هوش مصنوعی"). The bot and the customer panel say it is meant for AI tools and that its usage counts 2x; the 2x price itself is unchanged.
- **The backup chain can go through Cloudflare to Germany**, so a USA provider block no longer takes customers offline. Ws mode takes `AFROWS_BACKUP_CHAIN_WS_FP` (the Iran DC blocks the chrome fingerprint; ios passes). `AFROWS_FULL_TUNNEL_OUTBOUNDS` pins full-tunnel sources (the operator's home) to chosen exits, so their exit IP never changes; any other catch-all blocks them. `<prefix>_WS_MUX=off` drops mux on a ws chain. The Germany backup went from 1/5 with mux to 12/12 without it.

## 0.123.0 - 2026-11-02

- **"Shatel 2" link through the old server.** `AFROWS_INBOUND_EXTRA_HOSTS` (comma-separated) adds the same Iran-entry link through extra entry IPs, named "Shatel 2", "Shatel 3", …, right after the primary. It is set to the old server 94.74.145.199, which forwards to this one, so customers can compare which datacenter route their ISP reaches better. The dashboard keys link rows by position, since a kind can now repeat.

- **Backup foreign transport.** When the primary foreign chain (Shadowsocks-2022) is down, customers now move to a second transport, `via-backup`, instead of the relay pool or `direct`, the Iranian internet where YouTube, Instagram and Telegram are blocked. The backup is REALITY+Vision with fp=ios to the USA on port 443; measured from the server, it matched SS (google 39/40, youtube 20/20, 2.2-2.9 MB/s). It is configured with `AFROWS_BACKUP_CHAIN_*` (modes reality/ss/ws; unset = no change) and probed through 127.0.0.1:10813 only when the primary is down. The ladder is via-germany > via-backup > proxy > direct, with the same hysteresis. Health probes now run once per run, so a run with every path down stays at about 100 s.
- Dashboard: the customers page labels the backup link ("Backup link" / "لینک پشتیبان") instead of showing the raw `via-backup` tag.
- **The USA exit no longer depends on one DNS server.** The two ~19-minute customer outages (27 Oct 22:25, 28 Oct 03:40 UTC) were the exit's single upstream resolver going silent while the chain itself stayed up. It now has three upstreams plus three fallbacks.
- **Upload through the customer chain is about 15x faster.** From the Iran datacenter, Iranian DPI cuts each long-lived upload flow to the USA after its first ~40 packets (12-24% resends, 0.03-0.23 MB/s through Shadowsocks or REALITY). The customer chain (`via-germany`) is now VLESS + XHTTP packet-up with VLESS Encryption on USA :8448, one POST per fresh TCP connection (`xmux` cMaxReuseTimes/hMaxRequestTimes 1), so no flow reaches that point. Measured: upload 1.2-2.9 MB/s, download 4-5 MB/s, google 19-20/20. The renderer gained an `xhttp` chain mode (`<prefix>_MODE=xhttp`, `_PORT`, `_UUID`, `_PATH`, `_XHTTP_ENCRYPTION`, `_XHTTP_POST_BYTES`, `_XHTTP_POST_INTERVAL_MS`). The backup is now the Shadowsocks chain; management and Telegram (`via-usa`) stay on Shadowsocks.
- **Full-tunnel sources.** `AFROWS_FULL_TUNNEL_SOURCES` (comma-separated source IPs, afrows-wg only) sends all traffic from those sources, Iranian destinations included, through the current foreign catch-all, ahead of the Iran-direct rules, and it follows failover. Used for the operator's home router (10.21.0.2), whose router now also has the Iran-direct rule off and a kill switch instead of a Shatel fallback.
- **Clock guard on the Afrows server.** On 2026-11-02 the provider froze the VM for ~11.5 h (04:36–16:05 UTC). It resumed with its clock 11.5 h behind, which broke the timestamp-checked Shadowsocks-2022 backup. `afrows-clock-guard.timer` (every 2 min) forces a resync when the clock is off by more than 60 s.

## 0.122.0 - 2026-10-28

Overnight quality pass across the bot, the backend, the admin dashboard, the customer panel and the website (branch `overnight/2026-10-27-quality`).

**Telegram bot**
- A deleted (archived) customer can sign up again instead of looping at the phone step: the archived account still held their Telegram id, and the id is now released (audited) before sign-up.
- The @username fallback never opens an account bound to another Telegram id (a re-claimed username showed someone else's configs and balance). A live account carrying the sender's @username is audited (`telegram.register.username_held`) for support to merge, never a dead end.
- Dead ends removed: stale buttons, a missing account ("contact support" with no support), seller menus, `/start` and `/language` during sign-up. Errors are logged (type and message only).
- A double tap on the gems redeem Confirm redeems once; an already-reviewed receipt shows a translated message; Persian copy and size display fixes.

**Backend**
- `POST /client/login` is rate limited: per client IP (60/min) and failed passwords per account (10/min per IP, 100/min overall). The client IP comes from CF-Connecting-IP / X-Real-IP / the last X-Forwarded-For hop, never the client-chosen first entry; this applies to every limited route.
- Gateway billing and the router sampler can no longer run overlapping passes (double charge); edge usage batches apply atomically and ignore non-uuid ids (a failed batch was re-sent and double-counted).
- Referral milestone gems are paid to every inviter (they were deduplicated platform-wide, so only the first inviter to reach N was paid); `gbToBytes` returns whole bytes (reseller per-GB charges could fail).
- A public metrics query 500 and its full-table scan, an unhandled timer rejection, ssh host validation, typed admin inputs, router customer id validation, alert map pruning, one shared env-flag parser.

**Admin dashboard**
- Phone and tablet layout: the shell's stretched top bar, tables leaking past the screen (row actions unreachable), Settings overflow, and Users actions on phones; deleting an admin asks for confirmation.
- Missing theme colours defined; remaining English-only strings moved into the typed en/fa layer; RTL-safe alignment; icon buttons labelled; the network map no longer shows a hard-coded server IP; shared receipt-queue component and about 400 lines of dead imports removed.

**Customer panel and website**
- Panel: errors shown next to the action, no data re-fetch on language switch, 44px tap targets, Persian copy and RTL fixes, Persian by default for Persian phones, "Open in VPN app" links, accessibility roles.
- Website: the music deck stays inside its card on phones, promo and footer fixes, and react-router removed from the bundle (vendor 83 → 70 kB gzip).

## 0.121.4 - 2026-10-27

- **Germany and USA links work on Shatel FTTH again.** Shatel blocks the Cloudflare WS tunnel by the client's TLS fingerprint, not by the afrows name: from a direct Shatel line `fp=chrome` passed 0/10 and `fp=ios` 10/10 (YouTube included), and the ECH cover name `cloudflare-ech.com` is blocked outright. The Germany/USA entry links now carry `fp=ios` with no ECH (`AFROWS_{DE,US}_ENTRY_FP=ios`, ECH unset); customers pick it up on their next subscription refresh.
- **The server's own link abroad switched to Shadowsocks-2022.** Iranian DPI kept freezing the REALITY chain from the زیرساخت datacenter to the USA (0/20 in three of five test rounds); Shadowsocks-2022 passed 14-20/20 in every round. The egress renderer gained an `ss` chain mode (`<prefix>_MODE=ss`, `_PORT`, `_SS_PASSWORD`); the USA box serves it on :8447, firewalled to the Afrows server.
- **Fixed: the renderer no longer emits the `randomized` uTLS fingerprint** (xray's random hello offers curves REALITY rejects, failing most dials), and the egress mode sync gets 240 s instead of 60 s, so it can still apply a fixed config when every health probe is timing out.
- **Fixed: the bot's Telegram link and Germany management were cut off** since 2026-10-25: the REALITY+Vision inbound used a different chain user than the one the USA allows to reach its SSH relay. The Shadowsocks user is `afrows-chain@afrows` again.

## 0.121.3 - 2026-10-21

- **Every customer-facing GB figure now uses decimal GB.** The customer web panel (`apps/client` `formatBytes`) and the Telegram charge notices ("Added: …", "Account remaining: … of …") still divided by 1024, so a 25 GB charge read "23.3 GB" there too. Both now use 1 GB = 1,000,000,000 bytes, matching the bot menus, the admin panel and (since 0.121.2) the VPN apps.

## 0.121.2 - 2026-10-21

- **VPN apps now show the charged GB exactly.** v2rayNG / Hiddify / Happ divide the subscription usage header by 1024³, so a 25 GB charge (25,000,000,000 bytes) appeared as "23.3 GB". The `subscription-userinfo` header now reports used/total in the apps' unit (25 GB → 25 GiB), so the app shows 25 GB. Display only: billing, quotas and enforcement still count 1 GB = 1,000,000,000 bytes.

## 0.121.1 - 2026-10-21

- **Telegram messages sent while the bot's link was down are no longer deleted.** Every poll failure (e.g. the Telegram proxy timing out) re-cleared the webhook with `drop_pending_updates`, wiping what users had sent in the meantime, so sign-ups vanished. The backlog is now dropped only once, when the backend starts; later re-clears keep it and the messages are answered when the link returns.

## 0.121.0 - 2026-10-21

Ships together with the unreleased 0.120.2 below.

- **Monthly data packages.** A package with a validity (`duration_days`, 30 for the new 25 GB / 50 GB packages) opens a billing month on the account: the first purchase starts a 30-day month (an account that never had a month keeps its current data); buying again during the month adds the GB and keeps the end date; when the month ends the unused data is lost (the quota is cut to what was used, so the connection pauses) and the customer buys again. Packages without a validity keep the old open-ended behaviour, and unlimited accounts or accounts without an end date are never touched. One rule (`billing/monthly-period.ts`) is shared by the Telegram approval and the seller-sale paths.
- **"Your monthly account ends tomorrow" reminder** in Telegram 24 h before the end, and a **"month ended"** notice after it, both with the 🛒 Buy Data button (once per month each; `MonthlyExpiryService`, every 10 min, `AFROWS_MONTHLY_EXPIRY_ENABLED`).
- **Receipts reach the admin in Telegram.** A direct customer's payment-receipt photo is sent to the bot admin chat(s) with ✅ Approve / ❌ Reject buttons; a tap charges the account (and applies the month) or rejects it, and notifies the customer, through the same service as the dashboard Top-ups page (which still lists every request).
- **USA usage is billed 2x.** Traffic on a customer's dedicated USA config counts double (`AFROWS_US_USAGE_MULTIPLIER`, default 2); the raw bytes and the multiplier are kept on each usage event. Normal configs that exit via the USA behind the scenes still count 1x.

## 0.120.2 - 2026-10-15

- **Music keeps playing when the phone locks.** On phones and tablets the deck no longer routes the audio through Web Audio (the real-music visualizer): mobile browsers (iOS Safari, some Android) suspend the AudioContext when the screen locks or the tab is hidden, so playback stopped on lock and resumed on unlock. Phones now play through a plain `<audio>` element (background and lock-screen playback; the equalizers follow the 120 BPM CSS beat). Desktop (wide screen + mouse/trackpad, `full` motion tier) keeps the visualizer that reacts to the real music.
- **Lock-screen seek controls**: Media Session `seekto` (scrub bar) and `seekbackward` / `seekforward` (±10 s) next to play/pause/previous/next.

## 0.120.1 - 2026-10-15

- **Mixes now stream from the Borjino music share, not the Afrows server.** The landing deck reads its playlist at runtime from `https://media.borjino.com/music/tracks.json` (JSON array of `{id,title,artist,file}`; validated, rendered as text only; bad entries are skipped) and plays the files from the same share. Borjino is the music source of truth (its DJ role will manage the library later); afrows.com only consumes the public share. Cross-origin audio is requested with `crossOrigin="anonymous"` so the real-music visualizer keeps working (the share sends CORS for afrows.com and www only). Loading placeholder, an empty state and an error state with retry; the credit line is built from the artists in the list. `VITE_MEDIA_BASE` / `VITE_TRACKS_URL` override the source (local dev: `apps/web/.env.development.local` with `VITE_MEDIA_BASE=/Podcast/`).
- **Why:** on 2026-10-15 streaming the 50 MB mixes through the single Afrows web reverse tunnel (Afrows VPS -> USA over Cloudflare) hung it and afrows.com returned Cloudflare 502 (twice). Mixes were paused (nginx 503) until this release. Live ops the same day: `/Podcast/` capped (3 streams, 64 KB/s), USA sshd `ClientAliveInterval 15` for `afrows-relay` so a dead tunnel frees its port in ~45 s.
- **English brand fixed:** "Afro" is the music genre (Afro house), so English copy is now "Afro Wave Station" / "Tune in to the Afro wave" / "On the Afro wave."; Persian keeps «افروز».
- **`scripts/media/sync-mixes.mjs`** (stop-gap uploader to the old `/Podcast/` path; kept for local dev manifests) and `openspec/config.yaml` YAML fix (a quoted list item broke every `openspec` command).
- afrows.com CSP gains `media-src` / `connect-src https://media.borjino.com` at deploy. The VPN system, tunnels and backend are unchanged.

## 0.120.0 - 2026-10-14

- **afrows.com becomes "Afrooz Wave Station" (ایستگاه موج افروز).** Afro is the Latin spelling of افروز ("to kindle"); WS = Wave Station. The landing is a scroll story about tuning in: the hero's flat line rises into a waveform as the signal locks and the light kindles, then Stations → Mixes → Clean signal → Receivers → Your frequency → FAQ → "Go on air". New tagline "On the Afrooz wave." / «روی موج افروز.»; Apps now comes before Pricing. Specs: `docs/landing-wave-station-story.md`, `docs/landing-wave-station-motion.md`.
- **Music deck with real audio.** New `#mixes` section streams the five full DJ Rokoshaa "RokoshaA Vibes" mixes (with the artist's permission; credited on the page). One shared `<audio preload="none">` (nothing downloads until a tap), seek bar, prev/next, auto-advance, keyboard and screen-reader support, Media Session lock-screen controls. While playing, the equalizers and hero waveform follow the real music through a Web Audio analyser (created on the first tap, same origin only, stopped when paused or the tab is hidden); otherwise they keep a shared 120 BPM CSS `--beat`. The hero card and mini player use the same player. The six radio tiles stay as a "coming soon" dial: fake listener counts, LIVE badge and fake play buttons are gone.
- **New motion stack: GSAP 3.15 (ScrollTrigger, SplitText words only) + Lenis + a React Bits Waves background; framer-motion removed.** Everything lives in `apps/web/src/motion/`; gsap and lenis load lazily in one `fx` chunk after first paint. Three motion tiers: `full` (desktop: Lenis smooth wheel, pinned Apps scene, scrubbed hero), `lite` (touch / < 1024 px / low-core: native scroll, lighter effects), `static` (reduced motion, Save-Data or ≤ 2 GB memory: no animation engine loaded at all). Persian text is never split into letters (keeps letter joining and screen readers intact). Initial JS 137.7 KB → 105.8 KB gz; total incl. lazy chunks 161.5 KB.
- **Privacy: no third-party requests.** Google Fonts removed; Vazirmatn and Plus Jakarta Sans are bundled via `@fontsource-variable`.
- **Ops (live, 2026-10-14):** the mixes are git-ignored and are not in the deploy tarball or `dist/` (a Vite plugin drops `dist/Podcast`). They live on the VPS in `/opt/afrows/media/podcast/`, served by a new nginx `location ^~ /Podcast/` (range requests, 30-day cache, 256 KB/s per connection after the first 2 MB to protect the web tunnel). See `infra/ubuntu/media/README.md`.

## 0.119.2 - 2026-10-12

- **ECH key lookup via 8.8.8.8.** Iranian ISPs now block the ECH config lookup through 1.1.1.1 / 1.0.0.1 / Cloudflare DoH, so ECH links failed outright; udp://8.8.8.8, 8.8.4.4 and 9.9.9.9 work. `.env.example` / `afrows.env.sample` now default `AFROWS_DE_ENTRY_ECH` to `crypto.cloudflare.com+udp://8.8.8.8` (live env switched 2026-10-12 for DE and US). Note: Irancell and direct Shatel now also block the ECH outer SNI `cloudflare-ech.com`, so on direct Shatel only the Iran-entry "Shatel" link works; a neutral non-afrows.com entry domain is the planned fix.
- **Deploy ships LF files.** `afrows-deploy.sh` runs `git -c core.autocrlf=false archive`; on Windows with autocrlf the box received CRLF scripts (`set: pipefail: invalid option name`).
- **TLS installer edits the nginx file that is loaded** (`readlink -f sites-enabled/afrows`; on the box sites-enabled is a real file and sites-available a stale copy). Live: Let's Encrypt cert for afrows.com / www / app valid to 2027-01-10, certbot.timer + afrows-tls-check.timer enabled, renewal dry-run OK.
- **Home ac3 wg-home MTU 1380** (`home-ac3-rebuild.rsc`): at 1420 the home -> USA tunnel blackholed packets over 1408 bytes. Live on both ends (USA `wg-home.conf` has `MTU = 1380`).

## 0.119.1 - 2026-10-12

- **USA link works for every config, WireGuard ones included.** Each config gets Germany / Shatel / USA VLESS links (dashboard, bot, `/sub/`), and the local reconcile provisions every config's `entry_uuid`, but the Germany/USA membership sweep only took `protocol = 'vless'` configs. A WireGuard config's USA link was therefore dead: the USA never learned its uuid (Germany still had it from older code). The remote membership query no longer filters by protocol.
- **app.afrows.com certificate renews itself.** The Shatel link connects straight to the Afrows nginx (SNI `app.afrows.com`) and clients verify its certificate; the hand-issued Let's Encrypt cert expired on 2026-09-03, so every Shatel link with `allowInsecure=0` failed. New `infra/ubuntu/tls/`: certbot HTTP-01 webroot through the Cloudflare tunnel (no API token), a deploy hook that installs the cert for nginx and reloads it, `certbot.timer`, and a daily `afrows-tls-check.timer` that alerts the ops Telegram chat when fewer than 21 days are left. One idempotent installer: `infra/ubuntu/tls/install-tls-autorenew.sh`.
- **Deploy prunes source files deleted in git.** The on-box `update-afrows.sh` extracts the tarball over the live tree, so a file deleted in git stayed on the VPS and broke the 0.119.0 web build (old landing sections importing removed i18n keys). `scripts/deploy/afrows-deploy.sh` now lists the files under `apps/*/{src,public,test}` and `packages/*/src` on the box and deletes those that are neither tracked at HEAD nor git-ignored (hand-placed ignored files such as the dashboard YekanBakh fonts stay), before the remote update runs. It refuses to prune if `git ls-files` returns nothing.

## 0.119.0 - 2026-10-11

- **afrows.com is now a Persian music streaming / live radio landing page (coming soon).** The VPN marketing site is gone: no VPN, gaming, panel, bot or APK wording or links remain on the landing (`apps/web`); the VPN itself is unchanged on its own subdomains (app/de/us). Persian is the default language (RTL, `?lang=en|fa` overrides) with the language toggle back on. Sections: hero with a demo "now playing" card (equalizer animation only, no audio), six live-radio genre channels with a mini player, features, Toman subscription plans (Free / Premium monthly / Premium yearly; prices are placeholders marked in `en.ts` / `fa.ts`), apps coming soon, an accessible FAQ and a new footer. Brand wordmark comes from `t.brand` ("Afrows" / "افروز"). No real artist names, songs or art; no new dependencies, gsap no longer imported; respects `prefers-reduced-motion`.
- **Ops (live, 2026-10-11): Afrows no longer depends on Borjino at all.** Borjino (185.252.30.127) stopped answering at 09:10 UTC, which took afrows.com down (502) because the website reverse tunnel hopped through it. `afrows-web-tunnel`, `afrows-tg-socks` and the Germany-mgmt relay master `afrows-de-relay` now reach the USA sshd over the us-mgmt socks (xray `us-mgmt-socks` 127.0.0.1:1083 -> via-usa over Cloudflare), with `SHELL=/bin/sh` and the USA host key pinned as `afrows-us-mgmt`; the Germany chain is Afrows -> USA -> Germany (village fallback unchanged). Removed: the root authorized key restricted to `from="185.252.30.127"`, `/etc/afrows/de_relay_known_hosts`, Borjino from the USA fail2ban `ignoreip`, and the USA administrator's USA -> Borjino -> Afrows ssh config; the USA `afrows-cf` redirect rule is relabelled `afrows-cf-web`. `infra/ubuntu/relay/` matches the live hosts; backups in `/root/noborjino-*` on both servers.

## 0.118.1 - 2026-10-10

- **No more false "village down" alerts.** A village MikroTik that answers but rejects the stored REST login (401/403, e.g. after a router rebuild) now counts as reachable, with a log warning (at most every 6 h) to update its password in Dashboard -> Microtiks. Before, a stale password paged "STILL DOWN — customers have NO egress" for 5 days while customers were fine.
- **The village alert says whether customers really lost internet.** Customers exit via Germany through Cloudflare, not the village. When the village is down but Germany is healthy (`/var/lib/afrows/egress-health.json`, fresh within 15 min), the alert now says customers still have internet via Germany; "NO egress" only appears when Germany is down or unknown and there is no reserve.
- **Far fewer SSH logins to Germany and the USA.** Quota and inactive-account enforcement re-sent the remote rmu for every already-cut user on every 15 s tick (~30 SSH logins/min on the USA for 10 users). A confirmed remote cut is now re-sent once per `AFROWS_REMOTE_CUT_RECHECK_SECONDS` (default 300); a failed cut is still retried every tick, a newly cut user goes out immediately, and the local xray rmu still runs every tick.

## 0.118.0 - 2026-10-10

- **Per-customer server access (Germany, Shatel, USA).** Each customer account has three flags, `customer_accounts.access_germany` / `access_iran` / `access_usa` (migration 0066, `boolean NOT NULL DEFAULT true`, so every existing customer keeps all three). The admin customer list/detail returns `serverAccess`; admin customer create and update accept a partial `serverAccess` (e.g. `{ "usa": false }`; on create, missing keys are on and the flags are written in the same INSERT). A result with all three off is rejected with 400, and so is a change whose allowed servers are all unconfigured on this deployment (Germany = DE entry env set, Shatel = afrows-in entry env set, USA = USA entry enabled and USA management on), so a mis-click cannot leave a paying customer without a working link. The customer list responses carry `configuredServers` so the UI can disable unconfigured checkboxes. Sellers see server access read-only: a seller create or update body with `serverAccess` gets 403. A real change is audited on `customer_account.update` with `serverAccessBefore` / `serverAccessAfter` (create records `serverAccess`).
- **Off hides the link.** Only allowed servers appear in the dashboard export and copy-link, Telegram My Configs / QR / Send to Telegram, the public `/sub/<token>` body and the client-app subscription. A disallowed server is never substituted: if nothing allowed is configured, the list is empty (`/sub/` answers its usual 404). Switching Germany off does not opt a customer into the Starlink fallback entries; that still keys on the Germany entry env alone.
- **Off also removes the customer from that server, so an old copied link stops working.** Germany and the USA: the membership sweep only adu's configs whose account allows that site and rmu's the others over the site's SSH mgmt channel, at most once per denied (config, site) per sweep: a clean rmu is remembered until the next full re-sync (default 300 s), when it is re-issued in case an xray restart restored the user; a failed one is retried every provisioning tick. Back-under-quota recovery never re-adds a disallowed site. Shatel: the local reconcile keeps a config with `access_iran = false` off the Iran-entry inbound tags (`AFROWS_XRAY_IRAN_INBOUND_TAGS`, default `afrows-in,afrows-in-tcp`) and rmu's it there, tracked per (config, endpoint, tag) and re-issued every `AFROWS_LOCAL_ACCESS_SWEEP_SECONDS` (default 300 s); each target must succeed on its own. The legacy pushed Germany API endpoint (`AFROWS_XRAY_DE_API_SERVER`, if set) follows `access_germany`. "Shatel off" removes the Iran-entry VLESS inbounds only: WireGuard peers and the raw-IP `afrows-reality` link are not gated, and the via-germany / via-usa chains still carry the Iran-entry traffic of customers who have Shatel on. A flag change runs a reconcile pass right away (or right after the pass in flight); a re-enabled server re-adds the configs within one tick. Quota, disable, archive and delete enforcement and usage metering are unchanged: eligibility still requires an active, under-quota, unblocked config, so a re-enabled server never re-adds an over-quota or disabled customer.
- **Customer table: sorting and a tidier row.** Customer, Used, Expires and Last connected headers sort on click (again to reverse). Used sorts by GB left, fewest first, so the customers about to run out are on top; unlimited and archived accounts go last. The OVER QUOTA badge moved under the online pill, and the Bypass checkbox left the table (still in the Edit panel).

## 0.117.0 - 2026-10-08

- **USA VPS as a second remote exit and entry, managed by Afrows (off until configured).** The USA VPS (93.127.140.50) now runs Xray (`infra/usa/`): a VLESS-WS inbound `afrows-us-ws` on 127.0.0.1:10085 reached only through its own Cloudflare tunnel `afrows-us` (`us.afrows.com`, `cloudflared-us.service`; created with `cloudflared tunnel login`, since adding a hostname to the existing token tunnel needs the paid-card Zero Trust onboarding), a loopback API, a usage recorder (the Germany recorder, unchanged) and a forced-command wrapper `afrows-us-mgmt-cmd` with the same `read-usage` / `rmu` / `adu` protocol as Germany. Customers can't reach the box's loopback services (private ranges blackholed, verified with localhost/nip.io/localtest.me tricks); only the Afrows chain user may reach its sshd.
- **No Borjino.** Afrows reaches the USA through Cloudflare (`via-usa`, same builder as `via-germany`), and its management SSH rides inside that chain via a loopback socks inbound (`us-mgmt-socks` 127.0.0.1:1083, `ssh afrows-us-mgmt`). `afrows-egress-mode-sync.py` renders them only when `AFROWS_US_CHAIN_UUID` is set (unset removes them); the catch-all order is unchanged. The backend runs ssh with `SHELL=/bin/sh`: `afrows` has a nologin shell and ssh starts the ProxyCommand hop through `$SHELL`, which otherwise fails with "This account is currently not available". The USA wrapper's config mirror tests the temp file with `xray run -test -format json` (a `.tmp` name has no format, so every mirror was being dropped).
- **Backend: one remote-exit layer for Germany and the USA.** `RemoteExitMgmt` (ssh + breaker) with `GermanyMgmtService` and new `UsaMgmtService`; provisioning, over-quota/archive/delete revocation and metering run per site in parallel, so a slow or down USA never delays Germany. USA usage is metered into the same customer quota under ledger source `usa-xray` with its own baseline table (migration 0065; 0057's source check now allows `usa-xray`). Germany's argv, env and behaviour are unchanged.
- **Third link "USA".** When `AFROWS_US_ENTRY_ENABLED` is on, every config gets "<name> · USA" (subscription body "Afrows USA") after Germany and Shatel, in the subscription, dashboard (`ConfigLinksList`) and Telegram (fa + en). All new env is off by default (`AFROWS_US_MGMT_*`, `AFROWS_US_ENTRY_*`, `AFROWS_US_USAGE_INTERVAL_SECONDS`, `AFROWS_US_MEMBERSHIP_SWEEP_SECONDS`, `AFROWS_US_CHAIN_*`).

## 0.116.0 - 2026-10-06

- **Every customer gets two VLESS links, so it works on Shatel too.** Shatel FTTH freezes Cloudflare TLS flows with an `afrows.com` SNI after ~64 KB, so the Germany link (de.afrows.com via Cloudflare) carried nothing on Shatel while working on Irancell/MCI. Every config now also gets the "Shatel" link: the Iran entry on the Afrows server (afrows-in, `app.afrows.com`), which Shatel passes and which exits in Germany since 0.115.47. Remarks are "<name> · Germany" and "<name> · Shatel". `getClientSubscription` always includes afrows-in now (it used to be limited to bypass-listed customers); WireGuard/reality gating is unchanged.
- **Refreshable subscription URL per config: `https://app.afrows.com/sub/<token>`.** A public, unauthenticated `GET /api/sub/:token` (nginx `/sub/`, access log off, own rate-limit zone) returns the standard base64 v2ray subscription with both links, plus `profile-title`, `profile-update-interval: 12` and `subscription-userinfo` (used/total bytes, expiry) so NPV Tunnel / v2rayNG / Streisand show usage and pull updates. The token is HMAC-SHA256(`AFROWS_SUBSCRIPTION_SECRET`, `id:version`) truncated to 192 bits; only its sha256 is stored (migration 0064, additive). It is re-displayable without storing plaintext, and rotating it (admin `POST /api/admin/client-configs/:id/subscription-token/rotate`, seller `POST /api/admin/reseller/client-configs/:id/subscription-token/rotate`, ownership-checked, audited) kills the old URL at once. Unknown, malformed, disabled, deleted and archived all return the same 404; over-quota still gets its links (enforcement stays at xray). No customer name or account id in the body, headers or logs. Off unless `AFROWS_SUBSCRIPTION_SECRET` (>= 32 chars) is set; `AFROWS_SUBSCRIPTION_BASE_URL` overrides the base.
- **Dashboard and bot hand out all three.** The admin Customers configs panel and the seller sold-users row list Subscription (recommended), Germany and Shatel, each with Copy and QR, plus an in-app-confirmed "Rotate subscription link" (en + fa). The Telegram "Send to Telegram", My Configs, superadmin new-user and seller new-customer flows send both labelled links and the subscription URL (fa + en), with one QR (the subscription URL when available).
- **Hardening from review.** Support/auditor exports omit the subscription URL. nginx answers `/api/sub/` with 404 so `/sub/` is the only public path (its access log is off), and keys the `/sub/` limit on the visitor IP from Cloudflare (`CF-Connecting-IP`), since app.afrows.com reaches nginx through the tunnel as loopback. The backend limit is 120/min as defense in depth, and production needs `AFROWS_RATE_LIMIT_TRUST_PROXY_HEADERS=true` (now in the env sample).
- **Fix: sellers couldn't load their customers' configs.** The seller page called the admin-only export and got a 403 that was swallowed. New `GET /api/admin/reseller/customer-accounts/:id/client-configs/export` (ownership-checked), used by the seller page.

## 0.115.47 - 2026-10-05

- **Server-entry customers exit in Germany again.** After the village MikroTik factory reset, `via-germany` (a freedom outbound bound to `wg-village-de`) exited from the village's Irancell LTE (5.126.234.36), so WireGuard and Ireland-entry VLESS customers got Iranian-filtered internet (YouTube blocked). `afrows-egress-mode-sync.py` now — when `AFROWS_DE_CHAIN_UUID` is set — renders `via-germany` as VLESS-WS-TLS through Cloudflare (de.afrows.com /afrowsws, mux on) to the Germany xray as a dedicated non-customer user `afrows-chain@afrows` (ignored by metering: only `cc_*@afrows` emails count). The old freedom outbound is kept as `via-village-legacy`; xray's own DNS is routed through the chain; the Germany health check fetches through a loopback-only `chain-probe` socks inbound instead of an interface check. Measured: exit 162.19.253.235 (Germany), YouTube 200, ~9–10 Mbit/s down / 6–7 up. Unset env = previous behaviour.

## 0.115.46 - 2026-10-05

- **Fix: deleting a VLESS config (or archiving a customer) now really revokes it.** `deleteClientConfig` only removed the database row, and archiving an account only cut WireGuard peers; nothing removed the uuid from the xray inbounds, and the Germany exit only drops users that go over quota — so a "deleted" link kept working. New `XrayProvisioningService.revokeClientConfig` removes the user from the local inbounds and from Germany (`rmu`); config delete calls it for VLESS, and archive calls it for each of the account's VLESS configs (they are retained for restore, which re-provisions through the normal sync). Germany failures are logged as warnings.

## 0.115.45 - 2026-10-05

- **Fix: every superadmin button in the afroWS bot led to "➕ New user".** Since 0.115.37 the superadmin branch in `TelegramBotService.handleUpdate` swallowed every update from an `allowed_admin_chat_ids` identity: any typed text or ☰ command (`/status`, `/charge`, `/invite`, …) rendered the admin panel, whose only button was ➕ New user; any non-`afws:adm:*` callback (the customer buttons) went to the stale-button fallback, which re-sent the customer main menu, so those buttons looped. After one tap on New user, `adminNewUserStage: 'awaiting_name'` was never cleared, and every later text, including commands, was treated as the new user's name. The ☰ commands then showed only "invalid name, what name should this user have?".
- **Superadmin menu now.** `/start`, `/menu`, plain text and "🏠 Menu"/"Retry" open the superadmin home: ➕ New user, then the full customer main menu (My Account, Buy Data, My Configs, Invite, Gems, Connect, Language, Help) when the admin's Telegram id is linked to a customer account. Those buttons and the matching ☰ commands go to the normal customer handlers. An admin with no linked customer account gets only ➕ New user and 🌐 Language. Customer buttons or commands from such an admin explain that no customer account is linked (new bilingual copy `admin.noCustomerAccount`) and never start self-registration. Language buttons switch the language directly, also without registration.
- **New-user flow can't take over other input.** Only plain text at the name step counts as the name. A slash command or any non-flow button ends the flow and does what it says. Cancel works at every step and returns to the superadmin home. Cancel and success clear only the `adminNewUser*` fields, so a pending customer-side card-to-card charge is kept (before, they wiped the whole `telegram_users.state`).
- **Code.** Routing is in a new pure module `telegram/telegram-admin-routing.ts`. The customer main-menu layout (`CUSTOMER_MAIN_MENU_LAYOUT`) is defined there once and used by both the customer and superadmin keyboards. Customer and seller behaviour is unchanged. Tests: `telegram-admin-routing.test.ts` (13) and `telegram-bot-superadmin.test.ts` (10), which runs the real `handleUpdate` as a superadmin by bundling the service in memory with esbuild. Against the 0.115.44 service, 9 of those 10 fail. No schema change.

## 0.115.44 - 2026-10-05

- **Customers table marks who started the Telegram bot.** A small blue Telegram badge appears next to the customer name when the account is linked to the afroWS bot (`telegramId` set — they pressed Start and shared their contact), i.e. bot pushes such as "Send to Telegram" and the low-data alerts can reach them. Tooltip/aria label in English and Persian (`telegramLinkedBadge`). Display-only; the field was already in the list payload.

## 0.115.43 - 2026-10-05

- **Customer low-data Telegram alert.** Linked customers (account `telegram_id` plus a bot chat in `telegram_users`) now get an afroWS bot message when their remaining data, `quota_limit_bytes - used_bytes`, falls to `AFROWS_LOW_QUOTA_ALERT_GB` or less. The threshold is in decimal GB (1 GB = 1e9 bytes), defaults to 5 and is clamped to 1..1000. The message gives the exact amount left, formatted the way the bot formats sizes elsewhere ("4.5 GB" / "۴٫۵ گیگابایت"), and has 🛒 Buy Data and 👤 My Account buttons. Buy Data works for direct customers and seller-owned ones, using the seller's card. A second notice, "data finished, recharge to reconnect", is sent when remaining reaches 0 (the same point quota enforcement cuts the connection, `used >= quota`). Both follow the bot's push rule: the customer's chosen bot language, or Persian first then English if they never chose one. Turn it off with `AFROWS_LOW_QUOTA_ALERT_ENABLED=false`.
- **Deduped per quota value, restart-safe, no migration.** Each notice is recorded as an `audit_logs` row: `customer.low_quota.notified` or `customer.quota_exhausted.notified`, target `customer_account` plus the account id, with metadata `{quotaLimitBytes, remainingBytes, delivered}`. Each kind is sent at most once per (account, quota value). A top-up raises `quota_limit_bytes` (usage is never reset), which re-arms both notices for the next dip. The check runs every 5 min and usage is metered about every 60 s, so a notice arrives roughly 6 min or less after the balance crosses the threshold. The alert never changes enforcement.
- **Quiet failure handling.** A transient send failure (no route to Telegram, 429, 5xx) writes nothing and ends the tick, and everything is retried on the next tick. It is logged at warn once per notice; repeats go to debug. A 400 or 403 (the customer blocked the bot, or the chat is gone) is recorded as `delivered:false`, so that chat isn't retried every 5 min. At most 25 sends per tick. The "data finished" notice only goes to accounts with activity in the last 24 h, so the first rollout doesn't message long-dormant, already-exhausted customers. Logs contain only the account id: no chat id, phone or name.

## 0.115.42 - 2026-10-05

- **Fix: outbound proxy was never actually used (Telegram bot dead).** `OutboundHttpService` opened the SOCKS5 (and HTTP CONNECT) tunnel correctly, then passed `{ agent: false, createConnection }` to `http(s).request`. With `agent: false` Node builds a fresh default Agent, which always dials via its own `createConnection` — so the tunnel sat unused and every request went straight to the target. On the Afrows box (foreign IPs filtered) every Telegram poll timed out against 149.154.x.x even with `AFROWS_OUTBOUND_PROXY_URL` set. New `outbound/tunnel-agent.ts` returns a single-use Agent bound to the tunnel socket; both proxy paths use it. Regression test `outbound-socks-proxy.test.ts` proves the request rides the tunnel (unresolvable host) and documents the old form's failure.

## 0.115.41 - 2026-10-05

- **Customers table shows remaining GB.** The Used column now adds a line under the bar: "Remaining <n>" ("باقی‌مانده"), or "over quota" when exhausted. Operators answer "how many GB do I have left?" by screenshot, and a top-up is done by raising the quota (used + new GB) instead of wiping usage — lifetime usage history stays intact (e.g. used 107 GB, quota 157 GB → "Remaining 50 GB"). Display-only; existing i18n keys (`colRemaining`, `overQuota`).

## 0.115.40 - 2026-10-05

- **Safe dependency deploys.** The on-box `update-afrows.sh` (operator-local and gitignored; fixed copy installed at `/opt/afrows/update-afrows.sh`, previous kept as `/root/update-afrows.sh.bak-20261005`) used to `rm -rf` the offline npm cache and run `npm ci` in place; on 2026-10-04 that wiped hand-seeded tarballs, `npm ci` failed **after** deleting the live `node_modules`, and the backend survived only because it was already running. `--deps` now merges a shipped cache without overwriting newer index entries, installs into a staging copy, and swaps it in only on success (previous tree kept as `node_modules.prev`). `afrows-deploy.sh --deps` passes the flag through. The on-box offline cache was re-seeded (112 missing tarballs) and its snapshot refreshed.
- **Relay chain documented.** `infra/ubuntu/relay/` holds the unit files and SSH config (no keys) for the Afrows → Borjino → USA chain that now carries Germany management, the website reverse tunnel and the Telegram Bot API, plus rollback and health commands.

## 0.115.39 - 2026-10-04

- **Customer links can carry TLS ECH so they work on Shatel.** Investigation 2026-10-04: Shatel (FTTH) freezes any TLS flow whose SNI is in the `afrows.com` zone after ~64 KB (same Cloudflare IP with SNI `www.cloudflare.com` completes), so the Germany VLESS-WS link (and any afrows.com transport, incl. XHTTP) carried 0 bytes on Shatel while working on Irancell/MCI. With Encrypted ClientHello the visible SNI becomes `cloudflare-ech.com`; measured on Shatel: 53–56 Mbps down / 18–19 Mbps up via the existing WS entry. New optional env `AFROWS_DE_ENTRY_ECH` (and `AFROWS_INBOUND_ECH` for the Ireland WS entry) adds `ech=<value>` to WS links; recommended `crypto.cloudflare.com+udp://1.1.1.1` (fetches the rotating Cloudflare ECH config; DoH is blocked on Shatel, so use a `udp://` resolver; `udp://8.8.8.8` is the fallback). Unset = links unchanged; Reality links never carry it. Clients need a recent Xray core (v2rayN reads `ech=`); older clients ignore it and behave as before.
- **CI green again: QR codes render as images, not raw HTML.** The customer and seller VLESS QR codes were injected with `dangerouslySetInnerHTML`, which the dashboard XSS-sink guard rejects — CI has failed on every push since 2026-09-12 because of it. They now render as `<img src="data:image/svg+xml,…">` (same pattern as the WireGuard QR), so no markup is ever parsed into the page.

## 0.115.38 - 2026-10-03

- **URGENT Telegram page when customer egress goes down (village MikroTik offline).** Incident: the village WireGuard (`wg-village-de`, which carries all customer egress through xray `via-germany`) died 2026-09-12 15:00 UTC and went unnoticed for 21 days. `VillageFailoverService` saw it on every check but only logged a warning. Each check now also feeds a new `VillageEgressAlertService`, which sends one bilingual (Persian first, then English) message to the bot operators (`telegram_bot_settings.allowed_admin_chat_ids`, plus the alert chat when Telegram alerts are enabled): **DOWN** on online→offline (says when the reserve is empty: "customers have NO egress"), a **still-down reminder** every `AFROWS_VILLAGE_ALERT_REMINDER_MINUTES` (default 360 = 6 h, clamped 30..10080), and **RECOVERED** with the outage duration on offline→online. A probe that would flip state is re-probed after 30 s before it is committed, so one dropped MikroTik probe can't page anyone or send a false recovery. Reserve failover itself is unchanged and is never delayed by alerting.
- **Restart-safe, no new table.** The outage is an `alerts` row (`egress`/`village`/`Village egress offline`, critical, `first_seen_at` = outage start, so it also shows on the dashboard Alerts page). Each delivered notice is an `audit_logs` row (`egress.village.alert.sent`, target = the outage alert id, metadata `kind`). A restart mid-outage therefore doesn't page again, and keeps the reminder schedule.
- **Delivery failure doesn't crash or spam.** Right now Telegram's own route also goes over the dead village tunnel. A failed send records nothing, so the notice is retried on the next village check (~10 min) until a path exists. The failure is logged at warn once per notice and repeats go to debug. If the DOWN notice never got through, the recovery message says so. The generic critical-alert relay (`AlertNotificationService`) skips this alert, so the alert chat isn't re-sent it every 5 min for the whole outage.
- **Germany mgmt SSH circuit breaker (scoped log/CPU fix).** `GermanyMgmtService` used to spawn ssh for every call while the link was down. That meant read-usage each metering tick, `adu` per active user each membership tick and `rmu` per over-quota user, about 16k failures and warn lines a day. After 3 consecutive *link* failures (ssh exit 255, a timeout or a spawn error) it now skips calls with exponential backoff (15 s doubling, cap `AFROWS_DE_MGMT_BACKOFF_MAX_SECONDS`, default 300, clamped 30..3600). One probe call is allowed per window, and only the open and close edges are logged. A remote command's own non-zero exit, such as an `rmu` for a user who is already gone, counts as "link up", so the breaker can't trip in normal operation. Bound: ≤ ~1 ssh attempt per 5 min while down (was ~1 per call). Trade-off: Germany read-usage, adu and rmu resume ≤ 300 s after the link returns, so Germany-side over-quota cut-off gains ≤ 300 s of extra latency right after a recovery. No usage is lost; the Germany buffer is durable and catches up on the next read.
- **Privacy fix.** Germany mgmt failures used to log `execFile`'s `error.message`, which is the full `ssh … rmu <email>` argv and carries the client_config uuid. They now log only the exit status, signal or timeout.

## 0.115.37 - 2026-09-12

- **Superadmin role in the Telegram bot — create users without the dashboard.** The bot previously had only customer and seller roles; `telegram_bot_settings.allowed_admin_chat_ids` existed but was never read by the bot. An operator whose Telegram id is in that list now gets an admin panel (callback namespace `afws:adm:*`), resolved **before** the seller and customer branches so an operator identity can never fall into the customer-registration or seller state machines. First action: **➕ New user** — type a name → pick a data package → confirm → the customer is created at that package's quota, a VLESS config is provisioned, and the bot replies with the `vless://` link plus a scannable **QR photo**. Unlike the seller flows this debits no wallet and sets no `reseller_account_id` — an admin-created account is a DIRECT customer, identical to one created from the Customers page. Bilingual (fa/en); no schema change (reuses `allowed_admin_chat_ids` and the existing `createCustomerAccount` / `createClientConfig` / `getPrimaryVlessEntryLinkForAccount` primitives). **Known limitation:** the bot reaches Telegram's API over the village WireGuard tunnel, so during a village outage the bot is unavailable too — this reduces dependence on the dashboard (which needs village *and* Cloudflare), it does not remove the village as a single point of failure.

## 0.115.36 - 2026-09-12

- **Fix: every deploy was silently shrinking the sellable package catalog by 7.4%.** Migration `0049_quota_decimal_gb_catalog_backfill.sql` ran an **unguarded** `UPDATE volume_packages SET volume_bytes = round(volume_bytes * 1e9 / 2^30)` — a one-time binary→decimal GB rebase. Its own comment called it "run-once (migration-tracked)", but `apps/backend/scripts/migrate.mjs` has **no tracking table at all**: it reads every `.sql` file and re-executes all of them on every single deploy. Every other migration tolerates that because each is idempotent (`IF NOT EXISTS`, or guarded by `WHERE … IS NULL`); this one was not, so each deploy divided every package by 1.073741824 and compounded. A "10 GB" package had decayed to **8.08 GB** and a "100 GB" to **93.1 GB** — customers under-delivered, while sellers were charged the full price for it. The migration is now retired to a no-op (`SELECT 1`) with the reasoning recorded inline: its one-time rebase completed 2026-07-24, an existing catalog is already decimal, and on a fresh database the table is empty at that point. Affected package volumes were repaired to exact decimal GB. Audited the other 62 migrations — all data-mutating ones are correctly guarded, so `0049` was the only instance.
- **Known follow-up (not fixed here):** the migration runner still has no `schema_migrations` table, so any future non-idempotent migration is the same landmine. Until it grows one, data-rewriting migrations must be written idempotently.

## 0.115.35 - 2026-09-12

- **Seller package catalog now shows what to CHARGE, not just what it costs.** The seller-facing Billing Catalog had a single `Price` column rendering `total_price` — which in the cost-based model is the seller's **cost** (what their wallet is debited), not their retail price. A seller reading it would have resold at cost and earned nothing. That column is now labelled **Your cost** for sellers, alongside a new **Sell for** column showing cost + their own margin with a "you keep X" sub-line. Superadmins still see the plain `Price` column (no resale price applies to them). Bilingual, display-only — no pricing logic changed.
- **Operator data fixes (production, no code involved).** (1) The three volume packages had drifted to exactly `(1000³/1024³)³` of their nominal size — a "10 GB" package was granting 8.08 GB — and were restored to exact decimal GB. Quota enforcement itself was verified correct (metering cuts at `used_bytes >= quota_limit_bytes`; provisioning requires `<`), so the shortfall was purely the stored package volume. (2) `price_per_gb` had been set to 12,000 in the dashboard, but that field is the seller **cost** basis, not retail — reverted to 10,000 after confirming intent (12,000 is what the customer pays: cost 10,000 + 20% seller margin). (3) Tiered retail pricing applied per operator — 10 GB @ 15,000/GB, 20 GB @ 14,000, 30 GB @ 13,000 (new), 50 GB @ 12,000, 100 GB @ 10,000 (new) — stored as seller cost (`retail / 1.2`), which reproduces each retail figure exactly.

## 0.115.34 - 2026-09-12

- **Sellers can now rotate their own card without losing bot access.** A seller's card number (the one their customers pay card-to-card) could only ever be set as part of the Telegram-link request — and that request always forces `telegram_link_status` back to `'pending'`. So an already-approved seller who changed banks or lost a card had no way to update it: the edit form is hidden once approved, and going through the link flow again would have revoked their bot access until a superadmin re-approved. New seller self-service endpoint `PATCH /admin/reseller/card-info` (`@Roles('reseller')`) updates **only** `card_info` and never touches the link status — a card is not an identity claim (phone + Telegram id are what the superadmin actually vets), so it warrants no re-review. The Reseller Dashboard's "Telegram bot access" panel now shows a standalone card editor exactly where the link form used to disappear, so it is available in the `pending`/`approved` states. Bilingual; audit-logged as `reseller_account.card_info_update`. No schema change (reuses `reseller_accounts.card_info` from migration 0061).

## 0.115.33 - 2026-09-11

- **Cleanup: removed the dead `trial_quota_bytes` Telegram bot setting.** It was fully plumbed through the DB column, settings API, and dashboard ("Trial quota (GB)" field on Settings → Telegram bot), but never actually consumed anywhere — v2 self-serve registration replaced the old "instant 1 GB trial" with the gems/referral economy back when it shipped, and always creates new accounts at 0 quota regardless of this setting. Migration `0063_drop_telegram_trial_quota.sql` drops the column + its CHECK constraint; removed from the backend DTO/service, shared types, and the dashboard form/UI. No behavior change (the setting did nothing), pure dead-code removal.

## 0.115.32 - 2026-09-11

- **Seller "➕ New customer" and "⚡ Charge account" — final phase of the seller-role Telegram bot plan (Phase 5).** Both remaining "coming soon" menu buttons are now real multi-step chat flows. **⚡ Charge account**: pick one of your own customers → pick a package → confirm → wallet debited at cost, customer's quota credited, customer notified in their own chat. **➕ New customer**: type a name → pick a starting package → confirm → the customer is created AND sold the package in one atomic transaction (so there's never a customer with no quota, or a debit with no customer), then a VLESS config is provisioned best-effort and its link/QR shown back to the seller (auto-provisions within ~60s via the existing reconcile cycle if not ready instantly). Both flows are thin wrappers around `createResellerPackageSaleForReseller` — the SAME already-tested, already-live orchestration Phase 4's receipt-approval uses — so IDOR guarding, the per-seller customer cap, and idempotency (a fresh key per attempt, backed by the real DB-unique `reseller_wallet_ledger.idempotency_key`) all come for free; a double-tap or a retry after a failed attempt (e.g. insufficient wallet balance) can never double-charge. No schema change, no new billing methods — only `telegram-bot.service.ts` (13 new methods) and 17 new bilingual copy ids. Docs updated.

## 0.115.31 - 2026-09-11

- **Customer → Seller card-to-card payment, approved from the seller's own bot chat (Phase 4 — headline of the seller-role plan).** A customer whose account belongs to a seller now pays THAT seller's card (`reseller_accounts.card_info`, never a silent fallback to the platform's global card) and uploads the receipt exactly like the existing direct flow; migration `0062` stamps the request with `reseller_account_id`. The seller gets the receipt photo pushed straight to their bot chat (new `TelegramAlertService.sendPhotoByFileId` — forwards by Telegram's own `file_id`, no re-download/re-upload) with inline **✅ Approve / ❌ Reject**, plus a **🧾 Requests** menu button that re-sends anything still pending. **Approve settles as an ORDINARY reseller package sale** — the seller's wallet is debited at cost and the customer's quota is credited, via `executeResellerPackageSale` (the exact transaction the dashboard's `createResellerPackageSale` already used, extracted to accept a bare `resellerAccountId` instead of an HTTP actor) — idempotent via the existing DB-unique `idempotency_key`, so a double-tap can never double-charge the seller. **Reject** moves no money (atomic IDOR+status-guarded update). Both notify the customer with the existing `notify.approved`/`notify.rejected` copy — no new customer-facing wording needed. **Found and fixed in review:** the superadmin dashboard's pre-existing top-up approval had no idea a request could belong to a seller — approving one there would have granted the customer free GB without ever debiting the seller (a revenue leak); it now refuses (400) any seller-owned request, pointing the admin at the seller's bot instead. Docs updated; a new unit test covers the migration-shaped INSERT.

## 0.115.30 - 2026-09-11

- **Telegram bot customer polish (Phase 3 of the seller-role plan).** Three small additions to the existing customer self-service screens: (1) **expiry date** on the account card — `TelegramBotAccountSummary.expiresAt` renders as a new line right after status (blank when the account never expires); the copy id `acct.expiryLine` existed but was never wired in until now. (2) **"📷 QR code"** button on My Configs — self-service, sends the customer's own primary VLESS config as a QR photo directly to their chat, via a new public `billing.getPrimaryVlessEntryLinkForAccount(accountId)` wrapper reusing the same resolver the admin-push QR already used. (3) **"💬 Contact seller"** — a direct `t.me/<username>` link button on the account screen, shown only when the customer's seller has a Telegram username on file (`customerAccountSelectSql` now also selects the seller's `telegram_username`). No schema change, no new state, bilingual. Docs updated.

## 0.115.29 - 2026-09-10

- **Seller role in the Telegram bot — role-aware dispatch + read-only panel (Phase 1+2).** The bot now resolves whether the sender is an APPROVED-linked seller (`getResellerByTelegramId`, built in 0.115.28's Phase 0) BEFORE falling into the customer flow — a seller gets a completely separate, stateless dispatch branch (`handleSellerText`/`handleSellerCallback`, callback namespace `afws:sell:*`) that never touches customer registration/connect/receipt state, and vice versa. Seller menu: **💼 My panel** (Phase 2, fully working) shows wallet balance + available-incl.-credit + customer count, and a short list of the seller's customers (name, remaining GB, status) — reusing the existing id-based `listCustomerAccounts({ resellerAccountId })`, no new backend queries needed. **➕ New customer**, **⚡ Charge account**, **🧾 Requests** show a "coming soon" placeholder until Phases 4-5 land (customer→seller card-to-card payment approval, and create/charge-from-chat). Bilingual (fa/en), 11 new copy ids. Backend-only; no schema change (uses 0061 from Phase 0). Docs: seller section added to `docs/telegram-bot-flow-design.md`.

## 0.115.28 - 2026-09-10

- **Seller Telegram-link, gated by superadmin approval (Phase 0 of seller-role + Telegram bot).** Foundation for letting a seller manage their business from the Telegram bot: a seller submits phone + Telegram numeric id + card number (for customer card-to-card payments) from their dashboard (new "Telegram bot access" panel), landing in `pending`; a superadmin reviews it on the Sellers page (pending badge on the row, a new "Show pending Telegram-link requests" filter, and Approve/Reject in the seller's expandable detail) before bot access is granted. Migration `0061_reseller_telegram_link.sql` adds `telegram_id`/`telegram_link_phone`/`card_info`/`telegram_link_status`/`telegram_link_requested_at`/`telegram_linked_at` to `reseller_accounts`, with a partial-unique index so only one seller can hold an *approved* link to a given Telegram id. New backend: `requestResellerTelegramLink` (reseller self-service, `POST /admin/reseller/telegram-link`), `approveResellerTelegramLink`/`rejectResellerTelegramLink` (superadmin, `POST /admin/resellers/:id/telegram-link/approve|reject`), and `getResellerByTelegramId` (approved-only lookup — the seed for the bot's future role resolution in Phase 1). `AdminResellerAccountSummary` gains the new fields. New normalizers `normalizeTelegramNumericId` / `normalizeResellerTelegramLinkStatus` (+ unit tests). This phase does not yet touch the Telegram bot itself — no seller can use the bot until Phase 1 wires role-aware dispatch on top of this approved link. Bilingual (EN/FA).

## 0.115.27 - 2026-09-10

- **Germany re-provisioning: prompt, efficient, self-retrying.** Customers reach the internet via Germany (SSH mgmt channel only), so membership there is maintained by `ensureGermanyMembership`. Previously it re-`adu`'d ALL active under-quota clients every 5 min — so a fresh signup / re-enable / recovered user could sit off Germany for up to 5 minutes, and ~29 SSH `adu` calls fired every sweep over the flaky village link. Now it runs every reconcile tick but SSH-cheap: an in-memory `deConfirmed` cache means each tick only `adu`s ids not yet confirmed present (new/recovered users restored within ~60s; steady-state churn ~0), a failed `adu` is left unconfirmed and retried next tick, and cache entries are pruned when a client leaves good standing so it re-adds on return. A periodic FULL re-sync (every `AFROWS_DE_MEMBERSHIP_SWEEP_SECONDS`, default 300s) still re-`adu`s everyone to correct any drift — so worst-case reliability is unchanged from before. `recoverBackUnderQuota` also marks the cache on success to skip a redundant same-tick re-`adu`. Verified live: the mgmt channel is up and the sweep was already keeping 29/29 present; this makes the previously-noted "re-provision gap" prompt rather than up-to-5-min. Backend-only; no schema change.

## 0.115.26 - 2026-09-04

- **Fix: dashboard throughput showed 0 B/s while customers were streaming.** "Download now" and the Live-traffic chart read Ireland's local xray inbound counters, but customers egress via Germany-fronted Cloudflare — Ireland never sees those bytes, so a customer streaming 4K (~19 Mbps) registered as **0**. `OperationsOverviewService` now derives throughput from the real source, `client_usage_events` (the Germany usage metering), via a new `customerTrafficBps()` — it sums each online customer's most-recent metered window (`used_bytes_delta` / window seconds). Two honest constraints from that source: it's **combined** (Germany reports total bytes, no up/down split — so it's surfaced as *download*, which is 90%+ of VPN traffic; upload reads 0), and it's at the **metering cadence (~2 min)**, so the live chart steps rather than flows sub-second. Both `getOverview` and `getThroughput` use it; the old Ireland-inbound delta sampling (and its `lastSample`/`lastThroughputSample` state) is removed. Window/lookback fixed at 4 min to tolerate metering lag.

## 0.115.25 - 2026-09-04

- **Fix: dashboard "Active users" / "Clients online" undercounted.** The overview count read Ireland's local xray stats (`statsgetallonlineusers` + `user>>>` counters), but customers egress via Germany-fronted Cloudflare, which Ireland's xray never sees — so it showed e.g. **1 when 2 were online**. `OperationsOverviewService.onlineUsers()` now counts distinct customer accounts with metered traffic in the online window from `client_usage_events` (the same accurate, path-agnostic source as the Customers-table online status), unioned with recently-handshaking WireGuard peers. The dashboard count now matches the Customers table. Window via `AFROWS_ONLINE_WINDOW_SECONDS` (default 600s).

## 0.115.24 - 2026-09-04

- **Explicit Online/Offline column (superadmin only).** The All-Customers table now has a dedicated **Online** column showing a clear per-row pill — green **"Online"** (with a pulse dot) when the customer passed traffic in the online window, or a muted **"Offline"** pill (with a "Last seen …" tooltip from `lastActiveAt`) otherwise — replacing the subtle name-cell dot from 0.115.23. The header keeps the "N of M online" count. Per request, the online indicator was **removed from the seller's My-Users table** (the backend still populates `online` on the shared summary; the seller UI just doesn't render it). Bilingual (EN/FA), pulse respects `prefers-reduced-motion`. No backend/schema change.

## 0.115.23 - 2026-09-04

- **"Users online" — superadmin + seller.** Each customer now shows a live **online** state: a pulsing green dot beside the name (superadmin All-Customers table and the seller's My-Users table), plus an **"N of M online"** count in each table header. Online = the customer passed traffic within the online window (`AFROWS_ONLINE_WINDOW_SECONDS`, default 600s). The source of truth is `client_usage_events` (fed by Germany/Ireland/WG metering), NOT xray's online-IP API — customers egress via Germany-fronted Cloudflare, so Ireland's xray stats don't see them, but every path's usage is metered into these events. `AdminCustomerAccountSummary` gains `online: boolean` + `lastActiveAt`, populated by `billing.service.ts attachOnlineStatus()` in one bounded query (mirrors `attachGatewayRouters`), so both the admin and reseller-scoped listings get it from the same code path. Pulse dot respects `prefers-reduced-motion`. Bilingual (EN/FA). No schema change (reads existing `client_usage_events`).

## 0.115.22 - 2026-09-03

- **Device-limit repointed to the real client-IP source (`client_device_sightings`).** On this box xray's online-IP API (`statsgetallonlineusers`/`statsonlineiplist`) returns empty even when customers are actively connected (verified live), so the observe-mode `DeviceLimitService` from 0.115.20 saw nothing. Customers connect to the direct VLESS inbound (`afrows-in-tcp`), and the real per-device client IPs are already captured in `client_device_sightings` by `XrayAccessLogService` (tailing the xray access log). The service now counts DISTINCT recent `source_ip` per `client_config` within a recency window (`AFROWS_DEVICE_LIMIT_WINDOW_SECONDS`, default 300s) directly in SQL, and a config exceeding its limit (per-customer `max_concurrent_ips` else `AFROWS_DEVICE_LIMIT_DEFAULT`=1; 0/NULL-override = exempt) on two consecutive polls is a violation — same observe/enforce modes, block-aware reconcile, cooldown, and `client_ip_violations` audit as before. Removed the now-unused online-IP parser (`device-limit.util.ts`) + its test. Still observe-first: flip `AFROWS_DEVICE_LIMIT_MODE=enforce` after validating against real traffic. No schema change (0060 already shipped).

## 0.115.21 - 2026-09-03

- **Live traffic panel on the dashboard (real-time throughput + clients online).** New `LiveThroughputPanel` (dashboard home, full-width row under the summary): an ECharts area chart of total throughput refreshing every 3s — **Download in green, Upload in red** — plus a stat row showing **clients online**, current download, and current upload. Backed by a new light endpoint `GET /admin/operations-throughput` (`AdminOperationsThroughput`) that returns bytes/sec since its previous call; it keeps its OWN sample state (`lastThroughputSample`) separate from `getOverview`, so fast polling here never perturbs the 10s overview numbers. Throughput sums all xray inbounds (VLESS afrows-in + afrows-in-tcp + WireGuard) whose byte counters are monotonic (metering resets only per-user counters), so the delta is a clean rate. Clients-online reuses the existing `activeUsers` (union of open-connection + recent-traffic + WG-handshake detection, robust to the box's empty online-IP API). Bilingual (EN/FA). Frontend-only chart wiring + one read-only endpoint; no schema change.

## 0.115.20 - 2026-09-03

- **Per-VLESS device limit (concurrent source-IP) — backend, Phase 1 (observe-first).** Each customer VLESS config is one xray user (`cc_<clientConfigId>@afrows`); xray already tracks its live source-IPs (`policy.statsUserOnline=true`). New `DeviceLimitService` polls `statsgetallonlineusers` + `statsonlineiplist` every `AFROWS_DEVICE_LIMIT_INTERVAL_SECONDS` (default 25s) and, for each online config, counts DISTINCT source-IPs. Exceeding the config's limit — per-customer `customer_accounts.max_concurrent_ips`, else `AFROWS_DEVICE_LIMIT_DEFAULT` (default **1**); `0`/NULL-override = exempt — on **two consecutive** polls (`AFROWS_DEVICE_LIMIT_CONSECUTIVE`, default 2, so a single phone's transient WiFi↔cellular double-IP during a handoff is not a violation) is a violation. Modes via `AFROWS_DEVICE_LIMIT_MODE`: **`observe`** (default) records the violation (`client_ip_violations`) + WARN-logs, blocks nothing — used to validate thresholds against real traffic before arming; **`enforce`** additionally sets `client_configs.blocked_until = now() + AFROWS_DEVICE_LIMIT_COOLDOWN_SECONDS` (default 180s) and kicks the user (`rmu`). The provisioning reconcile + Germany-membership sweep are now **block-aware** (`AND (cc.blocked_until IS NULL OR cc.blocked_until <= now())`), so the block holds for the cooldown and the normal reconcile auto-reconnects afterwards — a genuine single device reconnects clean (1 IP), two devices keep flapping (the deterrent). Kill-switch `AFROWS_DEVICE_LIMIT_ENABLED=false`. Migration `0060_device_limit.sql` (`customer_accounts.max_concurrent_ips`, `client_configs.blocked_until`/`block_reason`, `client_ip_violations` audit table). Defensive IP parser (`device-limit.util.ts`, tolerant of xray's varying `statsonlineiplist` JSON shapes) with 7 unit tests. Note: MAC/device-fingerprint identification is impossible over the internet (never leaves the client's LAN); IP-count is the only available signal, hence the observe-first rollout. Dashboard surfacing (live IP count, ip-blocked badge, per-customer limit editor, Telegram alerts) is Phase 2.

## 0.115.19 - 2026-09-03

- **VLESS QR + Telegram config delivery — backend.** Two new capabilities so the dashboard can show a config QR and push a config to a customer's Telegram. (1) The client-config export (`GET /admin/customer-accounts/:id/client-configs/export`) now enriches each config with its native VLESS entry link and an inline SVG QR of that link: `configs[].entryUri` (the `vless://…` import link, or `null` when no inbound is configured / the config has no entry uuid) and `configs[].qrSvg` (`QRCode.toString(uri,{type:'svg',margin:1,width:240})`, empty string when there's no link). Config generation is untouched — this only reads the existing entry link (same one the "copy link" button uses). New shared type `AdminClientConfigExportEntry`. (2) Send-to-Telegram endpoints returning `{ sent, reason? }`: `POST /admin/customer-accounts/:id/send-config-telegram` (`@Roles('admin')`) and `POST /admin/reseller/customer-accounts/:id/send-config-telegram` (`@Roles('reseller')`, IDOR-guarded via `ensureCustomerAccountBelongsToReseller` — a seller can only message their OWN customer). The service resolves the customer's linked `telegram_users.chat_id`; no chat → `{ sent:false, reason:'no_telegram' }` (no throw); no eligible VLESS config → `reason:'no_config'`; otherwise it sends the primary config as a message and its QR as a photo, returning `reason:'send_failed'` (never throwing/hanging) if the bounded Telegram call fails. Audited as `customer_account.config_sent_telegram`. New `TelegramAlertService.sendPhoto` uploads the QR PNG (`QRCode.toBuffer(uri,{type:'png',margin:1,width:512})`) via multipart/form-data over the same SSRF-guarded, timeout-bounded outbound path as `sendMessage`. New shared type `AdminSendConfigTelegramResponse`.
- **VLESS QR + Send-to-Telegram — UI.** Both the superadmin **All-Customers** page and the **seller's** customer view now show a **"Show QR"** toggle that renders the config's `qrSvg` on a scannable white card (works in dark theme) with a copy-link for the `vless://` URI, plus a **"Send to Telegram"** button (superadmin → `sendCustomerConfigTelegram`, seller → `sendResellerCustomerConfigTelegram`, IDOR-guarded server-side) with inline result messaging ("Sent to the customer's Telegram" / "Customer has no linked Telegram" / generic failure). A seller can hand the QR over directly or push it to the customer's Telegram; new customers land in the same table so the create flow is covered. Bilingual.

## 0.115.18 - 2026-09-03

- **Superadmin can reassign a customer's seller + archived-seller tag (All-Customers).** The customer's **Seller** is now editable in the row's edit mode — a dropdown of all sellers (archived ones marked "(archived)") plus "Direct (no seller)", defaulting to the current owner; saved via `updateAdminCustomerAccount({ resellerAccountId })` (empty = Direct → null). Also, customers whose owning seller has been archived now show a muted **"seller removed"** badge (from the `resellerArchived` field) in the Seller column and the detail row. The create-customer panel is unchanged.

## 0.115.17 - 2026-09-03

- **Seller "My users" view now uses a rich customer table.** The seller's flat customer list is replaced by a `DataTable` with per-row expandable detail rows matching the superadmin table's patterns (usage bar with %/over-quota styling, status badge, detail fields, chevron expand, View/Edit toggle) — but fed by the reseller-scoped workspace and restricted to reseller-safe actions: view usage/detail, inline edit (display name / login email / Telegram / per-client cap / status / notes), reset the customer's login password, and the existing Add-user/sell flow. Quota stays hidden (granted only via a wallet-debiting sale); no admin-only controls (delete/restore/merge/gems/devices/egress-tier/reassign) are exposed. The admin CustomersPage is untouched.

## 0.115.16 - 2026-09-03

- **Sellers page redesign + archive/restore UI.** The scattered top-stacked panels (Top up / Credit limit / Limit / Ledger / Customers — several could be open at once) are replaced by a **per-row expandable sub-row** (one seller at a time, via the DataTable chevron): a **consolidated Edit** (margin %, credit limit, max customers, status — one Save), **Top up** + toggleable **Ledger**, and the seller's **customers list** (name, **remaining GB**, usage bar, status). Row actions are now just **Sign in as seller** + **Archive/Restore** (sticky last column so they're never clipped). Archiving (backend from 0.115.14) is now reachable: a confirm dialog, an **"Archived"** badge, a disabled status switch on archived rows, and a **"Show archived"** toggle (uses the seller list `archived` filter). New API client fns `archiveAdminReseller`/`restoreAdminReseller`. Bilingual.

## 0.115.15 - 2026-09-03

- **Fix: Telegram bot couldn't reach Telegram (force IPv4 outbound).** The bot's poll cycle was failing every few seconds (`000`): the VPS egresses only over the village WireGuard tunnel (IPv4 — Telegram's `149.154.0.0/16` ranges are routed there) and has no working IPv6 route, but DNS for `api.telegram.org` returns AAAA records (at times a bogus/hijacked one), so Node could pick the unroutable IPv6 and time out. `OutboundHttpService.directRequest` now pins `family: 4`, so all direct outbound (Telegram included) resolves to the routed IPv4. Verified on the box: `curl -4` to api.telegram.org is reachable (302/404) while IPv6 has no route.

## 0.115.14 - 2026-09-03

- **Seller archive (soft-delete) — backend.** Sellers can now be archived instead of deleted (Afrows never hard-deletes). `POST /admin/resellers/:id/archive` and `/restore` (superadmin-only): archive stamps `reseller_accounts.archived_at` + forces `status='disabled'` (the reseller-session guard rejects any non-active status, so an archived seller can no longer log in or create/manage customers or VLESS) and disables the seller's login user (best-effort — a missing login doesn't fail the archive). The seller's existing **customers are left fully intact** — they keep working, keep buying via Telegram, and stay manageable by admins; only the seller is archived. Migration `0059` adds `archived_at`; `AdminResellerAccountSummary` gains `archivedAt`, `AdminCustomerAccountSummary` gains `resellerArchived` (so archived-seller customers can be tagged "seller removed"), and the seller list takes an `archived` filter (active | only | all). (UI — archive/restore actions, sub-rows, tag — follows.)

## 0.115.13 - 2026-09-01

- **Fix: VPS bill reminder banner — window-based visibility + "Mark paid" now hides it.** From operator feedback: (1) once the bill was **overdue**, clicking "Mark paid" didn't hide the banner — the `&& !overdue` guard blocked both dismiss and mark-paid; now marking paid hides it unconditionally for the cycle (Mark paid wins). (2) The banner now only shows **inside the reminder window** — hidden until 10 days before the due day, **blinking yellow from 10 days out**, **blinking red within ~4 days or once overdue**, and nothing at all outside that window (removed the always-on teal state). (3) Default due day changed **1 → 5** to match the monthly hosting due date; the `localStorage` key is bumped to `v2` so the corrected default applies and any stuck v1 state is cleared. Operators can still change amount/currency/due-day via the gear.

## 0.115.12 - 2026-08-31

- **Fix: over-quota customers could keep egressing past their limit (2 enforcement gaps).** Root cause of "an account went over 100 GB and kept working": (1) the Ireland entry reconcile provisioned everyone with `cc.status <> 'disabled'`, which includes `limited` (over-quota) configs, so an over-quota user was re-added to the entry every ~60s; and (2) `enforceQuota` only selected `cc.status = 'active'`, so once a user was marked `limited` its Germany-egress removal (best-effort over the flaky village link) was **never retried** — a single failed `rmu` (link down / blackout) left the user on the exit forever. Fix A: the reconcile now also requires under-quota (`used_bytes < quota_limit_bytes`, mirroring the Germany membership sweep). Fix B: `enforceQuota` reselects **all** over-quota non-disabled configs and re-issues the removal every tick (idempotent), self-healing once Germany is reachable; it only flips `active`→`limited` + logs on the genuine transition. Together: over quota = cleanly cut at **both** entry and egress, retried until it sticks.
- **Dashboard: VPS hosting-bill payment reminder banner.** After a missed hosting invoice suspended the whole box, added a top-of-dashboard reminder (admin sessions) that counts down to the monthly payment: shows amount + days-remaining, and **blinks yellow within a week** / **blinks red within 3 days or once overdue** (respects `prefers-reduced-motion`). Config (amount, currency, due day-of-month, last-paid month) is per-operator in `localStorage` — no backend. "Mark paid" snoozes until next month; a gear edits the amount/day; dismiss hides for the session. Bilingual.

## 0.115.11 - 2026-08-28

- **Sellers table: superadmin/admin can now edit each seller's credit limit.** The Sellers page had **Top up** (adds wallet balance) but no control to change a seller's **credit limit** (overdraft allowance) after creation — it was only settable at create time. Added an inline **Credit limit** editor per seller row (backed by the existing `updateReseller` `creditLimitAmount` path) and surfaced the current credit limit in the Wallet column so it's visible at a glance. Bilingual. Frontend-only.

## 0.115.10 - 2026-08-28

- **Reseller P2a: per-seller customer cap.** Sellers were bounded only by their wallet credit limit (spend), never by headcount. New optional `max_customers` on `reseller_accounts` (migration `0058`; `NULL` = unlimited) caps how many customer accounts a seller can create. Enforced (`assertResellerUnderCustomerCap`, counting non-archived owned customers) before **both** reseller create paths — the bare `createResellerCustomerAccount` and the package/GB `createResellerSaleCustomer` — so a seller cannot exceed the headcount their admin allotted. Threaded through the create/update DTOs, the reseller summary (`maxCustomers`), and shared types. Admin dashboard (Sellers page): a **Max customers** field on create, an inline **Limit** editor per seller row, and the cap shown in the Customers column. Bilingual. (P2b — egress-tier-aware reseller pricing — intentionally skipped: reseller sale customers are always `normal` tier, so tiered pricing has nothing to price differently until "resellers sell a premium tier" is a feature.)

## 0.115.9 - 2026-08-28

- **Reseller hardening: closed a free-quota bypass + completed seller self-management (P0/P1).**
  - **P0 (billing integrity):** the reseller customer create/update endpoints (`POST`/`PATCH /admin/reseller/customer-accounts`) let a seller set `quotaLimitBytes`/`usedBytes` directly with **no wallet debit** — i.e. hand out data for free, bypassing the metered GB-charge/package-sale paths (which already block preset quota). New pure guard `stripResellerManagedQuotaFields()` (`apps/backend/src/billing/reseller-customer-guard.ts`) strips those fields on both reseller paths, so a reseller can grant data **only** through a wallet-debiting sale. Stripped (not rejected) so the reseller customer editor still round-trips the field on legitimate edits (name/notes/status/per-client cap); the dashboard quota input is read-only for reseller sessions. 5 unit tests.
  - **P1a:** resellers can reset their **own** customers' login passwords — `POST /admin/reseller/customer-accounts/:id/reset-password` (`@Roles('reseller')`, IDOR-guarded via `ensureCustomerAccountBelongsToReseller`) delegating to the shared `resetCustomerAccountPassword`; a "Reset login password" button in the reseller customer editor (shown when editing an existing customer).
  - **P1b:** one-step seller creation — `POST /admin/resellers` now accepts `newLoginUsername`+`newLoginPassword` and creates the reseller-role login (via `AuthService.createAdminUser`, already injected) **and** links it in one action, instead of requiring a pre-made login. `adminUserId` is now optional (link-existing **or** create-new; the controller validates exactly one). The Sellers create form gets a link-existing / create-new toggle (bilingual).

## 0.115.8 - 2026-08-27

- **Fix: customers silently fell off the Germany inbound after re-enable / other transitions (Germany membership reconciler).** Enforcement removes a user from BOTH Ireland and Germany when their account is disabled or over-quota; the reconcile re-adds `<>disabled` users on Ireland, and `recoverBackUnderQuota` (0.115.3) re-adds the over-quota→top-up case on Germany — but a **disabled→re-enabled** account (and fresh signups, transient rmu's) were never re-added to Germany, so their VLESS kept failing until a manual `adu`. `XrayProvisioningService.reconcile` now runs a throttled **`ensureGermanyMembership`** sweep: every `AFROWS_DE_MEMBERSHIP_SWEEP_SECONDS` (default 300s) it ensures **every active, under-quota, non-disabled VLESS client is present on Germany's `afrows-de-ws` inbound** via idempotent `GermanyMgmtService.addUserByIdentity`. Idempotent `adu` can only ADD missing users — it never disconnects anyone already present — closing the whole class of "silently off Germany" bugs (disable/enable, top-up, new signup). Gated on `AFROWS_DE_MGMT_SSH` being set; best-effort (link failure logs, next window retries).

## 0.115.7 - 2026-08-27

- **Inline Germany⇄Starlink toggle + Bypass control back in the Customer row's Internet column.** Operators asked for one-tap egress control without opening Edit. The Internet column now shows a green/blue switch (persists `egress_tier`: normal→Germany / gaming→Starlink; the egress reconciler re-routes within ~1 min) beside the current-path pill, plus a **Bypass** checkbox (`egress_bypass_enabled`) that allow-lists the customer to auto-fail-over to village/Starlink during a blackout. Both persist immediately (optimistic) and are interactive, so the DataTable row-tap still opens the detail panel only when tapping elsewhere. The same controls remain in the Edit-mode Routing section. No backend change — the bypass auto-failover behavior already exists.

## 0.115.6 - 2026-08-27

- **Usage charts: default to the VLESS config (primary) and remember the operator's per-account choice.** For a multi-config customer the usage panel picked `configs[0]` — often the WireGuard config, which showed empty charts while the VLESS config had the data. The selector now defaults to the VLESS config (the primary account; WireGuard is the alternative) and **persists the chosen config per account** in `localStorage` (`afrows.usageConfig.<accountId>`), so re-opening a row restores the last config you viewed (VLESS or WireGuard) instead of resetting. Storage access is wrapped so private-mode/disabled-storage just falls back to the default. `CustomerUsageSection` fetch/`UsageChart` logic unchanged.

## 0.115.5 - 2026-08-27

- **Customer View panel: hourly/daily usage charts always shown; Gems moved out of View.** Operator feedback: the usage charts (which exist) weren't visible for idle accounts, and the gems block wasn't wanted in the summary view.
  - Reverted the collapsed "No usage yet" single-line state in `CustomerUsageSection` — the **Hourly (48h) + Daily (30d) chart panels now always render** (each shows its own empty label when a given account has no windowed data), so the charts are always where operators expect them. `CustomerUsageSection` fetch/`UsageChart` logic unchanged.
  - **Removed the Gems row + the Adjust-gems panel from View mode** and relocated the audited wallet-adjust control into **Edit mode** (`renderGemsAdjust`, shown with the current balance) — the feature is preserved for the occasional adjustment without cluttering the at-a-glance View.

## 0.115.4 - 2026-08-27

- **Customers page: compact the inline View/Edit panel — button toolbar, de-duped details, grouped edit form.** Operator screenshots showed the panel reading as visually bloated (tall action buttons, duplicated fields, two big empty chart boxes, a flat 15-field edit form).
  - **View mode toolbar** (`renderCustomerView`) is now a compact horizontal row (`min-h-11 md:min-h-9`, natural width, wraps on mobile) instead of a stretched column: Configs stays primary (teal filled), Edit is secondary (outline), and Merge/Delete/Restore are de-emphasized ghost buttons (muted text, no fill/border until hover — Delete only turns red on hover). Delete/Restore stay last so Delete is never the easy accidental tap.
  - **Detail grid dedup** — dropped Status/Used/Clients/Internet/Last-connected `DetailRow`s from View mode since the row above already shows them; kept only what the row doesn't: Login email, Expires, Seller, Phone, Gems, Invite/Referral code, Referrals, Tags, Cost.
  - **Empty optional fields no longer render a row** — Login email, Expires, Phone and Referral code now render only when there's a real value (previously showed a bare `—`).
  - **Collapsed empty-usage state** — `CustomerUsageSection` now renders one compact "No usage yet." line instead of two tall empty `UsageChart` panels when neither the hourly nor daily window has any usage; this reads only the already-fetched `series` state in a new render branch — `fetchAdminClientUsageSeries`/`UsageChart`'s data fetching, props and metering math are untouched.
  - **Edit mode form grouped into labeled sections** (`renderCustomerEdit`): Identity (display name, login email/username, Telegram username/ID), Quota & status (account quota, per-client cap, quota scope, status, expiry, allow-game toggle), Routing / egress (tier toggle + Germany/Bypass pill), Configs & gateway (create-configs, internet gateway, exit-per-config), Tags & notes, and the login-password block — same bordered-card + uppercase-label treatment throughout. Every field keeps its exact existing state binding and persistence behavior; this is layout-only.
  - New i18n keys (en+fa): `customersPage.usageEmptyCompact`, `customersPage.editSectionIdentity`, `editSectionQuota`, `editSectionRouting`, `editSectionConfigs`, `editSectionTags`.
  - Verified: dashboard typecheck (clean), production build (clean), `contrast:check` (10/10 AA pairs), dashboard-visual e2e 16/17 (the 1 failure — reseller session "Seller dashboard" heading — is pre-existing on main, confirmed by re-running the same test against the unmodified working tree). Manually screenshotted the expanded View and Edit panels at 1440px and 390px with an ad hoc Playwright script (not committed) against both a fully-populated and an empty-optional-fields fixture — toolbar wraps correctly on mobile, no horizontal overflow, no empty-field rows leak through.

## 0.115.3 - 2026-08-27

- **Fix: customers cut for over-quota stayed timed-out on Germany after topping up (self-healing recovery).** Quota enforcement sets `client_configs.status='limited'` and removes the user from BOTH Ireland's inbounds and Germany's `afrows-de-ws` WS inbound. The provisioning reconcile re-adds `limited` users on Ireland, but Germany is reachable only over the SSH mgmt channel (not a direct-API provisioning endpoint), so nothing re-added them there — a topped-up customer's new config kept timing out on the Germany data plane. `XrayProvisioningService.reconcile` now runs a **recovery pass first**: it clears the stale `limited` status for every active, under-quota client and re-provisions each recovered one on Germany via a new idempotent `GermanyMgmtService.addUserByIdentity` (WS adu, no flow, tag/port env-overridable, defaults `afrows-de-ws`:8090). It acts only on the transition set (usually empty) so it adds no steady-state SSH load, and is best-effort (a link failure logs; the status is already cleared and the next tick retries). New pure `buildDeAduJson` builder + unit tests.

- **Customers page: unified row into one inline View/Edit panel; dropped the Protocols column and simplified Internet to a read-only path indicator.** Operator feedback: the row was cluttered, and Edit opened a big modal detached from the row it edited.
  - **Removed the Protocols column** (the VLESS/WireGuard usage-pill grid, `protoSlots`/`protoPill`/`protoGridTemplate`) from the table entirely — protocol/config info stays reachable via the row's Configs button and the Edit panel's exit-path section.
  - **Simplified the Internet column** to a single compact read-only pill (effective egress path label + `⚠` failover marker via the existing `egressFor` logic) — gaming tier implies Starlink and normal implies Germany, so the old Normal⇄Game toggle + Germany pill + Bypass checkbox trio was redundant in the row. The tier toggle (`toggleEgressTier`) and Bypass checkbox (`toggleBypass`/`egressBypassEnabled`) relocated into the row's Edit-mode panel as the same immediate-persist controls (not batched into Save, so an unrelated field edit can never revert a tier/bypass change made moments earlier).
  - **One inline panel, two modes — the old top-of-page edit modal is gone.** The row's expandable detail panel (`DataTable` `renderDetail`, chevron-toggled) now has a View mode (default — status, used/quota, clients, effective internet path, expiry, last-connected, seller, phone/gems/referral/tags/cost `DetailRow`s, plus the metering usage charts, plus Configs/Edit/Merge/Delete or Restore buttons) and an Edit mode (name, login email/password, quota, tier+bypass, gateway assignment, per-config exit paths, devices, tags, gems context, protocols) reachable via a View⇄Edit toggle inside the panel. The row pencil (`openEdit`) now expands the row directly into Edit mode instead of opening a modal; the chevron/row-tap always opens into View mode (re-opening a row left mid-edit reverts to View — only the pencil forces Edit). `DataTable` gained optional controlled-expand props (`expandedRows`/`onToggleRow`, backward-compatible — omitted, it behaves exactly as before) so the pencil can force a specific row open in a specific mode.
  - **`CustomerUsageSection` is functionally untouched** — same props, same `fetchAdminClientUsageSeries` data fetching, same internal logic. It now reads `account`/`configs` from the expanded row (`a`) and a new lazily-fetched, row-keyed `rowConfigs` cache (replacing the old singular `editConfigs` state, shared by both View's usage chart and Edit's exit-path list) instead of the removed `editAccount`/`editConfigs`.
  - The top-of-page panel is now create-only (new-customer form); after creating an account it opens the new row inline in Edit mode instead of staying in a top modal.
  - New i18n keys `customersPage.viewAction` (en/fa); `customersPage.colProtocols` removed (column deleted, key was unused elsewhere).
  - Verified: dashboard typecheck (clean), production build (clean), `contrast:check` (10/10 AA pairs), dashboard-visual e2e 16/17 (the 1 failure — reseller session "Seller dashboard" heading — is pre-existing on main, confirmed by re-running the same test against the unmodified working tree).

## 0.115.2 - 2026-08-27

- **Critical fix: Germany usage meter was massively over-counting (bigint-baseline bug).** The Ireland-side meter reads the last-seen cumulative baseline from Postgres, where `client_usage_de_baseline.cumulative_bytes` is a `bigint` — node-postgres returns bigint columns as **strings**. `computeUsageDelta` guarded the baseline with `Number.isFinite(baseline)`, which is `false` for a string, so the baseline was silently treated as **0 on every tick** and the *entire running cumulative* was recorded as the per-tick delta instead of the increment. The idempotency key (`ccid:cumulative`) hid it for idle users (a frozen total dedups), but any actively-downloading user was charged the sum of every 30–120s cumulative snapshot — e.g. 1.5 GB of real traffic booked as 374 GB, forcing false OVER-QUOTA disconnects.
  - **Fix:** coerce both operands with `Number(...)` before the finiteness check in `computeUsageDelta` (`germany-usage.ts`), and coerce `cumulativeBytes` to a number in `loadDeBaselines` (`germany-usage-db.ts`) so the map's typed contract is honest. Added a regression test that feeds a string (bigint) baseline (`germany-usage.test.ts`) — 15/15 pass.
  - **Data repair (prod, one reversible transaction, backups retained):** the durable buffer's cumulative totals are real, so true per-tick deltas were reconstructed from the cumulative sequence and the over-count subtracted from `client_configs.used_bytes` + `customer_accounts.used_bytes`; the 1546 corrupted `client_usage_events` rows were rewritten to true deltas and the affected hourly/daily rollups rebuilt. Corrected: Mahdis 467→94.4 GB, mahshid 320→86.9 GB, Masoud 2 106→37.7 GB (all back under quota), Ben (test) 1050→104.5 GB.

## 0.115.1 - 2026-08-25

- **Shared dashboard component library: `DataTable` / `EmptyState` / `ErrorState` extracted to dedicated modules + table pages refactored onto them.**
  - **`components/DataTable.tsx`** — the shared table primitive moved out of `primitives.tsx` and extended (existing call sites keep working via `primitives` re-exports and the still-assignable legacy `DataTableColumn` type): richer typed columns (`DataTableColumnDef` — ReactNode headers for sort buttons, optional `width`), built-in loading state (animated skeleton rows + sr-only status label), localized empty/error states delegated to `EmptyState`/`ErrorState` (error carries an inline Retry action), optional whole-row `onRowClick` (interactive-cell-safe, like the detail toggle), and row `sections` (full-width group header row + optional trailing group-actions cell + per-section empty content) for grouped tables. Table cell/header padding and alignment switched from physical (`pl/pr`, `text-left/right`) to logical (`ps/pe`, `text-start/end`) utilities — identical in English/LTR, correctly mirrored in RTL fa. Horizontal scrolling stays inside the table container (page body never scrolls sideways); sticky action column support unchanged.
  - **`components/EmptyState.tsx`** — `EmptyState`/`PanelState` moved out of `primitives.tsx` and extended with an optional icon slot and an optional action button (≥44px tap target on mobile). **`components/ErrorState.tsx`** — new: localized error message, optional detail, optional retry callback rendered as an inline action.
  - **`OutboundsPage`** refactored onto `DataTable` sections: subscription groups (header row with expand/collapse, usage/expiry/refresh-health meta, refresh/delete group actions), indented child rows, standalone rows, sortable column headers, and the loading/error+retry/empty states all preserved; the hand-rolled `<table>` is gone. Collapsed-group chevron now RTL-mirrors.
  - **`MicrotiksPage`** refactored onto `DataTable`: both the 30-day usage rollup table and the main routers table (badges, mode/egress toggles, edit/WebFig/remove actions preserved). The rollup table gains a proper horizontal-scroll container on phones; the routers table gains skeleton loading. Dialog-internal detail tables (modem WANs, per-tunnel billing) intentionally stay hand-rolled — they are compact key-value sub-tables inside the router dialog, not page-level operational tables.
  - **`ResellersPage`** moved to the new `DataTable` module and its built-in loading/empty/error+retry states (replacing the page-local conditional block); columns/actions unchanged. `CustomersPage`'s table left untouched (wraps the metering `CustomerUsageSection`).
  - No new i18n keys needed — states reuse the existing typed `panelStates`/`actions.retry` layer in en+fa. Verified: dashboard typecheck, production build, `contrast:check` (10/10 AA pairs), reseller per-GB e2e (5/5 incl. 390px no-horizontal-scroll guard), dashboard-visual e2e 16/17 (the 1 failure is the pre-existing reseller session mock issue noted in 0.115.0).

## 0.115.0 - 2026-08-25

- **Dashboard information-architecture restructure: grouped sidebar (CTO IA plan).** The flat nav + hidden "Advanced" toggle is replaced by 7 collapsible groups — Overview (Dashboard, Reports & usage), Customers (All customers, Gateways, Plans & pricing), Revenue (Billing, Sellers, Top-ups, Seller top-ups), Infrastructure (Servers, Exits & outbounds, Uplink pools, Routing & failover, Network), Observability (Alerts, Audit logs), Automation (Telegram bot), Settings (System settings, Team & RBAC, Backups). One nav entry per feature; collapsed groups persist per admin (`afrows.dashboard.nav-collapsed`, replacing the Advanced-mode key); group headers are keyboard-accessible (`aria-expanded`/`aria-controls`) and surface child alert/receipt badges while folded. Resellers keep a scoped tree (Overview + their Customers + Revenue). New typed en+fa labels (`nav`, `navGroups`, `openNavMenu`/`closeNavMenu`); RTL mirrored.
  - **New superadmin "Plans & pricing" page** (`/pricing`): the per-GB `GbPricePanel` gets its own nav home under Customers (superadmin-gated entry; page renders read-only for other roles). It also still appears inside Billing › Catalog — flagged for a follow-up de-dup.
  - **Orphan routes killed — one URL per feature.** `/routes` → `/exits?tab=routing`, `/outbounds` → `/exits?tab=egress`, `/inbounds` → `/network?tab=inbounds`, `/connections` → `/network?tab=connections` via `history.replaceState` (old bookmarks keep working, no 404, no history loop). Redirect map lives in `ORPHAN_VIEW_REDIRECTS` (nav-views.ts) with node tests.
  - **URL-addressable wrapper tabs.** ExitsPage, NetworkPage, SettingsPage and BillingPage tabs are now driven by a canonical `?tab=` search param: refresh and deep links restore the tab; sidebar entries deep-link into tabs (e.g. Automation › Telegram bot → `/settings?tab=telegram`); tab switches use `replaceState` so Back steps between pages, not tabs.
  - **Mobile nav drawer.** Below `lg` the sidebar is a hamburger-opened drawer (sticky top bar, backdrop, Escape/X/backdrop close, ≥44px tap targets, RTL slides from the correct side) instead of the old stacked grid; the desktop icon-rail collapse is unchanged and no longer leaks into phone widths.
  - Sidebar model refactor: `nav-views.ts` (pure grouped model + collapsed-groups storage + `activeNavEntryId`), `nav-config.ts` (icons + per-session visibility), `Sidebar.tsx` (grouped render), `DashboardApp.tsx` (route = view+tab, orphan normalization). `nav-views.test.ts` rewritten for the grouped model; `dashboard-visual.spec.ts` updated (Advanced-mode plumbing removed, drawer-aware clicks, redirect assertions). Known pre-existing failure: the reseller e2e scenario in `dashboard-visual.spec.ts` also fails on the previous commit (session mock renders superadmin) — not introduced here.

## 0.114.99 - 2026-08-25

- **Version-control the Germany management-command wrapper** (`scripts/afrows-de-mgmt-cmd`) — the forced `command=` for the Ireland→Germany management SSH key that scopes the channel to exactly `read-usage` / `rmu` / `adu` on the Germany xray WS inbound and nothing else. Includes the fix that `adu` stages its stdin JSON to a temp file (xray `api adu` wants a file arg, not `-`), so provisioning + re-provisioning-on-top-up work over the channel. Enforcement (disconnect on both Ireland+Germany at `used_bytes ≥ quota_limit_bytes`) and re-provision were verified live end-to-end.

## 0.114.98 - 2026-08-25

- **Dashboard wiring-audit cleanup: WIRE / REMOVE / reliability (P1) items.**
  - **REMOVED — Alerts "Alert Rules" panel.** The panel rendered hardcoded JSX threshold literals (`<10%`, `<60`, `>150ms`, `>1%`) with no backing `alert-rules` API and no edit control — it presented as configurable but wasn't. Panel deleted (`AlertsPage.tsx`); the unused `t.alertRules` / `t.panels.alertRules` / `t.panels.mvpThresholds` keys removed from both languages.
  - **REMOVED — dead `CurrentPanelImportPreviewPanel` on Billing.** `panelImport` was no longer in `billingTabs` (the flow moved to customer management), leaving the panel, five handlers (`handlePreviewCurrentPanelImport` / `handleImportCurrentPanelConfigs` / `handleSyncCurrentPanelUsage` / `handleExportClientConfigs` / `handleChargeCurrentPanelVolume`), the `currentPanelForm` state block, and three account-merge helpers unreachable (~470 lines). All deleted from `BillingReseller.tsx`; `'panelImport'` dropped from the `BillingTab` union. Backend `/admin/current-panels/*` endpoints untouched (reused elsewhere).
  - **REMOVED — stale `api/gems.ts` + `api/merge.ts` adapter shims.** The "until the backend lands them" fallbacks are obsolete: `adjustCustomerGems` / `mergeCustomerAccount` exist in `api/admin.ts` and the v2 gem/referral fields live on the shared types. Call sites in `CustomersPage.tsx` / `SettingsPage.tsx` now import from `./admin` and read the fields directly; both shim files deleted (functional no-op).
  - **WIRED — Servers → Audit tab shows real audit entries.** The static `read-only MVP` / `required` / `agent-first` placeholder rows are replaced with a real `fetchAdminAuditLogs(token, { targetType: 'server', targetId })` fetch (`GET /admin/audit-logs`) rendering the server's recent audit rows (action, actor type, localized timestamp) with typed loading / error+retry / empty states.
  - **WIRED — Settings route mode + load-balance strategy Save.** These were loaded from `GET /admin/settings` but had no edit control or save path. New "Route & load balancing" side-rail panel (Protocols/WireGuard tabs) with route-mode + strategy selects and a Save that PATCHes `/admin/settings/route` via the existing `updateAdminRouteSettings` client fn, with localized success/error status and admin/owner/superadmin gating (control-plane state only — no data-plane mutation).
  - **RELIABILITY (P1) — first-load failure no longer looks like "no data".** `CustomersPage`, `OutboundsPage`, `ResellersPage` now track a load-error state and render an error `EmptyState` with a localized Retry instead of a false-empty list; `BillingPage`'s existing load-error notice gained a Retry. `OutboundsPage` additionally shows a last-known-data staleness banner (with last successful refresh time + retry) when a refresh fails while rows are on screen — it's the page checked mid-outage. New typed en+fa strings: `actions.retry`, `customersPage.loadError`, `outboundsPage.loadFailed` / `staleNotice`, `resellersPage.loadFailed`, `settings.routeSelectionTitle`.

## 0.114.97 - 2026-08-25

- **Fix Germany usage metering insert** — `client_usage_events` requires `raw_used_bytes_delta` (NOT NULL) and `usage_multiplier`; the Germany metering insert omitted them, so every apply failed the constraint and no Germany usage was recorded. Germany is an entry (multiplier 1), so `raw_used_bytes_delta = used_bytes_delta` and `usage_multiplier = 1`.

## 0.114.96 - 2026-08-25

- **Dashboard: per-user Usage panel with hourly + daily charts (UI for the 0.114.94 charts endpoint).**
  - **New reusable `UsageChart` component** (`apps/dashboard/src/components/UsageChart.tsx`): self-contained inline-SVG bar chart (no chart lib, CSP-safe) for time-bucketed byte series — fixed 48/30-bucket axis with zero gap-fill, recessive gridlines, halo'd y-labels, sparse edge-safe time ticks, full-height hover targets with a tooltip (bucket time + `format.bytes`), per-bucket `<title>` for accessibility, localized loading/empty states, theme tokens via CSS variables, RTL-mirrored time axis (numbers stay LTR), and internal horizontal scroll below 8px/bucket so phones never get page-level overflow. Built to be reused later for per-node / per-reseller series.
  - **Customers page Usage section** in the customer editor: account used / limit / % summary with amber near-limit and red over-limit states (over-quota badge + blocked-traffic hint), a config selector for multi-config customers, and Hourly (48h) + Daily (30d) charts from one `fetchAdminClientUsageSeries(…, '30d')` call. Fetches on panel open / config change with an error + retry state (no polling — rollup buckets are hourly). New `format.chartDate` day-axis helper and typed `t.customersPage.usage*` strings (en + fa).

## 0.114.95 - 2026-08-25

- **Germany usage recorder (durable buffer) committed + rewarded-ad MB decimal fix.** Adds `scripts/afrows-de-usage-recorder.py` — the process that runs on the Germany box next to `afrows-xray-de`, reads-and-resets per-user xray stats each tick and accumulates them into a persisted cumulative buffer (`/var/lib/afrows/de-usage.json`) that survives xray restarts and the village blackout; the Ireland `GermanyUsageMeteringService` (0.114.94) pulls this buffer over the locked-down SSH channel. Also fixes `billing.service.ts` rewarded-ad readback `rewardMb` (was `/1024²`, now `/1e6`) to match the decimal-GB convention the P0 dashboard fix (0.114.93) standardized — otherwise a saved 100 MB reward read back as 95.4.

## 0.114.94 - 2026-08-25

- **Germany-path usage metering + per-user usage charts + quota enforcement (Ireland-side, flag-gated, default OFF).** New `GermanyUsageMeteringService` consumes the VERIFIED Germany durable buffer (`/var/lib/afrows/de-usage.json`, monotonic cumulative per-user bytes) over the locked-down Ireland→Germany SSH channel and folds Germany traffic into the SAME accounting as the local Xray path.
  - **Baseline / high-water-mark.** Per `cc_<id>` last-seen cumulative is stored in the new `client_usage_de_baseline` table. Each tick computes `delta = current < baseline ? current : current - baseline` (first sight counts from 0; counter reset counts `current`; a stale baseline after a ~2h village blackout yields the full catch-up delta on reconnect — **no loss**), clamps a single delta to **≤1 TB (10^12 bytes, decimal)**, and advances the baseline **only after a successful DB write** so a blackout or crash mid-write retries the same delta rather than losing or double-counting it.
  - **Identical accounting.** Each positive delta writes an append-only `client_usage_events` row (`source='germany-xray'`, `window_start/end`, idempotency key `<clientConfigId>:<cumulative>` under the existing `(source, idempotency_key)` unique index so a re-read never double-counts), UPSERTs the `client_usage_hourly` + `client_usage_daily` rollups (additive per bucket), and calls the SHARED `applyUsageDelta` so `client_configs.used_bytes` + `customer_accounts.used_bytes` accumulate byte-for-byte identically to the local path.
  - **Enforcement on BOTH entries.** After applying usage the Germany tick triggers `XrayUsageMeteringService.enforceQuotaNow()` + `enforceAccountStatusNow()`; those paths now also `rmu` the over-quota / inactive user on **Germany** (`ssh … rmu cc_<id>@afrows`) in addition to Ireland's Xray, so an over-quota user is cut on both the Ireland and Germany inbounds. Best-effort throughout: the flaky village link (SSH read/rmu/adu) failing NEVER blocks Ireland's local metering, provisioning, or accounting, and never advances a baseline.
  - **Charts endpoint.** `GET /api/admin/client-configs/:id/usage-series?window=48h|30d` (guarded `admin`/`supervisor`/`support`/`auditor`) returns `{ window, hourly:[{bucketStart,usedBytes}], daily:[{bucketStart,usedBytes}] }` from the compact rollups (48 hourly buckets + 2 or 30 daily buckets), no full-ledger rescan. New shared types `ClientUsageSeriesPoint` / `AdminClientUsageSeriesResponse` / `ClientUsageSeriesWindow` + dashboard client `fetchAdminClientUsageSeries`.
  - **Retention.** Hourly rollups pruned to ~48h, daily to ~400d, throttled to hourly inside the tick.
  - **Enforcement latency.** Germany-path quota cutoff ≈ `AFROWS_DE_USAGE_INTERVAL_SECONDS` (default 60s) + the local metering tick that runs the `rmu`. Migration `0057_client_usage_rollups.sql` (idempotent; adds `germany-xray` to the events source check + the two rollup tables + baseline table). New env: `AFROWS_DE_USAGE_ENABLED` (default off), `AFROWS_DE_USAGE_INTERVAL_SECONDS`, `AFROWS_DE_USAGE_HOURLY_RETENTION_HOURS`, `AFROWS_DE_USAGE_DAILY_RETENTION_DAYS`, `AFROWS_DE_MGMT_SSH`, `AFROWS_DE_MGMT_KEY`. All DB shaping/decision logic lives in the decorator-free `germany-usage.ts` / `germany-usage-db.ts` modules; 24 new `node --test` cases (delta math incl. counter-reset + blackout catch-up, rollup/idempotency/no-double-count via a mock executor, charts-series shape, exact SSH command strings, enforcement-on-both wiring). Never logs tokens or uuids.

## 0.114.93 - 2026-08-25

- **Dashboard P0 correctness + i18n fixes (audit follow-up).**
  - **P0-1 — GB/MB math is decimal end-to-end (was silently corrupting quotas).** `parseGbLimitInput`/`formatGbInput` on the Billing page and all reseller-chart GB conversions now use decimal units (`1e9`/`1e6`) matching backend `quota-math.ts BYTES_PER_GB`; a "50 GB" quota entered on Billing stores exactly `50_000_000_000` bytes (previously `1024**3` inflated it ~7.4%). The rewarded-ad reward MB→bytes write is decimal too. `format.bytes`/`format.bytesPerSecond` display divisors switched from 1024 to 1000 so stored decimal quotas render back as the same number the admin typed (all call sites are traffic/quota/volume values; RAM/disk render as percents and are unaffected). Known follow-up for backend: `billing.service.ts` still returns `rewardMb` via `rewardBytes / 1024**2` and should switch to `1e6`.
  - **P0-2 — removed fabricated server interfaces.** `ServersPage` no longer invents `ether1/Mobinnet/wg1`-style interface names by array index; cards and the Interfaces tab render only real agent/inventory interface rows with a localized empty state, the hardcoded cosmetic "metrics interval 10s" row is dropped, and the overview route group is computed from real tunnel inventory.
  - **P0-3 — MicrotiksPage fully localized.** New typed `microtiksPage` block (en + fa) replaces ~80 hardcoded English literals; tables use logical start/end alignment and `dir="ltr"` islands for hosts/addresses/byte values so the page renders correctly in RTL Persian. Its local byte formatter is decimal now too.
  - **P0-4 — CustomersPage editor strings localized.** Game-mode entitlement, expiry, tags, and MikroTik-assignment labels/options moved into `t.customersPage` (en + fa).

## 0.114.92 - 2026-08-24

- **Germany edge agent (data-plane half of edge-sync).** `scripts/afrows-de-edge-agent.py` runs on the Germany box and talks to the Ireland edge API (0.114.91) over Cloudflare (`edge.afrows.com`; Germany→Ireland direct is filtered, Germany→Cloudflare→Ireland works and survives a village blackout). Each 60s tick it (1) **auto-provisions**: pulls `GET /api/edge/de/clients` and reconciles the local WS inbound via `xray api adu`/`rmu`, mirroring the set into `config.json` so new customers land on Germany within ~60s with no manual step and it persists across restart; (2) **meters**: reads local `xray api statsquery` per `cc_<id>@afrows` user against a persisted baseline (no `-reset`), computes reset-safe deltas, and pushes them to `POST /api/edge/de/usage` — the baseline only advances after a successful push, so a transient Ireland outage (e.g. a deploy) loses no usage. stdlib-only, secrets never logged; installed as `afrows-de-edge-agent.service`.

## 0.114.91 - 2026-08-24

- **Edge-sync API (Ireland half) for the Germany data-plane agent — flag-gated, inert by default.** New `EdgeModule` (controller + service + guard) exposes two Cloudflare-safe endpoints the remote Germany agent calls to auto-provision customers onto the Germany Xray and report per-customer usage for metering: **`GET /api/edge/de/clients`** returns `{ clients: [{ clientConfigId, entryUuid, email }] }` for every ACTIVE client_config with an `entry_uuid` (active = `cc.status <> 'disabled' AND ca.status='active' AND ca.deleted_at IS NULL`, mirroring the provisioning reconcile; `email` = `cc_<id>@afrows`, never PII), and **`POST /api/edge/de/usage`** takes `{ deltas: [{ clientConfigId, bytes }] }` and adds each positive delta to `client_configs.used_bytes` + the owning `customer_accounts.used_bytes`, returning `{ applied }`. The used_bytes write is now a single shared `applyUsageDelta()` called by **both** `XrayUsageMeteringService` and this endpoint, so accounting is byte-for-byte identical regardless of origin (additive, never resets). **Security:** every route is behind `EdgeTokenGuard` — a request is authorized iff its `Authorization: Bearer <token>` equals `AFROWS_EDGE_TOKEN` (constant-time compare); when `AFROWS_EDGE_TOKEN` is unset/empty the whole surface is **inert** and rejects every request with 503, so the endpoints stay dark until configured. **Input hardening:** usage rows with a non-string/empty id or non-finite/≤0 bytes are ignored (a bad row can't sink a good batch), bytes are floored to whole bytes, and a single delta is capped at **1 TB (10^12 bytes)** so a misbehaving agent can overshoot a customer's quota by at most 1 TB per delta instead of nuking it; an unknown `clientConfigId` is a safe no-op (0 rows updated → not counted). Never logs tokens or uuids. **Accounting/enforcement note:** this endpoint only *records* usage — quota cutoff still happens on the existing metering tick (`AFROWS_XRAY_METERING_INTERVAL_SECONDS`, default 15s), so the maximum quota overshoot for Germany-path traffic is bounded by the agent's report cadence plus that tick, not by this endpoint. New shared contracts: `EdgeDeClient`, `EdgeDeClientsResponse`, `EdgeUsageDelta`, `EdgeUsageReport`, `EdgeUsageResponse`. New env var `AFROWS_EDGE_TOKEN` (documented in `.env.example`, default empty = off). The Germany agent is built separately.

## 0.114.90 - 2026-08-24

- **Dashboard "copy link" now hands out the Germany entry.** `getClientConfigEntryLink` (the admin per-customer entry-link the dashboard's copy-link button uses, and the source of the single VLESS links operators distribute) now prefers the fast Germany entry (`readAfrowsDeEntryEnv`, Cloudflare-fronted WS+TLS) when enabled, falling back to the Ireland `afrows-in` inbound. Previously it always returned the slow Ireland link, so copied/distributed single-VLESS configs (e.g. one named "ben" after the customer's display name) stayed on the throttled path even after the Germany rollout. Remark/name behavior unchanged.

## 0.114.89 - 2026-08-24

- **Subscription: Germany primary for everyone; Starlink/village fallback gated by the per-customer bypass flag.** The `de.afrows.com` Germany entry now leads **every** customer's subscription. The Ireland/village entries (WireGuard, afrows-in WS, afrows-reality) route out via the village Starlink and are now included **only when `customer_accounts.egress_bypass_enabled` is ON** (the operator's bypass list) — so only those customers fall back to Starlink when the main path is gone; everyone else is Germany-only. Safety: when the Germany entry is unavailable (env off / no `entry_uuid`), the Ireland fallback is included for **all** customers so no one is left without an entry (`billing.service.getClientEgressBypassEnabled` + `includeStarlinkFallback = bypassEnabled || deEntryLink === null`). Also seeds the Germany box into the admin `servers` inventory (`de.afrows.com`, DE/Frankfurt, role `entry`).

## 0.114.88 - 2026-08-24

- **Germany entry finalized as VLESS+WS+TLS fronted by Cloudflare (`de.afrows.com:443`).** Live bring-up showed the Iran ISP throttles the downlink on every non-443 HTTPS port (Reality on 8443 and WS+TLS on 2053/2087/2096 all connected but got **0 downlink**), while 443 and 8080 pass. Since PasarGuard holds Germany's 443 (single IP, no spare), the entry now rides a **Cloudflare Tunnel**: phone → Cloudflare (`de.afrows.com:443`) → `cloudflared` → Germany xray (WS on `127.0.0.1:8090`, `/afrowsws`) → direct egress. Measured **~125 Mbps down / 44 up** on an Iran phone (from ~11 Mbps). `readAfrowsDeEntryEnv` now supports **`AFROWS_DE_ENTRY_MODE=ws`** (deployed default: WS+TLS via `AFROWS_DE_ENTRY_WS_PATH`/`WS_HOST`) in addition to `reality`, so the subscription emits the real Afrows WS structure pointed at `de.afrows.com` as the primary entry, Ireland/village as failover (still gated on `AFROWS_DE_ENTRY_ENABLED`, default off). DNS moved deSEC→Cloudflare (`de` proxied via tunnel CNAME; `app`/`www`/root stay DNS-only → Ireland untouched). Coexists with PasarGuard (separate xray unit/dir/ports, own `cloudflared` service). Current 24 active customers batch-provisioned onto the Germany WS inbound; ongoing auto-provisioning + Germany-path metering remain follow-ups (require the Ireland→Germany management channel over the village route).

## 0.114.87 - 2026-08-24

- **Remote Germany xray entry: push-provision + primary subscription entry (flag-gated, default off).** A new Afrows xray on the Germany box (`162.19.253.235`, VLESS+Reality inbound `afrows-de-in:8443`) egresses **direct to the exits** (fast), with no Ireland/village hop on the data plane. Provisioning is **pushed Ireland→Germany** over the village route (Germany→Ireland is blocked), so `XrayProvisioningService` now reconciles across an **ordered list of endpoints** (`buildProvisioningEndpoints`): the local Ireland xray always first, and the Germany xray appended only when `AFROWS_XRAY_DE_API_SERVER` is set (e.g. a local forward to Germany's `127.0.0.1:10086`). Per-(endpoint,target) work is **best-effort isolated** (`applyAcrossEndpoints`) — Germany being unreachable over the flaky route NEVER blocks Ireland provisioning, and `addUser`/`removeUser` still report success off the **local** endpoint. `adu` idempotency preserved. The client **subscription** now emits the Germany Reality entry **FIRST** (primary, fast) via `readAfrowsDeEntryEnv` + `buildNativeDeEntryConfigLink` (`afrows-de-in`), with the existing Ireland/village entries (WireGuard, afrows-in WS, afrows-reality) kept as **failover** — gated on `AFROWS_DE_ENTRY_ENABLED` (default off). This is an **entry only** (no exit creds), so per-user metering on the Germany xray is preserved. Backward-compatible; both features off by default. Enforcement latency unchanged (reconcile interval `AFROWS_XRAY_PROVISION_INTERVAL_SECONDS`, default 60s → up to ~60s to land a new user on Germany).

## 0.114.86 - 2026-07-27

- **Reseller feature — review fixes.** From an adversarial review (core money/auth confirmed sound): fixed the **currency-default mismatch** that silently blocked every per-GB sale (normalize/case-insensitive currency compare + align the `billing_settings` seed + default new-reseller currency to the platform currency), surface `currency_mismatch` distinctly in the reseller sell panel (was a dead button next to a healthy balance), guard the **idempotent GB-charge replay** so a replayed key with a different `gb` can't return a misleading quote, require the **GB price > 0** (a 0 no longer bricks sales confusingly), and harden receipt uploads (**image/\* MIME allowlist + Content-Disposition**). Applied by review-fix agents that then hit the session limit — typecheck + tests green (546/548); a final confirmation pass that every item fully landed is warranted next session.

## 0.114.85 - 2026-07-27

- **Reseller/seller channel: per-GB pricing, wallet top-up approval, seller oversight.** Superadmin sets a single **price per GB** (`GET/PATCH /admin/billing/gb-price`, changeable anytime). A reseller sells **N GB** to their own customer → their prepaid wallet is debited the **cost** (`GB × gbPrice`); the **margin is a markup on cost the reseller keeps as cash** (flipped from the old "discount off list" model — `computeResellerSaleAmounts` now returns `walletDebit = cost`, `marginAmount = cost × bps` kept, `resellerSellPrice = cost + margin`). Resellers **top up their wallet by card-to-card → superadmin approves** (new `reseller_wallet_topup_requests`, migration `0054`, receipt stored server-side, mirror of the Telegram deposit-approval flow) — new **"Seller top-ups"** admin page (receipt + approve/reject + pending badge). The **Sellers** page lets the superadmin drill into a seller to see their customers + usage and **"Sign in as seller"** (audited superadmin impersonation — mints a reseller-scoped session, reversible via a "Return to admin" banner). The reseller panel shows **today's GB price**, their **available credit**, their **margin/markup**, a **per-GB sell form** (quote → charge), and a **wallet top-up request** (amount + receipt upload).

## 0.114.84 - 2026-07-27

- **Persian temporarily disabled (English-only).** The dashboard and the web landing page are pinned to English and their language toggles hidden, behind a single flag each (`LANGUAGE_TOGGLE_ENABLED` in dashboard `i18n.ts`, `WEB_LANGUAGE_TOGGLE_ENABLED` in web `i18n/index.ts`) — flip to `true` to restore Farsi + the toggle everywhere. The Persian translations are untouched, just not selectable.

## 0.114.83 - 2026-07-27

- **Event-driven failover: sync the reserve the moment the village MikroTik goes dark.** New `VillageFailoverService` checks the village router's **live reachability** (`RoutersService.getStatus().online`, a real MikroTik probe) every ~10 min (`AFROWS_VILLAGE_CHECK_MINUTES`); when it sees the router offline (power cut) it **immediately force-re-syncs the reserve subscriptions** — the automatic version of the operator's manual "Sync" — so the bought-VLESS reserve has the provider's current exits to fail over to instead of stale/dead ones. Throttled (≤ every 8 min), non-fatal, `AFROWS_VILLAGE_FAILOVER=false` to disable, `AFROWS_VILLAGE_ROUTER_LABEL` to pin which router is the village. Complements the 20-min baseline refresh (0.114.82). **Needs live verification against a real village-down (the router-identification heuristic + detection) — to be confirmed during the daily 12–14 window.**

## 0.114.82 - 2026-07-27

- **Keep the failover reserve warm — auto-refresh subscriptions every ~20 min (was 12h).** Root cause of "the bought VLESS reserve is dead during a village power cut, but hitting *Sync* by hand fixes it": providers rotate their exit IPs, and the reserve is only used when the village is down, so its cached exits went **stale** and the background refresher only re-fetched a subscription **every 12 hours**. Now `OutboundSubscriptionRefreshService` evaluates due-ness every 5 min and re-fetches a subscription once it's older than the shorter of the provider's interval and a **20-minute** freshness window (`AFROWS_SUBSCRIPTION_REFRESH_MINUTES`). So the reserve always has the provider's current servers, and a power-loss failover self-heals within ~20 min (+ the 10-min pool-sync) instead of staying dead until a manual Sync. (`syncSubscriptionChildren` only re-stamps speed tests when servers actually change, so this stays cheap when nothing rotated.) Near-instant, event-driven heal on village-down is a tracked follow-up (needs live outage testing).

## 0.114.81 - 2026-07-26

- **Reserve relay-pool reconciler fixes (village power-loss failover).** `afrows-uplink-pool-sync.py` (which renders the operator's bought Exit-page VLESS exits into the uplink xray at `socks 10808 → proxy`, the village-independent reserve) had three bugs that kept the reserve dead: (1) it gated relay admission on `latest_down_mbps ≥ 3`, but that column is never populated (on-demand speed tests can't render **httpupgrade** transport), so **0 relays qualified every run** and the hard-safety rule pinned the pool to a single stale/dead relay; (2) `build_outbound()` didn't render `httpupgrade` at all; (3) the `.timer` had no wall-clock anchor (`OnUnitActiveSec` only) so it **stopped firing on 2026-06-18** and froze the pool. Fixed: render httpupgrade; fall back to fresh `health_status='healthy'` relays (letting the pool's observatory/leastPing balancer pick live ones) when none are speed-eligible; timer now uses `OnCalendar=*:0/10 + Persistent`. **Note:** these unblock the mechanism, but a working reserve still requires a bought VLESS exit whose entry is **reachable from the VPS's own (filtered) uplink** — the current subscription's exits are all blocked from the datacenter, so the operator must add a VPS-reachable exit for the failover to carry traffic. `afrows-egress-mode-sync.py` failover logic is correct as-is.

## 0.114.80 - 2026-07-26

- **Bot: "Connect / sync my account".** A new main-menu item (🔁, `/connect`) lets an already-registered user share their verified phone; on a single unclaimed match it **merges their bot account into the existing (admin-created) account** — bringing over GB/gems/configs, moving the Telegram link, archiving the bot account — and shows the real account. Already-synced → just updates info; a match owned by someone else or multiple matches → refused (contact support); no match → saves the phone. Reuses the merge engine; verified-phone (`request_contact`) makes it safe.
- **Bot menu button (☰).** The poller now auto-registers the bot's command list (English + Persian) and sets the chat menu button to "commands", so the ☰ menu appears next to the attachment icon (Start · Menu · My account · Buy data · Invite · Gems · Connect · Help) — command names aligned to the handlers so taps work.
- **Volume packages management.** Billing page → **Catalog** tab: admins can **create/edit/archive** the GB bundles the bot sells (name, GB, price, currency, optional duration, active/archived) — the missing UI that left the bot's Buy Data showing "no packages". Enter GB (decimal 1 GB = 1e9); archived packages hide from the bot. Also fixed a latent narrow-viewport clipping bug on several Billing tabs.

## 0.114.79 - 2026-07-26

- **Consistent branding.** The `web` app's favicon was a purple "A" — replaced with the **Afrows shield** so all web apps (dashboard, client, web) and the Flutter native app share one icon.

## 0.114.78 - 2026-07-25

- **Merge accounts.** New admin action to merge a duplicate/temporary account (e.g. a bot-created `Customer-XXXX`) INTO a real account: `POST /admin/customer-accounts/:id/merge` moves the source's **remaining GB** (limit − used, decimal, overflow-guarded), **gems** (with signed ledger rows), and **client configs** (WireGuard peers follow; VLESS re-settles) to the target, adopts the source's Telegram id/username/phone only where the target lacks them (source nulled first so the unique index never duplicates), re-points referrals, and **archives the source** — payment/quota history stays on the source (never hard-deleted). Audited `customer_account.merge`. Dashboard: a **"Merge into another account"** action in the customer detail panel with a searchable target picker + an explicit red confirm.
- **Bot profile publisher.** Settings → Telegram gained a **"Bot profile"** panel to set the bot's **name** (≤64), **about** (≤120), and **description** (≤512) — published to Telegram by the backend via the server-stored token (`setMyName`/`setMyShortDescription`/`setMyDescription`; token never reaches the browser). `GET/POST /admin/telegram/bot-profile` (superadmin, audited; Telegram/token errors surfaced, never a raw 500). The profile **photo** is still set in @BotFather (`/setuserpic`) — no API exists for it.

## 0.114.77 - 2026-07-25

- **Bot registration links to an existing account by phone — no duplicates.** When a user shares their phone during bot registration, the backend now looks it up against live accounts (matching the stored clear `phone` — reduced to digits and compared to Iran national / country-code / bare variants — or the `paid_number_hash`) and, on a single unclaimed match, **links the Telegram id onto that existing account** instead of minting a duplicate (keeps the operator-set display name/phone, ensures a referral code, and issues a named VLESS config only if the account had none). A match already owned by a different Telegram id is never hijacked (new account + audit `phone_conflict`); multiple matches → new account + audit `phone_ambiguous`; no match → the normal new 0-GB account. Combined with the admin-set **Telegram ID** field (0.114.76), an existing customer connects to their real account whether or not the id was pre-set. New bilingual `reg.linkedExisting` welcome; new `phone-identity.ts` normalizer + tests.

## 0.114.76 - 2026-07-25

- **Link a bot user to an existing account via Telegram ID.** The Customers create/edit form gained a **Telegram ID** (numeric) field (the backend already accepted `telegramId`; only the UI was missing). When a superadmin sets a customer's Telegram id, that customer opening `@Afrows_bot` and `/start`ing is **matched to their existing account** (the bot already looks up by Telegram id right after language pick and shows the account instead of registering) — no duplicate account. Editing the field also lets the operator move/clear a Telegram id between accounts (e.g. free it from an auto-created `Customer-XXXX` and assign it to the real account). Bilingual label + hint pointing to `@userinfobot` for the numeric id.

## 0.114.75 - 2026-07-25

- **afroWS bot v2 — registration, gems wallet, referrals + commission, usage%.** The bot now **registers** users (language → name → one-tap Share-phone via a `request_contact` keyboard) and creates the account **with 0 GB** (no free trial), with the **VLESS config named after the user** (e.g. `Hani-09121234567`, not `customer-XXXX`). The account/home screen shows **used / total GB + a percentage bar** and the gems balance. **Invite & Earn:** each user gets a referral code + deep link (`t.me/Afrows_bot?start=<code>`); a new signup via that link is attributed to the inviter. **Gems wallet:** earn gems on a referral signup (+50), **20% of a referral's purchase** (credited when the admin approves the top-up), and a milestone bonus every 10 referrals (+300); **redeem gems → GB** (100 gems = 1 GB). All amounts are admin-configurable (5 new Settings → Telegram "Referrals & gems" fields). Migration `0053` (phone, gems_balance, referral_code/referred_by, append-only `gems_ledger`). New admin endpoints: `POST /admin/customer-accounts/:id/gems` (adjust, audited) + `GET …/gems/ledger`; the customer list/detail now return `phone/gemsBalance/referralCode/referralCount`. **Dashboard:** customer detail surfaces phone/gems/referral with a gems-adjust control; a gem-economy settings panel. Bilingual (fa/en) throughout; the bot's deposit-slip → admin-approval flow (v1) now also pays referral commission on approval.

## 0.114.74 - 2026-07-25

- **afroWS bot switches to long-polling (works on an internationally-unreachable VPS).** The Afrows VPS is reachable domestically but not from the public internet, so Telegram webhooks time out (`getWebhookInfo` → "Connection timed out") and `/start` never arrives. Outbound to Telegram works (via the village route), so a new `TelegramPollingService` **pulls** updates with `getUpdates` and feeds each into the existing `handleUpdate` — no public exposure, no reverse proxy. On start it clears any stale webhook (dropping the backlog) so getUpdates can run. Follows the same `commandsEnabled` + token switch; disable with `AFROWS_TELEGRAM_POLLING_DISABLED=true` on a publicly-reachable deployment that prefers the webhook.

## 0.114.73 - 2026-07-25

- **Secret fields resist browser autofill.** The BotFather token + Webhook secret inputs now use `autocomplete="new-password"` so the browser/password manager stops dumping remembered values into the (intentionally empty on reload) fields — which could look like a wrong value under the reveal toggle and, if saved, overwrite the real stored secret. Stored secrets were never affected; this is a form-hygiene fix.

## 0.114.72 - 2026-07-25

- **Backend outbound can tunnel through a SOCKS5 proxy — Telegram works from a filtered network.** `OutboundHttpService` previously only accepted an HTTP proxy; it now also supports `AFROWS_OUTBOUND_PROXY_URL=socks5://host:port` (SOCKS5 CONNECT with optional user/pass, TLS layered over the tunnel for HTTPS). On the Afrows VPS the direct uplink filters `api.telegram.org`, so the Telegram bot/alerts/receipt-proxy couldn't send; pointing outbound at the local egress relay (`socks5://127.0.0.1:10808`) routes that traffic out the clean path. The deploy now **seeds `AFROWS_OUTBOUND_PROXY_URL=socks5://127.0.0.1:10808`** into `/etc/afrows/afrows.env` when unset (idempotent; edit or blank it to change/disable).

## 0.114.71 - 2026-07-25

- **Telegram Alert/Admin chat-ID fields clarified.** Added a placeholder explaining these take an **optional numeric Telegram id** (e.g. `123456789`, obtainable from `@userinfobot`) — **not** a `@username`. Entering a username made the save silently fail validation ("must be a numeric Telegram chat id"); the field now tells you the right format up front, and it's clearly optional (only used for admin alerts, not for the customer bot).

## 0.114.70 - 2026-07-25

- **Telegram "Test connection" now says *why* it failed.** Instead of a flat "connection failed", the result maps the backend's `status`/`errorCode` to a specific, actionable reason: **no token saved**, **Telegram rejected the token** (invalid/revoked — HTTP 401/403/404 or a bad `getMe`), or **couldn't reach Telegram** (`api.telegram.org` unreachable — an outbound proxy is likely required), with the HTTP code for other Telegram errors. This distinguishes a connectivity problem from a bad token at a glance.

## 0.114.69 - 2026-07-25

- **Telegram settings — failures now show why (and in red).** The Telegram bot Settings status line rendered every message in teal, so a **failed** save/test looked like success. It's now **red on failure**, teal only on success. The generic "could not be saved" also **surfaces the backend's actual reason** (e.g. "alertChatId must be a numeric Telegram chat id") — the admin API client previously discarded the server's error message; it now carries it through (`AdminAuthError.detail`) so operators can self-diagnose instead of guessing.
- **Show/hide toggle on secret fields.** The **BotFather token** and **Webhook secret** inputs gained an eye toggle to reveal what you typed (reveals only the value currently in the box; stored secrets are still never echoed back to the browser).

## 0.114.68 - 2026-07-25

- **afroWS Telegram bot — self-service accounts + top-up (bilingual, menu-driven).** New customers open `@Afrows_bot`, pick **Persian or English** (1 tap), and instantly get an account with a **1 GB trial** and a tap-to-copy **VLESS** config — no support/linking needed (idempotent per Telegram id, no duplicate accounts). The bot is fully **inline-keyboard menu-driven** (My Account / Buy Data / My Configs / Language / Help) with a typed 56-string EN+FA copy table (natural RTL Persian) and per-user language + conversation state; it now handles button taps (`callback_query`), receipt photos, and in-place message edits. **Top-up:** Buy Data → pick a volume package → bot shows the **card-to-card** destination + amount → user sends a **receipt photo** → a pending request is created; on approval the account's quota is credited (reusing the canonical `computeAllocatedQuotaLimitBytes` path — grants exactly the package volume, never forgives prior usage) and the bot notifies the user (✅/❌, localized). Extends the existing bot infra (encrypted BotFather token, secured webhook); no online payment gateway required.
- **Admin "Top-up Requests" page.** New dashboard page (sidebar entry with a live **pending-count badge**) to review card-to-card top-ups: each request shows the customer, package/amount, and the **receipt photo inline** (click to enlarge) with **Approve** (confirm) / **Reject** (required reason). The receipt image is proxied **server-side** — the bot token is resolved from the encrypted vault and never reaches the browser (SSRF + path-traversal guards on the Telegram file download; 12 MB cap). Admin-only, audited (`telegram.topup.approve` / `.reject`). New **Settings → Telegram** fields: card-to-card destination + trial-quota size.
- **Schema:** migration `0052` — `telegram_topup_requests` (receipt lifecycle: awaiting_receipt → pending → approved/rejected), `telegram_users` (per-user language + state), and `card_to_card_info` / `trial_quota_bytes` on `telegram_bot_settings`.
- **Team:** added the `telegram-bot-ux-designer` agent (bilingual conversational-UX specialist) + `docs/telegram-bot-flow-design.md` (the bot flow/copy/state contract) and `docs/telegram-self-service-plan.md`.

## 0.114.67 - 2026-07-25

- **Customers table — restore archived accounts + tighter pills/cost.** Added a **"Show archived"** toggle next to the search box (off by default). When on, archived accounts appear greyed with an "Archived" badge and a **green Restore** action in place of the red trash. Restore (`POST /admin/customer-accounts/:id/restore`, admin-only) clears `deleted_at`, re-enables the account (`status='active'` so VLESS re-provisions), and re-arms its WireGuard peers (`desired_state absent→present`, guarded so it never re-enables an individually-disabled config or an over-quota account) + triggers a wg reconcile — idempotent, audited (`customer_account.restore`). The listing endpoint gained an `archived=active|only|all` filter and each row now carries `deletedAt`/`isArchived`. **Spacing:** VLESS/WIREGUARD protocol pills now sit in a fixed two-lane grid so they align row-to-row (VLESS lane 1, WIREGUARD lane 2, empty lanes reserved only when a protocol is present in the list) with amounts right-aligned (`tabular-nums`); the Cost column is content-width only. Verified 390/768/1280/1536px, LTR + Farsi/RTL; single scroll and sticky actions preserved.
- **Docs:** `docs/telegram-self-service-plan.md` — spec for the afroWS bot self-service (instant 1 GB-trial account creation + card-to-card top-up with a dedicated admin **Top-up Requests** approval page showing each user's receipt photo). Build queued next.

## 0.114.66 - 2026-07-25

- **Customers table — tighter layout + delete (archive) an account.** Fixed the wasted horizontal space: every compact column (status, usage, clients, internet, exit, protocols, expiry, last-seen, cost, tags, seller) now shrinks to its content width and all slack flows into the flexible Customer name column, so the grid reads dense instead of stretched edge-to-edge — verified 390/768/1280/1536px, LTR + Farsi/RTL, single scrollbar and sticky actions preserved. Added a **red Delete-account action** to each row: it requires typing the customer's exact name to confirm, then **soft-deletes (archives)** the account — it's hidden from the Customers list and its VPN access is cut (`status → disabled`, so VLESS clients deprovision and WireGuard peers leave wg0), but **all payment/accounting history and the client configs are retained and the account is recoverable**. New `DELETE /admin/customer-accounts/:id` (admin-only) + migration `0051` (`customer_accounts.deleted_at` + partial index); the listing and entitlement/auth lookups filter `deleted_at IS NULL`. No financial rows are ever destroyed (the RESTRICT foreign keys on payment orders / ad grants are sidestepped by archiving rather than deleting).

## 0.114.65 - 2026-07-24

- **Customers table — true responsive fix + polish.** Removed the second (nested) vertical scrollbar so the page has a single scroll; **pinned the actions column** (Configs + Edit) sticky to the row's trailing edge so those buttons are always reachable at any window width and on mobile (previously the Edit pencil scrolled off-screen on narrow widths) — RTL/Farsi correct. Removed the **Login email** column from the table (it's still in the expandable row detail and still searchable). Polished number alignment (`tabular-nums`), the usage bar/label, protocol/tier/quota badge spacing, and 44px mobile tap targets. The shared `DataTable` gained an optional `stickyLastColumn` capability any table can use.

## 0.114.64 - 2026-07-24

- **Bought subscription exits now actually join the failover reserve.** The village-independent reserve pool only admits an exit with a speed test in the last ~90 min (≥3 Mbps), but the auto speed-tester was off by default and nothing tested an exit on import — so imported subscription servers never joined the pool, `pool_alive()` was always false, and the power-loss failover (added in 0.114.63) had nothing to fail over to. Now a subscription import stamps an immediate speed test on each server (and re-tests when a provider rotates a server), and auto speed-testing defaults ON (migration `0050`) so the reserve stays fresh. This is the missing piece that makes "fail over to my backup exits on power loss" actually work.

## 0.114.63 - 2026-07-24

- **Egress fails over to backup exits on a village power loss.** When the village site loses power, foreign egress previously fell through to the filtered `direct` uplink (most sites dead) because the reserve relay pool was disabled and the `proxy` outbound could be missing — a failover that selected `proxy` then failed `xray -test` and silently aborted, pinning the engine to the dead primary path. Now `afrows-egress-mode-sync.py` **guarantees the `proxy` reserve outbound exists** (alongside via-village/via-germany), the **gaming tier gains a `proxy` reserve** (was stranded on the dead village tunnel), and the deploy **re-enables the uplink pool-sync** so the operator's added Exit-page VLESS exits (village-independent, dialed from the VPS) become the automatic reserve. Primary egress stays owned Germany/Starlink; the pool is used only when the village path is down. (Test added Exit-page exits so pool-sync admits them — needs ≥3 Mbps within ~90 min.)

## 0.114.62 - 2026-07-24

- **Quota accuracy — decimal GB.** Plans are now defined, enforced, and displayed in decimal GB (1 GB = 1,000,000,000 bytes). `quota-math.ts` `BYTES_PER_GB` was `1024**3` (binary GiB), which over-delivered every plan by ~7.4% — a "20 GB" plan let users reach ~21.5 GB before cutoff. Also tightened the metering poll (Xray 60s→15s, WireGuard 30s→15s) so a fast link can't overshoot the limit by as much between sweeps (exact `used_bytes >= quota_limit_bytes` cutoff unchanged; a hard inline data-plane cap is a tracked follow-up). Migration `0049` rebases the **volume_packages catalog** to decimal; live paid balances are grandfathered (unchanged).
- **Customer table usable on mobile.** The Customers table's Edit/Config actions were in a right-aligned column that scrolled off-screen on phones. The shared `DataTable` primitive gained optional **expandable detail rows**; tapping a row (or its chevron) now opens Edit/Config plus key fields inline **under that user's row**. New Arabic/English strings; no other table changed behavior.
- **Weather (and other geo-localized services) load over VLESS again.** In `smart` mode, `domainStrategy: IPIfNonMatch` with no DNS block let the filtered domestic resolver map weather CDNs/APIs into `geoip:ir`, sending them out the censored `direct` uplink. `afrows-egress-mode-sync.py` now writes a trusted DNS block (Cloudflare DoH / Google) so those hosts resolve to foreign IPs and take the clean proxy. Domestic `.ir` routing is unchanged.
- **Outbound power-loss resilience.** Diagnosed as physical (the village MikroTik + LTE modems share an un-battery-backed circuit; a UPS on the router + primary modem is the real fix). `xray.service` hardened to `Restart=always` with no start-rate limit so it recovers immediately after a link flap. *(Applied on the box — `xray.service` is not shipped by the deploy.)*
- **Dev:** local `VITE_DEV_SKIP_AUTH` login bypass (DEV-only, stripped from prod builds) for UI work without the backend; `.claude/agents/` role-specialized agent team + `docs/afrows-fix-roadmap.md`.

## 0.114.58 - 2026-06-15

- **WireGuard QR code.** Show WireGuard config now also renders a **scannable QR** of the `.conf` (alongside copy + download) — users add the tunnel in the official WireGuard app via "Scan from QR code". The endpoint returns an SVG QR generated server-side (`qrcode`); the dashboard renders it inline.

## 0.114.57 - 2026-06-15

- **Delete configs from the dashboard.** Each config row in Customers → Configs now has a delete (trash) button. New `DELETE /admin/client-configs/:id`: for WireGuard it marks the peer absent + triggers the reconciler, then deletes (the `wireguard_peers` row cascades); the reconciler gained an **orphan sweep** that removes managed-range (`10.8.0.>=START`) `wg0` peers no longer in the DB, so deleted peers actually disconnect (manual/reserved peers below the range are untouched).
- **Fix:** WireGuard config rows no longer show an (irrelevant) VLESS entry link — the entry-link is only fetched for VLESS configs now, so WireGuard rows correctly show **Show WireGuard config** (.conf + copy + download).

## 0.114.56 - 2026-06-15

- **Harden WireGuard infra into the deploy.** `update-afrows.sh` now idempotently (re)installs the WG reconciler script, its systemd service + timer, and the scoped sudoers rule from the repo on every deploy (validated `visudo -cf` before installing) — so a rebuilt/fresh server reproduces it automatically, and it warns if `AFROWS_WG_*` env is missing. Added `scripts/afrows-wg-bootstrap.sh` — a one-time, idempotent fresh-server bootstrap (installs wireguard-tools, server keys, `wg0` with TPROXY egress baked into `wg0.conf` PostUp so it survives reboot, `ip_forward`, and the `AFROWS_WG_*` delivery env).

## 0.114.55 - 2026-06-15

- **Dashboard overview counts WireGuard users.** The Active Users metric now includes active WireGuard peers (kernel `wg0` isn't in xray stats): a peer with a handshake in the last ~3 min counts as an active user, keyed by account so a customer isn't double-counted across peers. (WireGuard *traffic* was already included in Download/Upload via the `tproxy-in` inbound.) `OperationsOverviewService` now reads `wireguard_peers` from the DB.

## 0.114.54 - 2026-06-15

- **WireGuard config delivery in the dashboard**: in Customers → Configs, each WireGuard config now has a **Show WireGuard config** action that renders its wg-quick `.conf` (provisioning the `wg0` peer on first use), with **Copy** + **Download .conf** — so you can hand a working config to users on the official WireGuard app / desktop / any device (not only the Afrows app). New admin endpoint `GET /admin/client-configs/:id/wireguard-config`. (Scan-QR is a planned follow-up — the `.conf` file imports directly into the WireGuard app today.)

## 0.114.53 - 2026-06-15

- **Fix: account `used_bytes` now reflects WireGuard usage** (so the dashboard Used column, per-protocol chips, and the mobile app's "GB remaining" are correct). `WireguardMeteringService` now recomputes each affected account's `used_bytes = SUM(its client_configs.used_bytes)` after metering, instead of an incremental add that had drifted (WG history sat in the config but never reached the account — e.g. Ben showed 13 KB instead of 460 MB). One-time reconcile applied to existing accounts. This also feeds quota enforcement correctly.

## 0.114.52 - 2026-06-15

- **Per-customer WireGuard quota enforcement.** New `WireguardMeteringService` (backend) meters each peer's usage as DELTAS (reset-safe) from the absolute counters the reconciler writes, rolling them into `client_configs` + `customer_accounts.used_bytes` (same model as VLESS) — so WireGuard now counts against the account quota. When an account goes over quota it flips its peers to `desired_state='absent'` (the root reconciler removes them from `wg0`, disconnecting the user); when back under quota (top-up/reset) + active, peers are re-armed automatically. Migration 0034 adds `wireguard_peers.metered_{rx,tx}_bytes` (seeded to current so history isn't retro-billed). The reconciler no longer sets `used_bytes` (the backend owns it now). Env: `AFROWS_WG_METERING_ENABLED` / `AFROWS_WG_METERING_INTERVAL_MS`.

## 0.114.51 - 2026-06-15

- **Fix: Save now applies a typed password.** In Customers → Edit, typing a password in the box and clicking the main **Save** previously only saved account fields and ignored the password (you had to use the separate "Set password" button). Save now also sets the password when the box is filled (then shows it once). Removes the confusing two-button behavior.

## 0.114.50 - 2026-06-15

- **New app icon**: branded Afrows launcher icon (teal gradient shield + upward arrow = secure + fast), generated via `flutter_launcher_icons` (legacy + adaptive). Source art under `apps/native-client/assets/icon/`.
- **App up/down — server-only**: removed the on-device `/proc/net/dev` read entirely (sandboxed/unreliable on MIUI and was conflicting). The up/down cards are now driven solely by the server-metered `/client/wireguard-usage` poll (cumulative totals + speed), and `_onStatus` no longer overwrites them with the plugin's always-0 values. Added a Diag log line (`wg-usage: down=… up=…`) so the values are visible in the in-app Diagnostics screen. App `2.2.4`.

## 0.114.49 - 2026-06-15

- **App up/down display fix**: the on-device `/proc/net/dev` read is sandboxed/unreliable on MIUI and was wrongly disabling the working server fallback (cards stuck at 0). Now the on-device path only takes over once it observes **real movement**; otherwise the app shows the **server-metered** peer usage as **cumulative totals** (always real/non-zero) + speed from the poll delta. App `2.2.3`.

## 0.114.48 - 2026-06-15

- **Custom or auto-generated passwords**: when creating a customer (Add dialog) or in Edit, you can now **type a custom login password** or leave it blank to auto-generate; the resulting password is shown once to copy and hand to the user. Backend `createCustomerAccount` accepts an optional `password`, and `POST /customer-accounts/:id/reset-password` accepts an optional `{ password }` (min 6 chars) — both fall back to a generated one.
- **Billing cleanup**: removed the **Panel import (VLESS)** tab from the Billing page — customer config import belongs with customer management, not billing. (Customer account + password management for admins is already on the dedicated Customers page.)

## 0.114.47 - 2026-06-15

- **Customer app-login password (set/hand-off)**: the Edit customer dialog now has a **Reset password** action that generates a new login password and shows it **once** to copy and give the user for the mobile app. Existing passwords can't be shown (stored hashed) — this resets to a known value. Wires the dashboard to the existing `POST /admin/customer-accounts/:id/reset-password`. EN/FA strings added.

## 0.114.46 - 2026-06-15

- **App real-time up/down (NPV-style)**: the Download/Upload cards now read the VPN `tun` interface byte counters from `/proc/net/dev` on-device every second, showing live speed + per-session totals with no server round-trip (download = tun receive, upload = tun transmit). The server `/client/wireguard-usage` poll stays as a fallback if `/proc/net/dev` is unreadable. App `2.2.2` (pubspec `2.2.2+11`).

## 0.114.45 - 2026-06-15

- **App shows real WireGuard up/down** (was stuck at 0 B/s — the `wireguard_flutter` plugin reports no byte counters). New `GET /client/wireguard-usage` returns the account peer's server-metered `rxBytes`/`txBytes`/`lastHandshakeAt`; the app polls it every 5 s while connected and shows per-session download/upload totals + live speed (rx = upload, tx = download). The reconciler now meters every 10 s (was 30 s) so the numbers move. App `2.2.1`.

## 0.114.44 - 2026-06-15

- **WireGuard MTU fix** (the app "connects but websites hang" bug): the backend-rendered `.conf` now sets `MTU = 1280` (env `AFROWS_WG_MTU`, default 1280). The wg→xray→Germany egress is a stacked tunnel, so the default 1420 MTU silently drops large TLS packets while handshake/small requests pass — the same reason the MikroTik gateway needed MSS 1240 on this server. The official WireGuard app auto-picked a safe MTU; `wireguard_flutter` didn't, so the Afrows app needed it explicit.
- Docs: added `docs/germany-exit-structure.md` documenting the foreign exit box (PasarGuard panel + hexogate stack + WireGuard relay tunnels) and the proven reachability constraints (Ireland blocks the Germany IP directly; egress must front through a reachable intermediary). Egress-redesign work is parked.

## 0.114.43 - 2026-06-15

- **Instant WireGuard provisioning** (removes first-connect lag): when the backend provisions a peer (on app login or WG config creation) it now triggers the root reconciler immediately via a scoped `sudoers` rule (`afrows ALL=(root) NOPASSWD: /usr/bin/systemctl start afrows-wg-reconcile.service`) instead of waiting up to ~30s for the timer — so the app handshakes on first connect. The systemd timer remains the fallback. Sudoers file added at `scripts/systemd/afrows-wg-reconcile.sudoers`.

## 0.114.42 - 2026-06-15

- **Customers: per-protocol usage + protocol management.** The Protocols column now shows each protocol's usage (e.g. `VLESS 0.9 GB` / `WIREGUARD 1.2 GB`) — the admin customer-list query returns per-protocol `usedBytes` (`AdminCustomerAccountSummary.protocols` is now `{protocol, usedBytes}[]`). The **Edit customer** dialog now lists the customer's protocols with usage and adds missing ones (VLESS / WireGuard) in place, so protocols are managed where you'd expect (not only in the Configs panel).
- **WireGuard configs provision a peer on creation.** Creating a `wireguard` client config (dashboard or auto on app login) now eagerly provisions its `wg0` peer (`provisionWireguardPeerForConfig`), so the app and dashboard share one peer and the `.conf` is ready immediately. Fixed account-scoped provisioning to use a dedicated `App (WireGuard)` config instead of accidentally reusing the operator's MikroTik gateway config.
- **L2TP deferred**: hidden from the Add/Edit/Configs UI until its server backend lands. Full **Phase 4 (L2TP/IPsec)** implementation checklist added to `docs/superpowers/plans/2026-06-14-mobile-wireguard-pivot.md`.

## 0.114.41 - 2026-06-15

- **Backend WireGuard delivery**: logged-in accounts now receive a ready-to-use kernel-WireGuard `.conf` from `GET /client/subscription` (new native `afrows-wg` config link, listed first). Because a session is pinned to one client config but WireGuard is per *account*, delivery is account-scoped: `buildNativeWireguardConfigLink` resolves the account, ensures it has a `wireguard` client config + a provisioned `wg0` peer (generates an X25519 keypair in-process, allocates the next `10.8.0.x` address), stores the private key encrypted (SecretVault), and renders the `.conf`. New `wireguard_peers` table (migration 0033) is the desired-state + metering store. The mobile app now prefers a rendered WireGuard `configText` over a `uri`, so account login auto-connects over WireGuard (no pasting). New WireGuard UI: ticking uptime, an honest "speed metered on server" caption, and a "Use my own config" label; app version `2.2.0`.
- **Root reconciler** (`scripts/afrows-wg-reconcile.sh` + systemd timer): the backend stays unprivileged; this root timer applies desired `wireguard_peers` to `wg0` (`wg set`) and writes live usage back (`wg show … dump` → `rx/tx/handshake` → `client_configs.used_bytes`). DB is the source of truth, so peers survive reboot; the statically-configured MikroTik gateway peer is left untouched. Requires `AFROWS_WG_SERVER_PUBLIC_KEY` + `AFROWS_WG_ENDPOINT` env (plus optional `AFROWS_WG_DNS/SUBNET/INTERFACE/ADDRESS_START/KEEPALIVE/ALLOWED_IPS`).

## 0.114.40 - 2026-06-15

- **Customers page** now shows a **Protocols** column (chips like `vless` / `wireguard`) per customer, so each customer's protocols are visible at a glance instead of only inside the Configs drawer. The admin customer-list query now returns `protocols[]` (distinct `client_configs.protocol` per account; new field on `AdminCustomerAccountSummary`). EN/FA strings added. Backfilled the existing WireGuard peers into the DB so they appear in Customers: the **MikroTik home-router gateway** (`wg-in`, xray inbound) and the **mobile/kernel `wg0`** peer, both attached to the **Ben** account as `wireguard` configs (per-peer WG metering for the xray inbound is still aggregate-only; the kernel `wg0` peer can be metered via `wg show`).
- **Mobile app**: swapped the in-app VPN engine from xray-core (`flutter_v2ray`) to **native WireGuard** (`wireguard_flutter`, the official `com.wireguard.android` GoBackend) — `flutter_v2ray` never forwarded reliably on the target device. New `wireguard_vpn.dart` engine bridge (mirrors the prior `start/stop/status/isRunning` interface) + a wg-quick `.conf` parser; `connect_screen` now consumes WireGuard and its config editor accepts a `.conf` instead of a `vless://` link. The server side runs kernel WireGuard (`wg0`) → TPROXY → xray → Germany egress (proven: per-peer metering + Germany exit). Account-mode WG config delivery from the backend is the next step (manual/BYO paste works today).

## 0.114.39 - 2026-06-14

- Dashboard overview now aggregates inbound traffic across **all xray instances** (the VLESS `afrows-xray` api + the WireGuard `afrows-wg` api `AFROWS_WG_API_SERVER`), so WireGuard traffic shows in Download/Upload instead of reading 0. (Per-customer WG metering still requires the planned kernel-WireGuard switch — xray's WG inbound only exposes aggregate.)

## 0.114.38 - 2026-06-14

- **Active users** now counts anyone *using* a protocol — the union of open connections (`statsgetallonlineusers`) and users with traffic in the current window (`user>>>` counters) — so a user shows as active as soon as bytes flow, not only when online-IP tracking registers. **Customers page** gained protocol checkboxes on Add (auto-creates a config per selected protocol; VLESS works today, WG/L2TP marked pending until their backends land) and a protocol picker + per-protocol display in the Configs panel. Dev tooling: vite dev-proxy (`VITE_API_PROXY_TARGET`) to point the local UI at a remote backend, and a `SHOW_DEMO`/`VITE_DEMO_FALLBACK` flag to disable demo placeholders in dev (both dev-only; production unaffected). Added the mobile WireGuard pivot plan under `docs/`.

## 0.114.37 - 2026-06-14

- Inline **VLESS config creation** on the Customers page: each customer row has a **Configs** action that opens a panel listing the customer's client configs (label, protocol, status, usage) with their **VLESS entry link** shown and one-click **Copy link**, plus a **New VLESS config** button that creates a config (auto-provisioned into the native `afrows-in` inbound via its `entry_uuid`) — no more hopping to another tab. New admin endpoint `GET /api/admin/client-configs/:id/entry-link` (builds the afrows-in VLESS URI from the config's entry_uuid via `buildAfrowsEntryUri`), and dashboard API helpers `createAdminClientConfig` + `fetchAdminClientConfigEntryLink`. EN/FA strings added.

## 0.114.36 - 2026-06-14

- Customer management consolidated onto the **Customers** page (out of Billing): an **Add customer** button opens an inline create form above the table, and each row has an **Edit** action (name, login email, telegram, account quota GB, per-client cap, quota scope, status, notes). A new **Login email** column is shown. The duplicate **Customers tab is removed from Billing for admins** (resellers, who have no Customers sidebar item, keep it there). **Bug fix:** customer `login_email` was saved but never returned by the accounts list API, so it looked unsaved and couldn't be displayed/edited — the list now selects + maps `loginEmail`/`hasPassword`, and `loginEmail`/`password` were added to the create/update request types. (Next: inline VLESS-config creation per customer.)

## 0.114.35 - 2026-06-13

- Added a **Connections** view (new sidebar item) — a unified table of every live client connecting through the server, regardless of protocol: VLESS customer devices (joined to their customer account + cumulative usage + online status from xray) and WireGuard peers (e.g. the MikroTik gateway, shown as infrastructure with tunnel traffic). Each row shows protocol/transport, inbound, owner (customer or "Infrastructure"), online, and used GB; searchable. New box-coupled `ConnectionsService` reads the afrows-xray config inbounds, maps client emails (`cc_<id>@afrows`) to `client_configs`/`customer_accounts`, and pulls online users + per-inbound traffic from the xray stats API. New `GET /api/admin/connections`. This is where the WireGuard tunnel and the VLESS test user now appear side by side (Customers stays billing-only). EN/FA strings added.

## 0.114.34 - 2026-06-13

- Dashboard polish (single-box): the top **Download/Upload** cards now show **cumulative totals** (distinct from the live **Download now/Upload now** rate cards) so they're no longer duplicates. The empty **Health timeline** ("0 monitored nodes") panel is hidden when there's no node history, with the remaining top panels reflowed to a 2-column layout. The empty **Server health** donut in Operational mix is dropped on single-box (leaving Alert severity + Route quality). Frontend only.

## 0.114.33 - 2026-06-13

- Information-architecture phase 3: **Dashboard rewired to the single-box reality** so the empty `--`/0 cards now show real data. New box-coupled `OperationsOverviewService` + `GET /api/admin/operations-overview` returns the box's own **CPU / RAM / free-disk** (read via `os`/`statfs`, no agent fleet needed) plus **active users** (xray online users) and **download/upload** (totals + live rate, from xray inbound stats with rolling-sample rate). The dashboard's top resource cards, the Active-users / Download-now / Upload-now summary cards, and the Capacity panel now read from this overview (falling back to the fleet path when present). The always-empty **Servers** and **Tunnels** panels are now hidden when no server nodes are registered (single-box), letting Alerts span full width. Degrades gracefully in dev (`available:false`). Known follow-ups: the "Health timeline / monitored nodes" chart and the "Server health" donut still reflect the fleet model.

## 0.114.32 - 2026-06-13

- Information-architecture phase 2: added an **Inbounds** page (sidebar item next to Outbounds) that surfaces the server's real entry listeners — the xray inbounds users connect to (e.g. `afrows-in` VLESS+WS+TLS:443, `afrows-in-tcp` telewebion:8080). New box-coupled `InboundsService` reads the afrows-xray config file for each inbound's protocol/transport/port/camouflage-host/SNI/path + configured user count, enriched with per-inbound total traffic from the xray stats API (`inbound>>>…` pattern); returns `available:false` gracefully in dev. New admin endpoint `GET /api/admin/inbounds`. Frontend page shows protocol/transport, entry `listen:port`, host/SNI, users, and total down/up. EN/FA strings added. (Next: phase 3 — single-box Dashboard rewire reusing this xray-stats plumbing.)

## 0.114.31 - 2026-06-13

- Information-architecture phase 1: promoted **Customers** to its own top-level sidebar item (next to Users) with a dedicated page — searchable list of subscriber accounts showing status, used/quota/remaining GB, active/total clients, and seller. (Full create/edit still lives in Billing; this is the prominent list view.) Clarifies the model: the people you sell to are **Customers**, distinct from staff **Users**. Frontend only. EN/FA strings added. (Next phases: an **Inbounds** page for entry listeners, and a single-box **Dashboard** rewire.)

## 0.114.30 - 2026-06-13

- Outbounds page: **sortable columns** + **collapse/expand all**. Clicking the Name/Status/Ping/Jitter/Download/Upload headers sorts the table (with an ↑/↓ indicator); untested rows always sort last, and sorting applies within each subscription group as well as standalone outbounds — so after running tests the fastest/healthiest servers float to the top. Added a "Collapse all / Expand all" toolbar button for subscription groups (each group also keeps its own chevron toggle). Frontend only. EN/FA strings added.

## 0.114.29 - 2026-06-13

- Added **outbound subscriptions**: import a subscription URL once and it expands into many configs shown as nested rows under a collapsible group on the Outbounds page. New `outbound_subscriptions` table + `subscription_id`/`subscription_key` on `outbounds` (migration 0032, additive/idempotent); each fetched VLESS link becomes a child outbound so it reuses test/health/enable/edit/routing. Backend fetches the URL server-side (v2rayNG UA), parses `profile-title`/`profile-update-interval`/`subscription-userinfo` (quota + expiry) headers and the share links (non-VLESS like `ss://` are skipped), and upserts children by a stable per-config key on refresh (preserving the operator's enable/disable choices, removing configs that disappear). New admin endpoints (list/add/refresh/delete) and a background service that auto-refreshes due subscriptions hourly (honoring the 12h interval). Dashboard: subscription group header (title, config count, used/total quota, expiry, Refresh + Delete) with nested config rows; "Add" gains a Subscription option. EN/FA strings added.

## 0.114.28 - 2026-06-13

- Added an **Edit** action to the Outbounds page so admins can change an outbound in place instead of deleting and re-adding it. For VLESS outbounds the editor exposes the visible connection fields inline (address, port, UUID, network, header type, host/camouflage, security, SNI, path, encryption, name) pre-filled from the current config, preserving untouched keys (flow, pbk/sid, fingerprint) on save; a "replace via link" box also accepts a fresh `vless://` link to swap the whole config. The backend `updateOutbound` now parses `config.importUrl` the same way create does (shared `applyVlessImportConfig` helper). Secrets stay protected: WireGuard/L2TP secret fields remain redacted and are only changeable via re-import. EN/FA strings added.

## 0.114.27 - 2026-06-04

- Added automatic in-place version refresh so open dashboards pick up a new deploy without a manual page reload. The backend `/api/health` now reports the running monorepo `version` (resolved once at module load by walking up to the root `afrows` package.json). A new `VersionWatcher` component polls `/api/health` every 30s, and when the deployed version differs from the bundle it was built with, it shows a bottom banner (EN/FA) and auto-reloads after 4s — guarded by a `sessionStorage` key to prevent reload loops while versions converge.

## 0.114.26 - 2026-06-04

- Made the dashboard show honest data instead of baked-in demo values. The demo `fallbackServers`/`tunnels`/`outbounds`, sample failover rows, and chart fallback now render only under `import.meta.env.DEV`, so production builds display real API data — and the true empty state when nothing has reported in — instead of phantom "connected" servers. Replaced the hardcoded `150` active-users figure (in both the summary and capacity panel) with a real `countActiveUsers()` derived from connected WireGuard peer counts (`0` when no servers report).
- Added a dependency-free dev orchestrator: root `npm run dev` (`scripts/dev-all.mjs`) builds `@afrows/shared` once then runs its `tsc --watch` plus the backend/dashboard/client dev servers together with labeled output and clean shutdown; added a `dev` watch script to `@afrows/shared` so cross-package edits propagate live.

## 0.114.25 - 2026-06-03

- Continued the OperationsService split: consolidated the route-probe guards + aggregation (`isRecord`, `isRouteProbeMetric`, `getRouteProbes`, `summarizeRouteProbes`) into `operations/route-metrics.ts` (inlined `loadedLatencyDeltaFromProbe`; `isRecord` now shared, replacing 6 service callsites); rewrote 10 callsites and dropped the now-unused route-scoring import. Added 6 tests (untrusted-probe validation, MTU min/max, averaged latency/jitter/loss); backend suite now 371 tests.

## 0.114.24 - 2026-06-03

- Made the load/scale test realistic: `scripts/loadtest/afrows-smoke.js` now models the three real control-plane traffic classes (client subscription polls / agent heartbeats / admin reads) as weighted, token-gated, env-tunable (`PEAK_CLIENTS/PEAK_AGENTS/PEAK_ADMINS`) k6 scenarios with per-class thresholds. Expanded runbook §3 with the capacity model (this backend is the control plane, not the VPN data path — 10k users ≠ 10k requests here) and tuning levers (multi-process behind Nginx, `DATABASE_POOL_MAX`/PgBouncer, shared rate-limit store for multi-instance, hot-read caching). No app code change.

## 0.114.23 - 2026-06-03

- Continued the OperationsService split: peeled the incident/route-decision timeline severity + detail mappers (`incidentSeverityFromAlert`, `routeDecisionTimelineSeverity`, `describeRouteDecisionTimelineDetail`) into `operations/timeline-severity.ts` (structural row type); rewrote 3 callsites. Added 10 tests; backend suite now 365 tests.

## 0.114.22 - 2026-06-03

- Extracted the OperationsService request/query-input validators into `operations/request-normalizers.ts` (`normalizeLimitParam`, `normalizeRangeHoursParam`, `normalizeUuidParam`, `normalizeAlertStatusParam`, `normalizeSimpleTextParam`); the service's public methods now delegate, so all controller callers are unchanged. Added 10 tests covering bounds/defaults, UUID validation, and the simple-text/alert-status allowlists; backend suite now 355 tests.

## 0.114.21 - 2026-06-03

- Continued the OperationsService split: peeled the bufferbloat assessment cluster (`assessRouteBufferbloat`, `routeBufferbloatSeverity`, `routeBufferbloatRecommendation`) and its `RouteBufferbloatAssessment` type into `operations/route-bufferbloat.ts` (local `roundMetric` to stay self-contained); rewrote 4 callsites. Added 7 tests covering delta-based vs load-based severity tiers, the unknown case, and delta derivation/rounding; backend suite now 345 tests.

## 0.114.20 - 2026-06-03

- Continued the OperationsService split: peeled the route-scoring helpers (`roundRouteScore`, `createUniformRouteScores`, `roundRouteScores`, `isProtocolSpecificScoreProfile`, `protocolsForScoreProfile`, `calculateWireGuardScore`, `calculateWireGuardTelemetryScore`) into `operations/route-metrics.ts` (co-located with `calculateHandshakePenalty` to avoid a cross-module import; row inputs typed structurally); rewrote 13 callsites. Added 9 tests covering the WireGuard scoring math (health/latency/jitter/loss penalties, telemetry peer/handshake/server penalties); backend suite now 338 tests.

## 0.114.19 - 2026-06-03

- Turned the scriptable release-readiness drills into bundled, self-verifying one-command scripts under `scripts/drills/`: `verify-install.sh` (health, security headers, loopback-only internal ports), `backup-restore-drill.sh` (dump+encrypt → restore to scratch → row-count parity + encryption-at-rest check; destructive to the scratch DB only), and `verify-rotation.sh` (confirms a rotated agent token: old rejected, new accepted at `/api/agents/heartbeat`). All pass `bash -n`; the runbooks (§1/§2/§5) and the checklist now reference them. Execution still requires a live host (the install/backup/rotation drills) or an external auditor (pen test) — the scripts de-risk and standardize that operator-run execution.

## 0.114.18 - 2026-06-02

- Continued the OperationsService split: peeled the route-quality analytics helpers (`isBestRouteQualityWindow`, `isDegradedRouteQualityWindow`, `nextRouteQualityWindowStart`, `routeQualityPredictionLookaheadHours`, `routeQualityConfidence`, `minimumRouteAnalyticsSamples`) into `operations/route-quality.ts`; rewrote 6 callsites. Added 9 tests (incl. weekday/hour recurrence + next-week rollover and env clamping); backend suite now 329 tests.

## 0.114.17 - 2026-06-02

- Split the 3,500-line `apps/dashboard/src/i18n.ts` by language into `i18n.en.ts` (source of truth) and `i18n.fa.ts` (typed `: DashboardStrings`, so en/fa key parity is now compiler-enforced); `i18n.ts` is now a 45-line composer that keeps the same public API (`dashboardTranslations`, `DashboardStrings`, `DashboardLanguage`, `useDashboardLanguage`). Dashboard typecheck + build pass. Closes the i18n-split checklist item.

## 0.114.16 - 2026-06-02

- Began the OperationsService split: peeled 13 pure route-metric/normalizer helpers (`averageMetric`, `minimumMetric`, `maximumMetric`, `calculateHandshakePenalty`, `mapWireGuardTelemetryStatus`, `numberFromConfig`, `extractEndpoint`, `extractLoadPercent`, `normalizeRouteDecisionCountryCode`, `clientConfigIdFromRouteAssignmentKey`, `normalizeRouteGroup`, `normalizeAssignmentKey`, `defaultSpeedProfileForProtocol`) into `operations/route-metrics.ts`; rewrote 54 callsites. Added 16 tests; backend suite now 320 tests. `operations.service.ts` down to ~9.25k.

## 0.114.15 - 2026-06-02

- Peeled the usage/charge-scope normalizers (`normalizeClientUsageSource`, `normalizeClientUsageDirection`, `normalizeCurrentPanelVolumeChargeScope`, `normalizeCurrentPanelChargeClientIds`) and their three allow-list `Set` constants out of BillingService into `billing/usage-normalizers.ts`; rewrote 5 callsites. Added 7 tests (allow-list enforcement, defaulting, dedup/sort); backend suite now 304 tests.

## 0.114.14 - 2026-06-02

- Peeled the zero-dependency client-route mapping helpers (`clientRouteHealthRank`, `mapClientScoreProfileToProtocol`, `mapClientScoreProfileToSpeed`, `clientRouteAssignmentKey`) out of BillingService into `billing/client-route-mapping.ts`; rewrote 8 callsites. Added 5 tests; backend suite now 297 tests.

## 0.114.13 - 2026-06-02

- Peeled the subscription config renderers (`renderVlessClientUri`, `renderWireGuardClientConfig`, `renderL2tpClientProfile`, `renderIkev2ClientProfile`, `subscriptionConfigFormat`, `subscriptionSecretMissingFields`, `subscriptionPublicProfile`, `invalidSubscriptionCredential`, `isUuidValue`) and the `ClientSubscriptionCredentialRenderResult` type out of BillingService, co-locating them with their sanitizer dependencies in `billing/subscription-sanitizers.ts`; rewrote 10 callsites. The impure `renderClientSubscriptionCredential` (secret-vault decrypt) stays in the service and now calls the extracted renderers. Added 14 tests covering VLESS URI/IPv6 bracketing, WireGuard/L2TP/IKEv2 profiles, missing-field handling, and CRLF-injection rejection through the renderers; backend suite now 292 tests.

## 0.114.12 - 2026-06-02

- Peeled the rewarded-ad helpers (`normalizeRewardedAdProvider`, `assertRewardedAdSettingsLimits`) and their bounds constants (`DEFAULT_REWARDED_AD_PROVIDER`, `MAX_REWARDED_AD_REWARD_BYTES`, `MAX_REWARDED_AD_DAILY_LIMIT`) out of BillingService into `billing/rewarded-ad.ts`; the shared default-provider constant is re-imported by the service. Added 7 tests (provider slugification/fallback/length, reward/daily-limit bounds); backend suite now 278 tests.

## 0.114.11 - 2026-06-02

- Peeled the subscription-config sanitizers (`sanitizeSubscriptionConfigValue`, `scalarCredentialValue`, `firstCredentialString`, `firstCredentialList`, `endpointHostPort`, `firstSafeEndpointNumber`, `parseSubscriptionAddress`, `subscriptionEndpointTarget`) out of BillingService into `billing/subscription-sanitizers.ts`; rewrote 27 callsites. Added 18 tests, including explicit CR/LF/NUL injection-rejection coverage for the credential/endpoint guards and IPv6/scheme address parsing; backend suite now 271 tests. (`firstSafeEndpointString` stays in the service as it depends on `normalizePublicEndpointValue`.)

## 0.114.10 - 2026-06-02

- Peeled the PayPal webhook helpers (`payPalWebhookPaymentUpdate` status machine, `assertPayPalPaymentOrder`, `extractPayPalWebhookOrderId`, `extractPayPalWebhookCaptureId`, `mergePayPalMetadata`) out of BillingService into a self-contained `billing/paypal-webhook.ts`; rewrote 8 callsites. Added 15 tests covering the full capture/refund state machine (incl. idempotent already-paid and ignored non-pending paths) and id extraction; backend suite now 253 tests.

## 0.114.9 - 2026-06-02

- Peeled the payment-order/metadata validators (`assertPaymentOrderStatusTransition`, `assertAmountRange`, `assertNoSecretLikeKeys`, `stringifyPublicRecord`) out of BillingService into `billing/payment-validators.ts`; rewrote 20 callsites. Added 10 tests covering the status machine, amount bounds, and recursive secret-like-key rejection; backend suite now 238 tests.

## 0.114.8 - 2026-06-02

- Peeled the date/day helpers (`currentUtcDay`, `nextUtcResetAt`, `formatGrantDay`, `parseOptionalDate` — now with an injectable `now` for testability) into `billing/date-utils.ts` and the record accessors (`asRecord`, `stringFromRecord`) into `billing/record-utils.ts`; rewrote 24 callsites. Added 12 tests; backend suite now 228 tests.

## 0.114.7 - 2026-06-02

- Peeled the pure money/byte math helpers out of BillingService into `billing/billing-math.ts` (`calculateTotalPrice`, `defaultCheckoutMode`, `remainingBytes`, `numberFromBigInt`, `minNullableBytes`, `isErrorWithCode`, `throwConflictIfUniqueViolation`) and co-located the usage-multiplier helpers (`bytesAtMultiplier`, `usageMultiplierLabel`) with `normalizeUsageMultiplier` in `billing-normalizers.ts`; rewrote 134 callsites. Added 16 tests; backend suite now 216 tests.

## 0.114.6 - 2026-06-02

- Set up a reusable DB-integration test harness (`test/helpers/fake-db.ts`: scripted in-memory `DatabaseQueryExecutor` recording every SQL + bound params, a fake `transaction()` runner, and a `uniqueViolation()` thrower) and extracted the allocation idempotency decision (`billing/allocation-idempotency.ts`: `resolveAllocationIdempotencyKey` + `resolveExistingAllocation` — guarantees no double-credit and rejects a key reused across orders). Wired it into `allocatePaymentOrder` and covered it plus harness-driven IDOR/ownership flows with 13 tests; backend suite now 200 tests.

## 0.114.5 - 2026-06-02

- Covered PayPal and Telegram webhook verification: extracted the PayPal verify-request/response logic (`billing/paypal-webhook-verify.ts`) and Telegram secret-token constant-time match (`telegram/telegram-webhook-secret.ts`) and added 11 tests. All three webhook verifiers (rewarded-ad/PayPal/Telegram) are now tested; backend suite now 187 tests.

## 0.114.4 - 2026-06-02

- Extracted rewarded-ad/subscription/public-endpoint normalizers and the gb-to-bytes helper from BillingService into billing-normalizers.ts / quota-math.ts; backend suite now 176 tests.

## 0.114.3 - 2026-06-02

- Extracted more pure helpers (route/country/detection/JSON-array normalizers, usage-byte validators) from BillingService into billing-normalizers.ts / quota-math.ts with 12 new tests; backend suite now 171 tests.

## 0.114.2 - 2026-06-02

- Extracted 11 pure billing validators/normalizers from BillingService into `billing/billing-normalizers.ts` with 16 unit tests; backend suite now 159 tests.

## 0.114.1 - 2026-06-02

- Extracted the pure route probe-scoring engine (probe/MTU scoring + scoring utilities) from OperationsService into `operations/route-scoring.ts` and covered it with 15 unit tests; backend test suite now 143 tests.

## 0.114.0 - 2026-06-02

- Split the 14,862-line `apps/dashboard/src/DashboardApp.tsx` monolith into ~30 focused modules (`pages/`, `components/`, and shared type/formatter/mapper/label/tone helpers); the root file is now ~1,294 lines. Pure structural refactor with the dashboard e2e suite unchanged (20/20).
- Added the first backend automated test suite using Node's built-in `node:test` runner (no new dependencies), wired into CI: 74 tests across bearer-token parsing/constant-time compare, the RBAC role x permission matrix, scrypt password hashing, session-token sign/parse/tamper-rejection, reseller own-scope IDOR guards, reseller wallet/margin math, and client-token hashing/scope enforcement.
- Extracted previously-untestable, security-critical logic into focused modules: `security/password.ts`, `security/session-token.ts`, `security/client-token.ts` (scope helpers), `billing/reseller-ownership.ts`, and `billing/reseller-wallet-math.ts` (behavior-preserving).
- Hardened web security: backend CORS now fails closed (explicit `CORS_ORIGIN` allowlist, otherwise same-origin only) instead of reflecting any origin, and the Nginx samples add a Content-Security-Policy header.
- Recorded the 2026-06-01 backend/frontend/security/firewall audit in `.claude` and opened a "Phase 6: Release Readiness & Security Hardening" checklist (including injection-testing tasks).

## 0.113.6 - 2026-05-30

- Finished the screenshot-driven UI/UX checklist by capping duplicated Dashboard alert rows, tightening shared badges/pills, and adding a content-shell overflow guard.
- Added a Playwright all-page horizontal-overflow audit across every dashboard sidebar page and major workflow tab at mobile and desktop widths.
- Updated `.claude/uiuxchecklist.md` and the focused UI/UX refactor track to 100.0% complete.

## 0.113.5 - 2026-05-30

- Converted the Backups page into Monitor, Readiness, and Restore runbook workflow tabs to reduce long scrolling and keep restore planning separate from status monitoring.
- Added compact Reports donut chart cards for server health, outbound health, alert severity, and backup issues so the analysis page has scan-first visual summaries.
- Updated the UI/UX checklist to show Backups and Reports review complete at 90.0% overall completion.

## 0.113.4 - 2026-05-30

- Migrated the remaining dashboard page tables to the shared `DataTable` primitive, including permissions, Audit Logs, Alerts, tunnels, billing catalog/adapters, current-panel preview, reseller sold users, and reseller wallet ledger.
- Extended the shared table primitive with center alignment and selectable row styling so dense operational tables keep consistent spacing, truncation, and selected-row behavior.
- Updated the UI/UX checklist to show the shared-table migration at 85.0% overall completion.

## 0.113.3 - 2026-05-30

- Added reusable dashboard tabs and a shared table primitive for dense admin UX surfaces.
- Added dashboard donut/circle ECharts support plus an operational-mix panel for server health, alert severity, and route quality.
- Converted Users, Routes, Billing, and Settings into workflow tabs to reduce long scrolling and separate high-density admin tasks.
- Migrated admin users, billing customer accounts, and payment orders to the shared table primitive.
- Added `.claude/uiuxchecklist.md` to track the screenshot-driven UI/UX refactor.

## 0.113.2 - 2026-05-30

- Changed the seller Users page so the sold-users table remains its own section with an Add user action in the table header.
- Moved the seller Add user package-sale form into a focused dialog that opens above the table and closes after a successful wallet-gated sale.

## 0.113.1 - 2026-05-30

- Added the missing seller Users-page Add user action so reseller sessions can create or renew wallet-gated customer package sales without leaving Users.
- Kept the Users action scoped to the representative workspace and the existing `/api/admin/reseller/package-sales` wallet debit flow.

## 0.113.0 - 2026-05-30

- Expanded reseller sessions into a scoped seller workspace with Dashboard, Users, and Billing sidebar pages.
- Added seller Dashboard ECharts for sales trend and customer quota/service experience, plus seller summary cards and recent-customer visibility.
- Added a reseller Users table and Billing sales summary while keeping seller sessions scoped to their own customers, orders, and wallet data.

## 0.112.0 - 2026-05-30

- Added opt-in synthetic DF/path-MTU probes for route diagnostics.
- Backend route scoring now treats MTU/fragmentation risk as an advisory route-quality signal and returns safe tunnel-MTU recommendations.
- Dashboard route-decision reviews now show MTU keep/reduce/review guidance without applying mid-session MTU changes.

## 0.111.0 - 2026-05-30

- Added wallet-gated reseller package sales from the representative workspace.
- Reseller sales now create or renew owned customers, credit package quota, record a paid `reseller_wallet` order/allocation, and atomically debit Afrows's share from the reseller wallet.
- Added a Billing-page sale panel and Playwright coverage for reseller package sales.

## 0.110.0 - 2026-05-30

- Added reseller-scoped workspace APIs so each representative can load only their own reseller account, wallet ledger, customer accounts, and payment orders.
- Added reseller customer create/update endpoints that force ownership to the current representative and block paid-number changes from the reseller workflow.
- Updated the dashboard so reseller sessions start on Billing, see a wallet/customer workspace, and hide superadmin/admin-only billing operations.
- Added Playwright coverage for the reseller-only Billing workspace and customer creation flow.

## 0.109.0 - 2026-05-30

- Added the reseller/representative foundation for mobile-shop sellers, including the managed `reseller` role, RBAC permissions, PostgreSQL reseller accounts, customer ownership links, and signed wallet ledger rows.
- Added guarded admin APIs to list/create/update reseller accounts, quote package wallet debits, top up reseller wallets, and record idempotent package sale debits with audit logging.
- Documented reseller wallet security rules and added future backlog items for reseller-scoped panels, automatic wallet-gated sales, and adaptive MTU/fragmentation diagnostics.

## 0.108.1 - 2026-05-30

- Added local SVG favicons for the dashboard and client apps.
- Linked both Vite app shells to the favicon asset so live browser QA no longer reports the default missing `/favicon.ico` request.

## 0.108.0 - 2026-05-29

- Added PostgreSQL-backed `admin_users` persistence for managed dashboard admin users, with unique normalized usernames, protected non-superadmin roles, and database-source summaries.
- The auth service now defaults managed admin-user storage to PostgreSQL when `DATABASE_URL` is configured, while keeping the local JSON file as an explicit fallback and one-time legacy import source.
- Updated deployment samples, RBAC docs, and dashboard tests for database-backed admin-user management, completing the dashboard/sidebar checklist.

## 0.107.0 - 2026-05-29

- Added Billing-page Telegram operations visibility for bot readiness, command/API/proxy state, linked accounts, delivery candidates, allocated linked orders, and pending paid allocations.
- The Billing page now loads superadmin Telegram bot settings as a non-blocking operations signal while keeping tokens, webhook secrets, Telegram chat IDs, VLESS configs, and provider secrets out of the dashboard surface.
- Updated the dashboard backlog so Telegram bot operations and purchase-fulfillment visibility are complete, leaving PostgreSQL-backed admin-user persistence as the remaining unchecked dashboard item.

## 0.106.0 - 2026-05-29

- Added the disabled-by-default production protocol server apply runner for guarded live config staging, install, service reload, health verification, and rollback metadata.
- Live apply now records accepted and final execution audit snapshots while keeping decrypted protocol/server secrets, rendered configs, stdout, and stderr out of API responses and stored snapshots.
- Settings now distinguishes blocked, accepted, and executed protocol apply events and shows secret-free execution counts in English and arabic.

## 0.105.0 - 2026-05-29

- Added client-side per-app VPN selection with all-apps and selected-apps modes for native split-tunnel handoff.
- Added a shared native split-tunnel profile contract plus Android `VpnService` include-only enforcement reference and iOS managed-profile boundary notes.
- Kept app selection local/privacy-safe: exported profiles include only explicit selections and no installed-app inventory, non-selected apps, traffic destinations, or admin secrets.

## 0.104.0 - 2026-05-29

- Added Telegram purchase fulfillment after verified payment-order quota allocation.
- Allocation responses now include a secret-free `telegramFulfillment` summary with delivery status, reason codes, selected client id, and usage-link availability.
- The bot now sends one rendered client-scoped VLESS URI plus a private Telegram usage/status deep link only for linked accounts with exactly one enabled renderable VLESS client, without exposing client tokens or admin/server/provider secrets.

## 0.103.3 - 2026-05-29

- Added the Telegram purchase-fulfillment backlog item for verified bot purchases.
- Documented that fulfillment should send one client-scoped VLESS config plus a private usage/status link after quota allocation.
- Recorded the secret-safe boundary: Telegram delivery must reuse client-scoped subscription rendering and must not expose admin data, server credentials, provider secrets, paid numbers, or other clients' usage.

## 0.103.2 - 2026-05-29

- Verified and marked dashboard foundation checklist items for default NOC display, second-LCD passive layout, static client-side page switches, and backend-backed outbound rows.
- Added Playwright coverage that confirms the dashboard opens on the NOC view, renders backend outbounds, and switches pages without route/navigation reload.

## 0.103.1 - 2026-05-29

- Added a dashboard kiosk display toggle with localized icon-only controls.
- Kiosk mode hides the sidebar, expands the NOC dashboard to the full viewport, persists locally, and exits cleanly without changing backend or routing behavior.
- Added Playwright coverage for entering and exiting kiosk display mode.

## 0.103.0 - 2026-05-29

- Added a signed rewarded-ad provider webhook at `POST /api/rewarded-ads/webhook`.
- Verified rewarded-ad callbacks with HMAC-SHA256 signatures, timestamp freshness, and admin-enabled `signed_webhook` or `provider_signed_webhook` verification mode before quota crediting.
- Reused the existing rewarded-ad grant ledger for idempotency, daily caps, client/account checks, audit logging, and quota updates.

## 0.102.0 - 2026-05-29

- Added payment-provider adapter readiness to the billing catalog for PayPal, card, local gateway, bank transfer, and crypto.
- Added guarded non-PayPal checkout preparation for hosted card/local gateway URLs and bank-transfer/crypto payment references.
- Kept generic non-PayPal adapters settlement-safe: they leave orders pending until audited admin verification or a future provider-specific verified callback marks payment complete.

## 0.101.1 - 2026-05-29

- Added the enterprise deployment guide for native Ubuntu/Nginx/systemd/PostgreSQL production control-plane rollout.
- Documented deployment preflight, secret handling, least-privilege database roles, backup/restore expectations, update/rollback flow, monitoring, and go/no-go checks.
- Linked the guide from README, repository structure, security policy, and the implementation checklist.

## 0.101.0 - 2026-05-29

- Added default-tenant branding settings backed by `tenant_brand_settings` and guarded `GET/PATCH /api/admin/tenant-branding`.
- Added explicit `tenantBranding:read` and `tenantBranding:write` permissions with audit logging for branding updates.
- Added a Settings-page branding form and preview for public names, support contacts, logo URL, colors, and client support copy while keeping secrets and customer data out of the surface.

## 0.100.0 - 2026-05-29

- Added guarded `GET /api/admin/reports/summary` for read-only operational reports across server/outbound health, open alerts, backup readiness, and synthetic route-quality recommendations.
- Added a Reports dashboard page with bilingual labels, operational risk score, risk reasons, health mix summaries, and route-quality analysis.
- Kept reports privacy-safe and aggregate-only: no customer identities, user destinations, traffic contents, client IP history, raw backups, exports, or secrets are returned.

## 0.99.0 - 2026-05-29

- Added guarded `GET /api/admin/backups/restore-plan` for read-only restore readiness derived from sanitized backup status.
- Added the Backups page restore-readiness and restore-runbook panels with bilingual labels, evidence checks, blockers/warnings, safety notes, and non-executable restore steps.
- Kept restore execution disabled and explicit: no raw dumps, local backup paths, decrypted secrets, object-store credentials, or restore controls are returned.

## 0.98.0 - 2026-05-29

- Added guarded `POST /api/admin/current-panels/charge-volume` for audited local Afrows quota top-ups from the current-panel migration workflow.
- Added the `quota_charge_events` ledger with optional idempotency, non-secret metadata, account quota deltas, selected-client quota change metadata, and explicit external-panel write status.
- Added Billing page controls to charge selected-customer GB locally with bilingual labels while keeping live external-panel quota writes disabled and explicit.

## 0.97.0 - 2026-05-29

- Added guarded `GET /api/admin/customer-accounts/:id/client-configs/export` for sanitized account-scoped Afrows client config export.
- Added Billing page controls to export selected-customer configs as read-only JSON and show exported counts with bilingual labels.
- Kept export secret-safe: no subscription credentials, secret-bearing config material, raw panel payloads, paid numbers, client tokens, or external-panel API calls.

## 0.96.0 - 2026-05-29

- Added guarded `POST /api/admin/current-panels/sync-usage` to reconcile later current-panel exports against existing imported client configs.
- Recorded only positive panel-counter deltas as idempotent `panel_sync` usage events, skipping missing, ambiguous, cross-account, duplicate, or non-advancing candidates.
- Added Billing page controls to sync current-panel usage, show synced/skipped counts, and keep the controlled flow bilingual, raw-payload-free, and external-panel-call-free.

## 0.95.0 - 2026-05-29

- Added guarded `POST /api/admin/current-panels/import-configs` to import sanitized, non-duplicate current-panel candidates into Afrows client configs.
- Recorded panel-reported used bytes as idempotent `panel_sync` baseline usage events so imported account/client counters stay ledger-backed.
- Added Billing page controls to select a customer, import previewed configs, show import results, and keep the flow bilingual and raw-payload-free.

## 0.94.0 - 2026-05-29

- Added guarded `POST /api/admin/current-panels/import-preview` for read-only Marzban, X-UI, Sanayi, and generic current-panel export previews.
- Added the Billing page Current Panel Import panel with bilingual labels, JSON preview workflow, normalized candidate status/quota/usage rows, warnings, and rejected-row counts.
- Kept panel migration adapter-scoped and privacy-safe: no raw payload storage, no external panel calls, no user/config writes, and no subscription URL/token exposure.

## 0.93.0 - 2026-05-29

- Added guarded `GET /api/admin/route-canary/status` for read-only route canary rollout visibility from the existing route decision preview engine.
- Added the Routes page Route Canary Rollout panel with bilingual labels, current/recommended candidate context, guard status, rollout thresholds, orchestration next action, and session-safety state.
- Kept canary rollout advisory and assignment-only while the data-plane adapter is disabled or missing, with no hidden OS route mutation or active-session movement.

## 0.92.0 - 2026-05-29

- Added guarded `GET /api/admin/incidents/timeline` for compact incident events from alert open/resolve rows and route decision/assignment records.
- Added the Alerts page Incident Timeline panel with bilingual labels, loading/empty states, and route-decision context.
- Kept the timeline read-only and privacy-safe: no secrets, user destinations, traffic contents, client IP history, or hidden route mutation.

## 0.91.0 - 2026-05-29

- Added guarded `GET /api/admin/route-health/history` for compact hourly route score, latency, jitter, loss, outbound, operator, protocol, and profile history.
- Added the Routes page Route Health History panel with bilingual labels, localized formatting, and synthetic-probe-only metadata.
- Kept route health history read-only and privacy-safe: no user destinations, traffic contents, client IP history, secrets, or data-plane route changes.

## 0.90.0 - 2026-05-29

- Added a shared fine-grained admin permission catalog and permission-aware backend guard metadata.
- Added guarded `GET /api/admin/permissions` for the current role, effective permissions, and role permission matrix.
- Added a bilingual Role Permissions matrix to the Users page and documented the production RBAC policy.

## 0.89.0 - 2026-05-29

- Added PostgreSQL least-privilege role templates for no-login ownership, migration-only DDL, and runtime app access.
- Updated the migration runner and local PostgreSQL setup to support `DATABASE_MIGRATION_URL` while keeping `DATABASE_URL` for the runtime app role.
- Updated Ubuntu/local deployment docs and verification SQL for the separate owner, migrator, and app role workflow.

## 0.88.0 - 2026-05-29

- Added guarded per-server agent token rotation with audit logging and one-time plaintext token issuance.
- Rotation revokes existing active agent tokens for the server and stores only the SHA-256 hash of the replacement token.
- Added an active-token lookup index and updated security/deployment docs for the rotation workflow.

## 0.87.0 - 2026-05-29

- Added superadmin Telegram bot setup in Settings with encrypted write-only BotFather token and webhook-secret storage.
- Added guarded Telegram settings APIs, API reachability testing through the shared outbound HTTP client, and runtime use of database settings with environment fallback.
- Documented Telegram bot setup/rotation and recorded native client per-app VPN split tunneling as a future client requirement.

## 0.86.0 - 2026-05-29

- Added encrypted per-client subscription credential storage with guarded admin list/store/revoke APIs and metadata-only responses.
- Enabled `/api/client/subscription` to render authenticated client-owned WireGuard, VLESS, L2TP, and IKEv2 configs when explicit public endpoint metadata and active encrypted credentials exist.
- Added private-config copy readiness in the VPN client app while keeping raw outbound config JSON, server/admin secrets, and other clients' credentials out of client responses.
- Recorded the future superadmin Telegram bot setup wizard for BotFather token entry, encrypted token storage, allowed chat/admin IDs, webhook secret, and Telegram API connection tests.

## 0.85.0 - 2026-05-29

- Added protocol-specific subscription config readiness descriptors for WireGuard, VLESS, L2TP, and IKEv2 under `GET /api/client/subscription`.
- Surfaced config readiness in the VPN client app with bilingual labels for missing public endpoint material and required client secret material.
- Kept connectable secret-bearing config generation blocked until an encrypted per-client renderer exists.

## 0.84.0 - 2026-05-29

- Added outbound usage multipliers so expensive routes can charge quota at `2x`, `10x`, or higher while preserving raw and charged bytes in usage events.
- Added client subscription refresh metadata through `GET /api/client/subscription` for safe public endpoint updates after VPS address changes.
- Surfaced route charge multipliers and subscription server availability in the VPN client app without exposing secret-bearing config links.

## 0.83.0 - 2026-05-29

- Added guarded read-only backup status monitoring through `GET /api/admin/backups/status`.
- Added the dashboard Backups page and NOC backup badge for encrypted, fresh, restore-tested backup readiness.
- Added environment/status-file configuration for external backup jobs without exposing backup file paths or enabling restore execution.

## 0.82.0 - 2026-05-29

- Added guarded `GET /api/admin/audit-logs` for compact recent audit event review by admin, supervisor, and auditor roles.
- Added the dashboard Audit Logs page with filters, summary metrics, English/arabic labels, and browser coverage.
- Redacted secret-like audit metadata keys before returning audit rows to the dashboard while keeping stored audit rows append-only.

## 0.81.1 - 2026-05-29

- Added repository-scoped security and privacy threat models for Afrows's backend, dashboard, client app, agent, provider integrations, and route/data-plane boundaries.
- Documented privacy invariants around no traffic-content storage, no user destination history, write-only paid-number handling, and client/admin API separation.
- Linked the threat models from the security policy and repository structure docs for future implementation review.

## 0.81.0 - 2026-05-29

- Added a backend API rate-limit guard for sensitive public endpoints with bounded in-memory counters.
- Applied default rate limits to admin login, PayPal webhook, and Telegram webhook routes.
- Added deployment settings for enabling/disabling API rate limiting, proxy-header trust, and maximum counter keys.

## 0.80.0 - 2026-05-29

- Added a disabled-by-default Telegram user-command webhook for `/start`, `/help`, `/status`, and `/quota`.
- Added secret-header verification and safe linked-account lookup by Telegram id or username before sending quota/status replies.
- Reused the shared outbound HTTP client for Telegram bot messages so restricted servers can keep using the configured control-plane proxy.

## 0.79.0 - 2026-05-28

- Added a guarded customer limit manager to the dashboard Usage/Billing page for creating and updating customer accounts.
- Added admin controls for shared account GB quota, per-client GB caps, quota scope, account status, display name, Telegram username, and notes.
- Added dashboard API helpers, bilingual labels, and browser coverage for the customer account creation flow while keeping paid-number handling out of the dashboard workflow.

## 0.78.0 - 2026-05-28

- Added a dashboard Usage/Billing page for guarded admin billing catalog, customer quota, payment order, and allocation visibility.
- Added admin UI controls for non-secret rewarded-ad reward size, enabled state, daily cap, provider key, and verification mode.
- Added browser coverage for the billing page and bilingual dashboard labels for the new seller/admin billing surface.

## 0.77.0 - 2026-05-28

- Added guarded admin rewarded-ad settings APIs for reading and updating reward amount, daily cap, enabled state, provider key, and verification mode.
- Added shared admin rewarded-ad settings contracts with bounded backend validation and audit logging.
- Documented rewarded-ad settings as non-secret policy while keeping verified ad-network callbacks as future hardening.

## 0.76.0 - 2026-05-28

- Added rewarded-ad settings and `rewarded_ad_grants` as a daily-capped, idempotent quota-credit ledger.
- Added client-scoped rewarded-ad status and claim APIs that credit account quota and per-client quota when per-client caps apply.
- Added a mobile client rewarded-data card with English/arabic labels for the 100 MB reward and 20-ads-per-day cap.

## 0.75.0 - 2026-05-28

- Added `payment_order_allocations` as the idempotent ledger that consumes each paid payment order at most once.
- Added a guarded admin allocation API that credits purchased package volume to customer account quota and returns duplicate-safe repeat responses.
- Exposed payment-order allocation status, allocation timestamp, allocated volume, and delay seconds so paid-but-unallocated orders can be monitored.

## 0.74.0 - 2026-05-28

- Added a PayPal provider adapter for hosted checkout creation, approved-order capture, and verified webhooks.
- Added guarded admin PayPal checkout/capture APIs plus a public webhook endpoint that verifies PayPal signature headers before payment state changes.
- Kept PayPal credentials in `AFROWS_PAYPAL_*` deployment settings and routed PayPal API calls through the shared outbound HTTP client.

## 0.73.0 - 2026-05-28

- Added `client_usage_events` as an idempotent usage ledger for client volume accounting.
- Added guarded admin APIs to record and list client usage events without double-counting duplicate source keys.
- Updated account/client used-byte counters atomically so remaining-volume reads stay cheap for the client app and admin APIs.

## 0.72.0 - 2026-05-28

- Added the separate `@afrows/client` mobile-first VPN client app on local port `4100`.
- Added client token login, remaining-volume display, route mode controls, country/server selection, and score profile selection.
- Kept client app labels bilingual and separate from the admin dashboard UX.

## 0.71.0 - 2026-05-28

- Added client-scoped mobile API auth with admin-issued one-time access tokens stored only as hashes.
- Added `/api/client/me`, `/api/client/route-preference`, and `/api/client/route-options` for the authenticated VPN client only.
- Kept admin/seller and VPN-client UX separate while allowing safe client-owned route preference updates.

## 0.70.0 - 2026-05-28

- Applied per-client route preferences inside the read-only route decision preview for preferred exit-country and exact outbound/server contexts.
- Added candidate country/region metadata plus preference availability, match, mismatch, and reason-code details to route decision API contracts.
- Surfaced client route preference context in the Settings decision preview without inspecting client traffic or changing data-plane routes.

## 0.69.0 - 2026-05-28

- Added `client_route_preferences` for per-client automatic, country-preferred, or explicit outbound/server routing preferences.
- Added guarded admin APIs to read and update a client config route preference, with audit logging and per-client route assignment keys.
- Documented the separated seller/admin and VPN-client UX boundary, including coarse country-only detection without client IP history.

## 0.68.0 - 2026-05-28

- Added payment orders with package/price/volume snapshots and pending, paid, failed, and refunded lifecycle states.
- Added guarded admin APIs to list, create, inspect, and update payment order status with audit logging and idempotency/provider-order uniqueness.
- Kept payment-order metadata non-secret and separated paid-order tracking from future quota allocation.

## 0.67.0 - 2026-05-28

- Added billing settings, volume packages, and guarded admin APIs for package/pricing management.
- Added an extensible payment-method catalog with PayPal as a first-class provider plus manual/card/crypto/bank/local gateway support.
- Added shared billing/payment contracts and documented that payment provider secrets must stay out of public payment config.

## 0.66.0 - 2026-05-28

- Added the customer-account and client-config PostgreSQL foundation for Phase 2 billing.
- Added guarded admin APIs to manage customer accounts, multi-client configs, shared GB quota, and optional per-client caps.
- Added write-only paid-number HMAC storage with deployment guidance for `AFROWS_IDENTITY_HASH_KEY`.

## 0.65.0 - 2026-05-28

- Added a generated-command policy gate to protocol server apply plans and audit snapshots.
- Surfaced command allowlist and timeout readiness in the Settings protocol apply UI.
- Recorded the billing design requirement that one customer account may own multiple client configs/devices with shared GB quota and optional per-client caps.

## 0.64.0 - 2026-05-28

- Added protocol server apply config-material readiness to plans, preflight gates, and stored audit snapshots.
- Surfaced config completeness separately from secret and credential readiness in the Settings apply UI.
- Kept the production protocol executor blocked until config material, decrypt gates, server access, credentials, and audited adapter readiness all pass.

## 0.63.2 - 2026-05-28

- Added a disabled-by-default protocol-secret decrypt readiness gate for protocol server apply planning.
- Required an implemented/audited adapter before protocol-secret or server-credential decrypt readiness can pass.
- Surfaced protocol secret reference and decrypt readiness separately in the Settings apply plan and audit snapshot, and documented the new safety flag.

## 0.63.1 - 2026-05-28

- Added a disabled-by-default credential-decrypt readiness gate for protocol server apply planning.
- Documented protocol apply live executor and credential-decrypt flags in env samples, deployment notes, and security policy.
- Kept live server mutation blocked until the audited production protocol apply executor exists.

## 0.63.0 - 2026-05-28

- Added Alerts page status, severity, and source filters while keeping dashboard/sidebar open-alert counts unfiltered.
- Added resolved alert history loading from the guarded admin alerts API.
- Added Playwright coverage for open/resolved alert filtering and updated sidebar page tracking.

## 0.62.5 - 2026-05-28

- Added signed-in dense dashboard visual capture tests for mobile, tablet, desktop, and second-LCD viewports.
- Mocked admin and metrics APIs in Playwright so visual captures exercise the real dashboard layout instead of the login screen.
- Kept horizontal-overflow checks active for the captured dense layouts and documented the test coverage.

## 0.62.4 - 2026-05-28

- Added a dashboard contrast check for warning and critical alert states in dark sidebar and light status-badge contexts.
- Wired the contrast check into root scripts and CI so future color changes keep AA text contrast for alert indicators.
- Marked the warning/critical contrast UI audit item complete.

## 0.62.3 - 2026-05-28

- Added hover title and accessible label coverage for dense dashboard monitoring metrics, badges, detail rows, chart range controls, and table cells.
- Reused existing localized dashboard labels and formatted values so tooltip text stays multilingual.
- Marked the dense monitoring tooltip UI audit item complete.

## 0.62.2 - 2026-05-28

- Compacted the dashboard system resource strip for mobile and tablet layouts.
- Added earlier responsive columns, tighter resource cards, truncation, and hover titles for dense metric values.
- Changed the storage volume strip to an internal one-row scroller on small screens to reduce dashboard vertical pressure.

## 0.62.1 - 2026-05-28

- Added a shared dashboard panel-state surface for empty, loading, stale, fallback, and error states.
- Wired localized state messaging through dashboard, server, route, alert, user, and settings-adjacent panels so stale or sample data is clearly labeled.
- Replaced one-off empty/error messages with typed English/arabic copy from the dashboard multilingual layer.

## 0.62.0 - 2026-05-28

- Completed protocol-aware agent route-probe coverage for configured TCP, UDP, QUIC-labeled UDP, DNS, and derived WireGuard health signals.
- Added protocol-specific degraded/critical probe thresholds so latency, jitter, and loss affect route scoring more accurately by traffic profile.
- Added privacy-safe WireGuard route-probe rows from interface status, active peers, and handshake freshness without exposing raw keys or user destinations.

## 0.61.2 - 2026-05-28

- Added optional Docker Compose deployment samples for private PostgreSQL, private backend, and a static dashboard/Nginx web edge.
- Added Docker build files, a container Nginx proxy config, a local Compose env template, and `.dockerignore` rules for reproducible builds without local secrets.
- Kept Docker secondary to the native Ubuntu path, with backend and database ports private and the sample web port bound to localhost by default.

## 0.61.1 - 2026-05-28

- Expanded native Ubuntu deployment notes for systemd, Nginx, local/private PostgreSQL, firewall posture, update flow, and rollback.
- Added production-oriented backend and optional agent environment samples without real secrets.
- Hardened the Nginx and systemd samples while keeping backend, database, and local control-plane egress ports private.

## 0.61.0 - 2026-05-28

- Added GitHub Actions CI for version consistency, repository-file secret scanning, workspace typecheck/build, dashboard Playwright smoke tests, and dependency audit.
- Added a local `npm run secrets:check` script for high-confidence token/private-key and sensitive filename checks without relying on a third-party CI action.
- Updated Playwright to use installed Edge locally and Chromium in CI after the workflow installs the browser.

## 0.60.0 - 2026-05-28

- Added a selected Tunnel Detail surface on the Routes page with guarded tunnel detail loading.
- Surfaced tunnel server, interface/operator, route group, lockability, endpoint, health score, and route-quality context with English/arabic labels.
- Kept tunnel detail read-only and non-mutating, with no service reload, OS route mutation, credential decrypt, or traffic switching.

## 0.59.0 - 2026-05-28

- Added an API-bound Server Detail surface that loads guarded server detail when a node is selected.
- Bound the detail view to server-scoped interface and tunnel inventory alongside access readiness, monitoring telemetry, and audit context.
- Kept the server detail workflow non-mutating: no credential decrypt, SSH connection, command execution, service reload, or OS route change.

## 0.58.0 - 2026-05-28

- Added Routes page controls for the default route assignment: auto-route, route lock, current/locked managed outbound, hysteresis, and cooldown.
- Bound the Routes page policy panel to guarded route-assignment APIs with admin-only writes and read-role visibility.
- Kept route policy changes control-plane-only, with no server OS route mutation, tunnel service reload, or live user traffic switching.

## 0.57.0 - 2026-05-28

- Added PostgreSQL and Drizzle inventory tables for managed server interfaces and tunnels.
- Added guarded admin CRUD APIs for server interfaces and tunnels with audit logging and server/interface ownership checks.
- Bound the dashboard tunnel panel to guarded `/api/admin/tunnels` rows with localized empty states while keeping sample data as an API-unavailable fallback.

## 0.56.0 - 2026-05-27

- Added guarded write-only server credential storage that encrypts submitted credentials, stores only metadata in API responses, links the active credential to the server access profile, and revokes the previously linked active credential.
- Added Servers page Access-tab forms for access-profile metadata and encrypted credential replacement with English and arabic labels.
- Preserved existing credential links when access profiles are updated without a credential field, while keeping credential decrypt, SSH execution, service reloads, OS route changes, and outbound enablement blocked.

## 0.55.0 - 2026-05-27

- Added protocol server apply adapter metadata to plans and stored snapshots, including supported protocols, dry-run support, command-runner mode, and data-plane readiness.
- Added a server-access credential boundary that verifies installed access profiles and active `server_credentials` records without decrypting credentials or executing commands.
- Surfaced the protocol apply adapter, dry-run-only runner, and credential boundary in Settings with English and arabic labels while keeping live server mutation blocked.

## 0.54.0 - 2026-05-27

- Added a superadmin-only live protocol apply request endpoint that records blocked audit events without executing SSH, shell commands, service reloads, OS route changes, secret decrypts, or outbound enablement.
- Extended protocol apply contracts and snapshots with `live` request mode plus blocked reason codes so stored event detail can explain why live mutation did not run.
- Surfaced a Settings live-apply request action and mode labels in English and arabic while keeping the production server-side apply engine disabled.

## 0.53.0 - 2026-05-27

- Added explicit protocol server apply preflight gates for feature flag, audited adapter, dry-run safety, provisioned outbound, outbound health, default disabled/maintenance posture, secret reference, server access, rollback, audit, and health verification.
- Persisted the preflight summary in protocol apply dry-run snapshots and audit payloads so stored event detail can explain why live server mutation is blocked or ready.
- Surfaced the preflight gate summary in Settings protocol apply plans and stored snapshot inspection with English and arabic labels while keeping live server mutation disabled until every data-plane gate passes.

## 0.52.0 - 2026-05-27

- Added read-role admin APIs for listing compact protocol server apply dry-run events and fetching stored snapshot detail on demand.
- Surfaced a Settings protocol apply audit panel with recent event cards, per-setup last-event linkage, and secret-safe snapshot inspection in English and arabic.
- Kept recent event payloads lightweight while preserving full dry-run command/config snapshots only in detail responses, with no SSH, shell, secret decrypt, service reload, OS route, or outbound enablement.

## 0.51.0 - 2026-05-27

- Added `protocol_apply_events` storage and a guarded admin API for recording secret-safe protocol server apply dry-run snapshots.
- Persisted protocol apply plan status, blocker reason codes, command/config counts, target server, and audit metadata without executing SSH, shell, or data-plane mutations.
- Surfaced a Settings action to record provisioned protocol apply dry-runs for audit in English and arabic while keeping the production server-side apply engine disabled.

## 0.50.0 - 2026-05-27

- Added target-server selection to Settings protocol drafts so WireGuard, VLESS, L2TP, and IKEv2 provisioning can bind generated managed outbounds to a real managed server.
- Added PostgreSQL/API support for `protocol_setups.target_server_id` and surfaced target labels plus server-access readiness in protocol setup responses.
- Updated protocol server apply plans to distinguish missing target servers from missing access profiles while still keeping all server OS/service mutation disabled until the audited adapter exists.

## 0.49.0 - 2026-05-27

- Added secret-safe protocol server apply plan summaries for saved WireGuard, VLESS, L2TP, and IKEv2 setup drafts, including readiness status, future command previews, config-change counts, and blocker reason codes.
- Returned protocol apply readiness from Settings provisioning responses while keeping server OS/service mutation disabled until a real audited adapter and server access target exist.
- Surfaced the protocol apply plan in Settings with English/arabic labels so admins can see planning, dry-run, blocked, and apply-ready state without exposing secrets.

## 0.48.0 - 2026-05-27

- Added a session-safe switch orchestration summary to route decision previews, combining route locks, cooldown, preflight, rollout, canary guard, sticky sessions, and rollback state into one next-action model.
- Persisted orchestration context in route decision event detail for audit.
- Surfaced the switch orchestrator in Settings with English/arabic labels so admins can see whether the safe next step is assignment-only, hold, canary, expand, rollback, or manual review.

## 0.47.0 - 2026-05-27

- Added advisory switch-rollout health evaluation to route decision previews, comparing canary candidates against packet-loss, jitter, latency, and score guards.
- Persisted rollout evaluation context in route decision event detail for audit.
- Surfaced the canary guard in Settings with English/arabic labels while keeping route movement planning-only until an audited adapter exists.

## 0.46.0 - 2026-05-27

- Added advisory switch-rollout/canary plans to route decision previews, including new-session canary percentages, route-consistency holds, rollback thresholds, and rollout steps.
- Persisted rollout context in route decision event detail for audit.
- Surfaced the rollout plan in Settings with English/arabic labels while keeping all data-plane movement planning-only until an audited adapter exists.

## 0.45.0 - 2026-05-27

- Added switch-preflight readiness summaries to route decision previews, covering feature flag, adapter, dry-run, guard, session-safety, rollback, cooldown, audit, and health-verification gates.
- Persisted switch-preflight context in route decision event detail so admins can audit why data-plane switching is still planning-only or blocked.
- Surfaced the preflight checklist in Settings with English/arabic labels while keeping live server OS/data-plane mutation disabled.

## 0.44.0 - 2026-05-26

- Added switch-execution summaries for assignment-only route apply events, including sticky-session, drain, cooldown, and future data-plane step state.
- Persisted switch-execution context in route decision event detail so admins can audit what was armed after an apply action.
- Surfaced the switch-execution result in Settings with English/arabic labels while keeping server OS/data-plane mutation disabled.

## 0.43.0 - 2026-05-26

- Added transparent switch-engine planning summaries to route decision previews with guard, session-pin, new-session route, drain, active switch, verify, and rollback phases.
- Surfaced switch-engine planning in Settings with English/arabic labels for status, mode, session impact, step readiness, and reason codes.
- Kept data-plane steps planning-only while the WireGuard apply adapter remains disabled or missing.

## 0.42.0 - 2026-05-26

- Added gaming-safe session-safety summaries to route decision previews, distinguishing safe switches, sticky holds, new-session-only drains, and emergency switches.
- Surfaced session-safety guidance in Settings with sticky TTL, drain wait, new-session-only, emergency, and disconnect-risk labels in English/arabic.
- Wired session-safety drain estimates into apply plans while keeping all real data-plane movement disabled.

## 0.41.0 - 2026-05-26

- Added advisory smart-load-balancing summaries to route decision previews with primary, secondary, standby, weight, adjusted-score, and risk guidance.
- Weighted managed route candidates by selected profile, health, packet loss, jitter, latency, throughput/load, loaded-latency, and high-security/route-consistency constraints.
- Surfaced smart-load-balancing guidance in Settings with English/arabic labels while keeping data-plane routing disabled.

## 0.40.0 - 2026-05-26

- Added explicit health-based switch reasons to route decision previews when the current managed route is unhealthy and a healthy managed candidate exists.
- Allowed assignment-only apply and apply-plan guards to bypass score-delta hysteresis for health-based switches while still respecting route lock, manual mode, cooldown, and managed-candidate gates.
- Surfaced current-route-unhealthy and health-based-switch reasons in Settings with English/arabic labels.

## 0.39.0 - 2026-05-26

- Added advisory smart-route profile recommendations to route decision previews.
- Compared usable managed candidates across balanced, stability, throughput, gaming, TCP, UDP, QUIC, DNS, and WireGuard profile scores.
- Surfaced the best candidate, profile score, and score delta from the selected profile in the Settings decision preview.
- Kept profile guidance privacy-safe and advisory-only; it uses synthetic route scores and does not inspect user traffic.

## 0.38.0 - 2026-05-26

- Added optional loaded-latency fields to route-probe contracts and backend ingest validation.
- Added backend bufferbloat assessment for route candidates, including loaded-latency delta, severity, SQM/AQM guidance, and avoid-under-load recommendations.
- Penalized health and route scores when loaded latency rises, with stronger impact for stability and gaming profiles.
- Surfaced loaded-latency guidance in Settings route candidate and decision review panels.

## 0.37.0 - 2026-05-26

- Added guarded route decision event detail reads at `/api/admin/route-decisions/events/:id` for read-role admins.
- Surfaced an on-demand Settings inspector for stored decision context and normalized dry-run snapshots.
- Kept the recent decision-events list compact while exposing secret-safe command/config snapshot details only when inspected.

## 0.36.0 - 2026-05-26

- Persisted normalized dry-run apply snapshots in `route_decision_events.decision_context` for both advisory preview records and assignment-only apply events.
- Included adapter state, command/config counts, command/config previews, and aggregate secret-safety status in the stored dry-run snapshot.
- Added dry-run command/config counts to route decision audit payloads.

## 0.35.0 - 2026-05-26

- Added dry-run-only WireGuard apply command previews to the route decision apply adapter metadata.
- Added secret-safe config-change previews for the future policy-routing adapter without exposing tunnel secrets or decrypted key material.
- Surfaced dry-run commands and config-change targets in the Settings apply plan while keeping all OS/data-plane execution disabled.

## 0.34.0 - 2026-05-26

- Added route apply adapter readiness metadata to decision preview apply plans for the future WireGuard policy-routing adapter.
- Added disabled-by-default `AFROWS_ROUTE_DATA_PLANE_APPLY_ENABLED=false` configuration and surfaced the feature-flag state in Settings.
- Kept the adapter implementation marked missing and `dataPlaneReady = false` until a real audited server-side apply adapter exists.

## 0.33.0 - 2026-05-26

- Added a structured route apply plan to decision preview responses, including guard, assignment, drain, switch, verify, and rollback steps.
- Surfaced the apply plan in Settings with English/arabic labels and explicit control-plane versus future data-plane step badges.
- Kept real data-plane switching disabled by marking preview plans `dataPlaneReady = false` until audited server apply adapters exist.

## 0.32.0 - 2026-05-26

- Added a guarded assignment-only route decision apply API at `/api/admin/route-decisions/apply-preview`.
- Enforced route lock, cooldown, managed-candidate, and `switchRecommended` preview checks before updating the saved current outbound.
- Added a Settings Decision Preview action to apply the recommended route to control-plane assignment state while explicitly keeping server/data-plane routing disabled with `dataPlaneApplied = false`.

## 0.31.0 - 2026-05-26

- Added candidate-review details to the advisory route decision preview, including route disposition, score delta from the current route, rejection/recommendation reasons, and compact score-penalty reasons.
- Surfaced candidate recommendation and rejection explanations in the Settings Decision Preview panel with English/arabic labels.
- Kept the feature advisory-only: preview recording can store non-secret candidate context, but `applied_at` remains empty and live route switching is still future audited work.

## 0.30.0 - 2026-05-26

- Added guarded route decision event APIs for listing recent decisions and recording the current preview as an advisory audit row.
- Stored preview action, score profile, current/recommended outbounds, score delta, cooldown/lock state, and reason codes in `route_decision_events` with `applied_at` left empty.
- Added Settings UI support for recording advisory decision events and reviewing recent decision history.

## 0.29.0 - 2026-05-26

- Added guarded admin route assignment read/update APIs for the default assignment.
- Persisted auto-route, route lock, current managed outbound, locked managed outbound, hysteresis, and cooldown policy without applying live route changes.
- Added Settings controls for route assignment policy and refreshed the read-only decision preview after saving.

## 0.28.0 - 2026-05-26

- Added the route decision foundation with `route_assignments` and `route_decision_events` schema for future audited routing.
- Added a read-only admin route decision preview API that compares current and recommended routes with route lock, cooldown, hysteresis, score profile, and reason-code checks.
- Surfaced the advisory decision preview in Settings with English/arabic labels, while keeping live route switching disabled until audited apply logic exists.

## 0.27.0 - 2026-05-26

- Added a first-class advisory `gaming` route score profile for latency-sensitive users who need stable latency, low jitter, very low packet loss, and route consistency more than raw throughput.
- Exposed the gaming profile in Settings with English/arabic labels and route-settings persistence.
- Included gaming scores in route-quality hourly/profile analytics so future recommendations can reason about latency-sensitive windows without inspecting user traffic.
- Kept the new profile recommendation-only; automatic route switching still waits for audited route locks, cooldown, hysteresis, and drain-safe apply behavior.

## 0.26.0 - 2026-05-26

- Added route-quality dimension migration `0008_route_quality_dimensions.sql` for outbound, operator, score-profile, day-of-week, and time-window analytics.
- Added optional non-secret route-probe metadata in the agent/backend contract for route group, outbound, operator, and score profile.
- Added read-only predictive route recommendations for upcoming historically degraded windows in the Settings Route Intelligence panel.
- Recorded latency-sensitive/gaming routing direction: prioritize low jitter/loss and route consistency over raw throughput, without GPU dependency for the MVP.

## 0.25.0 - 2026-05-26

- Added PostgreSQL migration `0007_route_quality_hourly.sql` for compact hourly route-quality summaries.
- Added a backend route-quality aggregation scheduler that compacts recent synthetic route probes by route group, server, protocol, hour, and day-of-week.
- Updated route-quality analytics to prefer hourly summary rows and fall back to raw metrics when summaries are unavailable.
- Documented route-quality aggregation environment controls for low-resource VPS deployments.

## 0.24.0 - 2026-05-26

- Added a guarded read-only route-quality analytics endpoint that groups historical synthetic route probes by server, protocol, and hour-of-day.
- Added shared route-quality analytics contracts and advisory best/degraded time-window recommendations for future smart routing.
- Surfaced the first Route Intelligence panel in Settings, using typed English/arabic labels and keeping route changes manual until the audited apply engine exists.

## 0.23.0 - 2026-05-26

- Added backend advisory route scoring for Settings WireGuard candidates across balanced, stability, throughput, TCP, UDP, QUIC, DNS, and WireGuard profiles.
- Kept the existing candidate `score` field strategy-aware while exposing optional per-profile scores and compact reason codes for future explainable route decisions.
- Allowed route settings to carry protocol-specific traffic profiles such as TCP, UDP, QUIC, DNS, and WireGuard without inspecting user traffic or applying route changes automatically.

## 0.22.0 - 2026-05-26

- Added an opt-in protocol-aware route-probe foundation to the Python agent for TCP connect, UDP response, QUIC-labeled UDP response, and DNS lookup targets.
- Added shared/backend `routeProbes` metric contracts, ingest validation, latest-metrics mapping, and health-score penalties for degraded protocol probe status.
- Surfaced configured protocol-probe health in the dashboard Server Monitoring tab with typed English/arabic labels.
- Documented the new route-probe environment variables and kept all probes disabled unless synthetic targets are explicitly configured.

## 0.21.0 - 2026-05-25

- Added opt-in Python agent ping/jitter/packet-loss probes driven by configured synthetic targets in `AFROWS_PING_TARGETS`.
- Kept route-quality probing privacy-safe: empty target configuration sends null route-quality metrics and never probes user destinations.
- Wired the probe values through the existing metrics ingest, health scoring, alert engine thresholds, and dashboard route-quality displays.

## 0.20.0 - 2026-05-25

- Merged live agent WireGuard telemetry into Settings route candidates alongside managed outbound health rows.
- Added backend scoring for agent-sourced WireGuard candidates based on tunnel state, active peers, handshake freshness, and server health.
- Extended Settings WireGuard health cards with candidate source, active peer count, latest handshake age, and tunnel throughput.
- Marked real per-tunnel WireGuard health checks for admin route selection complete while leaving ping/jitter/packet-loss and protocol-aware probes for the next step.

## 0.19.0 - 2026-05-25

- Added privacy-safe WireGuard interface and peer telemetry to the Python agent using `wg show all dump` when available.
- Added shared/backend `wireGuardInterfaces` contracts, ingest validation, latest-metrics/admin-server response mapping, and health-score penalties for down/degraded tunnel state.
- Surfaced WireGuard tunnel status, active peer counts, handshake freshness, and traffic rates in the dashboard Server Monitoring and Interfaces tabs.
- Documented that WireGuard telemetry reports peer fingerprints only and never sends raw private keys, preshared keys, or full public keys.

## 0.18.0 - 2026-05-25

- Added an initial superadmin protocol provisioning endpoint that converts saved Settings drafts into managed outbound rows.
- Linked protocol setup drafts to their provisioned outbound records while preserving encrypted `secretRef` references.
- Kept provisioned outbounds disabled and in maintenance mode by default so real server apply and health validation remain explicit later steps.
- Added a Settings UI action for provisioning saved protocol drafts and showing managed-outbound status.

## 0.17.0 - 2026-05-25

- Added an encrypted Settings secret-record store for write-only WireGuard/private-key material.
- Added a guarded superadmin Settings secret API that stores encrypted secret payloads and returns only `secretRef` metadata.
- Linked protocol setup draft creation to active matching `secretRef` values so raw private keys stay out of protocol config rows.
- Updated the dashboard Settings WireGuard flow to save private keys through the encrypted backend path, clear the field, and show encrypted-storage readiness.

## 0.16.0 - 2026-05-24

- Added PostgreSQL-backed Settings persistence tables for protocol setup drafts and route selection settings.
- Added guarded admin Settings APIs for reading setup state, saving automatic/manual route settings, and creating superadmin-only protocol drafts without storing raw secrets.
- Bound the dashboard Settings page to the guarded backend API while keeping sample WireGuard health data as a fallback when no real WireGuard outbounds exist.
- Added real WireGuard candidate shaping from `wireguard` outbounds and their latest outbound health samples.

## 0.15.0 - 2026-05-24

- Added a dashboard Settings page for guided WireGuard and system setup.
- Added write-only private-key handling in the Settings draft flow, clearing the secret from the form after validation and never echoing it in the preview.
- Added initial automatic/manual route controls, WireGuard health comparison, and smart load-balance strategy selection in Settings.
- Added a superadmin-only protocol draft factory for WireGuard, VLESS, L2TP, and IKEv2 setup planning.
- Added typed English/arabic Settings labels and sidebar navigation for the setup workflow.

## 0.14.0 - 2026-05-24

- Added a backend alert engine scheduler for stale servers, stale metrics, CPU/RAM/disk thresholds, route-quality thresholds, and unhealthy outbounds.
- Added configurable alert thresholds through environment variables while reusing the existing guarded alert API and alerts table.
- Recorded the guided, secret-safe WireGuard/system Settings page as the next important UI/UX setup workflow.

## 0.13.0 - 2026-05-24

- Added a lightweight backend outbound health-check scheduler for enabled, non-maintenance outbounds.
- Added synthetic HTTP and TCP outbound probes using non-secret `healthUrl` or `healthHost`/`healthPort` config targets.
- Persisted outbound health samples and updated outbound health status with fail and recovery threshold handling.

## 0.12.0 - 2026-05-24

- Added a shared backend outbound HTTP client for Telegram/API calls, including optional localhost HTTP proxy routing through `AFROWS_OUTBOUND_PROXY_URL`.
- Added disabled-by-default Telegram critical-alert delivery for open critical backend alerts when bot token and alert chat environment values are configured.
- Added best-effort audit rows for Telegram alert send/failure outcomes without committing or exposing Telegram secrets.

## 0.11.0 - 2026-05-24

- Bound the dashboard Servers page to guarded `/api/admin/servers` rows after admin login, including real latest metrics, access-profile state, alert counts, and outbound counts when available.
- Bound the dashboard Routes page and dashboard outbound panel to guarded `/api/admin/outbounds` and `/api/admin/route-failover-events` rows, with sample data used only as an API-unavailable fallback.
- Added localized empty states for real server, outbound, and route-failover API lists.

## 0.10.2 - 2026-05-24

- Fixed local dashboard login CORS by using `127.0.0.1` for the local API URL and allowing both `127.0.0.1:4000` and `localhost:4000` as development origins.
- Trimmed comma-separated backend CORS origins so local environment lists are more forgiving.
- Added an accessible show/hide password icon button to the dashboard admin login form.

## 0.10.1 - 2026-05-24

- Moved direct local development to dashboard port `4000` and backend port `7000`.
- Updated dashboard API defaults, CORS examples, local PostgreSQL `.env` generation, Playwright smoke-test wiring, and local development documentation for the new ports.
- Updated Ubuntu deployment samples so the backend internal port is `7000` and the dashboard dev/preview port is `4000`.
- Made the backend load the repository root `.env` as well as a workspace `.env` so root workspace dev commands pick up local database and login settings.

## 0.10.0 - 2026-05-24

- Added a guarded `/api/admin/alerts` read endpoint for open/resolved alert rows.
- Added shared alert response contracts and dashboard polling through the signed admin session.
- Bound the dashboard Alerts page, dashboard alert panel, summary critical count, and sidebar alert badge to real backend alert rows when available.
- Fixed the local PostgreSQL setup script so missing role/database checks handle empty `psql` scalar output correctly.

## 0.9.2 - 2026-05-24

- Added a Windows local PostgreSQL setup script that creates the `afrows` role/database and runs migrations.
- Documented why development should use PostgreSQL instead of SQLite for Afrows.
- Added a root `db:setup:local` script for repeatable local database setup.

## 0.9.1 - 2026-05-24

- Standardized direct local development ports to dashboard `3000` and backend `8000`.
- Made the dashboard Vite server use strict ports so duplicate frontends fail fast instead of drifting to `3001+`.
- Added Playwright browser smoke-test wiring and local development documentation for frontend/backend/agent API wiring.

## 0.9.0 - 2026-05-24

- Added protected server agent heartbeat ingestion at `POST /api/agents/heartbeat`.
- Updated heartbeats to refresh server `last_seen_at`, hostname/platform, and status without noisy audit rows.
- Updated the Python agent to send heartbeat metadata before each metrics push through the same token and outbound proxy path.

## 0.8.0 - 2026-05-24

- Added an admin-guarded agent registration endpoint at `POST /api/agents/register`.
- Agent registration now upserts the server inventory row and returns a one-time plaintext agent token while storing only its SHA-256 hash.
- Metrics ingest now accepts non-revoked database-issued agent tokens with `metrics:write` scope, while keeping `AFROWS_AGENT_TOKEN` as a legacy fallback.

## 0.7.0 - 2026-05-24

- Added the first Servers page edit workflow with selectable server cards and a dedicated edit panel.
- Added server edit tabs for overview, safe access/bootstrap, monitoring, interfaces, and audit state.
- Kept the access/bootstrap edit surface read-only and secret-safe until credential mutation/storage is implemented.

## 0.6.3 - 2026-05-24

- Documented protocol-aware smart routing responsibilities across agent, backend, and repository structure.
- Added privacy-safe TCP, UDP, QUIC/HTTP3, DNS, and WireGuard probe guidance for route health detection.
- Added smart-route scoring guidance for low-speed stability, high-speed throughput, and protocol-specific traffic profiles.

## 0.6.2 - 2026-05-24

- Restored the Users page title while keeping server resource details off management pages.
- Replaced the Add user modal with a separate inline create-user section above the Users table.
- Kept server card country/location metadata inline with the server name.

## 0.6.1 - 2026-05-24

- Limited the global dashboard server/resource strip to the main Dashboard view.
- Simplified the Users page to focus on the admin-user history table.
- Moved admin-user creation into an Add user modal and inserted successful creates directly into the table.

## 0.6.0 - 2026-05-23

- Added a `Users` sidebar page for superadmin-focused admin account management.
- Added guarded admin-user management APIs under `/api/admin/users` for listing, creating, disabling/enabling, deleting, and changing passwords for managed admin users.
- Preserved the bootstrap `superadmin` account as protected and immutable from normal user-management actions.
- Added `supervisor` as a managed admin-user role with read-oriented dashboard access.
- Added a local ignored admin-user store at `AFROWS_ADMIN_USERS_FILE` so managed admin accounts persist without committing secrets.

## 0.5.1 - 2026-05-23

- Prefilled the dashboard login username with `superadmin` so the visible bootstrap username is an actual submitted value rather than placeholder-only text.
- Added required browser validation and password autofocus to reduce failed local login attempts.

## 0.5.0 - 2026-05-23

- Replaced the human-facing admin token login with username/password admin login through `/api/auth/login`.
- Added signed admin session tokens for dashboard sessions while keeping the legacy admin bearer token as a fallback for direct API bootstrap use.
- Added a permanent `superadmin` role concept, optional configured admin login, MFA-ready session metadata, and server-side role handling that always lets superadmin pass admin guards.
- Updated the dashboard login form, English/arabic auth copy, environment example, and security policy for the superadmin/admin login model.

## 0.4.1 - 2026-05-23

- Switched arabic dashboard typography from arial to the local YekanBakh FaNum variable font.
- Updated DOM and ECharts arabic font-family wiring so canvas chart labels match the app typography.
- Updated multilingual UI documentation and project memory to point at the local YekanBakh asset path.

## 0.4.0 - 2026-05-23

- Added guarded `/api/admin` server management APIs for inventory, detail, create, update, and delete operations.
- Added guarded outbound management APIs for listing, detail, create, update, delete, priority moves, and route failover history reads.
- Added shared admin management response contracts and audit log writes for server and outbound mutations.
- Kept outbound management secret-safe by rejecting secret-like config keys and returning only `hasSecretRef` with redacted config values.

## 0.3.11 - 2026-05-23

- Compacted shared panel headers so metadata such as `3 nodes`, `3 links`, and `3 visible` renders inline with the title.
- Reduced panel padding, body gaps, and table row padding for denser network-operations monitoring sections.
- Kept server-row CPU/RAM/disk indicators on one desktop line to reduce wasted row height.

## 0.3.10 - 2026-05-23

- Repositioned the desktop sidebar collapse control as a professional icon-only handle on the sidebar/content divider.
- Mirrored the collapse handle placement and icon direction for arabic/RTL layouts.

## 0.3.9 - 2026-05-23

- Added a desktop sidebar collapse/expand control that turns the sidebar into an 80px icon rail.
- Persisted the sidebar width preference in local storage so monitoring displays reopen in the chosen layout.
- Added English and arabic accessible labels/tooltips for the sidebar collapse control.

## 0.3.8 - 2026-05-23

- Added a UI/UX audit checklist for the dense monitoring dashboard and remaining layout hardening work.
- Reworked dashboard server rows into compact icon-based CPU/RAM/disk/download/upload indicators with accessible labels and tooltips.
- Simplified the ECharts health timeline density by removing the visible slider, tightening chart spacing, and keeping inside zoom support.
- Verified the 1920x1080 second-LCD Dashboard view has zero main-content overflow and no measured text overflow in English or arabic.

## 0.3.7 - 2026-05-23

- Added sidebar alert severity state so the Alerts navigation item shows an amber warning badge or a red critical badge with localized counts.
- Improved Alerts navigation accessibility by including the current warning/critical count in the item label.

## 0.3.6 - 2026-05-23

- Strengthened arabic dashboard typography so the app subtree, controls, bold text, and ECharts use the local arial family.
- Added arabic-aware dashboard formatting for clock, percentages, throughput units, latency, packet loss, thresholds, counts, and chart labels.
- Localized known fallback monitoring sample labels in arabic mode, including server names, operators, outbounds, and CPU/RAM labels.

## 0.3.5 - 2026-05-23

- Fixed dashboard packet-loss translations so English uses `Packet loss` / `Loss` and arabic uses `افت بسته`.

## 0.3.4 - 2026-05-23

- Compacted the dashboard information density with smaller panels, cards, rows, charts, and resource strips.
- Reworked the dashboard grid so the second-LCD 1920x1080 monitoring view fits without main-content overflow.
- Added truncation and fixed row sizing to reduce arabic/English label wrapping in dense operational panels.

## 0.3.3 - 2026-05-23

- Changed the desktop dashboard shell so the sidebar remains fixed in place and only the main content pane scrolls.
- Verified English/LTR desktop and second-LCD layouts keep the sidebar flush left with no document-level scrolling.

## 0.3.2 - 2026-05-23

- Fixed the dashboard sidebar so navigation wraps instead of horizontally scrolling on mobile and remains sticky on desktop.
- Hardened dashboard responsive layouts across Dashboard, Servers, Routes, and Alerts pages for English and arabic.
- Added stable navigation data attributes for browser-level responsive checks.

## 0.3.1 - 2026-05-23

- Added local arial/Irelandian Sans font-face wiring for arabic dashboard mode without using a CDN.
- Added the dashboard font asset folder, copied the local `Irelandian Sans.ttf` asset into it, and documented license-safe font handling.

## 0.3.0 - 2026-05-23

- Added English/arabic dashboard translations with persisted language selection and page direction updates.
- Added a language icon toggle at the bottom of the sidebar beside the version display.
- Added multilingual UI policy documentation and extended version checks to cover local plugin manifests.

## 0.2.1 - 2026-05-23

- Split dashboard traffic monitoring into separate download and upload values in the resource strip, summary cards, capacity panel, and server rows.
- Removed the hardcoded single outbound throughput card from the dashboard.

## 0.2.0 - 2026-05-23

- Added Afrows versioning workflow with SemVer scripts, changelog policy, version consistency checks, and a local Codex plugin/skill.
- Added the dashboard sidebar version footer sourced from root `package.json`.
- Captured current MVP foundation state after monitoring storage, ECharts dashboard, system resources, sidebar pages, admin guard foundation, control-plane egress, and outbound-management planning.
