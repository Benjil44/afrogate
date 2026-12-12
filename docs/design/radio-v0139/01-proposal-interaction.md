# PROPOSAL — player-interaction-designer — Hero player, Up next, wheel (v0.139, round 1)

Independent round-1 proposal. Read against `docs/radio-player-redesign-brief.md` and the source at 0.138.0
(`lib/player.tsx`, `lib/collection.tsx`, `lib/use-shortcuts.ts`, `components/{transport,seek-bar,queue-list,overlay,
toast,now-playing,player-sheet,mini-player}.tsx`, `pages/home.tsx`). No source file was changed.

Scope of this document: transport, disc as a control, seek, like/dislike, Up next picker (D1), wheel interaction and
fairness, ad state, keyboard / screen reader / RTL, thumb reach, and the fate of each part of the current shell (D3,
from the interaction side). Visual language, motion curves, category art and suggestion ranking belong to the other
two designers; where I need something from them it is in "Open questions".

---

## Position

Replace the three-panel shell with **one scrolling page whose first block is the hero player**: a stage (disc + title),
the seek bar, one transport row, one action row. That block is the full player at every width, so the phone player
sheet, the right now-playing panel and the now-playing side sheet are retired; the existing mini bar / transport bar
survive only as a **dock** that appears when the hero is off screen or on a non-home route.

The disc is **tap-only** (tap = play/pause, pointer convenience); it is not scrubbable. Seeking is the seek bar plus
two explicit seek buttons whose step is 10 s on songs and 30 s on mixes. Like and dislike sit at the two ends of the
action row; **dislike skips now and has a 6 s Undo that puts the listener back where they were**. "Up next" is five
suggestion rows, each a toggle button that queues the track (max 4, numbered in the order chosen); **Next plays pick
no. 1**, so there is one action per row and no hidden "play now" gesture. The wheel **borrows the stage and gives it
back**: the Random button, in the action row under the thumb, becomes the Spin button while the wheel is open, so
focus never moves and the whole loop is "tap, tap, music". The winner is drawn with an unbiased uniform draw **before**
any animation; the wheel shows exactly the names that can win on that spin.

---

## Why

1. **The owner said the page "doesn't have a player".** Today the transport is a 44 px row in an 80 px bar at the
   bottom edge (`TransportBar`) or behind a tap on phones (`MiniPlayer` -> `PlayerSheet`). One hero block with a
   72 px play button answers that literally, and gives one-tap-to-music on cold open.
2. **One thumb, half looking.** Everything primary (play, next, like, dislike, Random/Spin) is in two rows that sit
   between 52% and 70% of screen height on a 390x844 phone. Nothing primary is in a top corner. The Random -> Spin
   same-slot swap means the thumb does not travel at all for the most playful feature.
3. **The library is 190 songs and 10 long mixes.** Next/prev are adjacent to play (95% of tracks are songs); seek
   buttons are outside them and change their step, never their position, so the transport is right for both kinds.
4. **The engine already offers most of it.** `playStation(id, trackId)` plays the wheel result; `prev()` already
   restarts after 3 s; `ad` already gates next/prev/seek; `Overlay`, `Toast`, `SeekBar`, `QueueList`, `MiniPlayer`,
   `TransportBar` are reused. New engine surface is small and listed under Cost.
5. **Fairness and honesty are cheap if designed first.** A two-stage uniform draw (sample the visible names, then
   draw the winner from them) is exactly uniform over the eligible library and needs no label swap behind the
   animation, so the `static` tier is as fair as `full`.

---

## Spec sketch

### 1. Page map and the fate of the current shell

The page scrolls (today `.shell` is a fixed `100dvh` grid; that changes). One column, centred, `max-width: 1120px`.

