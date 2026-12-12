# PROPOSAL — music-discovery-designer — home IA, genres, cover art, suggestions (v0.139, round 1)

Independent round-1 proposal. Scope: D3 (information architecture), D2 (categories), generated cover-art
direction, the suggestion logic behind Up next and the wheel's pool, sparse and scale states, fa + en copy.
Not in scope here: the disc, transport, picker gestures, wheel choreography (other two designers).

Evidence base: the brief; `apps/web/src` at 0.138.0 (`App.tsx`, `pages/views.tsx`, `components/cards.tsx`,
`sidebar.tsx`, `top-bar.tsx`, `art.tsx`, `lib/tracks.ts`, `route.ts`, `search.ts`, `collection.tsx`,
`i18n/*`); both baseline screenshots; and the live manifest fetched 2026-12-12 (`generatedAt 2026-12-09`).

## 0. What the live library actually is (measured, not assumed)

| Fact | Value | Consequence |
|---|---|---|
| Tracks | 200 (parser cap) | 190 songs under 10 min, 10 long (11 to 59 min) |
| Categories | `foreign-selection` 145, `irani-party` 2, `persian-pop` 1, `chill` 1, untagged 51 | None of the 7 requested genre ids is published |
| Long mixes | 9 of the 10 are **untagged**; the 59-minute "DEEP HOUSE SET 44" is untagged too | The product's signature content has no category home today |
| `energy` | 1: 12, 2: 18, 3: 76, 4: 16, 5: 29, none: 49 | Half of all rated tracks are "3"; low resolution |
| `energy` quality | "The-Beatles-Let-It-Be" = 5, "Whitney Houston - I Will Always Love You" = 4 / 134 BPM, "Someone-Like-You-Adele" = 5 | The value is machine-estimated and often wrong. Usable as a soft tie-breaker, **not** as a label |
| Title "famous singer" | **33 tracks** carry exactly this title | A naive suggestion row can be five identical lines |
| Titles with no letters | "20", "19", "17", "1" | Cannot be fixed in the client |
| Duplicate songs | 24 groups, about 26 redundant copies ("Boombastic" + "Boombastic-Shaggy- (nicmusic)", "One Dance" twice, ...) | Roughly 140 distinct songs, not 200; duplicates double a song's wheel odds |
| Artist field | "famous singer" 33, "نیک موزیک - جناب موزیک" 23, empty 19 | The artist field mostly names a download site. **It must not drive suggestions** |
| Titles a source-suffix cleanup would change | 93 of 200 (110 with a two-entry site-tag list) | Cleanup is worth one pure function |
| Longest title | 62 characters | Every label slot needs a truncate rule |

These are source-data problems owned by the Borjino DJ library. The design below survives them; section 9
lists what should be fixed at the source.

---

## Position

The page becomes **one centred column that scrolls as a document**, with the hero player as its first and
largest element. I delete the permanent left sidebar, the right now-playing panel, the bottom transport bar
(as a permanent element), the phone tab bar, the full-screen player sheet, the "Browse by mood" row and the
200-row "All mixes" dump from home. Every function they carried moves to a named place (table in 1.5); none
is orphaned. Under the hero the order is: **Up next, Genres, DJ mixes, Yours (liked and recent), All tracks
link**. Search lives in the top bar on every route. A compact player (the existing mini-player / transport
bar) appears only when the hero is off screen.

Genres are one section, not two: live categories (manifest and built-in, merged by id) render as full
tiles; the built-in genres that have no tracks yet render after them as a smaller, non-interactive
"On the way" row that still shows their cover art. **The client never assigns a track to a genre.** No title
heuristic, no energy heuristic: I tested both against the live manifest and both mislabel (section 3.4).

Suggestions are a local, seeded, scored pick of up to 5: four "close" tracks and one labelled wildcard,
deduplicated by cleaned title, never disliked, never padded. The artist field is deliberately ignored.

## Why

1. **The owner's complaint is structural.** In `live-1440.png` the player is an 80px strip at the bottom and
   three panels compete above it; in `live-500.png` the first screen is four station tiles and the player is
   a 64px bar. "It doesn't have a player" is accurate. Deleting the shell is the fix, not restyling it.
2. **The library cannot fill a catalogue shell.** With 145 of 200 tracks in one category, every shelf
   (stations, mood, all mixes, latest) shows the same tracks. Fewer, honest sections read richer than six
   repetitive ones (principle 6).
3. **One scroll is the cheapest layout for a slow phone.** The current shell is a `100dvh` grid with nested
   scroll areas; a document scroll needs no inert panels, no sheet, no focus trap, and lets the hero own the
   first screen (principles 1, 5).
4. **Empty genres are the real launch state.** All seven requested genres are empty today. If they are seven
   full-size tiles the page says "closed" seven times before it says anything else.
5. **Wrong labels are worse than missing labels.** A track filed under "عاشقانه" by a keyword match that
   turns out to be "What Is Love - 7" Mix" (a dance track) teaches the listener not to trust the categories.

---

## Spec sketch

### 1. Page map

Shared rules: one column, `max-width: 1120px`, centred, page scrolls (`body`), no nested scroll areas.
Section order is identical at every width; only columns and sizes change. `h1` is the brand (sr-only),
the hero is a `region` named `player.playerRegion`, each section below has an `h2`.

#### 1.1 Desktop 1440 x 900

```
y=0    [ top bar 64px: brand | search field (max 480px, centred) | library | shortcuts | language ]
y=64   +------------------------------- HERO (height 520) ---------------------------------------+
       |                         disc 300px (centred)                                             |
       |                title (2 lines max) / artist line / station chip                          |
       |                         seek bar (max 640px)                                             |
       |          dislike   prev   PLAY   next   like        [ Random ]                           |
y=584  +-----------------------------------------------------------------------------------------+
y=608  Up next (h2)  ........................................................  "then: <station>"
y=648  [ card ][ card ][ card ][ card ][ card ]        5 across, 208 x 104 each
y=776  Genres (h2)
y=816  [ tile ][ tile ][ tile ][ tile ][ tile ][ tile ]   6 across, 172px square   <- fold at 900 cuts here
       On the way:  [s][s][s][s][s][s][s]                 7 small tiles, 112px, one row
       DJ mixes (h2)         [ card x up to 10, 5 across, 2 rows ]
       Yours (h2)            Liked (row)   Recently played (row)      (section hidden when both empty)
       [ All 200 tracks -> ]
```

Above the fold: the whole hero, the whole Up next row, the Genres heading and the top 84px of the live
tiles. The side margins (160px each) stay empty; the living backdrop shows there. That emptiness is
intended: the hero is the page.

#### 1.2 Tablet / small laptop 1024 x 768

```
y=0    top bar 64 (search field shrinks to 320px)
y=64   HERO height 440 (disc 240)
y=528  Up next (h2)
y=568  5 cards across, 176 x 96                       <- ends at 664
y=696  Genres (h2) + top 32px of tiles                <- fold at 768
       live tiles 5 across (176px) / On the way: 7 x 104px in one row
       DJ mixes 4 across / Yours / All tracks link
```

Below 900px wide the Up next cards become the phone list (1.3) because five cards no longer hold a
two-line title.

#### 1.3 Phone 390 x 844 (and the 360 x 640 floor)

```
y=0    top bar 48: brand mark | (flex) | search button 44 | library button 44 | language 44
y=48   HERO: disc 208 (360x640: 168) / title 2 lines / seek / transport row / like-dislike-random row
       hero height 500 at 390x844, 452 at 360x640  (hard ceiling: viewport height - 48 - 140)
y=548  Up next (h2, 40px)
y=588  suggestion row 64px  x up to 5   (vertical list, no carousel)
       Genres (h2): live tiles 2 across; "On the way" 4 across (about 82px), 2 rows
       DJ mixes: vertical list of rows (64px), first 5 + "Show 5 more"
       Yours: Liked (first 3 rows + link), Recently played (first 3 rows + link)
       [ All 200 tracks -> ]
       bottom padding 80px (room for the compact player)
```

Above the fold: at 390 x 844 the hero, the Up next heading and 4 suggestion rows; at 360 x 640 the hero,
the heading and 2 rows. **The fold rule I will defend in critique: at 360 x 640 the Up next heading plus at
least one full 64px row must be visible without scrolling.** That gives the hero a ceiling of 452px there.

Phone Up next is a vertical list, not a horizontal carousel: a carousel hides 3 of 5 choices, needs a
gesture, and is the classic RTL bug farm.

#### 1.4 Compact player (the transport never leaves)

- While the hero intersects the viewport: no compact player at all.
- When the hero is fully scrolled away, or on any route other than home: the existing `MiniPlayer` (64px,
  phones) or `TransportBar` (80px, 768px and up) is fixed to the bottom. One `IntersectionObserver` on the
  hero, no scroll listener.
- Activating its title/art area goes to `#/` and scrolls to the top (it replaces "open the full player").
- Sub-routes (`#/station/<id>`, `#/all`, `#/library`, `#/search`) render in the same column **without** the
  hero; the compact player is always present there. Depth is two: home, then a list. Back returns to the
  previous scroll position (browser default for hash navigation on a document scroll); playback is
  untouched because the engine lives above the route switch already.

#### 1.5 Fate of every element of the old shell

| Old element (file) | Decision | Where its function lives now |
|---|---|---|
| Left sidebar, nav Home / Search / Library (`sidebar.tsx`) | **Deleted** | Home: brand mark in the top bar. Search: top-bar field / button. Library: top-bar button, plus the "Yours" section |
| Sidebar "Quick access" list | **Deleted** | "Yours" section on home (liked, recent) |
| Phone tab bar (`TabBar`) | **Deleted** | Same three top-bar entries; frees 56px of every phone screen |
| Right now-playing panel + side sheet (`now-playing.tsx`) | **Deleted** | Cover, title, like, share: the hero. Queue: the Up next section ("then: station" line opens the existing `queue-list.tsx` inline as a disclosure) |
| Full player sheet (`player-sheet.tsx`) | **Deleted** | The hero is the full player |
| Bottom transport bar (`transport.tsx` `TransportBar`) | **Demoted** | Compact player only when the hero is off screen (1.4) |
| Mini player (`mini-player.tsx`) | **Kept, demoted** | Same rule, phones |
| Top bar search (`top-bar.tsx`) | **Kept** | Field at 768px and up; a 44px button on phones that goes to `#/search` and focuses the field. `/` shortcut unchanged |
| Language toggle, shortcuts button | **Kept** | Top bar (shortcuts button hidden under 768px, as today) |
| Playback settings (sleep, crossfade) | **Kept** | Hero overflow / compact bar `extra` slot (interaction designer decides the exact spot) |
| Continue listening card (`ContinueCard`) | **Merged** | The hero shows the resume track and "from 12:40" before first play; no separate card |
| Recently played shelf | **Kept, moved down** | "Yours" section |
| Stations shelf (`StationsShelf`) | **Merged** | Genres section (one grid for manifest and built-in) |
| "Browse by mood" row (`MoodBrowse`) | **Removed from home** | The existing `EnergyFilter` chips on `#/all` and now also on a station page; `#/all?energy=` keeps working |
| "All mixes" 200-row list on home (`MixesList`) | **Removed from home** | "DJ mixes" shelf (the 10 long ones) + an "All 200 tracks" link to `#/all` |
| `#/latest` | **Alias** | Resolves to `#/all` (already newest first); no nav entry |
| `#/track/<id>` share links | **Kept** | Cues the track into the hero; home renders normally underneath |
| Search landing (stations + all mixes when `q` is empty) | **Simplified** | Recent searches are not stored; empty query shows the genre tiles and the kind filter only |