| Current part (file) | Fate | Notes |
|---|---|---|
| Left sidebar: nav + quick access (`sidebar.tsx`) | **Removed at all widths** | Home / Search / Library move to the top bar (>= 768) or stay in the phone tab bar. "Quick access" list becomes a section on the page (discovery designer's call). |
| Top bar (`top-bar.tsx`) | **Kept, slimmer** | Brand, search field (>= 768) or search icon (< 768), Library link (>= 768), shortcuts button (fine pointer only), language toggle. 56 px desktop, 44 px phone. Not sticky on phones. |
| Right now-playing panel (`NowPlayingPanel`) | **Removed** | Cover -> disc; title, like, share -> hero; `PlaybackNotices` -> hero status line; its `QueueList` -> "Station queue" disclosure under Up next. |
| Now-playing side sheet (`NowPlayingSheet`) | **Removed** | The `PanelRight` toggle in `TransportBar` goes with it. |
| Bottom transport bar (`TransportBar`, >= 768) | **Becomes the dock** | Shown only when the hero transport row is off screen (IntersectionObserver, no scroll listener) or the route is not home. Same component minus the now-playing toggle. |
| Phone mini bar (`MiniPlayer`) | **Becomes the dock** | Same visibility rule. Its big button no longer opens a sheet: it navigates to `#/` and scrolls the hero into view, focus on the play button. `aria-haspopup` removed, label `dock.backToPlayer`. |
| Phone player sheet (`PlayerSheet`) | **Removed** | The hero is the full player. Its history-entry and swipe-to-close code goes with it. |
| Phone tab bar (`TabBar`) | **Kept** | 56 px, Home / Search / Library. Navigation stays in thumb reach; the dock stacks above it only when needed. |
| `Overlay` | **Kept** | Still used by shortcuts dialog and playback settings. The wheel does NOT use it (see 7). |
| `QueueList` | **Kept, relocated** | Inside a collapsed "Station queue ({n})" disclosure (`<button aria-expanded>` + region), internal scroll max 320 px, rendered only when expanded. |
| Shuffle / Repeat buttons | **Demoted** | Phone: inside the playback-settings popover (existing `playback-settings.tsx`) plus keys S / R. >= 1024: also at the inline-start end of the action row. |
| Volume | **Unchanged rule** | Not on phones. >= 1024: inline-end of the action row. |
| Polite live region in `home.tsx` | **Kept, single source** | All new announcements go through it or through the toast region; nothing new adds a third. |

Hero block order, top to bottom, identical at every width (only sizes change):

```
[ stage   ]  disc, then title (2 lines) and "artist · station" (1 line)      share + settings: top corners of stage
[ status  ]  20px line: Buffering… / Advertisement note / track issue / offline (reserved height, never collapses)
[ seek    ]  elapsed | slider | total
[ transport ]  seek-back  prev  PLAY  next  seek-forward
[ actions ]  dislike   [ Random ]   like           (>= 1024 adds shuffle, repeat at start; volume at end)
```

Disc diameter, one formula for all widths: `--disc: clamp(184px, min(64vw, 32dvh), 340px)`.
Stage height `= --disc + 64px` (fixed, so nothing below it moves when the title is 1 or 2 lines).

**390 x 844 (phone, fa, primary target)**

```
y=0    top bar 44        [EN]            [search]      [brand]
y=52   stage  250 disc centred, 16px side padding; share (start corner), settings (end corner), 44px each
y=310  title 2 lines + artist line (64)
y=378  status 20
y=402  seek 44 (tall variant)
y=450  transport 72:   [-10] [prev] [ PLAY 72 ] [next] [+10]     48px side buttons, 12px gaps = 312px wide
y=530  actions 48:     [dislike 48]   [ Random pill 148x48 ]   [like 48]
y=594  "Up next" heading + status (36)
y=630  suggestion row 1 (60) ... row 2 (60) ... row 3 starts
y=788  tab bar 56
```
Play centre is at y=486 (58% of height), Random/Spin at y=554 (66%), like/dislike at the same row. At 360 x 640 the
disc is 205 px; play centre y=441, action row ends y=534, the Up next heading is visible
above the tab bar. Acceptance: at 360 x 640 the whole hero block is visible without scrolling.

**1024 x 768 (tablet / small laptop, usually `lite`)**

```
top bar 56: brand | Home | search field | Library | shortcuts | lang
hero card, 640px wide, centred: disc 246; title; status; seek (max 560); transport (56px side buttons, PLAY 72);
actions: [shuffle][repeat]  [dislike] [ Random ] [like]  [volume]
Up next: 5 tiles in ONE row across the 976px content width (5 x 184 + 4 x 14), 96px tall -> all five above the fold
then Station queue disclosure, then browsing sections (discovery designer)
dock (TransportBar, 80px) only when the hero transport is off screen
```

**1440 x 900 (desktop, `full`)**

```
top bar 64
hero card, 720px wide, centred: disc 288; title up to 2 lines at larger size; seek max 640;
transport: side buttons 56, PLAY 80; actions as at 1024
Up next: 5 tiles in one row across 1120px (5 x 212 + 4 x 15), 104px tall; ends at about y=850 -> above the fold
browsing below. No side columns. Dock as at 1024.
```
I am proposing no side columns at 1440: a centred column keeps one hero and one reading order for keyboard and
screen-reader users. If the discovery designer wants a side rail at >= 1280 it must come after the hero in DOM order.

### 2. Transport

Order is fixed in DOM as: seek-back, prev, PLAY, next, seek-forward. In `fa` the row mirrors with the document
direction, so "next" is on the left and its glyph points left (existing glyph-swap pattern in `PrevButton` /
`NextButton`). The play triangle never mirrors (existing rule).

| Control | Size (phone / >=1024) | Action | Notes |
|---|---|---|---|
| PLAY | 72 / 80 (1440) | `toggle()` | Largest target on the page. Accessible name: `player.start` before first play or when `blocked`, else `player.play` / `player.pause` (existing logic). |
| Next | 48 / 56 | `next()` | Plays pick no. 1 if any, else the next station track that is not disliked. |
| Prev | 48 / 56 | `prev()` | **Restarts the track if more than 3 s in, else previous entry** (existing threshold in `player.tsx` line 831; keep 3 s for songs and mixes). |
| Seek-back / seek-forward | 48 / 56 | `seekBy(-step)` / `seekBy(+step)` | Circular-arrow glyph with the step number inside (10 or 30, localised digits). |

**Seek step.** `step = 10 s` when the track is shorter than 600 s, else `30 s`. `page = 30 s` for songs, `300 s` for
mixes. Reasons: on a 3-minute song 10 s is 5.5% of the track (one phrase); 30 s would be a sixth of the song. On a
58-minute mix 10 s is 0.3% (useless), 30 s crosses a breakdown, and 300 s (5 min, about 9%) crosses to the next
tune in the mix in one keystroke. There is no track between 10 and 20 minutes today, so the 600 s threshold is not
ambiguous. One pure helper `seekStep(durationSec): { step, page }` in `lib/player.tsx`, used by the buttons, the
slider and the global shortcuts, so the three never disagree. Unknown duration: treat as a song.

Press-and-hold on a seek button repeats the step every 250 ms after a 500 ms delay (pointer and key repeat). It is an
accelerator only; repeated taps do the same thing.

**Play button truth (the lying-button rule).** Today the spinner replaces the play/pause glyph while `loading`
(`transport.tsx` line 89), so during buffering the listener cannot see what a tap will do. Change: the glyph always
shows the intent (pause glyph once play was requested), and buffering is a **ring around the button** (a rotating
arc, `transform` only) plus the text `player.buffering` in the status line after 400 ms of continuous `loading`.
`static` tier: no rotating ring; the ring is a static dashed outline and the status text carries the state. The
glyph must flip on the press, not on the `playing` media event: the engine sets `playing` from media events in
several places (`player.tsx` 1023-1056), so I need a boolean `wantPlay` (the existing `wantPlayRef`) exposed on
`PlayerState`; the button renders `wantPlay`, the disc rotation renders `playing && !loading`.

State table (all transport buttons; "ad-disabled" applies to next, prev, both seek buttons; PLAY is never ad-disabled):

| State | Trigger | Visible change | Accessible name / announcement | Disabled reason |
|---|---|---|---|---|
| Rest | default | glyph at full contrast on its surface | name from i18n | - |
| Hover (fine pointer) | pointer over | 8% foreground wash (existing `IconButton`); PLAY scales 1.05 | tooltip = name (existing `.tip`) | - |
| Pressed | pointer down / key down | scale 0.95 within 1 frame; never waits for network | - | - |
| Focus-visible | keyboard focus | 2 px `--focus-ring` outline, 2 px offset | tooltip shown on focus too | - |
| Busy (PLAY only) | `loading` | ring around button; glyph stays = intent | `aria-busy="true"`; status line "Buffering…" (in `role="status"`, once) | - |
| Disabled | library not ready, empty queue, no `src` | 40% opacity, no hover | `disabled` attribute; no tooltip reason needed (library state notice is on the page) | library loading / empty |
| Ad-disabled | `ad === true` | 40% opacity, stays in place, cursor default | `aria-disabled="true"` (stays focusable), `aria-describedby` -> the visible status line "Advertisement · The music continues after this message"; press does nothing | "Advertisement" |

Ad-disabled uses `aria-disabled`, not `disabled`: a keyboard user whose focus is on Next when an ad starts must not
have focus thrown to `<body>`.

### 3. The disc

- **Tap-only.** A tap or click on the disc calls `toggle()`. It is `aria-hidden="true"`, `tabindex="-1"`: a pointer
  shortcut that duplicates the play button, so keyboard and screen-reader users lose nothing and hear no duplicate.
- **Not scrubbable. I am saying so explicitly.** Reasons: (a) on a phone the disc is 60% of the viewport width and
  sits where the thumb scrolls the page; any drag handler there fights vertical scroll (the scroll-hijack failure);
  (b) one revolution cannot map sensibly to both a 3-minute song and a 58-minute mix; (c) the seek bar plus step
  buttons already cover precise and coarse seeking with keyboard parity. The disc has `touch-action: auto` and no
  pointer-move handler at all.
- Rotation is state, not decoration: the disc turns only while `playing && !loading && !ad`. Paused, buffering,
  stalled, blocked and ad are all "not turning". On `static` it never turns; state is carried by the play glyph,
  the status line, and the existing `Equalizer` next to the station name (which already has a static form).
- Before the first play (`!started`): the disc is at rest and the PLAY button label reads "Start the music"; the
  existing `player.startHint` shows in the status line. Nothing is fetched until the tap.
- Track change: title block cross-fades (existing `np-text-in`); the disc art swap is the motion designer's.
- Hit area: the full circle; minimum 184 px, so no size concern. Pressed state: scale 0.98 (pointer down).

### 4. Seek bar

Reuse `SeekBar` (`tall` on phones). Changes:

1. Keyboard on the focused slider: Arrow = `step`, PageUp/PageDown = `page`, Home/End = start/end. Today the native
   range has `step={1}`, so one arrow press moves 1 second: unusable on a 58-minute mix. Handle `keydown` on the
   input and call `seekBy`, leaving pointer behaviour native.
2. `aria-valuetext` in spoken time, not clock digits: `seek.spoken` = "{m} minutes {s} seconds of {tm} minutes"
   (with an hours form). "12:40 of 58:00" is read as "twelve forty of fifty-eight hundred" by several readers.
3. Scrub preview stays as built (preview while dragging, commit on release, tooltip above the thumb, not under the
   finger). On touch, show the same tooltip during a drag (today `onPointerMove` ignores touch; the drag value
   already exists in `drag`).
4. Ad: `disabled` today. Change to the same `aria-disabled` + described-by pattern, slider stays in place, the fill
   freezes, elapsed/total show "—".
5. **Direction (needs a director decision, see "Contradiction").** My proposal: the timeline follows the document
   direction. In `fa` it fills from right to left, elapsed is on the right, total on the left, and "forward" is
   always inline-end for the seek bar, the seek buttons and Next alike.

### 5. Like and dislike

Two toggle buttons, 48 px, `aria-pressed`, mutually exclusive, at the two ends of the action row: **dislike at
inline-start, like at inline-end** (like lands under a right thumb in `fa` and `en` is mirrored; the pair is far
enough apart, about 250 px on a phone, that one is never hit for the other). Icons: heart and a thumbs-down
(lucide `ThumbsDown`); each has an accessible name and the existing focus/hover tooltip. Colour is not the only
signal: pressed = filled glyph + `aria-pressed`.

| | Like | Dislike |
|---|---|---|
| Press when off | `toggleLike(id)`; if disliked, clears the dislike; pop animation (existing `like-pop`); toast "Saved to Your library · View" (existing) | `setDisliked(id, true)`; clears a like; **if `wantPlay`, calls `next()` immediately**; toast "Skipped. It will not come up again here. · Undo" for 6 s |
| Press when on | un-like; toast "Removed from Your library" (existing) | un-dislike; no skip; toast "Back in rotation" |
| Undo | not needed (one tap reverses) | Undo in the toast: clears the dislike and calls `restore({ stationId, trackId, time })`, returning to the same track at the second it was skipped |
| When paused | same | marks only, does not skip, does not start audio (a paused player must stay paused) |
| During ad | `aria-disabled`, reason "Advertisement" | same |
| No track / library not ready | `disabled` | `disabled` |

Rules that follow from "never deleted, never shaming":
- A disliked track is skipped by automatic advance and by Next, never appears in suggestions or on the wheel, and
  is **still playable when the listener asks for it by name** (search, a list row, a share link). In lists it shows
  a small thumbs-down marker; the Library page gets a "Hidden from rotation ({n})" list where each row can be
  restored. No "why?" prompt, no confirm dialog, no red.
- Guard: if every track in the current queue is disliked, the skip filter is ignored for that queue (the player
  must never go silent because of the filter).
- Copy never says "hate", "bad" or "blocked".

Toast needs a small extension (`toast.tsx`): `action` may be `{ label, onAction }` as well as `{ label, href }`,
and `show` takes an optional `durationMs` (6000 for the undo toast; 4000 stays the default). The toast region is
already `role="status"`, so the message is announced once; the Undo button is reachable with Tab (the toast is at
body level; add it to the tab order directly after the control that raised it by focusing nothing automatically
and exposing the shortcut **Z = undo last dislike** while the toast is visible).

### 6. Up next picker (D1)

**D1 recommendation: accept the brief's default.** v0.139 ships personal picks only: 5 suggestions, up to 4 queued
picks in the order chosen, then the station continues. No crowd signal of any kind is shown. A vote count slot is
reserved in each row so it can appear later without relayout.

Structure (`<section aria-labelledby>`):

```
Up next                                              [New suggestions]   <- heading + refresh button (44px)
2 of 4 picked · plays after this track               [Clear]             <- role="status" line + clear button
1. [②][art 40] Title one line ......................  3:51  [vote slot]
2. [+ ][art 40] Title ..............................  4:10  [vote slot]
3. [①][art 40] Title ..............................  58:02 [vote slot]
4. [+ ][art 40] Title ..............................  3:45  [vote slot]
5. [+ ][art 40] Title ..............................  4:02  [vote slot]
▸ Station queue (187)                                                    <- disclosure, collapsed
```

- Each row is one `<button aria-pressed>`, min-height 60 px on phones (whole row is the target), a tile 184-212 px
  wide by 96-104 px at >= 1024. **One action per row: toggle the pick.** There is no separate "play now" target
  and no long-press or double-tap. To hear a pick immediately: pick it, press Next.
- **Badge slot** (28 px circle, inline-start): shows "+" when not picked, the position number 1 to 4 (localised
  digits) when picked. The number appears on the press, before any engine round trip.
- **Vote slot** (inline-end, fixed 44 px wide, `aria-hidden`, empty in v0.139, `data-slot="votes"`). It contains
  nothing: no zero, no icon, no skeleton. When a backend exists it shows a count and the row gains
  `aria-describedby`; no relayout.
- **Rows do not reorder when picked.** The badge number carries the order. Moving rows under a thumb mid-selection
  causes mis-picks.
- Un-pick: press a picked row again; later picks renumber (2 -> 1 and so on). The status line updates:
  "1 of 4 picked".
- **Fifth pick is refused, calmly.** With 5 rows and a max of 4, this is the case where all four of the other rows
  are picked. The unpicked row is `aria-disabled="true"` (focusable, 60% opacity, badge shows "+" muted). Pressing
  it does not change anything and sets the status line to "You have picked 4. Take one off to choose another."
  (announced once via the section's `role="status"`). No shake, no error colour, no toast.
- When the current track ends (or Next is pressed): pick no. 1 plays, leaves the list, the rest renumber, and the
  list refills to 5 rows from the bottom. Picked rows keep their place.
- "New suggestions" replaces only the unpicked rows. It is disabled when fewer than 6 eligible tracks exist.
- Suggestions are computed on: track change, station change, refresh press, a dislike. Never on a timer and never
  on re-render (a row must not change under a finger).
- Exclusions (hard, in the pure function): the current track, disliked tracks, tracks in `failed`, tracks already
  picked (they are shown as picked rows, not suggested twice). Ranking is the discovery designer's.
- Picks survive a station change and a reload (`localStorage`, key `afrows.picks`, max 4 ids, validated on read
  with the existing `ID` regex, dropped if the track left the library). They are the listener's explicit choice.
- Repeat-one: automatic advance repeats the track and picks wait; Next consumes a pick. Sleep "end of track" is
  unaffected. Crossfade must preload the same track `upNext` reports.
- The hero shows nothing extra for picks; the dock shows nothing extra either. The single source is this section.
- Ad: rows, refresh and clear are `aria-disabled`, status line reads "Advertisement · The music continues after
  this message". Existing picks are kept.

State table (suggestion row):

| State | Trigger | Visible change | Name / announcement | Disabled reason |
|---|---|---|---|---|
| Rest (unpicked) | default | "+" badge | "Play next: {title}, {artist}, {duration}" , `aria-pressed="false"` | - |
| Hover / pressed / focus | as transport | 4% wash / scale 0.98 / focus ring | - | - |
| Picked | press | badge = number, amber outline (`--state-active`) + filled badge | "{title}, {artist}. Plays {nth} next", `aria-pressed="true"`; status "2 of 4 picked" | - |
| Refused (limit) | press on unpicked row when 4 picked | status text changes; row unchanged | status "You have picked 4. Take one off to choose another." | `aria-disabled`, "4 picked" |
| Unavailable | id in `failed` after being picked | row shows "Unavailable" (existing key), pick auto-removed at consume time | existing `player.unavailable` | - |
| Ad-disabled | `ad` | 40% opacity, in place | described by "Advertisement" line | "Advertisement" |
| Empty | 0 eligible tracks | one calm line, no rows: "Nothing else to suggest here yet." + link "Browse all music" | - | - |
| Short | 1 to 4 eligible | that many rows, no padding, no repeats | status still "0 of {min(4,n)} picked" | - |
| Loading / error | library not ready | section not rendered; the page shows `LibraryState` | - | - |

### 7. The wheel, end to end

**Entry.** "Random" is a labelled pill button (icon + text, 148 x 48 on phones) in the centre of the action row.
Key: **W**. Never icon-only.

**Model: the wheel borrows the stage; it is not a modal.** Opening it swaps the disc for the wheel inside the same
hero block. No `Overlay`, no inert page, no focus trap, music keeps playing, the transport row and action row do
not move by one pixel. The wheel region covers the stage plus the status and seek rows (those keep their space with
`visibility: hidden` and `inert`, so nothing below shifts; arrow-key seeking still works). Wheel diameter
`= min(stage width, stage height + 72px - 32px)`: 309 px at 360 x 640, 354 px at 390 x 844, 350 px at 1024 x 768,
392 px at 1440 x 900.

**Same-slot Spin.** While the wheel is open, the Random button **is** the Spin button: same element, same place,
label and icon change ("Random" -> "Spin"). Focus stays on it the whole time. So:

```
press Random  -> wheel opens, button reads "Spin"            (announce once: "Wheel open. 8 of 187 tracks. Press Spin.")
press Spin    -> button busy "Spinning…", wheel turns         (no announcement)
landing       -> result shown in the readout for 1600 ms, the track starts ("Now playing: …" announced once,
                 by the existing track-change announcement, nothing else)
return        -> wheel gives the stage back to the disc; button reads "Random" again; focus has not moved
press Random  -> wheel again, with new names
```
The wheel hub is a second, pointer-only Spin target (`aria-hidden`, `tabindex="-1"`, 72 px, 88 px at >= 1024) for
mouse users who aim at the wheel. A visible **Close** button (44 px, X, top inline-end corner of the stage) and
**Escape** leave the wheel without changing playback; focus returns to the Random button if it was inside the wheel
region, otherwise it is left alone.

**Readout.** A 2-line horizontal text slot directly under the wheel (the place the track title normally occupies).
Before a spin: line 1 "8 of 187 tracks", line 2 "From: All music · new names every spin". After landing: the
winner's full title (2 lines, `dir="auto"`) and artist. Because the track starts at landing, that readout simply
becomes the now-playing title as the wheel turns back into the disc: no second layout, no second announcement.
This is what makes long Persian titles work: **segment labels are for recognition, the readout is for reading.**

**Segments and long titles.** 8 segments below 768 px, 12 at >= 768 (fewer if fewer are eligible, minimum 3).
Each label is one line along the spoke, cut to the spoke length with an ellipsis (about 15 characters at 309 px,
about 20 at 392 px), from the shared `displayTitle()` cleanup; labels on the lower half are rotated 180 degrees so no
label is upside down; each label's own `dir="auto"` keeps Persian and Latin titles in their own order. The wheel
and its pointer (fixed at 12 o'clock) do **not** mirror in `fa`, and the wheel always turns clockwise. The wheel
graphic is `role="img"` with the label "Wheel with 8 of 187 tracks"; the 8 names exist as a visually hidden
ordered list after it (readable on demand, never auto-announced). No marquee, no per-segment announcements.

**Fairness (requirement, not decoration).**
1. Eligible set `E` = tracks of the scope that are playable (`src`, not in `failed`), not disliked, and not the
   current track.
2. On every open (and after every spin) draw the visible sample `S`: `N` tracks from `E`, uniformly, without
   replacement (partial Fisher-Yates).
3. On Spin, **before any animation is scheduled**, draw the winner uniformly from `S`.
4. Both draws use `crypto.getRandomValues` with rejection sampling (no modulo bias); `Math.random` only as a
   fallback when `crypto` is missing.
5. The animation is given the winner's index and computes its final angle from it (motion designer owns turns and
   easing; the final angle is the centre of the winning segment plus a random offset within plus or minus 35% of the segment
   width so it never sits on a line and never looks like a near miss).
6. Each track's chance per spin is `(N/|E|) x (1/N) = 1/|E|`: exactly uniform over the whole eligible set, on
   `full`, `lite` and `static` alike, on fast and slow devices. The picture shows exactly the candidates of this
   spin, and the readout says honestly that it is a few of many and that the names change every spin.
7. Put steps 1 to 4 in one pure, unit-testable module `lib/wheel.ts` (`drawWheel(eligibleIds, n, rng)`); test that
   10^5 draws over 187 ids are flat within tolerance and that the winner is fixed before any timer exists.

No near-miss slowdown, no streak counter, no "spin again" prompt, no confetti for particular tracks, no sound
effect over the music. Not a slot machine.

**Scope.** `E` comes from the current station when it has at least 8 eligible tracks; otherwise from All music,
and the readout says so ("From: All music"). A two-option control "This station | All music" (segmented, 44 px
high, in the readout row) appears only when both options have at least 8 eligible tracks. After landing the engine
call is the existing `playStation(scopeStationId, winnerId)`, so the station continues from the winner; picks stay
queued after it.

**Small sets.** 3 to 7 eligible: the wheel shows them all, readout "All 5 tracks". **1 or 2 eligible in the whole
library: the wheel is the wrong tool.** Random then skips the wheel, plays the (other) track directly and shows
the toast "Only {n} tracks to choose from, playing one." 0 eligible (everything else disliked or failed): Random is
`aria-disabled` with the reason "Nothing else to spin yet". A 1-track *category* is not a small set: scope falls
back to All music (187 eligible) and the wheel works normally.

**Timing and tiers** (durations are ceilings for the motion designer): open at most 280 ms; spin at most 4500 ms on `full`,
at most 3200 ms on `lite`; result hold 1600 ms; return at most 280 ms. `static`: no rotation at all, the names fade (at most 200 ms)
and the winner is shown in the readout and highlighted on a wheel already drawn in its final position; hold 1600 ms.
Any press of Close, Escape, or a tap on the readout during the hold returns at once.

**Edge cases.**

| Case | Behaviour |
|---|---|
| Second press of Spin while spinning | Ignored. Button is `aria-disabled`, `aria-busy`, label "Spinning…". No queued second spin. |
| Escape / Close while spinning | Spin cancelled, wheel closes, playback unchanged, nothing announced. (The result was never revealed, so nothing is taken away.) |
| Current track ends mid-spin | Station advances as normal; the winner replaces it at landing. |
| Ad starts while the wheel is open | Spin becomes `aria-disabled` with the "Advertisement" reason; the wheel stays open. |
| Ad starts mid-spin | Spin cancelled before any result is shown; readout: "Advertisement · spin again after this message". Wheel stays open. |
| Listener has not started audio yet (cold open -> Random -> Spin) | The Spin press is the user gesture. If the delayed `play()` is refused at landing (`blocked`), the result stays in the readout and focus moves to PLAY, which already reads "Start the music". Engineering should prime the audio element inside the Spin press where the platform allows; see Open questions. |
| Winner fails to load | Existing `issue` flow ("unavailable, skipping") in the status line; the id joins `failed` and leaves `E`. |
| Route change / language change while open | Wheel closes, playback unchanged. Language change redraws labels, same sample. |
| Tab hidden mid-spin | Landing and play happen on a timer from the press, not on `animationend`, so a hidden tab still gets its track. |
| Touch drag or flick on the wheel | Does nothing; vertical drags scroll the page. `touch-action: auto`, no pointer-move handlers. |

Wheel state table:

| State | Trigger | Visible change | Name / announcement | Disabled reason |
|---|---|---|---|---|
| Closed | default | disc on stage; button "Random" | button name `wheel.open`, `aria-expanded="false"` | - |
| Open, idle | Random / W | wheel on stage, readout = count + scope; button "Spin" | polite: `wheel.opened` ("Wheel open. {n} of {total} tracks. Press Spin."), once | - |
| Spinning | Spin / Space / Enter on the button / hub click | wheel turns; button "Spinning…" | `aria-busy="true"`, `aria-disabled="true"`; no announcement | "Spinning" |
| Result | timer from the press | winning segment highlighted; readout = full title + artist | existing "Now playing: {title}, {artist}", once | - |
| Returning | 1600 ms hold ends or Close | disc back; button "Random" | none | - |
| Ad-disabled | `ad` | button 40% opacity in place; readout shows the ad reason | described by "Advertisement" | "Advertisement" |
| Too few | 1 or 2 eligible in library | no wheel; direct play + toast | toast text (status region) | - |
| Nothing | 0 eligible | button `aria-disabled` | described by "Nothing else to spin yet" | none eligible |

### 8. Ad state (one table for the whole hero)

During `ad === true` nothing moves and nothing disappears.

| Element | During ad |
|---|---|
| PLAY | Works (pause and resume the ad). Label unchanged. |
| Next, Prev, seek-back, seek-forward | `aria-disabled`, 40% opacity, focusable, described by the status line. |
| Seek bar | `aria-disabled`, fill frozen, times show "—". |
| Like, dislike | `aria-disabled` (they would act on a track the listener cannot see). |
| Up next rows, New suggestions, Clear | `aria-disabled`. Picks kept. |
| Random / Spin | `aria-disabled`. Open wheel stays open. |
| Title block | "Advertisement" + "The music continues after this message" (existing keys). Same 64 px slot. |
| Status line | "Advertisement · The music continues after this message": the single element every disabled control points to with `aria-describedby`. |
| Disc | Not turning. Art handled by the visual designer (must not show the hidden track's cover as if playing). |
| Announcement | Existing: "Advertisement", once, via the live region (`home.tsx`). Track announced again after the break (existing). |
| Share, settings, language, navigation, search | Unaffected. |
| Global shortcuts | N, P, arrows, L, D, W, 1-5 are no-ops; Space / K still toggle. |

### 9. Keyboard map

Global (extends `lib/use-shortcuts.ts`; same guards: not while typing, not with Ctrl/Meta/Alt, not while an
`Overlay` is open; letters by `event.code` so a Persian layout works):

| Key | Action | New? |
|---|---|---|
| Space, K | play / pause (Space only when focus is not on a control) | existing |
| Arrow toward inline-end / inline-start | seek forward / back by `step` (10 s or 30 s) | changed: step scales; direction follows layout (see Contradiction) |
| Shift + arrows, N, P | next / previous | existing |
| Up / Down | volume (not in lists) | existing |
| M, S, R, /, ? | mute, shuffle, repeat, search, help | existing |
| L | like / un-like the current track | new |
| D | dislike / un-dislike the current track | new |
| Z | undo the last dislike while its toast is visible | new |
| W | open the wheel; when open, focus the Spin button | new |
| 1 to 5 | toggle suggestion row n | new |
| Esc | close the wheel (when open and no overlay is open) | new |

On the focused Spin button, Space and Enter spin (native button behaviour, no global remap of Space). The shortcuts
dialog list (`player.shortcutList` in both languages) gains the new rows.

**Focus order (DOM order = visual order in both directions):** skip link -> top bar (brand/home, search, library,
shortcuts, language) -> stage: share, settings, (wheel Close when open, scope control when shown) -> seek slider ->
seek-back, prev, PLAY, next, seek-forward -> (shuffle, repeat) dislike, Random/Spin, like (volume) -> Up next: New
suggestions, Clear, rows 1 to 5 -> Station queue disclosure -> browsing sections -> dock (when shown) -> tab bar.
The skip link target is the PLAY button's hero section.

**Focus return rules:** wheel close -> Random button (only if focus was in the wheel region). Toast Undo -> focus
stays where it was. Pick consumed and its row removed while focused -> focus moves to the row now at that index,
or to "New suggestions" if the list is empty. Dock "back to player" -> PLAY. Playback settings and shortcuts keep
`Overlay`'s existing return-to-opener.

### 10. Screen-reader contract

- Announcements, complete list: track change ("Now playing: …", existing); ad start (existing); wheel opened (new,
  once per open); pick count status line (on each pick or refusal); toasts (like, dislike, undo, too-few). Nothing
  else. No position ticks, no wheel ticks, no "spinning", no duplicate wheel-result line.
- Hero is `<section aria-label="Player">` (existing key `player.playerRegion`); the title is an `<h1>` on home;
  the transport row is a `role="group"` labelled "Playback"; the action row a `role="group"` labelled "Rate and random".
- Announced and shared titles are always the **raw** manifest title; `displayTitle()` affects pixels only.

### 11. RTL and titles

- Mirrors with direction: transport row order and next/prev/seek glyphs, the action row, the Up next rows (badge at
  inline-start, vote slot at inline-end), the seek bar (proposed), the top bar.
- Never mirrors: the disc and its rotation (clockwise), the wheel, its pointer and rotation, the play triangle,
  the buffering ring direction, clock strings (`m:ss` stays one LTR run inside `<bdi dir="ltr">`).
- `displayTitle(raw: string): string` in a new `lib/title.ts`, one pure function, unit-tested: removes a trailing
  bracketed or parenthesised site tag (`[ MusicViral.ir ]`, `(nicmusic)`, anything containing a domain-like token),
  trims dangling separators (`-`, `_`, `|`), collapses whitespace; if the result is empty it returns the raw
  title. Used by every visual slot; never by `aria-label`, announcements, share text or search.

| Slot | Rule |
|---|---|
| Hero title | 2 lines, clamp, `dir="auto"`, raw title in `title` attribute and accessible name |
| Hero "artist · station" | 1 line, truncate, each part in `<bdi>` |
| Suggestion row (phone) | title 1 line truncate; artist 1 line truncate |
| Suggestion tile (>= 1024) | title 2 lines clamp; artist 1 line |
| Wheel segment | 1 line, cut to spoke length; full names in the hidden list |
| Wheel readout / result | 2 lines clamp + artist 1 line |
| Dock | 1 line truncate (existing) |
| Toasts | message 1 line truncate (existing); never contains a track title |

No marquee anywhere in v0.139 (it moves text under the eye for no state reason, and costs a compositor layer).

### 12. Copy keys (new; visual copy to be reviewed by the discovery designer for Persian tone)

| key | en | fa | notes |
|---|---|---|---|
| `player.seekBack` | Back {n} seconds | {n} ثانیه عقب | n = 10 / 30, localised digits |
| `player.seekForward` | Forward {n} seconds | {n} ثانیه جلو | |
| `player.seekSpoken` | {a} of {b} | {a} از {b} | a, b built from the unit keys below |
| `player.minutesSpoken` / `secondsSpoken` / `hoursSpoken` | {n} minutes / {n} seconds / {n} hours | {n} دقیقه / {n} ثانیه / {n} ساعت | plural-safe forms per language |
| `player.playbackGroup` | Playback | کنترل پخش | group label |
| `player.rateGroup` | Rate and random | امتیاز و انتخاب تصادفی | group label |
| `app.dislike` | Skip and hide from rotation | رد کن و دیگر پخش نکن | aria + tooltip, off state |
| `app.undislike` | Put back in rotation | برگردان به پخش | on state |
| `app.dislikedToast` | Skipped. It will not come up again here. | رد شد. اینجا دیگر پخش نمی‌شود. | 6 s |
| `app.undo` | Undo | برگردان | toast action |
| `app.undislikedToast` | Back in rotation | به پخش برگشت | |
| `app.hiddenList` | Hidden from rotation | کنار گذاشته‌ها | library section |
| `upnext.title` | Up next | بعدی‌ها | existing `player.upNext` reused |
| `upnext.pick` | Play next: {title}, {artist} | بعدی پخش شود: {title}، {artist} | row name, unpicked |
| `upnext.picked` | {title}, {artist}. Plays {nth} next | {title}، {artist}. نوبت {nth} | nth = ordinal 1 to 4 |
| `upnext.count` | {n} of {max} picked · plays after this track | {n} از {max} انتخاب شد · بعد از این قطعه پخش می‌شود | status |
| `upnext.none` | Pick up to {max} to play next | تا {max} قطعه برای پخش بعدی انتخاب کن | status, n = 0 |
| `upnext.full` | You have picked {max}. Take one off to choose another. | {max} قطعه انتخاب کرده‌ای. برای انتخاب تازه یکی را بردار. | refusal |
| `upnext.clear` | Clear picks | پاک کردن انتخاب‌ها | |
| `upnext.refresh` | New suggestions | پیشنهادهای تازه | |
| `upnext.empty` | Nothing else to suggest here yet. | فعلاً پیشنهاد دیگری اینجا نیست. | |
| `upnext.queue` | Station queue ({n}) | صف ایستگاه ({n}) | disclosure |
| `wheel.open` | Random | شانسی | pill label + name |
| `wheel.spin` | Spin | بچرخان | |
| `wheel.spinning` | Spinning… | در حال چرخش… | |
| `wheel.close` | Close the wheel | بستن گردونه | |
| `wheel.opened` | Wheel open. {n} of {total} tracks. Press Spin. | گردونه باز شد. {n} قطعه از {total}. «بچرخان» را بزن. | live region, once |
| `wheel.imgLabel` | Wheel with {n} of {total} tracks | گردونه با {n} قطعه از {total} | |
| `wheel.count` | {n} of {total} tracks | {n} قطعه از {total} | readout line 1 |
| `wheel.countAll` | All {n} tracks | هر {n} قطعه | 3 to 7 eligible |
| `wheel.scope` | From: {name} · new names every spin | از: {name} · هر بار نام‌های تازه | readout line 2 |
| `wheel.scopeStation` / `wheel.scopeAll` | This station / All music | این ایستگاه / همهٔ موسیقی‌ها | segmented control |
| `wheel.tooFew` | Only {n} tracks to choose from, playing one. | فقط {n} قطعه هست؛ یکی پخش می‌شود. | toast |
| `wheel.nothing` | Nothing else to spin yet | فعلاً چیزی برای چرخاندن نیست | disabled reason |
| `wheel.adCancelled` | Advertisement · spin again after this message | آگهی · بعد از این پیام دوباره بچرخان | readout |
| `dock.backToPlayer` | Back to the player: {title} | بازگشت به پخش‌کننده: {title} | dock button |

All numbers go through `Intl.NumberFormat(NUMBER_LOCALE[lang])` (existing). Browser tab title: English in both
languages (set `documentTitle` in `fa.ts` to the English string; brief item 6).

---

## Tiers

| Thing | full | lite | static |
|---|---|---|---|
| Disc | turns while `playing && !loading && !ad` | same | never turns; play glyph + status line + equalizer carry state |
| Buffering | rotating ring on PLAY + status text | same | static dashed ring + status text |
| Press feedback | scale 0.95 | same | opacity change only |
| Seek fill | existing interpolated fill | same | existing direct set, no rAF |
| Pick | badge pop (existing `like-pop` curve) | same | badge appears, no pop |
| Wheel open / return | cross-fade + scale, at most 280 ms | cross-fade only | instant swap |
| Wheel spin | at most 4500 ms | at most 3200 ms, fewer turns | no rotation; at most 200 ms fade to the result |
| Odds | 1/|E| | 1/|E| | 1/|E| |
| Interaction, keys, announcements | identical on all three tiers | | |

Zero new rAF loops: disc and wheel are CSS; wheel landing and the hold are `setTimeout` from the press.

---

## Sparse + scale

- **200 tracks, All music.** Wheel: 8 or 12 of about 199 eligible, readout says so. Up next: 5 rows. Station queue
  disclosure renders its list only when opened (and should window beyond 60 rows; today `QueueList` maps all).
- **145-track category.** Same as above with scope "This station"; scope control offers All music.
- **1-track category.** Next restarts the track (existing wrap). Up next suggests from All music and its status
  line says "From all music" (suggestion source label is the discovery designer's). Wheel scope falls back to All
  music automatically. Nothing looks broken, nothing is padded.
- **2-track category.** Up next shows the other track first, then All music fill. Wheel as for 1.
- **0 tracks / manifest failure.** Hero renders in a disabled state: disc at rest, PLAY `disabled`, transport and
  actions `disabled`, title slot shows the existing `LibraryState` notice with Retry; Up next not rendered.
- **3-minute song.** Step 10 s, page 30 s; prev restart after 3 s; slider value text "1 minute 20 seconds of 3 minutes 51 seconds".
- **58-minute mix.** Step 30 s, page 300 s; clock shows `h:mm:ss` beyond an hour (existing `formatTime`); the
  seek-button glyphs read 30; suggestion rows show the long duration so a mix is not picked by accident.
- **Long messy title** ("Dokhte Bandar Naze Vala Hamegi Begin Mashala [ MusicViral.ir ]"): hero shows
  "Dokhte Bandar Naze Vala Hamegi Begin Mashala" on 2 lines; a wheel segment shows "Dokhte Bandar…"; the readout
  shows the full cleaned title; the screen reader hears the raw title.
- **60-character Persian title:** 2-line clamp in the hero and readout; 1 line in a phone suggestion row; never
  wider than its slot, never pushes the vote slot.
- **fa / en:** every row and control verified in both; digits localised; wheel and disc identical in both.
- **First visit:** no likes, no dislikes, no picks: status line "Pick up to 4 to play next"; Random works at once.
- **Everything disliked but one:** skip filter guard keeps playback alive; Up next shows the empty line; Random
  plays directly with the too-few toast.

---

## Cost

**Engine additions (`lib/player.tsx`), all inside the single engine, no second playback path:**

```ts
wantPlay: boolean;                       // intent, for the play glyph (expose the existing wantPlayRef as state)
picks: readonly Track[];                 // max 4, in chosen order
upNext: Track | null;                    // what advance() will play: picks[0] ?? next non-disliked queue entry
togglePick: (id: string) => 'added' | 'removed' | 'full' | 'blocked';   // 'blocked' during ad
clearPicks: () => void;
setSkipIds: (ids: ReadonlySet<string>) => void;   // disliked ids; advance()/next()/crossfade preload skip them
restore: (point: { stationId: string; trackId: string; time: number }) => void;  // undo of dislike; reuse resume() internals
export function seekStep(durationSec: number): { step: number; page: number };
```
`advance()` consumes `picks[0]` by inserting it at `position + 1` in the queue (removing a later duplicate) and
starting it, so Prev, the queue list and the resume point keep working unchanged. The wheel needs **no** new play
API: `playStation(scopeId, winnerId)` exists.

**Collection additions (`lib/collection.tsx`), localStorage only, same try/catch helpers:**

```ts
disliked: readonly string[];             // key 'afrows.disliked', MAX_DISLIKED = 500
isDisliked: (id: string) => boolean;
setDisliked: (id: string, on: boolean) => void;   // on=true also removes the id from liked; toggleLike clears a dislike
```
Picks persist under `afrows.picks` (owned by the engine or the collection: implementer's choice, one owner).

**New small modules:** `lib/wheel.ts` (pure draw), `lib/title.ts` (`displayTitle`), `lib/suggest.ts` (pure,
ranking by discovery designer). **Toast:** `onAction` + `durationMs`. **Shortcuts:** new keys.

**Perf / bytes:** no dependency; one IntersectionObserver for the dock; wheel is one SVG or CSS conic element with
at most 12 text nodes, mounted only while open; estimated under 6 kB gzip of new JS excluding art. Compositor
layers in the hero: disc (or wheel, never both), buffering ring, one press scale: at most 3.

**Risk:** (1) page scroll replaces the fixed shell: `home.tsx` scroll-to-top and focus-on-route logic targets the
inner scroll area and must be retargeted; (2) delayed `play()` after Spin on iOS when audio was never started;
(3) skip filter interacting with shuffle order and crossfade preload: one `peekNext()` must feed all three;
(4) mirrored timeline changes a documented behaviour (see below).

### Contradiction to surface (do not let it pass silently)

The team quality bar says "transport arrows **and seek direction** mirror" in `fa`. The source says the opposite, on
purpose: `seek-bar.tsx` wraps the timeline in `dir="ltr"` ("media time runs left-to-right, like OS players") and
`use-shortcuts.ts` documents "Right always seeks forward in both directions"; the shortcuts copy says so to users.
Meanwhile prev/next already mirror. So today "next" points left in `fa` while time runs right: two rules.

My recommendation: **mirror the timeline in `fa`** so there is one rule, "forward is inline-end", for Next, the seek
buttons, the seek fill and the arrow keys. Cost: flip the fill origin and the hover/drag pointer maths in
`SeekBar`, the hairline in the dock, the arrow mapping in `use-shortcuts.ts`, and the shortcut copy. The strongest
argument against: Material's bidirectionality guidance keeps media timelines LTR and existing listeners have
learned Right = forward. If the director keeps the LTR island, then the seek **buttons** must not mirror either
(seek-forward stays on the right, next on the left in `fa`), and that inconsistency must be accepted knowingly.

---

## Rejected alternatives

1. **Scrubbable disc (drag to seek / scratch).** Rejected: scroll hijack on phones, no sensible mapping for a
   58-minute mix, needs a keyboard twin that the seek bar already is. A half-working gesture is worse than none.
2. **Wheel as a modal overlay (`Overlay` dialog).** Rejected: makes the page inert so pause is unreachable during
   a spin, needs a focus trap and a focus return, and breaks "the wheel borrows the hero and gives it back".
3. **Draw the winner from the whole library, then swap a label on the wheel during the fast phase.** Rejected: a
   hidden substitution, impossible to hide on `static` (no fast phase), and unnecessary: resampling the visible
   set every spin is exactly uniform and what you see is what can win.
4. **Flick / drag to spin.** Rejected: implies the flick strength matters (it must not), traps scroll, gesture-only
   without a button anyway.
5. **Row tap = play now, separate "+" button = queue.** Rejected: two targets in a 60 px row on a 360 px screen,
   and it makes the owner's "choose what plays next" the secondary action. Pick then Next covers play-now in two
   taps without a second target.
6. **Dislike without skipping.** Rejected: a listener who presses dislike wants the track gone now; staying on it
   reads as "nothing happened". The risk (mis-tap) is covered by the 6 s Undo that restores track and position.
7. **Seven controls in one row (dislike, back, prev, play, next, forward, like).** Rejected at 360 px: 6 x 44 + 72
   = 336 px of targets in 328 px of width; targets would drop below 44 px.
8. **Keep the phone player sheet and make the hero a teaser.** Rejected: two players, two focus models, and the
   owner's complaint is exactly that the player is behind something.
9. **Reordering picked rows to the top.** Rejected: rows move under the thumb mid-selection.

---

## Open questions

**To motion-visual-designer**
1. The stage is a fixed box (`--disc + 64px`) and the wheel may also cover the status + seek rows. Can the
   disc-to-wheel transition live inside that box with at most 3 compositor layers and no layout animation?
2. Wheel label legibility at 309 px with 8 one-line radial labels in Vazirmatn: what is the minimum font size you
   will commit to with AA contrast on every segment colour? If below 12 px, I would rather drop to 6 segments
   than shrink text.
3. The buffering ring around PLAY and the "disc is not turning" state must be distinguishable from "paused" at a
   glance on `lite`. What is the paused look versus the buffering look?
4. What does the disc show during an ad, given no cover and the rule that the hidden track must not look current?
5. Spin timing ceilings (4500 / 3200 ms) and the 1600 ms result hold: acceptable? The landing timer is authoritative,
   not `animationend`.

**To music-discovery-designer**
1. Suggestion source and ranking for `lib/suggest.ts`, including the 1-track-category fill from All music and its
   label. I need the function to be pure, deterministic per (track, station, seed) and to honour the hard
   exclusions in section 6.
2. Do you want the phone tab bar kept (my position) or navigation moved elsewhere? I need the bottom chrome to stay
   at most 56 px when the hero is in view and at most 120 px when the dock is showing.
3. Should a 20-to-60-minute mix be eligible for the wheel and for suggestions by default? I have kept them in (the
   draw is uniform over everything eligible); if you want mixes down-weighted in suggestions that is ranking, but
   the wheel must stay uniform or say otherwise in its readout.
4. Where does "Hidden from rotation" live in the Library page, and is the Persian name right?
5. Persian tone review of the copy table, especially `wheel.open` (شانسی) and `app.dislike`.

**To the director**
1. Decide the timeline direction in `fa` (Contradiction above).
2. Confirm D1 as personal picks only, vote slot empty.
3. Confirm the sidebar and both now-playing surfaces are removed, and the dock rule.
4. Owner-level: none needed for this proposal (no endpoint, no dependency, no imagery).

**To engineering (via the director)**
1. Can the audio element be primed inside the Spin press on iOS Safari so the `play()` at landing is never
   refused when the listener has not started audio yet? Fallback is specified (result stays, focus to PLAY).
2. Confirm one `peekNext()` can feed advance, Next, and the crossfade preload with picks and the skip filter.

---

## Acceptance criteria (interaction; a tester can run these)

Keyboard
1. From page load, Tab reaches PLAY in at most 8 stops; Enter starts audio; the glyph changes on the key press.
2. With a 58-minute mix playing, one arrow press on the focused slider moves 30 s; PageDown moves 300 s; with a
   3-minute song the same keys move 10 s and 30 s.
3. W opens the wheel; Enter spins; after the result the focus is on the Random button; Enter opens the wheel
   again with different names. Escape while the wheel is open closes it and playback did not change.
4. Pressing Spin five times during one spin produces exactly one track change.
5. Keys 1, 3, 2, 4 give badges 1, 2, 3, 4 on those rows; pressing 3 again renumbers row 2 to 2 and row 4 to 3.
6. During an ad, focus on Next stays on Next; pressing it does nothing; Space still pauses.

Screen reader (`static` tier)
7. A track change is announced once. Opening the wheel is announced once. A spin produces exactly one
   announcement, the "Now playing" line. No announcement occurs while the track simply plays for 60 s.
8. The slider reads "12 minutes 40 seconds of 58 minutes", not digits with colons.
9. Like and dislike are announced as toggle buttons with their pressed state; pressing one un-presses the other.
10. With four rows picked, the fifth row is announced as dimmed/unavailable and pressing it reads the limit message.
11. Every disabled control during an ad reads "Advertisement" as its description.

One thumb, 360 px, `fa`, `lite`
12. At 360 x 640 the whole hero block (disc to action row) is visible without scrolling; every target is at least 44 px.
13. A vertical drag that starts on the disc or on the open wheel scrolls the page.
14. Random then Spin are two taps on the same spot; the transport row does not move when the wheel opens or closes.
15. Dislike while playing skips at once; Undo within 6 s returns to the same track within 2 s of the old position.
16. In `fa`, Next is on the left and points left; the disc and wheel rotate clockwise; the wheel pointer is at the top.
17. "Dokhte Bandar ... [ MusicViral.ir ]" never overflows its slot in the hero, a suggestion row, a wheel segment
    or the readout, and the site tag is not shown in any of them.

Fairness and state
18. `drawWheel` unit test: 100,000 draws over 187 ids, every id within plus or minus 15% of the mean; the winner is returned
    before any timer or animation is created; results are identical with the motion tier forced to `static`.
19. A disliked track never appears in suggestions or on the wheel, is skipped by automatic advance, still plays
    from search, and is listed under "Hidden from rotation" with a restore control. `localStorage` holds the only copy.
20. In a 1-track category the wheel opens with names from All music and says so; with only 2 playable tracks in
    the whole library Random plays directly and shows the too-few toast.
21. With the network throttled so the track buffers, PLAY shows the pause glyph plus the buffering ring, the
    status line reads "Buffering…", and the disc is not turning.
22. No request leaves the device as a result of a like, dislike, pick or spin other than the audio file itself.