Why "Browse by mood" goes: it is three more tiles built on the least reliable field in the manifest (see
section 0), it competes with Genres for the same job, and "High" would sit next to "Gym" saying nearly the
same thing. As a filter inside a list it is harmless and useful; as a front-door shelf it is catalogue
cosplay.

#### 1.6 Tap counts

| Journey | Taps |
|---|---|
| Cold open to music | 1 (hero play) |
| Home to a category playing | 1 (tile play button) |
| Home to a category page, then play a chosen track | 2 |
| Home to a 1-track category playing | 1 (the whole tile plays) |
| Anywhere to search | 1 |
| Sub-route back to the full player | 1 (compact player) |

### 2. Lists at real sizes

- **Kind split.** `long = durationSec >= 600`. `#/all` and any station page with both kinds get a
  three-way segmented control: All / Songs / Long mixes, with counts (`All 200 · Songs 190 · Long mixes 10`).
  Hidden when a list has only one kind.
- **A 145-track category page** (`#/station/foreign-selection`): header (art 128px, name, "145 tracks");
  primary action **Shuffle play**, secondary "Play in order"; kind control; the existing energy chips; an
  in-list filter field ("Search in Foreign Selection", reuses `normalise` / `matches` from `lib/search.ts`,
  no new code path). Rows render **30 at a time**: an `IntersectionObserver` sentinel appends the next 30,
  and a visible "Show 30 more" button does the same for keyboard and `static` users. No sort menu.
- **A category of 1 to 3 tracks** has no page worth visiting. Its tile is a `button` that calls
  `playStation(id)` and stays on home; the hero shows the result. Typing `#/station/chill` by hand still
  renders the normal page (header + 1 row), so share links never break.
- **Untagged tracks (51)** are reachable through the "All music" tile (first tile, 200), `#/all`, the DJ
  mixes shelf (9 of them are the long mixes) and search.
- **Home never paints more than 5 + 12 + 7 + 10 + 6 generated covers**, and everything below the Genres
  section is `content-visibility: auto` so off-screen sections cost nothing on first paint.

### 3. Genres (D2)

#### 3.1 Built-in catalogue

Catalogue order is the display order. The two dance genres are adjacent and share one construction.

| # | id | fa (tile name) | en | Hue (`oklch(0.57 0.13 H)`) | Motif (section 4) |
|---|---|---|---|---|---|
| 1 | `persian-dance` | شاد ایرانی | Persian dance | 340 | six-petal ring (6/8) |
| 2 | `foreign-dance` | شاد خارجی | International dance | 215 | four nested diamonds (4/4) |
| 3 | `love` | عاشقانه | Love songs | 15 | two lines becoming one |
| 4 | `hip-hop` | رپ و هیپ‌هاپ | Hip-Hop | 300 | 4 x 4 pad grid |
| 5 | `deep-house` | دیپ هاوس | Deep House | 255 | sinking half-disc with echo bars |
| 6 | `gym` | باشگاه | Gym | 140 | pulse line |
| 7 | `instrumental` | بی‌کلام | Instrumental | 175 | one vibrating string among four |

Naming notes (Persian first, checked at an 82px tile: the longest, "رپ و هیپ‌هاپ", is 12 characters and
fits on one line at 13px Vazirmatn bold; all others are shorter):
- "آهنگ شاد ایرانی / آهنگ شاد خارجی" is how Persian listeners actually name dance music; "رقص ایرانی"
  reads as folk dance. The pair "شاد ایرانی / شاد خارجی" sits side by side naturally.
- English "Foreign dance" reads oddly to a diaspora listener; I propose "International dance". Director's call.
- "رپ و هیپ‌هاپ": a Persian listener looking for this music looks for the word رپ.
- "باشگاه" over "ورزش": the colloquial term is "آهنگ باشگاهی".

#### 3.2 Merge rule

```
live   = [ All music (synthetic) ]
       + built-in genres with >= 1 track, in catalogue order
       + manifest-only categories with >= 1 track, in manifest `sort` order
soon   = built-in genres with 0 tracks, in catalogue order
```
- Match by id. When the manifest publishes a built-in id, the manifest's `name.fa` / `name.en`, `color`
  and `cover` win; the built-in motif is used only while `cover` is null; the built-in hue only while
  `color` is null.
- A manifest category with zero tracks stays hidden (today's `visibleStations` behaviour), unless its id is
  a built-in genre, in which case it is "soon" under the manifest's name.
- New pure module `lib/genres.ts`: `BUILT_IN_GENRES` (id, i18n key, hue, art component) and
  `mergeGenres(library): { live: Category[]; soon: BuiltInGenre[] }`. No change to `parseManifest`.

Today this yields: live = All music 200, Chill 1, ایرانی شاد 2, پاپ فارسی 1, Foreign Selection 145; soon = all seven.

**Overlap that needs the owner, not the client:** the manifest's `irani-party` ("ایرانی شاد") and the
requested `persian-dance` ("شاد ایرانی") are the same idea. Shown together, one live with 2 tracks and one
"soon", they look like a bug. The client must not alias ids. Recommendation: in the Borjino DJ library,
re-key `irani-party` to `persian-dance`; that genre is then live on day one. Same question, weaker, for
`foreign-selection` (it is classic rock and pop ballads, not dance: keep it as its own category).

#### 3.3 Layout by number of live built-in genres

| Live built-ins | Live grid | "On the way" row |
|---|---|---|
| 0 (today) | All music + 4 manifest = 5 tiles; one row at 1024 and up, 2 across on phones | 7 small tiles, heading "در راه / On the way", one caption line |
| 1 to 3 | 6 to 8 tiles; built-ins come right after All music | 4 to 6 small tiles |
| 4 to 6 | 9 to 11 tiles; phones show the first 6 and an inline "Show all" (no route) | 1 to 3 small tiles, caption dropped |
| 7 | 12 tiles (6 x 2 at 1440, 5 + 5 + 2 at 1024, 2 x 6 on phones behind "Show all") | Row and heading not rendered |

**Live tile:** square, generated cover, name bottom-start (2 lines max, `overflow-wrap: anywhere`), count
under it ("۱۴۵ قطعه"), a 44px play button (existing `StationCard` pattern). Four or more tracks: the tile
body is a link to the station page and the play button plays. One to three tracks: the whole tile is one
button that plays.

**Soon tile:** 112px (desktop), 104px (1024), about 82px (phone, 4 across). Same cover art, drawn at 55%
opacity over `--card` (opacity only, no filter), name under the art in `--muted-foreground`, no count, no
play button, no hover state, `cursor: default`, not focusable. Markup: `<ul aria-label="On the way">` of
`<li>` whose accessible text is "{name}, coming soon" (the art is `aria-hidden`). One caption above the
row: "داریم این ژانرها را پر می‌کنیم." The owner sees all seven covers; the listener sees a footnote, not
seven closed doors. It is the last thing in the Genres section and never above a live tile.

A hand-typed `#/station/gym` while empty renders the existing empty-station notice with the "coming soon"
copy and a "Play All music" button.

#### 3.4 May a title or energy heuristic fill the empty genres? No. It would mislabel.

I ran the obvious heuristics against the live manifest:

| Heuristic | Hits | What it would actually file |
|---|---|---|
| `love` = title contains love / heart / ashegh | 14 | "What Is Love - 7" Mix" (Haddaway, a dance track), "Shape Of My Heart" twice (not a love song), "Youre My Heart Youre My Soul", "My Love" by Blackmill (melodic dubstep) |
| `gym` = energy >= 4 and bpm >= 120 | 45 | "Whitney Houston - I Will Always Love You", "The-Beatles-Let-It-Be", "Bella ciao", "Someone-Like-You-Adele" |
| `deep-house` = title contains "house" | 1 | Only the 59-minute set; fine by luck, and it is one track |
| `hip-hop` = title contains rap / hip hop | 0 | Nothing, although the library has Drake and Tataloo |
| `instrumental` | no signal | Nothing in the manifest says whether a track has vocals |
| `persian-dance` / `foreign-dance` | no signal | Language is not in the manifest; Persian tracks are transliterated Latin |

So a heuristic would give four empty genres, one genre of one, and two genres where a third to a half of
the tracks are wrong, and the wrong ones are the famous ones a listener notices. That is worse than seven
honest "soon" tiles. Position: **no client-side inference of any kind**; the UI reflects tagging done in
the Borjino DJ library. If the owner wants the genres live for launch, the honest route is an hour of
tagging there (section 9), not a guess in the bundle.

The one place `energy` / `bpm` may be used is as a soft, unlabelled tie-breaker inside suggestions
(section 5), where a wrong value costs one slightly odd suggestion, not a false label.

### 4. Cover-art direction (brief for the motion and visual designer)

**One system, eight variations** (seven genres plus one generic motif for manifest-only categories, which
replaces today's cropped giant word: "oreig" in `live-1440.png`).

Construction rules, shared by all eight:
- `viewBox="0 0 240 240"`, square, motif centred on (120, 100) inside a 160 x 160 box, so the bottom 60px
  stays clear for the HTML name. Centred means nothing to mirror in RTL.
- The background is **not** in the SVG: it is the existing CSS gradient `stationArt(color)` /
  `oklch(0.57 0.13 H)` to 45% `#0b0910` at 135 degrees, so genre covers and track covers share one light
  direction and one lightness. The SVG holds the motif only.
- Motif ink: `stroke="currentColor"` (white), **one stroke weight: 6**, round caps and joins, no fill
  except where stated. Exactly two tones: strong = opacity 0.9, soft = opacity 0.35.
- At most 12 elements per motif. No text, no `<filter>`, no mask, no raster, no gradient inside the motif.
  Budget: 1.2 KB each uncompressed, 8 KB for the set before gzip. Shipped as inline React components in one
  new file `components/genre-art.tsx` (bundled, zero requests, CSP-clean). `aria-hidden`; static (no
  animation on any tier).
- Legibility check at 64px: the strong tone alone must still read as the motif.
- Hues avoid the amber state band (55 to 105). Amber stays reserved for playing / liked.
- Provenance line for every asset: "Drawn in-house as original vector geometry for Afrows Radio, 2026-12;
  no source imagery."

| Genre | Hue | Motif, drawn concretely |
|---|---|---|
| `persian-dance` | 340 rose-magenta | **Six-petal ring.** Six circular arcs, radius 40, centres on a circle of radius 40 around (120,100) at 0, 60, ... 300 degrees, each arc the 120-degree span facing outward. Petals 1 and 4 strong, the rest soft: the two accents of a 6/8 bar. Geometric rosette as structure; not a star, not a tile pastiche |
| `foreign-dance` | 215 azure | **Four nested diamonds.** Four squares rotated 45 degrees, centred (120,100), half-diagonals 20 / 40 / 60 / 80, corner radius 6, stroke only. Diamonds 1 and 3 strong, 2 and 4 soft: four on the floor. Same idea as the Persian one (count the beat), 4 instead of 6 |
| `love` | 15 warm red | **Two lines becoming one.** Two cubic curves entering from the start edge at y=70 and y=130, crossing twice (near x=95 and x=145), then merging into a single stroke that exits at (200,100). One curve strong, one soft, the merged tail strong. No heart |
| `hip-hop` | 300 violet | **Pad grid.** 4 x 4 rounded squares, 30px with 12px gaps, corner radius 6, centred. Six pads filled strong in a boom-bap pattern (row 1: columns 1, 3; row 2: column 2; row 3: column 4; row 4: columns 1, 3); the other ten outlined soft with stroke 3. Generic grid geometry, no device or brand shape |
| `deep-house` | 255 indigo | **Sinking half-disc.** A half circle, radius 56, flat side on y=104, stroke strong. Under it four horizontal bars, 6 thick, at y=122 / 138 / 154 / 170, lengths 112 / 88 / 60 / 32, centred, opacities 0.9 / 0.65 / 0.45 / 0.25 (the one place a tone ramp is allowed: it is the depth) |
| `gym` | 140 green | **Pulse line.** One polyline: (40,100) to (88,100) to (102,76) to (116,140) to (134,44) to (150,100) to (200,100), strong. A second identical line translated down 34px, soft: the next rep |
| `instrumental` | 175 teal | **One string vibrating.** Four vertical lines x = 84 / 108 / 132 / 156 from y=36 to y=164, soft. The third is replaced by a spindle: two mirrored quadratic curves from (132,36) to (132,164) bulging 14px each side, strong. A plucked string, no notation, no instrument silhouette |
| generic (manifest-only) | manifest `color`, else series hue | **Broadcast arcs.** Three concentric quarter-arcs, radii 36 / 64 / 92, centred (72,148), opening up and toward the end; innermost strong, others soft; a filled dot radius 8 at the centre |

Track covers (`TrackArt`, typographic) are unchanged in this proposal, with one request: when the hero
word would be "famous" or a bare number, fall back to the generic motif on the series hue, because 33
covers reading "famous" is the "title garbage on display" failure.

### 5. Suggestion logic

One pure function, no state of its own, unit-testable:

```
suggest(input: {
  library, current: Track, stationId, liked: Set<id>, disliked: Set<id>, recent: id[],
  picks: id[], unavailable: Set<id>, durations, salt: number
}): { items: Suggestion[]; widened: boolean }
Suggestion = { track, reason: 'close' | 'widened' | 'wildcard', long: boolean }
```
`salt` is a random integer drawn once per page load and kept in memory only (tests pass a fixed value).

Definitions:
- `long(t)` = duration >= 600s. `titleKey(t)` = `normalise(displayTitle(t.title))` (section 6).
- `scope` = tracks of `stationId` when it is a real category, else the whole library.
- `jitter(t)` = a deterministic value in [0, 1) from `hash(salt, current.id, t.id)`.

Ordered rules:

1. **Exclude.** Remove the current track, every disliked id, every id already in `picks`, every
   `unavailable` id, and every track whose `titleKey` equals the current track's or a pick's (a second copy
   of the same song is not a suggestion).
2. **Score** each remaining candidate:

   | Signal | Points |
   |---|---|
   | In the current category (station is a real category) | +3 |
   | Station is All music and the candidate shares a category with the current track | +2 |
   | Same series as the current track (`seriesKey`, non-empty: "RokoshaA Vibes 3" after "... 1") | +2 |
   | Energy known on both: difference 0 / 1 / 2 or more | +2 / +1 / 0 |
   | Energy unknown on either | +0.5 (neutral: the 49 unrated tracks are neither favoured nor buried) |
   | BPM known on both and within 8 | +1 |
   | Liked | +1 |
   | In recently played (last 20) | -3 |
   | Title has no letters ("20", "17") | -2 |
   | `jitter` | +0 to +1 |

   **Not used: the artist field** (section 0: it is mostly a site name; "same artist" would cluster 33
   "famous singer" tracks).
3. **Take the close picks.** Walk candidates by descending score and accept up to 4, subject to:
   no two accepted share a `titleKey`; at most 2 liked; when the current track is a song at most 1 long mix,
   when it is a long mix at most 3.
4. **Add one wildcard** (slot 5) only if at least 4 close picks were found: a seeded uniform draw from
   candidates that are not accepted, not recently played, not long, and **outside** the current category
   (when the station is All music: sharing no category with the current track; if the current track is
   untagged, any tagged track). Reason `wildcard`, labelled "Something different". This is also what stops
   the 145-track category from owning every row: while listening inside it, one of five always comes from
   the other 55.
5. **Small category** (fewer than 4 eligible tracks in `scope`): take all of its eligible tracks first
   (reason `close`), then fill up to 5 from the whole library by the same scoring (reason `widened`), no
   wildcard. `widened = true` shows one caption under the heading: "Chill has only 1 track; the rest are
   from All music." Suggestions widen rather than shrink, and say so.
6. **Count is the real count.** Show `min(5, found)`. Never pad, never repeat, never a disliked track.
   2 to 4: show them. 1: show the row and the line "That is all we can suggest right now." 0: replace the
   list with that line (the section keeps its heading so the layout does not jump). Library of 0: the
   section is not rendered.
7. **Stability.** Recompute only when `current.id` changes or the library loads. Liking, the recent list
   updating, or a language switch do not reshuffle rows the listener is looking at.
8. **Pick.** The picked row leaves the suggestions and joins the queue; the freed slot is backfilled with
   the next-ranked candidate that passes the constraints, appended at the end so other rows do not move.
   When the queue holds 4 picks, pick buttons are disabled with the reason "Queue is full (4 of 4)".
9. **Dislike.** Disliking the current track advances (interaction designer's rule) and therefore
   recomputes. A disliked track stays in lists and search (dimmed, with undo) and still plays on an explicit
   tap; it never appears in suggestions, on the wheel, or in automatic advance.
10. **Long mixes are always marked.** Every card shows the duration; a long one carries "Long mix · 42 min".

Card anatomy (the vote slot for D1): art 56px | title (2 lines phone, 2 lines desktop) and one meta line
(duration, long badge, wildcard label) | **a reserved 44 x 20px slot at the inline end of the meta line**,
empty in v0.139, where a future count ("۱۲ رأی") can render | pick button 44px. Nothing is shown in the
slot now: no "popular", no "trending".

First-ever visit (no likes, no history, no dislikes): the cued track is "RokoshaA Vibes 1" (21 min,
untagged, no energy, All music). Result: up to 3 series neighbours (Vibes 3, 4, 5, each marked as long),
one song by neutral energy, one wildcard from a tagged category. The logic needs no personal data to work.

Copy never says "for you", "because you listened", or "recommended". The section is called Up next, and
the wildcard is "Something different".

#### 5.1 The wheel's pool

- **Eligible set E** = `scope` minus disliked, minus the current track, minus `unavailable`.
- **Scope widening:** if E has fewer than 8 tracks (any small category), E is computed over the whole
  library instead and the wheel shows the caption "From All music".
- **Draw first:** the winner is one uniform draw from E (every eligible track, 1 / |E|), made before any
  animation and identical on all tiers.
- **What is displayed:** `N = min(12, |E|)` wedges: the winner plus `N - 1` names sampled uniformly without
  replacement from the rest of E, skipping a name whose `titleKey` is already on the wheel (display only;
  it does not change the odds). Each time Random is pressed, a new winner and a new sample.
- **Honesty caption:** "12 of 199 tracks". The wheel shows a sample; it does not pretend twelve names are
  the whole library.
- **Sizes:** |E| >= 3: wheel with `min(12, |E|)` wedges. |E| = 2: no wheel, Random just plays the other
  track (a two-wedge wheel is theatre). |E| = 1: same. |E| = 0: Random disabled with the reason "Not enough
  tracks for the wheel."
- **Long mixes** stay in E at equal weight and their wedge and the result line carry the long mark; the
  announcement includes the duration.
- **Wedge labels** use `displayTitle`, truncated to one line with an ellipsis; the full title is in the
  result line and the announcement. 12 is the ceiling because a 62-character or Persian title is unreadable
  on a thinner wedge at 320px.
- Known and accepted: a song that exists twice in the manifest has twice the odds. Fix at source.

### 6. Title display rule (one pure function, or accept the mess)

`displayTitle(title: string): string` in `lib/titles.ts`, used wherever a title is **shown** (never for
ids, search indexing, or share links; search keeps matching the raw text too). Steps, in order:

1. Remove any bracketed group `(...)`, `[...]`, `{...}` whose content contains a domain-like token
   (`name.ir|com|net|org|site`).
2. Remove a trailing separator + bare domain (`_Gratomic.com`, `~ Music-Fa.Com`, `-musicdel.ir`).
3. Remove a trailing `@handle`.
4. Replace `_` with a space; if the result has no whitespace at all, replace `-` with a space
   ("Smells-Like-Teen-Spirit").
5. Collapse whitespace; trim leading and trailing separators.
6. If fewer than 2 characters remain, return the original.

Measured on the live manifest: it changes 93 of 200 titles, e.g.
"Tehran Nights episode 12(Shahreahang.com)" to "Tehran Nights episode 12",
"Dokhte Bandar Naze Vala Hamegi Begin Mashala [ MusicViral.ir ]" to "Dokhte Bandar Naze Vala Hamegi Begin Mashala",
"Sarajevo (Blackmill Remix)_Gratomic.com" to "Sarajevo (Blackmill Remix)".
It does **not** guess artists, reorder words, change case, or remove "(Remix)" / "(Remastered)".
Left as it is, on purpose: "Boombastic-Shaggy- (nicmusic)" stays unchanged, as do the other 22 titles
ending in "(nicmusic)", because that tag has no domain to key on. A two-entry tag list (`nicmusic`,
`SunMusicDaily`) would lift the total to 110 of 200; I recommend against a growing denylist in the client
and accept that residue unless the director prefers the list. "famous singer", "20", "1" cannot be repaired here at all.

The artist line gets the same function and is hidden when the result is empty, equals the title, or
contains no letters after cleanup. The `aria-label` uses the cleaned title; the raw title stays available
as the element's `title` attribute.

### 7. State matrix

| Case | Home | Up next | Wheel | Lists |
|---|---|---|---|---|
| Library 0 / manifest failure | Hero shows the existing error notice with Retry; no sections below; top bar stays | Not rendered | Random disabled | n/a |
| Library loading | Hero skeleton; sections not rendered (no skeleton shelves on a slow link) | Not rendered | Disabled | n/a |
| Library 200 (today) | As mapped; 5 live tiles, 7 soon | 4 close + 1 wildcard | 12 of 199 | `#/all` 30 rows at a time, kind control |
| Category 0 (all 7 built-ins today) | Soon tile, not interactive | n/a | n/a | Hand-typed route: "coming soon" notice |
| Category 1 (`chill`, `persian-pop`) | Tile is a play button | Current is its only track: 0 in scope, widened to 5 with the caption | Widened, "From All music" | Page exists for links: header + 1 row, no Shuffle |
| Category 2 (`irani-party`) | Tile is a play button | 1 from the category, 4 widened, caption | Widened | Header + 2 rows, Shuffle hidden under 3 |
| Category 145 | Tile links to page; play button shuffles | 4 from it + 1 wildcard from outside | 12 of 144 | Shuffle primary, filter field, kind + energy filters, 30 at a time |
| Untagged track playing (51) | No station chip other than All music | Energy / series only; wildcard from a tagged category | Scope = All music | Found via All music, DJ mixes, search |
| 58-minute mix playing | Hero shows h:mm:ss | Up to 3 long neighbours, each marked | Unchanged | n/a |
| First visit | "Yours" section hidden entirely | Works (section 5) | Works | n/a |
| Everything but 3 disliked | Unchanged | 2 rows, no padding | 2 eligible: Random plays the other, no wheel | Disliked rows dimmed with undo |
| During an ad | Unchanged; tiles still navigate, play buttons disabled with the "Advertisement" reason | Rows visible, pick disabled | Disabled | Row play disabled |
| 1 to 3 / 7 built-in genres live | See 3.3 | n/a | n/a | n/a |

### 8. Copy keys (fa first; all new unless marked)

Proposed namespaces: `genres.*` and `discover.*`. `{n}`, `{a}`, `{b}`, `{name}`, `{time}` are filled in
code with locale digits.

| key | fa | en | notes |
|---|---|---|---|
| `genres.title` | ژانرها | Genres | Section h2; replaces `app.stationsRow` on home |
| `genres.persianDance` | شاد ایرانی | Persian dance | |
| `genres.foreignDance` | شاد خارجی | International dance | Director: or "Foreign dance" |
| `genres.love` | عاشقانه | Love songs | |
| `genres.hipHop` | رپ و هیپ‌هاپ | Hip-Hop | |
| `genres.deepHouse` | دیپ هاوس | Deep House | |
| `genres.gym` | باشگاه | Gym | |
| `genres.instrumental` | بی‌کلام | Instrumental | |
| `genres.soonTitle` | در راه | On the way | Row heading and list `aria-label` |
| `genres.soonNote` | داریم این ژانرها را پر می‌کنیم. | We are still filling these genres. | Caption; dropped when 3 or fewer remain |
| `genres.soonNamed` | {name}، به‌زودی | {name}, coming soon | Accessible text of a soon tile |
| `genres.soonBody` | این ژانر هنوز قطعه‌ای ندارد. به‌زودی پر می‌شود. | This genre has no tracks yet. It is on the way. | Hand-typed empty genre route |
| `genres.showAll` | همهٔ ژانرها | All genres | Inline expander on phones |
| `discover.djMixes` | میکس‌های دی‌جی | DJ mixes | Shelf of long tracks |
| `discover.allTracksLink` | همهٔ {n} قطعه | All {n} tracks | Link to `#/all` |
| `discover.yours` | مال خودت | Yours | Section h2 over liked + recent |
| `discover.kindAll` | همه | All | Reuse `app.energyAll` if the director prefers one key |
| `discover.kindSongs` | آهنگ‌ها | Songs | |
| `discover.kindLong` | میکس‌های بلند | Long mixes | |
| `discover.kindFilter` | نوع قطعه | Track type | Group `aria-label` |
| `discover.filterIn` | جستجو در {name} | Search in {name} | In-list filter field |
| `discover.showMore` | {n} تای بعدی | Show {n} more | Incremental list button |
| `discover.shownOf` | {a} از {b} | {a} of {b} | Status under a long list |
| `discover.longBadge` | میکس بلند · {time} | Long mix · {time} | `{time}` = `discover.minutes` |
| `discover.minutes` | {n} دقیقه | {n} min | |
| `discover.wildcard` | یه چیز متفاوت | Something different | Label on the wildcard card |
| `discover.widened` | «{name}» فقط {n} دارد؛ بقیه از همهٔ موسیقی‌هاست. | {name} has only {n}; the rest are from All music. | `{n}` = `trackCount()` output ("۱ قطعه") |
| `discover.suggestFew` | فعلاً همین را می‌توانیم پیشنهاد بدهیم. | That is all we can suggest right now. | 0 or 1 suggestion |
| `discover.queueFull` | صف پر است ({a} از {b}) | Queue is full ({a} of {b}) | Disabled reason on pick |
| `discover.localNote` | پیشنهادها روی همین دستگاه ساخته می‌شوند. | Suggestions are worked out on this device. | Once, in the playback-settings note; not on the page |
| `discover.wheelSample` | {a} تا از {b} قطعه | {a} of {b} tracks | Wheel caption |
| `discover.wheelWidened` | از همهٔ موسیقی‌ها | From All music | Wheel caption when scope widened |
| `discover.wheelTooFew` | برای گردونه قطعهٔ کافی نیست. | Not enough tracks for the wheel. | Disabled reason |
| `discover.thenStation` | بعدش: {name} | Then: {name} | Line after the queue; opens the full queue |
| `app.library` (existing) | کتابخانهٔ تو | Your library | Now the top-bar button's name |
| `documentTitle` (existing, change) | Afrows Radio: Persian music & DJ mixes | Afrows Radio: Persian music & DJ mixes | Brief item 6: English in both files |

Retired from home (keys can stay until cleanup): `app.browseMood`, `app.quickAccess`, `app.mainNav`,
`app.openNowPlaying`, `app.closeNowPlaying`, `player.openPlayer`, `player.closePlayer`.

Voice note: the existing fa copy mixes informal singular ("بزن", "کتابخانه‌ات") and formal plural
("نپسندیده‌اید", "کتابخانهٔ شما"). New copy above is informal singular throughout; the two formal strings
(`app.noLikedYet`, `app.savedToLibrary`, `app.removedFromLibrary`) should be aligned in the same pass.

### 9. What should be fixed at the source (owner / Borjino, not the client)

1. Tag the seven genres in the DJ library; re-key `irani-party` to `persian-dance`. Until then all seven
   are "soon".
2. Tag the 9 untagged long mixes (at least "DEEP HOUSE SET 44" into `deep-house`).
3. 33 tracks titled "famous singer", 4 titled with a bare number, about 26 duplicate copies: retitle or
   unpublish. Each one is a visibly broken row no client rule can repair.
4. Strip download-site suffixes at ingest so `displayTitle` becomes a safety net instead of the main fix.
5. The parser cap is 200 and the manifest is at 200: the next upload silently drops tracks. Not a design
   decision, but the director should know.

---

## Tiers

Nothing in this proposal animates on its own; the motion designer owns any entrance or hover motion.
- `full`: sections as mapped; live tiles may use the existing `.card` hover; glass allowed on the top bar
  only (one of the two permitted surfaces), not on tiles.
- `lite`: identical layout and content; flat `--card` surfaces; no hover; list growth via sentinel.
- `static`: identical; the "Show 30 more" button is the only way lists grow (no auto-append while reading);
  the compact player appears without a slide.
- All tiers: genre art is static SVG; soon tiles differ by opacity, name colour, size, missing play button
  and their accessible text, so the state does not rely on colour.

## Sparse + scale

- **200 tracks:** home shows at most 5 suggestions, 12 tiles, 7 soon tiles, 10 DJ mixes, 6 library rows.
  The 200 live behind one link, split by kind, 30 at a time.
- **145-track category:** shuffle first, filter field, kind and energy filters, incremental rows;
  suggestions take 4 of it plus 1 outsider; wheel shows 12 of 144.
- **1-track category:** the tile plays; suggestions widen with a caption; the wheel widens with a caption.
- **3-minute song:** at most one long mix among its suggestions, marked.
- **58-minute mix:** up to three long neighbours (the series), marked with minutes.
- **Long messy title:** `displayTitle` first; then 2-line clamp in cards and tiles, 1 line on wheel wedges
  and in the compact player, `<bdi>` isolation everywhere, full text to assistive tech.
- **fa / en:** names written in fa first and sized at the 82px phone soon-tile; numbers through
  `Intl.NumberFormat`; "International dance" is the longest en tile name and wraps to two lines at 82px.

## Cost

- **Bytes:** genre art about 8 KB raw (about 3 KB gzip) in the bundle; `lib/genres.ts`, `lib/suggest.ts`,
  `lib/titles.ts` about 3 KB gzip together. Removed: `sidebar.tsx`, `now-playing.tsx`, `player-sheet.tsx`,
  `MoodBrowse`, `MixesList`, about 500 lines. Net bundle change close to zero. No dependency, no request.
- **Runtime:** `suggest()` is one pass over 200 tracks per track change (well under 1 ms). One
  `IntersectionObserver` for the hero, one per long list. No rAF, no scroll listener.
- **Engine / collection API needed (owned by the interaction designer's proposal, listed for the join):**
  `disliked` set + `toggleDisliked(id)` in `collection.tsx`; `enqueue(id)` / `unqueue(id)` / `picks` in
  `player.tsx`; auto-advance skipping disliked ids. `suggest()` and the wheel pool only read.
- **Risk 1:** moving from a `100dvh` grid to a document scroll touches `App.tsx` layout CSS (`area-*`
  classes) and the scroll-restore code that targets the inner scroll area. Largest single change.
- **Risk 2:** the owner may read the "On the way" row as "my categories are small". Mitigation: all seven
  covers are visible, and each becomes a full tile the moment one track is tagged.
- **Risk 3:** `displayTitle` could over-strip an unusual legitimate title. Mitigation: pure function with a
  fixture test built from all 200 live titles; raw title kept in `title` and for search.

## Rejected alternatives

1. **Keep a slim icon sidebar on desktop.** Rejected: it has three items, two of which are one tap away in
   the top bar, and it pulls the hero off centre, which is the owner's first request.
2. **Up next beside the hero at 1440.** It would use the empty side space, but the owner asked for "under
   the player", it breaks the single mental model across widths, and a side column recreates the right
   panel we are deleting.
3. **Seven full-size "coming soon" tiles.** The empty mall: on a phone that is four rows of closed doors
   above any music. Rejected for the small, quiet row.
4. **Hide empty genres completely.** Honest, but the owner asked for these seven with images and would see
   nothing delivered; it also hides the promise from listeners. Rejected, narrowly.
5. **Fill genres by title / energy heuristic.** Tested and rejected (3.4): mislabels a third to a half of
   the two fillable genres and leaves four empty anyway.
6. **Client-side alias `irani-party` -> `persian-dance`.** Rejected: a hidden mapping in the bundle that
   contradicts the manifest is exactly the drift the "manifest wins" rule exists to prevent.
7. **"Same artist" as a suggestion signal.** Rejected on data: the field is a site name for most tracks.
8. **Horizontal carousel for Up next on phones.** Hides choices, gesture-dependent, RTL-fragile.
9. **Keep "Browse by mood" on home.** Rejected (1.5).
10. **Sort menu on long lists.** With messy titles, A to Z sorts by download-site prefix; no value.

## Open questions

For the **player-interaction-designer**:
- Hero height: can the phone hero hold to 452px at 360 x 640 (disc 168) so one full Up next row shows? If
  like / dislike / Random need their own row, which element gives up height?
- Where do sleep timer / crossfade and Share live in the hero? I only need them to exist, not a position.
- Picking when the queue is full, un-pick, and whether a pick may be a long mix: your rules; mine only
  require the freed row to backfill at the end of the list.
- Does disliking the current track skip immediately? My rule 9 assumes yes.
- Is the "Then: {station}" line an acceptable home for the full queue (`queue-list.tsx` as a disclosure)?

For the **motion-visual-designer**:
- Confirm the art construction (6px stroke at 240, two tones, CSS background) survives your material
  language, and that hues 340 / 215 / 15 / 300 / 255 / 140 / 175 work with a hero tinted by the cover.
- Wheel wedge count: I cap at 12 for label legibility at 320px. If your wheel reads well with more, say
  the number; the sampling rule is unchanged.
- How the compact player appears and leaves (I specified only when).
- Soon tiles at 55% opacity over `--card`: confirm name contrast stays AA (`--muted-foreground` on
  `--background` is the text; the art is decorative).

For the **director / owner**:
- Approve the names "شاد ایرانی / شاد خارجی", "رپ و هیپ‌هاپ", "باشگاه", and en "International dance".
- Re-key `irani-party` to `persian-dance` in Borjino, and tag the genres (section 9). This is the single
  action that changes how the launch looks.
- Accept that `displayTitle` leaves "(nicmusic)" and cannot fix "famous singer".
