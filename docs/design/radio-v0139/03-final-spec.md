# Afrows Radio v0.139: final design spec (round 3, director synthesis)

Status: final, ready for `senior-frontend-designer`. Scope: `apps/web` on `feat/player-app` only.
Inputs: `docs/radio-player-redesign-brief.md`, `01-proposal-*.md`, `02-critique-*.md` in this folder, and the
source at 0.138.0. Where a proposal and the source disagreed, the source won and the difference is noted.

Source facts verified for this synthesis (they change decisions below):

- `motion/tier.ts`: `static` is not only reduced motion. Save-Data and `deviceMemory <= 2` also select it. A
  2 GB phone in Tehran with data saver on gets `static`. `static` is therefore a mainstream tier and must be
  good-looking on its own, not a fallback.
- `styles.css` 493 to 525: the `static` rules are an allow-list of named classes, not a blanket
  `transition: none`. A new class is unaffected unless it is added there. The "static fade exception" the
  designers asked for needs no exception, only care about what gets listed.
- `test/ad-schedule.test.ts`: unit tests run with `node --test` and type stripping, no bundler. A testable
  module must be a `.ts` file with no runtime imports (type-only imports are fine) and no `@/` alias.
- `main.tsx`: `PlayerProvider` is the parent of `CollectionProvider`. The engine cannot read dislikes from
  the collection; they are pushed in through `setSkipIds`.
- `player.tsx` 794 to 807: at the natural end of a queue with repeat off the player stops. A 1-track station
  therefore plays one song and goes silent (it does not loop, as one critique assumed).
- `apps/web/index.html` line 9 has a static Persian `<title>`; changing `documentTitle` alone leaves the tab
  title Persian until the script runs.
- `seek-bar.tsx` 57 to 65: a `requestAnimationFrame` loop runs per SeekBar on `full` and `lite`, also while
  paused. `styles.css` 111: `--station` transitions as a registered colour on `<html>` on `full` and `lite`.
- `package.json` lists `react-router-dom`; nothing in `src` imports it.

---

## 1. Summary

1. The three-panel shell is deleted. The page is one centred column that scrolls as a document. Its first
   block is the hero player: a record (the disc), title, status line, seek bar, one transport row, one action
   row. On phones the hero is at the top, directly under a 44px top bar; there is no bottom tab bar.
2. Under the hero: **Up next** (5 suggestion rows; a tap on a row queues it; up to 4 picks in the order
   chosen; personal only, with an empty reserved slot for a future vote count), then Genres, DJ mixes, Yours.
3. **Random** opens a wheel in the hero's own stage; the same button becomes **Spin**; the wheel lands on a
   track drawn uniformly from every eligible track, the track starts, and the stage returns to the disc.
4. Seven built-in genres with bundled original SVG art, merged with manifest categories by id. Genres with
   no tracks are shown as a quiet "On the way" group. Track covers get more variety from CSS only.
5. Like and dislike (local only), cleaned titles from one function, English tab title in both languages,
   one rAF loop removed, glass cut to two surfaces.

Target version: **0.139.0**. Net new dependencies: 0 (one unused dependency removed). New network requests: 0.

Files expected to change (all under `apps/web/`):

| New | Changed | Deleted |
|---|---|---|
| `src/lib/title.ts`, `src/lib/wheel.ts`, `src/lib/suggest.ts`, `src/lib/next.ts`, `src/lib/genres.ts` | `src/lib/player.tsx`, `src/lib/collection.tsx`, `src/lib/use-shortcuts.ts`, `src/lib/route.ts` | `src/components/sidebar.tsx` |
| `src/components/hero.tsx`, `disc.tsx`, `up-next.tsx`, `wheel.tsx`, `dock.tsx`, `genre-art.tsx`, `genres.tsx` | `src/components/transport.tsx`, `seek-bar.tsx`, `art.tsx`, `toast.tsx`, `top-bar.tsx`, `mini-player.tsx`, `queue-list.tsx`, `cards.tsx`, `track-row.tsx`, `state-notice.tsx`, `shortcuts-dialog.tsx`, `playback-settings.tsx`, `share-button.tsx` | `src/components/now-playing.tsx` |
| `test/title.test.ts`, `wheel.test.ts`, `suggest.test.ts`, `next.test.ts`, `test/fixtures/titles.json` | `src/pages/home.tsx`, `src/pages/views.tsx`, `src/styles.css`, `src/i18n/en.ts`, `src/i18n/fa.ts`, `index.html`, `package.json` | `src/components/player-sheet.tsx` |

---

## 2. Decision log

Format per the skill. D1 to D3 are the brief's open decisions.

**DECISION D1: Up next is personal. Five suggestions, up to four queued picks, no crowd signal.**
Chosen: per-listener picks stored in `localStorage`; each row reserves an empty 44 by 20px slot for a vote count.
Rejected: a vote-count endpoint; any "popular" label.
Reason: owner decision; there is no radio backend, and a public unauthenticated endpoint is a security and abuse risk.
Dissent: none.
Revisit when: the owner approves a backend for the radio.

**DECISION D2: Built-in genre catalogue of seven, merged with the manifest by id; the client never assigns a track to a genre.**
Chosen: `lib/genres.ts` catalogue; manifest wins on name, colour and cover for a shared id; genres with zero tracks form an "On the way" group.
Rejected: filling genres by title or energy heuristics (tested by discovery against the live manifest: files "Let It Be" under Gym and a dance track under Love); a client alias `irani-party` to `persian-dance`.
Reason: a wrong label teaches the listener not to trust the categories; honest with the real library.
Dissent: none.
Revisit when: never for inference; the alias question disappears when Borjino re-keys the category.

**DECISION D3: One document scroll. Sidebar, right now-playing panel, now-playing side sheet, phone player sheet and phone tab bar are deleted. The transport bar and mini bar survive only as a dock.**
Chosen: hero first, sections below, dock when the hero's transport row is off screen or the route is not home.
Rejected: a slim icon sidebar on desktop; Up next beside the hero at 1440.
Reason: the owner said the shell "doesn't have a player"; the cure is fewer panels. A side column recreates the panel being deleted.
Dissent: none after round 2.
Revisit when: never.

**DECISION D4: No bottom tab bar on phones. The top bar is sticky and carries Home, Search, Library, language.**
Chosen: 44px sticky top bar (solid on `lite` and `static`).
Rejected: keeping the 56px tab bar (interaction, round 1); showing a bottom bar only together with the dock.
Reason: at 360 by 640 the tab bar and one Up next row cannot both exist under a real disc; with it the disc is 126px. The owner asked for the player at the top and Up next under it.
Dissent: interaction (conceded): search becomes a top-corner reach on a tall phone. Accepted as the cost; search is secondary to play, pick and spin.
Revisit when: a fourth top-level destination exists.

**DECISION D5: One disc token, sized from the viewport height so the fold rule holds.**
Chosen: `--disc` as specified in section 6. Fold rule: at 360 by 640 the whole hero, the Up next header and one full 64px row are visible. When the browser chrome eats height, priorities are: whole hero through the action row; disc never under 168px; then the row. The row gives way first, never the transport.
Rejected: fixed sizes 300 / 240 / 208 / 168 (discovery); `--stage: min(86vw, 44dvh, 340px)` (visual, withdrawn: no Up next row fits); a 452px hero ceiling (yields a 154px disc).
Reason: brief items 1 and 3 together; a clamp is a rule, four sizes are four points.
Dissent: discovery wanted the stricter 452px ceiling so more of Up next shows; the same fold rule is met with a 200px disc once the slack is assigned.
Revisit when: never.

**DECISION D6: The hero title is one line when the viewport is short, two lines otherwise.**
Chosen: title block 56px under 700px of height on phones (64px under 800px on desktop); 86px (100px desktop) otherwise. Fixed height per breakpoint so nothing below moves.
Rejected: two lines plus artist in 64px (interaction, round 1): three Vazirmatn lines in 64px is a 14px title.
Reason: Persian line heights are not negotiable; the disc is the hero, and the full title is always in the accessible name.
Dissent: interaction preferred two lines everywhere with a 182px disc.
Revisit when: never.

**DECISION D7: Up next is the same row component at every width; two columns from 1024px.**
Chosen: rows of 64px; one column under 1024px; two columns in row-major order from 1024px, the sixth cell holding the "Then: {station}" disclosure.
Rejected: five tiles in one row (interaction and discovery in round 1; the visual designer conceded to it in round 2); five stacked 144px tiles.
Reason: the longest real title is 62 characters. A two-column row gives the title 340px or more on one line; a 188px tile gives it two short lines. One component, one recipe, one test. Four rows are above the fold at 1024 by 768 and 1440 by 900.
Dissent: discovery: tiles would show all five above the fold, and the brief says "about 5 the listener can choose between". Fair; the fifth row starts 8px under the fold at 1440 by 900.
Revisit when: the manifest carries real cover images that deserve tile area.

**DECISION D8: The whole row is one toggle. Picked rows stay where they are and show their number. No "Clear picks" button.**
Chosen: `<button aria-pressed>` per row; press picks, press again un-picks and renumbers; nothing is backfilled at pick time; the list refills when a pick is consumed, the track changes, or "New suggestions" is pressed (unpicked rows only). Next plays pick number 1.
Rejected: "the picked row leaves the list and the slot backfills" (discovery, round 1): it removes the focused button, leaves no surface for the number or the un-pick, and a second tap on the same spot picks a different track. A separate 44px pick button plus a row body with undefined behaviour (visual). A "Clear" button (saves at most 3 taps, costs a permanent 44px target).
Reason: accessibility (focus never lost) and one action per row.
Dissent: none after round 2.
Revisit when: never.

**DECISION D9: Suggestions change only on the listener's timing.**
Chosen: recompute on track change, station change, dislike and refresh. On an automatic track change the visible swap waits while a pointer is down in the section and for 1000 ms after the last pointer or key event there. Rows ignore presses during the 140 ms fade-out; content swaps at the midpoint.
Rejected: recompute whenever `current.id` changes, immediately.
Reason: a track ending while the thumb travels to row 3 must not change what row 3 is.
Dissent: none.
Revisit when: never.

**DECISION D10: Wheel fairness is winner-first: one unbiased draw over every eligible track, then decoys.**
Chosen: `drawWheel` in `lib/wheel.ts`: the winner is one uniform draw over the whole eligible set E; then N-1 decoys are drawn uniformly from the rest; the winner's sector index and the wheel's start angle are independent uniform draws. Drawn when the wheel opens and after every landing; re-validated at the Spin press (if the winner or any shown track is no longer eligible, the wheel is redrawn before the animation, with a 140 ms label fade). No label ever changes during a spin.
Rejected: sample N, then pick among the N at the Spin press (interaction and visual in round 1; discovery's final position).
Reason: both orders give every track exactly 1/|E| (shown by two reviewers: `1/(N*C(|E|,N)) = 1/(|E|*C(|E|-1,N-1))`). Winner-first is the literal quality-bar wording, is one auditable draw, and is the only order in which duplicate labels can be removed without touching the odds (D14).
Dissent: discovery: "the result is fixed when Random is pressed and Spin is theatre". Stated fairly, that is true of the mechanism and invisible to the listener; the start angle is random so the resting wheel gives nothing away, and the draw is repeated at the press whenever the eligible set changed.
Revisit when: never.

**DECISION D11: Sector count follows the wheel's diameter, not the viewport width.**
Chosen: N = 12 when the wheel is 320px or more, otherwise 8; never more than the number of distinct eligible titles; minimum 3. Read once when the wheel opens. Labels 13px at 12 sectors, 15px at 8 or fewer.
Rejected: 8 under 768px and 12 above; 12 everywhere with a spacing guard.
Reason: 13px Persian needs about 24px of arc at the label's inner end, which needs a 306px wheel. A 360 by 800 phone has room for 12 and the owner asked for "many track names"; a 360 by 640 phone does not.
Dissent: interaction preferred one count for one caption and one test.
Revisit when: never.

**DECISION D12: The pointer is at 3 o'clock, physical right, in both languages. No label is flipped.**
Chosen: all labels share one orientation along their spoke; the winner rests horizontal and upright beside the notch.
Rejected: pointer at 12 o'clock; 180-degree flip of labels on the lower half.
Reason: "lower half" belongs to the screen, not to a wheel that turns: a baked flip lands half the winners upside down. A radial label is upright only on the 3 o'clock spoke, and Persian has no vertical reading convention.
Dissent: interaction (conceded): a top pointer is the convention.
Revisit when: never.

**DECISION D13: Landing is decided by a timer started in the Spin press. `transitionend` is cosmetic.**
Chosen: `setTimeout(spinDuration + 50)` is authoritative for play, announcement, highlight and return; the handler is idempotent. `transitionend` may only drop `will-change` and normalise the angle. `static`: timer 280 ms.
Rejected: `transitionend` as the landing signal (visual, round 1, withdrawn).
Reason: `transitionend` does not fire in a hidden tab, on a cancelled transition, or when a rule turns transitions off; the listener this product is built for locks the phone mid-spin.
Dissent: none.
Revisit when: never.

**DECISION D14: Duplicate titles never appear twice on one wheel; the odds are untouched.**
Chosen: decoys skip any track whose `titleKey` equals the winner's or one already shown. If fewer distinct titles exist than N, the wheel has that many sectors (minimum 3).
Rejected: one merged label across adjacent equal sectors (discovery's fallback under sample-first); accepting identical wedges.
Reason: 33 of 199 eligible tracks are titled "famous singer"; under a naive sample 39% of 8-sector spins and 62% of 12-sector spins show repeated labels. Under D10 the decoys are display only, so filtering them changes no track's chance.
Dissent: discovery: a wider wedge would show a duplicated song's doubled chance honestly. True, and not worth a second sector geometry; the real fix is at the source (section 12).
Revisit when: the library is retitled.

**DECISION D15: Wheel scope is the current station when it has 8 or more eligible tracks, otherwise All music, and the plate says which. No scope control. No wheel under 3 eligible.**
Chosen: automatic widening with the caption "From All music"; with 1 or 2 eligible in the whole library Random plays one directly with a toast; with 0 it is `aria-disabled` with a reason. A widened spin plays through `playStation('all', winnerId)`, so the station chip changes with it.
Rejected: a "This station | All music" segmented control in the plate (no room: it left 32px for a two-line readout); a 2-sector wheel; Random disabled in a 1-track category (it would kill the owner's feature in three of four manifest categories).
Reason: one primary action; honest with the library.
Dissent: discovery wanted to keep the scope control because it becomes meaningful as genres fill.
Revisit when: at least three genres have 8 or more tracks.

**DECISION D16: The wheel borrows the stage in place. Random becomes Spin in the same slot. Result hold 1400 ms.**
Chosen: no `Overlay`, no route, no focus trap; the wheel covers the disc, title, status and seek slots (they keep their boxes, `visibility: hidden` and `inert`); the transport and action rows do not move by a pixel; the plate under the wheel is the status element while the wheel is open. Audio starts at landing. Hold 1400 ms (`static` 1600 ms), skipped by Close, Escape, or pressing the button.
Rejected: a modal wheel (pause becomes unreachable, needs a focus trap and return); a wheel confined to the disc's box (238px on a 360px phone, 74px labels); holds of 900 ms (too short for a two-line Persian title) and 1600 ms on moving tiers (the spin already built the pause).
Reason: one hero; the wheel replaces it and gives it back; "tap, tap, music" on one spot.
Dissent: the two authors swapped positions on the hold in round 2 (each conceded to the other); 1400 ms is the director's call.
Revisit when: never.

**DECISION D17: The record rests during ads and during buffering. One buffering animation, on PLAY.**
Chosen: rotation only while `playing && !loading && !ad && !issue`, with hysteresis: the buffering look (disc coasts to rest, ring half amber, status text) is entered after 400 ms of continuous stall and left at once when audio advances. PLAY always shows intent (`wantPlay`); buffering is an arc around PLAY shown after 150 ms, never a replacement of the glyph. During an ad the record shows a neutral label with the word "Advertisement"; the ring stays hairline; the equaliser, the Pause glyph and the status line say that sound is on.
Rejected: a spinning record during ads; a pulsing ring on the disc as a second buffering animation; the spinner replacing the play glyph (today's behaviour, the lying button).
Reason: state is sacred. The record means "this track is advancing". On a throttled link `waiting` fires several times a minute; without hysteresis each stall is 1.5 s of choreography.
Dissent: the quality bar says "the disc does not spin while audio is not advancing", and for up to 400 ms it does. Waived by the director for exactly that window (section 11, gate).
Revisit when: never.

**DECISION D18: In `fa` the timeline mirrors. One rule: forward is inline-end.**
Chosen: Next, the seek buttons, the seek fill, the slider's arrow keys and the global arrow keys all treat inline-end as forward. In `fa` the fill grows from the right, elapsed time is on the right. Clock strings stay one LTR run. The two `dir="ltr"` wrappers in `seek-bar.tsx` are removed.
Rejected: keeping the LTR timeline island (today's deliberate behaviour: `seek-bar.tsx` 85 and 152, `use-shortcuts.ts` 7).
Reason: the brief makes the transport arrows mirror. Keeping the island then puts "Next points left" 60px under "time runs right" and forces seek-forward and Next onto opposite sides of PLAY. The team quality bar already says seek direction mirrors.
Dissent: the source comment and common media practice (video players and messaging apps keep time left-to-right, and listeners have learned Right = forward). This is the strongest losing argument in the round. To keep the decision cheap to reverse, the direction is read from one constant, `TIMELINE_FOLLOWS_DIR` in `seek-bar.tsx`, used by the fill origin, the pointer maths, the seek buttons' order and the shortcut mapping.
Revisit when: listeners report seeking the wrong way, or the owner prefers the media convention. Flipping the constant must also un-mirror the two seek buttons.

**DECISION D19: Eyes and ears get the same cleaned title. The raw title stays reachable and searchable.**
Chosen: `displayTitle()` feeds every visible slot, every accessible name, every announcement and the share text. It is never truncated for assistive tech. The raw manifest title is used for search matching and is printed on the track page (`#/track/<id>`) as "Original title: ..." when it differs.
Rejected: raw titles for announcements (interaction); raw only in the `title` attribute (discovery, round 1): not exposed on touch and read inconsistently.
Reason: hearing "left bracket MusicViral dot ir right bracket" on 93 of 200 track changes is noise sighted listeners are spared; that is a parity failure. Cleaned is not truncated.
Dissent: interaction: the cleanup is a lossy heuristic and a screen-reader user cannot see what was removed. Answered by the track-page line and the fixture test over all 200 live titles.
Revisit when: titles are cleaned at ingest.

**DECISION D20: `displayTitle` removes the two known site tags that carry no domain.**
Chosen: a fixed, case-insensitive, two-entry list in `lib/title.ts`: `nicmusic`, `sunmusicdaily`. A new entry requires a fixture line and a line in the owner follow-ups.
Rejected: no list (23 titles keep "(nicmusic)", including the quality bar's own test title); an open-ended denylist.
Reason: both other proposals and one acceptance criterion assumed the tag was gone; 110 of 200 titles are cleaned instead of 93.
Dissent: discovery (conceded): a denylist in the client grows.
Revisit when: titles are cleaned at ingest; then delete the list.

**DECISION D21: One title module, `lib/title.ts`, with the rule in section 4.3.**
Chosen: `displayTitle`, `displayArtist`, `titleKey`, plus `seriesKey` and `hashIndex` moved here from `player.tsx` so the pure modules can be tested without the engine.
Rejected: two specs (`lib/title.ts` and `lib/titles.ts`) that disagreed.
Reason: every slot must truncate the same string.
Dissent: none.
Revisit when: never.

**DECISION D22: Cover art is two layers of one system.**
Chosen: genre tiles use eight inline SVG motifs (seven genres plus one generic), bright and centred. Track covers use three CSS axes (10 hues, 6 faint ground motifs, 2 tones), keyed by series, otherwise by track id. A category's manifest colour no longer paints its tracks' covers; it colours the tile and nothing else. Below 112px a cover shows an episode number or no words at all. A cover is wordless at every size when the cleaned title has no letters or equals the artist field.
Rejected: "track covers unchanged" (145 covers in one hue, 33 reading "famous"); hue keyed by artist (56 tracks share two artist strings); the visual designer's seven watermark tile motifs (1.3:1, invisible).
Reason: no cover images exist; generated art carries every cover and must stay distinguishable across 145 rows. Cost: about 8 KB raw SVG and about 40 lines of CSS, no request.
Dissent: none after round 2.
Revisit when: the manifest carries cover images.

**DECISION D23: The brand gradient is on PLAY and nowhere else in the page body.**
Chosen: Random is a quiet pill; as Spin it becomes a filled `--foreground` pill with `--background` text; genre tile play buttons are a dark scrim circle.
Rejected: gradient on Spin (visual, round 1: "never visible together" is false in the borrowed-stage model, where PLAY sits 60px above Spin); gradient play discs on up to 12 tiles.
Reason: one meaning per colour; the gradient says "this starts the music".
Dissent: none.
Revisit when: never.

**DECISION D24: A station that cannot continue hands over to All music, and says so first.**
Chosen: the engine's single `peekNext` rule: (1) the first pick; (2) the next queue entry that is not disliked, not failed and not the track being left; (3) if there is none, or the station has fewer than 4 tracks and its end was reached with repeat off, the next eligible track of All music, with the station switched to All music and a toast "Playing from All music"; (4) the dislike filter is ignored only when nothing in the whole library is eligible. The "Then:" line under Up next names what comes next before it happens.
Rejected: "if every track in the queue is disliked, ignore the filter for that queue" (interaction, round 1): disliking the only track of a 1-track category restarted it under a toast promising it would not return. Leaving the current behaviour: a 1-track station plays one song and goes silent.
Reason: quality bar ("disliked tracks never appear"); a radio does not go silent after one song. Three of the four manifest categories have 1 or 2 tracks.
Dissent: none.
Revisit when: small categories are filled.

**DECISION D25: Dislike skips now and has a 6-second Undo that restores track and position.**
Chosen: while playing, dislike marks and advances; Undo clears the mark and calls `restore`. While paused it only marks. Never a confirm dialog, never red, never deletes.
Rejected: dislike without skipping (reads as "nothing happened").
Reason: the listener wants the track gone now; the mis-tap is covered by Undo.
Dissent: none.
Revisit when: never.

**DECISION D26: The seek bar's rAF loop is removed in v0.139.**
Chosen: the fill moves by `transform: scaleX()` with `transition: transform 250ms linear` between `timeupdate` ticks; the transition is off while dragging and for the frame of a seek or track change; `static` sets the value directly.
Rejected: leaving it (it is a second loop that runs on phones while paused).
Reason: budget: zero rAF loops beyond the analyser. This helps the `lite` listener more than anything added in this release.
Dissent: none.
Revisit when: never.

**DECISION D27: `--station` animates as a colour on `full` only. The hero's ambient tint cross-fades with two opacity layers.**
Chosen: the registered-property transition on `<html>` is limited to `html.motion-full.has-prop`; on `lite` and `static` the colour snaps at the track change. The hero tint is two stacked layers keyed by track, opacity only, 800 ms.
Rejected: keeping the document-wide transition on `lite` (an animated gradient stop that restyles the whole document for 800 ms after every track change).
Reason: budget: no animated gradient; the phone pays nothing.
Dissent: none.
Revisit when: never.

**DECISION D28: On `static` the wheel result uses two 140 ms opacity fades. Approved.**
Chosen: rotation classes are listed in the `static` allow-list; the wheel's opacity fade is not. Correctness never depends on the fade (D13).
Rejected: an instant swap (the brief asks for "a short fade and the result").
Reason: brief. Source check: this is not an exception to a blanket rule; the list is by class.
Dissent: none.
Revisit when: never.

**DECISION D29: Every live tile behaves the same; empty genres are a group, not seven doors.**
Chosen: live tile body is a link to the station page; a sibling 44px button plays. "On the way" is one inset panel after the live grid holding the seven (or fewer) small covers at 55% opacity with names and an always-visible caption; its items are not focusable and not links.
Rejected: tiles of 1 to 3 tracks whose whole body plays (identical-looking tiles doing different things, and replacing the music with no undo); seven full-size "coming soon" tiles (four rows of closed doors on a phone); hiding empty genres (the owner asked for these seven with images); a plain text list with 28px icons on phones (interaction).
Reason: state clarity; the owner sees all seven images on day one; the listener sees one footnote.
Dissent: interaction: on touch a small cover still looks tappable and a tap does nothing. Mitigated by the shared panel, the caption and the missing play button; accepted as residual.
Revisit when: never; the group shrinks by itself as genres are tagged.

**DECISION D30: The browser tab title is English in both languages.**
Chosen: `Afrows Radio: Persian music & DJ mixes` in `en.ts`, `fa.ts` and the static `<title>` of `index.html`.
Rejected: n/a (owner decision).
Reason: owner decision.
Dissent: none. Revisit when: never.

**DECISION D31: The disc is tap-only and not scrubbable.**
Chosen: a tap toggles play; `aria-hidden`, `tabindex="-1"`, `touch-action: auto`, no pointer-move handler.
Rejected: drag to seek or scratch (hijacks vertical scroll on a phone, cannot map both a 3-minute song and a 58-minute mix, and fights the coast transition).
Reason: no gesture-only feature; vertical scroll is never trapped.
Dissent: none. Revisit when: never.

**DECISION D32: Glass on `full` is the top bar and overlay dialogs. Nothing else.**
Chosen: the dock and the toast are solid on every tier (both animate in, and an animating surface may not be blurred).
Rejected: a glass dock (visual, round 1, withdrawn); the current glass toast.
Reason: `backdrop-filter` on at most two non-animating surfaces.
Dissent: none. Revisit when: never.

**DECISION D33: Home keeps five sections. "Browse by mood" and the 200-row list leave home.**
Chosen: Up next, Genres, DJ mixes (the long tracks), Yours (liked, recent; hidden when both are empty), and one "All {n} tracks" link. Energy stays as a filter on `#/all` and station pages. Lists longer than 30 rows render 30 at a time.
Rejected: keeping the mood row (three more tiles built on the least reliable manifest field, competing with Genres); the 200-row dump on home.
Reason: with 145 of 200 tracks in one category every extra shelf repeats the same tracks.
Dissent: none. Revisit when: never.

**DECISION D34: The artist field is never an input.**
Chosen: not used for suggestions, cover hue, row names or row meta. The hero shows it only when `displayArtist` returns text.
Rejected: "same artist" scoring; artist-keyed hue; "{title}, {artist}" row names.
Reason: 33 tracks carry "famous singer", 23 a download-site name, 19 nothing. "Play next: famous singer, famous singer" is what the row name would say.
Dissent: none. Revisit when: the artist field is real.

**DECISION D35: Genre names, order and hues.**
Chosen: section 4.5. Persian names are the listener's own words (شاد ایرانی, شاد خارجی, رپ و هیپ‌هاپ, باشگاه, بی‌کلام). English keeps the owner's wording ("Foreign dance", "Love"). Hues are 44 degrees apart outside the amber band; Persian dance is turquoise.
Rejected: "International dance" (longest label, wraps at tile size, and not the owner's word); rose for Persian dance; any six-fold or eight-point figure (hexagram and Rub el Hizb readings); two overlapping circles for Love (a payment-brand mark); a 4 by 4 pad grid (a device silhouette); ascending chevrons (rank insignia).
Reason: Persian is not a translation; art carries no flag, logo, religious or political form.
Dissent: discovery preferred "International dance" for diaspora listeners.
Revisit when: the owner asks.

**DECISION D36: The wheel and the genre art ship in the main bundle.**
Chosen: no lazy chunk.
Rejected: a lazy chunk (visual): the first Random press would wait on a request that may stall on a throttled link, for about 3 KB gzipped.
Reason: "tap, tap, music".
Dissent: none. Revisit when: never.

**DECISION D37: During an ad nothing moves, nothing disappears, and only controls dim.**
Chosen: next, prev, both seek buttons, the slider, like, dislike, Random or Spin, rows, refresh and tile play buttons are `aria-disabled="true"` (focusable, never `disabled`, never `inert`), described by one status element. Row titles keep full contrast; only the pick indicator dims. Pause works.
Rejected: rows at 40% or 45% opacity (text falls to about 2:1 while the listener reads it for 20 seconds); `inert` on controls (drops focus to `<body>` when the ad starts).
Reason: accessibility; no layout jump.
Dissent: none. Revisit when: never.

**Owner-level decisions already made (recorded, not reopened):** English tab title in both languages (D30); the seven categories with images (D2, D35); mobile player at the top (D3, D4); Up next of 5 with up to 4 picks, personal, vote slot reserved and empty (D1); a wheel spin returns to the disc (D16).

---

## 3. Page map

Shared: `body` scrolls; `html, body { overflow: hidden }` and the `.shell` grid are removed. One column,
`max-width: 1120px`, centred, side padding 16px (24px from 768px). No nested scroll area except the queue
disclosure (max 320px). DOM order is visual order in both directions. Section order is identical at every
width: hero, Up next, Genres, DJ mixes, Yours, All tracks link. Everything below Up next has
`content-visibility: auto`.

Row heights used everywhere (px):

| Row | Phone and tablet (under 1024) | Desktop (1024 and up) |
|---|---|---|
| Top bar (sticky) | 44 | 56 |
| Hero top padding | 8 | 12 |
| Disc | `--disc` | `--disc` |
| Gap | 8 | 12 |
| Title block (title + sub line) | 56 when height under 700, else 86 | 64 when height under 800, else 100 |
| Status line (4 gap + 20) | 24 | 24 |
| Seek | 44 | 44 |
| Transport (8 gap + 72) | 80 | 80 |
| Actions (8 gap + 48) | 56 | 56 |
| Up next header (8 gap + 44) | 52 | 52 |
| Suggestion row / gap | 64 / 8 | 64 / 8 |
| Up next status line | 20 | 20 |

### 3.1 Phone 360 by 640 (`fa`, `lite`, the design target)

```
y=0    top bar 44 (sticky, solid)     [brand mark = Home] ........ [search 44][library 44][language 44]
y=52   disc 200, centred               share 44 (stage start corner)   settings 44 (stage end corner)
y=260  title, 1 line (30) + sub line "artist · station" (26)
y=320  status line 20 (reserved, never collapses)
y=340  seek 44:   elapsed | slider | total
y=392  transport 72:   [seek-back 48] [prev 48] [ PLAY 72 ] [next 48] [seek-fwd 48]   (12 gaps = 312 wide)
y=472  actions 48:     [dislike 48]      [ Random pill 148 x 48 ]      [like 48]
y=528  Up next header 44:  h2 | chip | [New suggestions 44]
y=572  suggestion row 1 (64)  ..... ends y=636                               fold at 640
       rows 2 to 5, status line 20, "Then: {station}" disclosure 44
       Genres: live tiles 2 across; "On the way" panel, 4 across
       DJ mixes: rows, first 5 + "Show 5 more"
       Yours: Liked (3 rows + link), Recently played (3 rows + link)
       [ All 200 tracks ]          bottom padding 80 (room for the dock)
```

In `fa` the whole map mirrors except the disc, the wheel and the play triangle: brand at the right, Next at
the left of PLAY pointing left, like at the left end of the action row.

Above the fold: the whole hero, the Up next header, one full row. At 360 by 560 (browser chrome showing):
disc 168, hero ends at y=488, header visible, no row. At 390 by 844: disc 281, PLAY centre at 64% of the
height, action row at 72%, two rows visible.

### 3.2 Desktop 1440 by 900 (`full`)

```
y=0    top bar 56 (sticky, glass): brand | Home | search field (max 480) | Library | shortcuts | language
y=68   hero column 640 wide, centred, no card behind it: disc 324; share and settings in the stage corners
y=404  title 2 lines + sub (100) / status 24 / seek 44 (max 640)
y=572  transport 72: side buttons 56, PLAY 72
y=652  actions 48:  [shuffle][repeat] ..... [dislike][ Random ][like] ..... [volume]
y=716  Up next header 44
y=760  rows 1 2 / rows 3 4 (two columns, 552 wide each) ..... ends y=896          fold at 900
       row 5 | "Then: {station}" disclosure
       Genres: live tiles 6 across (172 square); "On the way" panel, 7 across (112)
       DJ mixes 5 across, 2 rows / Yours / All tracks link
```

1024 by 768 (`lite` on most laptops): disc 228, title 1 line (64), four rows above the fold, live tiles 5
across, wheel 284px with 8 sectors. The side margins stay empty; the backdrop shows there.

### 3.3 Sub-routes and the dock

`#/station/<id>`, `#/all`, `#/library`, `#/search`, `#/track/<id>` render in the same column without the
hero. The dock (existing `MiniPlayer` under 768px, 64px; existing `TransportBar` from 768px, 80px) is fixed
to the bottom when the route is not home, or when the hero's transport row is off screen (one
`IntersectionObserver`, no scroll listener). Activating the dock's title area goes to `#/`, scrolls to the
top and focuses PLAY. The dock ignores presses for its first 300 ms on screen. `#/latest` resolves to `#/all`.
`#/track/<id>` on home cues the track into the hero (existing `cueTrack`).

### 3.4 Fate of every element of the old shell

| Old element (file) | Fate | Where its function lives |
|---|---|---|
| Sidebar nav and quick list (`sidebar.tsx`) | Deleted | Top bar (Home = brand, Search, Library); "Yours" section |
| Phone tab bar (`TabBar` in `sidebar.tsx`) | Deleted | Sticky top bar |
| Now-playing panel and side sheet (`now-playing.tsx`) | Deleted | Hero. `LibraryState` and `PlaybackNotices` move to `state-notice.tsx`; `Cover` is replaced by `disc.tsx` |
| Phone player sheet (`player-sheet.tsx`) | Deleted | The hero is the full player |
| `TransportBar` (`transport.tsx`) | Dock from 768px | Loses the now-playing toggle; keeps the `extra` slot for playback settings |
| `MiniPlayer` (`mini-player.tsx`) | Dock under 768px | Main area: `player.backToPlayer`; no `aria-haspopup` |
| Top bar (`top-bar.tsx`) | Kept, sticky | Search field from 768px, search button under it; Library button; shortcuts button on fine pointers |
| `QueueList` | Kept, relocated | Inside the "Then: {station}" disclosure, rendered only when open, 60 rows at a time |
| Shuffle, Repeat | Demoted | Phone: playback-settings popover and keys S, R. Desktop: start of the action row |
| Volume | Unchanged | Desktop only, end of the action row |
| `ContinueCard` (`views.tsx`) | Merged | Before first play the hero shows the resume track and "From 12:40" in the status line; PLAY calls `resume()` |
| `StationsShelf` | Merged | Genres section |
| `MoodBrowse` | Removed from home | `EnergyFilter` on `#/all` and station pages |
| `MixesList` on home | Removed from home | DJ mixes shelf and the All tracks link |
| Polite live region (`home.tsx`) | Kept | The single announcement channel besides the toast |
| `Overlay` | Kept | Shortcuts dialog and playback settings only. The wheel does not use it |

---

## 4. Component tree

```
App
  Backdrop                                reused (backdrop.tsx); RTL background-position override removed
  Home (pages/home.tsx)                   changed: document scroll, route switch, live region, SkipBridge
    TopBar                                changed (top-bar.tsx)
    Hero            [home route only]     NEW hero.tsx       usePlayer, useCollection, useToast
      Stage
        ShareButton, PlaybackSettingsButton   reused; hidden while the wheel is open
        Disc                              NEW disc.tsx       props: track, state; calls toggle()
          TrackArt variant="label"        changed (art.tsx)
        Wheel + WheelPlate                NEW wheel.tsx      lib/wheel.ts; calls playStation(scopeId, winnerId)
      TitleBlock                          h1 (cleaned title), sub line, Equalizer (reused)
      StatusLine                          role="status"; PlaybackNotices content (state-notice.tsx)
      SeekBar tall                        changed (seek-bar.tsx)
      TransportRow                        SeekButton (NEW in transport.tsx), PrevButton, PlayButton, NextButton
      ActionRow                           DislikeButton (NEW in transport.tsx), RandomButton (in wheel.tsx),
                                          LikeButton; desktop adds ShuffleButton, RepeatButton, VolumeControl
    UpNext          [home route only]     NEW up-next.tsx    lib/suggest.ts; togglePick, picks, upNext
      SuggestionRow x up to 5             TrackArt thumb (reused)
      ThenDisclosure -> QueueList         reused (queue-list.tsx)
    Genres                                NEW genres.tsx     lib/genres.ts; playStation
      GenreTile -> GenreArt               NEW genre-art.tsx
      SoonPanel
    DjMixes, Yours, AllTracksLink         in pages/views.tsx (HomeView), built on TrackRow / TrackCard
    View (sub-routes)                     changed views.tsx: kind control, incremental rows, hidden list
    Dock                                  NEW dock.tsx       wraps MiniPlayer / TransportBar; IntersectionObserver
  ToastProvider                           changed (toast.tsx): onAction, durationMs
```

New primitives and their one-sentence reasons: `disc.tsx` (the hero object the owner asked for);
`wheel.tsx` (the owner's random mode); `up-next.tsx` (the owner's picker; `queue-list.tsx` lists a queue, it
does not rank or pick); `genre-art.tsx` (the seven images); `dock.tsx` (one visibility rule for two existing bars).

### 4.1 Engine additions: `lib/player.tsx`

Nothing here adds a second playback path. `advance`, `next`, the crossfade preload and the "Then:" line all
read one result from `peekNext` (`lib/next.ts`).

```ts
// added to PlayerState
wantPlay: boolean;                                   // the existing wantPlayRef, exposed as state; drives the PLAY glyph
picks: readonly string[];                            // track ids, max 4, in the order chosen; persisted in 'afrows.picks'
togglePick: (id: string) => 'added' | 'removed' | 'full' | 'blocked';   // 'blocked' during an ad
upNext: { track: Track; source: 'pick' | 'station' | 'all' } | null;    // what advance() will play; null = stops
setSkipIds: (ids: ReadonlySet<string>) => void;      // disliked ids, pushed in by SkipBridge
restore: (point: { stationId: string; trackId: string; time: number }) => void;   // dislike Undo; reuses resume() internals
```

Behaviour changes: `advance(manual)` applies `peekNext`. A consumed pick is inserted at `position + 1` in the
queue (a later duplicate of it is removed) and started, so Prev, the queue list and the resume point keep
working. `leave` switches the station to `all` and starts the returned track. `picks` are validated on read
with the existing id regex and dropped when the track left the library. Repeat-one: automatic advance repeats
and picks wait; Next consumes a pick. `trackStationColor` returns `oklch(0.57 0.13 H)` with `H = coverHue(track)`
(section 6) and no longer uses the category colour. `seriesKey` and `hashIndex` are imported from
`lib/title.ts` and re-exported.

### 4.2 Collection additions: `lib/collection.tsx`

```ts
disliked: readonly string[];                         // key 'afrows.disliked', MAX_DISLIKED = 500, same readIds / writeIds
isDisliked: (id: string) => boolean;
setDisliked: (id: string, on: boolean) => void;      // on = true removes the id from liked; toggleLike clears a dislike
```

`SkipBridge` in `home.tsx`: `useEffect(() => player.setSkipIds(new Set(disliked)), [disliked])`.

### 4.3 Pure modules (no runtime imports; tested with `node --test`)

```ts
// lib/title.ts
export function displayTitle(raw: string): string;
export function displayArtist(artist: string, title: string): string;   // '' when it should be hidden
export function titleKey(raw: string): string;       // dedupe key
export function hasLetters(text: string): boolean;   // /\p{L}/u
export function isLong(durationSec: number | null | undefined): boolean;   // >= 600
export function seriesKey(title: string): string;    // moved unchanged from player.tsx
export function hashIndex(id: string): number;       // moved unchanged from player.tsx
```

`displayTitle`, in this order:
1. Remove any bracketed group `(...)`, `[...]`, `{...}` whose content contains a domain-like token
   (`/[\p{L}\p{N}-]+\.(ir|com|net|org|site)\b/iu`) or, after trimming, equals a site tag (`nicmusic`,
   `sunmusicdaily`; case-insensitive).
2. Remove a trailing separator plus bare domain (`_Gratomic.com`, `~ Music-Fa.Com`, `-musicdel.ir`).
3. Remove a trailing `@handle`.
4. Replace `_` with a space; if the result then has no whitespace at all, replace `-` with a space.
5. Collapse whitespace; trim leading and trailing separators (`-`, `_`, `|`, `~`, `·`).
6. If fewer than 2 characters remain, return the trimmed original.

It never guesses artists, reorders words, changes case, or removes "(Remix)" / "(Remastered)". Fixtures that
must pass: "Dokhte Bandar Naze Vala Hamegi Begin Mashala [ MusicViral.ir ]" gives "Dokhte Bandar Naze Vala
Hamegi Begin Mashala"; "Boombastic-Shaggy- (nicmusic)" gives "Boombastic Shaggy"; "Tehran Nights episode
12(Shahreahang.com)" gives "Tehran Nights episode 12"; "Sarajevo (Blackmill Remix)_Gratomic.com" gives
"Sarajevo (Blackmill Remix)"; "Smells-Like-Teen-Spirit" gives "Smells Like Teen Spirit"; "20" stays "20";
"famous singer" stays "famous singer".

`displayArtist(artist, title)`: `displayTitle(artist)`; returns `''` when that is empty, has no letters, or
its `titleKey` equals the title's. `titleKey(raw)`: `displayTitle(raw)`, lower-cased, NFKD, every run of
characters outside `\p{L}\p{N}` replaced by one space, trimmed.

```ts
// lib/wheel.ts
export type Uint32Source = () => number;              // uniform integer in [0, 2^32)
export function cryptoSource(): number;               // crypto.getRandomValues; Math.random only if crypto is missing
export function randomInt(n: number, src: Uint32Source): number;   // rejection sampling, no modulo bias
export const WHEEL_MIN = 3;
export const WHEEL_WIDEN_BELOW = 8;
export interface WheelEntry { id: string; key: string }             // key = titleKey
export interface WheelDraw {
  winnerId: string;
  shownIds: readonly string[];   // sector order, clockwise from sector 0
  winnerIndex: number;           // index of winnerId in shownIds; uniform over the sectors
  startAngle: number;            // degrees, uniform in [0, 360), independent of the winner
  jitter: number;                // uniform in [-0.35, 0.35], fraction of one sector, cosmetic
}
export function drawWheel(eligible: readonly WheelEntry[], sectors: number, src: Uint32Source): WheelDraw | null;
export function finalAngle(draw: WheelDraw, turns: number): number;
```

`drawWheel`: returns `null` when `eligible.length < WHEEL_MIN`. Winner = `eligible[randomInt(eligible.length)]`.
Decoys: a partial Fisher-Yates walk over the rest, accepting an entry only if its `key` differs from the
winner's and from every accepted decoy's, until `sectors - 1` are accepted or the rest is exhausted. The
winner is inserted at `randomInt(count)`. Geometry: with the wheel at rotation 0, sector `i` spans
`[i*s, (i+1)*s)` degrees clockwise from the pointer (3 o'clock), `s = 360 / count`; its label sits on the
spoke at `(i + 0.5) * s`. `finalAngle = startAngle + turns*360 + mod(-(winnerIndex + 0.5 + jitter)*s - startAngle, 360)`.
The wheel always turns clockwise.

```ts
// lib/suggest.ts
export interface SuggestTrack {
  id: string; key: string; series: string; categories: readonly string[];
  long: boolean; lettered: boolean; energy?: number; bpm?: number;
}
export interface SuggestInput {
  tracks: readonly SuggestTrack[];       // the whole library
  currentId: string;
  stationId: string;                     // 'all' or a category id
  liked: ReadonlySet<string>; disliked: ReadonlySet<string>; unavailable: ReadonlySet<string>;
  recent: readonly string[];             // most recent first, max 20
  picks: readonly string[];              // excluded and never duplicated
  slots: number;                         // how many unpicked rows to fill (0 to 5)
  salt: number;                          // per page load, in memory; + refresh count
}
export interface Suggestion { id: string; reason: 'close' | 'widened' | 'wildcard' }
export function suggest(input: SuggestInput): { items: Suggestion[]; widened: boolean };
```

Rules, in order:
1. **Exclude** the current track, disliked ids, picked ids, unavailable ids, and every track whose `key`
   equals the current track's or a pick's.
2. **Scope** = tracks of `stationId` when it is a category, else the whole library.
3. **Score**: in the current category +3; station is All music and shares a category with the current track
   +2; same non-empty `series` +2; energy known on both and difference 0 / 1 / 2 or more: +2 / +1 / 0; energy
   unknown on either +0.5; bpm known on both and within 8: +1; liked +1; in `recent` -3; not `lettered` -2;
   jitter +0 to +1 from a deterministic hash of `(salt, currentId, id)`.
4. **Close picks**: walk by descending score; accept up to `min(slots, 4)`; no two share a `key`; at most 2
   liked; when the current track is a song at most 1 long track, when it is long at most 3.
5. **Wildcard** in the last slot only when `slots >= 2`, at least `slots - 1` close picks were found and the
   scope was not widened: a seeded uniform draw from candidates not accepted, not recent, not long, and
   outside the current category (All music: sharing no category with the current track; if the current track
   is untagged, any tagged track).
6. **Small scope** (fewer than 4 eligible in scope): take its eligible tracks first (`close`), fill from the
   whole library by the same score (`widened`), no wildcard, `widened = true`.
7. Return `min(slots, found)` items. Never pad, never repeat.

```ts
// lib/next.ts
export function seekStep(durationSec: number | null): { step: 10 | 30; page: 30 | 300 };   // long (>= 600 s): 30 / 300
export interface NextInput {
  queue: readonly string[]; position: number;
  picks: readonly string[]; skip: ReadonlySet<string>; failed: ReadonlySet<string>;
  repeat: 'off' | 'all' | 'one'; manual: boolean;
  stationId: string; allIds: readonly string[];      // All music in library order
}
export type NextResult =
  | { kind: 'repeat' }                               // repeat-one, automatic
  | { kind: 'pick'; id: string }
  | { kind: 'queue'; position: number }
  | { kind: 'leave'; id: string }                    // switch to All music and play id
  | { kind: 'stop' };
export function peekNext(input: NextInput): NextResult;
```

`peekNext`, in order ("eligible" = not in `skip`, not in `failed`, not the current id):
1. `repeat === 'one'` and not `manual`: `repeat`.
2. The first pick that is not in `failed`: `pick`.
3. Walk the queue forward from `position + 1`; wrap past the end only when `manual` or `repeat === 'all'`.
   The first eligible entry: `queue`.
4. Nothing found, no wrap was allowed (automatic end, repeat off): a station other than `all` with fewer
   than 4 entries gives `leave`; any other station gives `stop` (today's behaviour).
5. Nothing found after a wrap: a station other than `all` gives `leave`; in `all`, repeat the walk without
   the `skip` filter (the player never goes silent because of dislikes); if that also finds nothing,
   `queue` at the current position (restart, today's behaviour for a single track).
6. `leave` carries the first eligible id of `allIds` after the current track's index, wrapping. If there is
   none, fall back to step 5's unfiltered walk of the current queue.

### 4.4 Other additions

- `toast.tsx`: `ToastAction` becomes `{ label: string; href: string } | { label: string; onAction: () => void }`;
  `ToastInput` gains `durationMs?: number` (default 4000). The toast is solid on every tier.
- `use-shortcuts.ts`: new keys in section 8; the arrow mapping reads `TIMELINE_FOLLOWS_DIR`.
- `lib/genres.ts`: `BUILT_IN_GENRES` (id, name key, hue, motif id, in catalogue order) and
  `mergeGenres(library): { live: GenreTile[]; soon: BuiltInGenre[] }`. `parseManifest` is not changed.
- `lib/route.ts`: `latest` resolves to `all`.

### 4.5 Genre catalogue (order is display order)

| # | id | fa | en | Hue | Motif |
|---|---|---|---|---|---|
| 1 | `persian-dance` | شاد ایرانی | Persian dance | 172 | scalloped hem |
| 2 | `foreign-dance` | شاد خارجی | Foreign dance | 216 | fan of four beams |
| 3 | `love` | عاشقانه | Love | 348 | two lines becoming one |
| 4 | `hip-hop` | رپ و هیپ‌هاپ | Hip-Hop | 304 | three offset slabs |
| 5 | `deep-house` | دیپ هاوس | Deep House | 260 | sinking half-disc |
| 6 | `gym` | باشگاه | Gym | 30 | pulse line |
| 7 | `instrumental` | بی‌کلام | Instrumental | 128 | five strings, one plucked |

Merge rule:
```
live = [ All music (synthetic) ]
     + built-in genres with at least 1 track, in catalogue order
     + manifest-only categories with at least 1 track, in manifest sort order
soon = built-in genres with 0 tracks, in catalogue order
```
For a shared id the manifest's `name`, `color` and `cover` win; the built-in motif is used while `cover` is
null and the built-in hue while `color` is null. A manifest category with zero tracks stays hidden unless its
id is built in. Today: live = All music 200, Chill 1, ایرانی شاد 2, پاپ فارسی 1, Foreign Selection 145; soon = all seven.

---

## 5. States

"Ad-disabled" always means: `aria-disabled="true"`, still focusable, stays in place, pressing does nothing,
`aria-describedby` points at the hero status line (or the wheel plate while the wheel is open), which reads
"Advertisement · The music continues after this message". Controls dim to `--opacity-disabled`; content text
does not.

### 5.1 Hero as a whole

| State | Trigger | Visible | Announcement | Disabled |
|---|---|---|---|---|
| Library loading | `status === 'loading'` | Record body with the neutral label, hairline ring; title slot shows `player.loading`; controls dimmed | none | all transport and actions `disabled` |
| Library error / empty | `status === 'error' / 'empty'` | Same record; title slot holds the existing `LibraryState` notice with Retry; no sections below | notice text via `role="status"` | all `disabled`; Retry works |
| Idle, never started | `!started` | Record at rest, hairline ring; status line `player.startHint`, or `app.continueFrom` when a resume point exists | none | none; PLAY is named `player.start` |
| Playing | `playing && !loading` | Record turns; amber ring; equaliser by the sub line; Pause glyph | "Now playing: ..." once per track | none |
| Paused | `!wantPlay` after start | Record coasts to rest; hairline ring; label dimmed 12%; Play glyph | none | none |
| Buffering | `loading` for 400 ms or more | Record at rest; ring amber at 0.5; Pause glyph; arc on PLAY (from 150 ms); status `player.buffering` | status line, once | none |
| Blocked | `blocked` | As idle; PLAY named `player.start` | none | none |
| Track unavailable | `issue === 'skipping' / 'failed'` | Record at rest; ring `--destructive` at 0.7; existing notice text in the status line (with Retry when failed) | status line | none |
| Offline | `!online && started` | Unchanged plus the existing offline text in the status line | status line | none |
| Advertisement | `ad` | Record at rest with the neutral label and the word "Advertisement"; hairline ring; title slot: "Advertisement" + `player.adNote`; equaliser moves; Pause glyph | "Advertisement", once (existing) | next, prev, seek buttons, slider, like, dislike, Random or Spin: ad-disabled. PLAY works |
| Wheel open | Random pressed | Wheel in the stage; plate under it; share and settings hidden; Close in the end corner | `wheel.opened`, once | title, status and seek slots `inert` and hidden |

Status line priority when several apply: track issue, then advertisement, then offline, then buffering, then
sleep-timer note, then start or resume hint.

### 5.2 Transport buttons (seek-back, prev, PLAY, next, seek-forward) and action buttons

| State | Trigger | Visible | Name / announcement | Disabled reason |
|---|---|---|---|---|
| Rest | default | Glyph in `--foreground`; PLAY on the brand gradient | from i18n; seek buttons carry the step ("Back 10 seconds") | none |
| Hover (fine pointer) | pointer over | `--surface-hover` wash; tooltip | tooltip = name | none |
| Pressed | pointer or key down | `scale(var(--press-scale))` within one frame; never waits for the network | none | none |
| Focus-visible | keyboard focus | 2px `--focus-ring`, offset 3px; tooltip | none | none |
| Busy (PLAY) | `loading` | Arc around the button; glyph stays the intent | `aria-busy="true"` | none |
| Disabled | library not ready, empty queue | `--opacity-disabled`, no hover | `disabled` attribute | library state notice is on the page |
| Ad-disabled | `ad` | `--opacity-disabled`, in place | described by the status line | "Advertisement" |

PLAY is never ad-disabled. Seek buttons: step from `seekStep` (10 s songs, 30 s long tracks); press and hold
repeats every 250 ms after 500 ms. Prev restarts the track after 3 s (existing).

Like and dislike: toggle buttons, 48px, `aria-pressed`, mutually exclusive; pressed = filled glyph (heart in
amber; thumbs-down in `--foreground`), never colour alone.

| | Like | Dislike |
|---|---|---|
| Press when off | `toggleLike`; clears a dislike; `like-pop`; toast "Saved to your library · View" | `setDisliked(id, true)`; clears a like; if `wantPlay`: `next()` and toast `app.dislikedToast` with Undo for 6 s; if paused: toast `app.dislikedPausedToast` with Undo, no skip, no audio |
| Press when on | un-like; existing toast | un-dislike; toast `app.undislikedToast` |
| Undo | not needed | clears the mark; if the track was skipped, `restore({ stationId, trackId, time })` |
| No track / library not ready | `disabled` | `disabled` |
| During an ad | ad-disabled | ad-disabled |

A disliked track is skipped by automatic advance and by Next, never appears in suggestions or on the wheel,
still plays when asked for by name (search, a list row, a share link), shows a small thumbs-down marker in
lists, and is listed under "Hidden from rotation ({n})", a collapsed disclosure at the end of `#/library`
where each row has a restore button.

### 5.3 Disc

| State | Rotation (`full`, `lite`) | Ring | Label | `static` |
|---|---|---|---|---|
| Idle | at rest | `--hair` | normal | same |
| Playing | turning | `--accent` at 0.9 | normal | no rotation; amber ring; equaliser at fixed height; Pause glyph |
| Paused | coasts 700 ms to rest | `--hair` | dimmed 12% | same, no coast |
| Buffering (after 400 ms) | coasts to rest | `--accent` at 0.5, fixed | normal | same; dashed ring on PLAY; status text |
| Unavailable | at rest | `--destructive` at 0.7 | dimmed | same |
| Advertisement | at rest | `--hair` | neutral plum art, the word only | same |
| Wheel open | paused, hidden | n/a | n/a | same |

`is-spinning` is true only when `playing && !loading(400 ms) && !ad && issue == null`, the wheel is closed,
the stage is on screen and the tab is visible. The disc is `aria-hidden`; a tap calls `toggle()`.

### 5.4 Seek bar

| State | Trigger | Visible | Value text | Disabled |
|---|---|---|---|---|
| Rest | track loaded | Fill from inline-start; elapsed at inline-start, total at inline-end | `player.seekSpoken`: "1 minute 20 seconds of 3 minutes 51 seconds" | none |
| Dragging | pointer held | Preview time in the tooltip (touch too); fill follows with no transition; commits on release | preview time | none |
| Keyboard | focus on slider | Arrow toward inline-end = forward by `step`; PageUp / PageDown = `page`; Home / End | updated | none |
| Unknown duration | `total <= 0` | Empty rail, total shows "—" | none | `disabled` |
| Advertisement | `ad` | Fill frozen; both times show "—" | none | ad-disabled |

### 5.5 Up next

Section header, one 44px line: h2 "Up next", a chip, the "New suggestions" button (44px, icon and tooltip
under 768px, icon and text from 768px). Chip text by priority: "Advertisement" during an ad; "{n} of 4" when
picks exist; "From All music" when widened; otherwise no chip. Under the last row a reserved 20px
`role="status"` line carries sentences (refusal, widened caption, empty hint).

Row anatomy: one `<button aria-pressed>` 64px high, `--card`, `--hair`, radius 16. Leading: 48px cover thumb
(radius 10). Middle: title, one line, ellipsis, `<bdi>`; under it the meta line: duration, or for a long
track `upnext.longMix` in words, plus `upnext.wildcard` on the wildcard; at the inline end of the meta line
the vote slot: 44 by 20px, `aria-hidden`, `data-slot="votes"`, empty (no zero, no icon, no skeleton).
Trailing: the pick indicator, 32px, not a separate target: a ring with a plus when unpicked; a solid amber
disc with the position number (language digits, `--background` text) when picked. Picked rows also get
`--surface-active` and a 3px amber bar on the inline-start edge.

| State | Trigger | Visible | Name / announcement | Disabled reason |
|---|---|---|---|---|
| Rest (unpicked) | default | Plus ring | `upnext.rowPick`, `aria-pressed="false"` | none |
| Hover / pressed / focus | as transport | wash / `scale(0.98)` / focus ring | none | none |
| Picked | press, or key 1 to 5 | Amber disc with number, bar, `--surface-active`; `like-pop` on the disc; focus stays on the row | `upnext.rowPicked`, `aria-pressed="true"`; chip updates | none |
| Un-picked | press a picked row | Back to rest; later picks renumber | chip updates | none |
| Refused | press the one unpicked row when 4 are picked | Row unchanged; only its plus ring is dimmed; title at full contrast | status line `upnext.full`, once | `aria-disabled`, "4 picked" |
| Unavailable | picked id in `failed` | Meta line reads `player.unavailable`; the pick is dropped when it would be consumed | existing key | none |
| Consumed | pick starts playing | Row leaves; others keep their order; the list refills from the bottom | track-change announcement only | none |
| Advertisement | `ad` | Titles full contrast; indicators dimmed; chip "Advertisement" | described by the status line | ad-disabled; picks kept |
| Widened | small scope | Chip "From All music"; status line `upnext.widened` | status line, once | none |
| Short | 1 to 4 found | That many rows, no padding, no repeats | none | none |
| Empty | 0 found | No rows; status line `upnext.empty` and a link "All {n} tracks"; heading stays | status line | refresh `aria-disabled` |
| First visit | no picks ever | Status line `upnext.hint` | none | none |
| Library not ready | loading / error | Section not rendered | none | none |

"New suggestions" replaces unpicked rows only (salt + 1) and is `aria-disabled` when fewer than 6 eligible
tracks exist. If a consumed row had focus, focus moves to the row now at that index, or to "New suggestions"
when the list is empty. The "Then: {name}" disclosure (`aria-expanded`) names `upNext.source`: the station,
or "All music" when the station is about to hand over (D24); opened, it shows `QueueList`.

### 5.6 Wheel

| State | Trigger | Visible | Name / announcement | Disabled reason |
|---|---|---|---|---|
| Closed | default | Disc; button "Random" (quiet pill) | `wheel.open`, `aria-expanded="false"` | none |
| Open, idle | Random, or W | Wheel at its random start angle. Plate line 1: "Now: {title}" with the equaliser; line 2: "12 of 187 tracks · From All music". Button "Spin" (filled). Close in the stage's end corner | `wheel.opened`, once per open | none |
| Spinning | Spin, Space or Enter on the button, or a click on the hub | Wheel turns; button "Spinning…" dimmed | `aria-busy`, `aria-disabled`; no announcement | "Spinning" |
| Result | timer from the press | Amber outline on the sector at the pointer; plate: the winner's full cleaned title (2 lines, 1 under 700px of height) and the meta line; audio starts | existing "Now playing: ...", once; nothing else | none |
| Returning | hold ends, Close, Escape, or the button | Disc with the winner's label; button "Random"; focus has not moved | none | none |
| Redraw | eligible set changed while idle, or failed validation at the press | Labels fade 140 ms to the new draw | none | none |
| Advertisement | `ad` while open | Wheel stays; Spin ad-disabled; plate shows the ad reason | described by the plate | "Advertisement" |
| Ad mid-spin | `ad` becomes true while spinning | Spin cancelled before any result; wheel fades 140 ms and resets; plate `wheel.adCancelled` | none | "Advertisement" |
| Cancelled | Escape or Close while spinning | Wheel fades out 140 ms while still turning, then resets with the transition off; playback unchanged | none | none |
| Too few | 1 or 2 eligible in the library | No wheel; Random plays one directly | toast `wheel.tooFew` | none |
| Nothing | 0 eligible | Random dimmed | described by `wheel.nothing` | none eligible |

Rules: eligible set E = tracks of the scope that have a `src`, are not in `failed`, not disliked, and not the
current track. A second press during a spin is ignored. If the current track ends mid-spin the station
advances as normal and the winner replaces it at landing. If `play()` is refused at landing (`blocked`), the
result stays on the plate and focus moves to PLAY. A route or language change closes the wheel without
changing playback. The wheel graphic is `role="img"` named `wheel.imgLabel`; the shown names follow it as a
visually hidden ordered list (`wheel.namesList`), never auto-announced. The hub (18% of the diameter,
`aria-hidden`, `tabindex="-1"`) is a pointer-only second Spin target. No drag or flick: `touch-action: auto`,
no pointer-move handlers. No tick, no bounce, no confetti, no sound effect, no "spin again" prompt.

### 5.7 Genres and lists

| Case | Visible | Behaviour |
|---|---|---|
| Live tile | Square, art, name bottom-start (2 lines max), count under it, 44px play button (dark scrim circle) at bottom-end | Body is a link to the station page; the sibling button calls `playStation(id)`; during an ad the button is ad-disabled, the link still works |
| Playing tile | As live plus the equaliser in amber beside the name; play button shows Pause | Button toggles |
| 0 of 7 built-ins live (today) | Live grid: All music + 4 manifest = 5 tiles (2 across on phones). "On the way" panel with 7 covers | n/a |
| 1 to 6 built-ins live | Built-ins directly after All music; panel holds the rest; phones show the first 6 live tiles and "All genres" expands inline | n/a |
| 7 of 7 live | 12 tiles; panel and its heading not rendered | n/a |
| "On the way" item | Cover at 55% opacity (112px desktop, 4 across on phones), name under it in `--muted-foreground`, no count, no play button; all inside one `--card` panel with the heading and the caption `genres.soonNote` | `<ul aria-label>` of `<li>` named `genres.soonNamed`; not focusable; not a link; art `aria-hidden` |
| Hand-typed `#/station/gym` while empty | Existing empty-station notice with `genres.soonBody` and "Play All music" | n/a |
| Station page, 1 or 2 tracks | Header + rows; no Shuffle under 3 | n/a |
| Station page, 145 tracks | Header (art 128, name, count); "Shuffle play" primary, "Play in order" secondary; kind control; energy chips; filter field; 30 rows at a time | Sentinel appends 30 on `full` and `lite`; a visible "Show 30 more" button on every tier (the only way on `static`); focus moves to the first new row |
| Kind control | All / Songs / Long mixes with counts; hidden when a list has one kind | `role="radiogroup"`, arrow keys |
| DJ mixes shelf | The long tracks (10 today) | Row or card plays `playStation('all', id)` |
| Yours | Liked and Recently played; whole section hidden when both are empty | n/a |
| Untagged tracks (51) | Reachable through All music, `#/all`, DJ mixes, search | n/a |

### 5.8 Dock

| State | Trigger | Visible | Behaviour |
|---|---|---|---|
| Hidden | home and the hero transport row intersects the viewport | nothing | n/a |
| Shown | transport row off screen, or route is not home | Solid bar, 64px (phones) or 80px | Title area: `player.backToPlayer`; PLAY, next (and prev, seek, like from 768px) as today |
| Advertisement | `ad` | Title reads "Advertisement"; next and prev ad-disabled | as the hero |

---

## 6. Tokens

Reused unchanged: `--background`, `--foreground`, `--card`, `--muted`, `--muted-foreground`, `--accent`
(`--state-active`), `--destructive`, `--border`, `--brand-gradient`, `--focus-ring`, `--surface-hover`,
`--surface-active`, `--opacity-disabled`, `--dur-1` (140 ms), `--dur-2` (280 ms), `--dur-3` (800 ms),
`--ease-out`, `--level`, `--px`, `--py`, `--glass-*`, `--station`.

Colour meanings are fixed: gradient = brand and PLAY; amber = playing, liked, picked, the winning sector;
violet = focus. No new colour meaning is introduced.

| Token | Value | Purpose | Tier |
|---|---|---|---|
| `--disc` | under 1024px: `clamp(168px, min(72vw, 100dvh - 470px), 340px)`; with `max-height: 699px`: `clamp(168px, min(72vw, 100dvh - 440px), 340px)`; from 1024px: `clamp(200px, 100dvh - 576px, 360px)`; from 1024px with `max-height: 799px`: `clamp(200px, 100dvh - 540px, 360px)` | Record diameter and stage size | all |
| `--wheel` | `min(var(--disc) + 72px, 100vw - 32px, 400px)`; from 1024px `min(var(--disc) + 56px, 400px)` | Wheel diameter | all |
| `--plate-h` | `56px` when the title block is one line, else `80px` | Wheel plate | all |
| `--title-h` | `56px` / `86px` (phones), `64px` / `100px` (desktop), by the height queries above | Fixed title block | all |
| `--text-hero` | `1.25rem` under 1024px, `1.5rem` from 1024px; weight 800; line height 1.5 `fa`, 1.25 `en` | Hero title | all |
| `--text-sub` | `0.9375rem`, 500, line height 1.7 `fa` / 1.5 `en` | Sub line | all |
| `--text-section` | `1.125rem`, 800 | Section headings, tile names | all |
| `--text-row` | `0.9375rem`, 600 | Row titles | all |
| `--text-meta` | `0.8125rem`, 500; the minimum size for Persian words | Durations, counts, wheel labels at 12 sectors | all |
| `--text-micro` | `0.75rem`, 700; numerals and Latin only | Badges | all |
| `--hair` | `color-mix(in oklch, var(--foreground) 9%, transparent)` | 1px edges on solid cards | all |
| `--radius-card` | `16px` | Rows, tiles | all |
| `--press-scale` | `0.95` (controls); rows and the disc use `0.98` | Press feedback | full, lite |
| `--amb-h` | a number (degrees), set per track on the hero element | The one ambient input | all |
| `--amb-tint` | `oklch(0.30 0.07 var(--amb-h))` | Hero wash behind the record (radial, fades out). Text allowed: foreground 11.8:1, muted 5.6:1, amber 8.2:1 | all |
| `--amb-glow` | `oklch(0.62 0.14 var(--amb-h))` | Glow behind the record; never under text | full |
| `--amb-edge` | `oklch(0.74 0.10 var(--amb-h))` | 1px rim light on the record, rim chips on the wheel | all |
| `--cover-l` / `--cover-c` | `0.52` / `0.13`; genre tiles override `--cover-l: 0.50` | Cover ground (was 0.57: white text measured 3.66:1) | all |
| `--wheel-a` / `--wheel-b` | `oklch(0.20 0.03 var(--amb-h))` / `oklch(0.25 0.04 var(--amb-h))` | Sector tones (foreground text 16.4:1 / 14.4:1) | all |
| `--disc-turn` | `1800ms` | One revolution (33 1/3 rpm) | full, lite |
| `--disc-coast` | `700ms` | Spin-up and spin-down | full, lite |
| `--disc-coast-angle` | `70deg`; must equal `360 / turn * coast / 2` | Coast distance | full, lite |
| `--ease-coast` | `cubic-bezier(0.33, 0.67, 0.67, 1)` | Exact quadratic ease-out (constant friction) | full, lite |
| `--ease-friction` | `cubic-bezier(0.22, 0.61, 0.36, 1)` | Wheel | full, lite |
| `--ease-in` | `cubic-bezier(0.5, 0, 0.84, 0.4)` | Exits | full, lite |
| `--wheel-dur` | `3800ms` on `full`, `2600ms` on `lite` | Wheel spin | full, lite |
| `--hold` | `1400ms`; `1600ms` on `static` | Result hold | all |

`coverHue(track)`: slots `[20, 128, 160, 188, 216, 244, 272, 298, 326, 352]`, index =
`hashIndex(seriesKey(title) || id) % 10`. It sets `--amb-h` on the hero and `--station` on `<html>`. Text is
only ever placed on surfaces of lightness 0.32 or below, or on the cover grounds above, where the measured
ratios hold.

Type rules: no letter-spacing and no uppercase in `fa` (scope the existing `.art-series` rules to
`html[dir="ltr"]`); times use `tabular-nums`; every title slot wraps its text in `<bdi>`.

Light: one key light from the top-left, never mirrored. Remove the RTL `background-position-x` overrides on
`.backdrop-blob-a` and `-b`.

---

## 7. Motion specs

Only `transform` (including `rotate`, `translate`, `scale`) and `opacity` animate. No new rAF loop; one is
removed. Every new animated class is added to both `static` blocks at the end of `styles.css`.

| Element | Purpose | Property | Duration | Easing | full | lite | static |
|---|---|---|---|---|---|---|---|
| Disc spin (`.disc-spin`) | life, state | rotate 360deg, infinite | 1800 ms per turn | linear | yes | yes | none |
| Disc spin-up / spin-down (`.disc-coast`) | state | rotate 70deg to 0deg / back, on the parent | 700 ms | `--ease-coast` | yes | yes | none |
| State ring | state | opacity of two stacked rings | 280 ms | `--ease-out` | yes | yes | instant |
| Buffering arc on PLAY | state | rotate, infinite; mounted only while loading, shown after 150 ms | 900 ms per turn | linear | yes | yes | dashed ring, no rotation |
| Level glow | life | opacity from `--level` (existing analyser loop) | per frame | linear 120 ms | yes | not rendered | not rendered |
| Label change on the record | continuity | opacity | 200 out / 280 in | `--ease-in` / `--ease-out` | yes | yes | instant |
| Ambient tint change | continuity | opacity of two layers | 800 ms | `--ease-out` | yes | yes | instant |
| `--station` colour | continuity | registered colour on `<html>` | 800 ms | `--ease-out` | yes | snaps | snaps |
| Title change (`np-text-in`) | continuity | opacity + translateY 8px | 280 ms | `--ease-out` | yes | yes | instant |
| Control press | feedback | scale 0.95 (rows, disc 0.98) | 140 ms | `--ease-out` | yes | yes | none |
| Like / pick pop (`like-pop`) | feedback | scale | 280 ms | existing overshoot | yes | yes | none; icon swap |
| Seek fill | state | scaleX | 250 ms between ticks | linear | yes | yes | set directly |
| Disc to wheel | continuity | disc: scale 1 to 0.84 + opacity, 140 ms, `--ease-in`; wheel: scale 0.84 to 1 + opacity, 280 ms, `--ease-out`; both start together | 280 ms total | as stated | yes (if `loading`, use the `lite` form) | opacity only, same durations | swap |
| Wheel spin | state | rotate to `finalAngle` | 3800 / 2600 ms | `--ease-friction` | 4 turns | 3 turns | none: wheel fades out 140 ms, is set to the final angle, fades in 140 ms |
| Winner outline / plate text | state | opacity | 140 / 280 ms | `--ease-out` | yes | yes | shown with the result |
| Result hold | state | none | 1400 ms | n/a | yes | yes | 1600 ms |
| Wheel to disc | continuity | wheel: scale 1 to 0.86 + opacity, 140 ms; disc with the winner's label: scale 0.9 to 1 + opacity, 280 ms; then the normal spin-up | 280 ms | as above | yes | opacity only | swap; amber ring on |
| Wheel cancel / redraw | state | opacity | 140 ms | `--ease-in` | yes | yes | instant |
| Suggestion refresh | state | opacity | 140 out / 280 in | `--ease-in` / `--ease-out` | yes | yes | instant |
| Dock enter / leave | continuity | translateY 100% to 0 + opacity | 280 in / 200 out | `--ease-out` / `--ease-in` | yes | yes | no movement |
| Backdrop drift, parallax | life | existing | 42 s, 54 s | existing | drift + parallax | drift | still |

Disc construction (back to front; one element animates at rest):

```
.disc-stage                square, --disc
  .disc-shadow   static    contact shadow: a radial-gradient ellipse under the record (no box-shadow blur)
  .disc-glow     static    full only; radial-gradient of --amb-glow; opacity calc(.35 + var(--level) * .4)
  .disc-body     static    #0c0a10 + repeating-radial-gradient grooves (3px pitch, white 0 to 5% alpha) + 1px --amb-edge rim
  .disc-coast    transition  rotate: var(--disc-coast-angle) at rest, 0deg while .is-spinning
    .disc-spin   animation   paused at rest, running while .is-spinning
      .disc-gaps           two track-gap rings, 1.2% off-centre (the wobble is what reads as rotation)
      .disc-label          46% of the record: TrackArt variant="label", circular; nothing in the middle 16%
      .disc-spindle        7% ring and hole
  .disc-sheen    static    two opposed conic-gradient wedges, white 0 to 10% alpha, fixed at the key-light angle
  .disc-ring     static    2px state ring just outside the record
```

On pause the inner animation stops at once and the parent coasts 70 degrees from 200 deg/s to 0; on play the
parent starts at -200 deg/s and eases to 0 while the inner runs, so the record accelerates from rest. A
second tap mid-coast reverses from the current angle. `will-change: transform` on `.disc-coast` only for
those 700 ms and on `.disc-spin` only while spinning. If individual transform properties are unsupported the
same values are written as `transform: rotate()`.

Wheel construction (one layer, rasterised once, then only rotated):

```
.wheel-stage               square, --wheel; transform-origin for the open/close scale = the disc's centre
  .wheel-shadow  static
  .wheel         transform   conic-gradient of N hard-stop sectors alternating --wheel-a / --wheel-b;
                             a 7% rim conic-gradient of each shown track's cover hue at L 0.57 C 0.13
    .wheel-label x N         rotate((i + 0.5) * s) translateX(30% of radius); width 62% of radius;
                             13px / 600 (15px at 8 or fewer); nowrap; cut at a grapheme boundary with an
                             ellipsis; <bdi>; no flip
    .wheel-hub               18% disc, --card, 1px --hair
  .wheel-pointer static      3 o'clock: a 14px --foreground notch; never mirrored
  .wheel-win     static      amber outline of the sector under the pointer; opacity 0 until landing
.wheel-plate                 --plate-h; 16px / 700; the status element while the wheel is open
```

After landing: drop `will-change`, normalise the angle modulo 360 with the transition off. Peak animating
layers in the hero: 3 (disc out, wheel in, button press). The disc and the wheel are never both promoted.

Low power, all tiers: the disc spin, the buffering arc and the backdrop drift pause when the tab is hidden
(class toggled from the engine's existing `visibilitychange` listener), when the hero is off screen (the
dock's `IntersectionObserver`), and while the wheel is open. On `lite` the backdrop drift also pauses while
the wheel spins, so the wheel is the only moving layer.

---

## 8. Interaction map

### 8.1 Pointer and touch

| Control | Tap / click | Other |
|---|---|---|
| Disc | play / pause | no drag; vertical drags scroll the page |
| PLAY, prev, next | as named | none |
| Seek buttons | step | hold repeats |
| Seek slider | native drag with preview, commits on release | tooltip above the thumb, on touch too |
| Like, dislike | toggle | none |
| Random / Spin | open the wheel / spin | same element, same place |
| Wheel hub | spin | pointer only |
| Wheel, plate | plate tap during the hold returns at once | no drag, no flick |
| Suggestion row | toggle pick | no long-press, no double-tap, no swipe |
| Live tile body / play button | open station page / play | siblings, never nested |
| Dock title area | back to the player | ignored for the first 300 ms |

Every target is at least 44 by 44px. Nothing is gesture-only.

### 8.2 Keyboard (extends `lib/use-shortcuts.ts`; same guards; letters by `event.code`)

| Key | Action | Status |
|---|---|---|
| Space, K | play / pause (Space only when focus is not on a control) | existing |
| Arrow toward inline-end / inline-start | seek forward / back by `step` (Left is forward in `fa`) | changed (D18) |
| Shift + arrows, N, P | next / previous, same direction rule | changed |
| Up / Down | volume (not in lists) | existing |
| M, S, R, /, ? | mute, shuffle, repeat, search, help | existing |
| L | like / un-like the current track | new |
| D | dislike / un-dislike the current track | new |
| Z | undo the last dislike while its toast is visible | new |
| W | open the wheel; when open, focus the Spin button | new |
| 1 to 5 | toggle suggestion row n (row-major order on desktop) | new |
| Esc | close the wheel when it is open and no overlay is | new |

On the focused Spin button, Space and Enter spin (native button behaviour). During an ad N, P, arrows, L, D,
W and 1 to 5 do nothing; Space and K still toggle. On the focused slider: arrows = `step`, PageUp / PageDown
= `page`, Home / End.

### 8.3 Focus

Order (DOM = visual): skip link (targets the hero), top bar (brand, search, library, shortcuts, language),
stage (share, settings; or wheel Close when open), seek slider, seek-back, prev, PLAY, next, seek-forward,
(shuffle, repeat) dislike, Random / Spin, like (volume), Up next (New suggestions, rows 1 to 5, Then
disclosure), Genres, DJ mixes, Yours, All tracks link, dock.

Return rules: wheel close returns focus to the Random button only if focus was inside the wheel region;
during open, spin, result and return the focus stays on the Random / Spin button. A pick keeps focus on its
row. An ad starting leaves focus where it was. Toast Undo leaves focus where it was. Dock "back to the
player" focuses PLAY. Overlays keep their existing return-to-opener. On a route change focus goes to the
view heading as today, retargeted from the removed inner scroll area to the document.

### 8.4 Screen-reader contract

Announcements, complete list: track change (once, cleaned title; `player.nowPlayingTitle` when the artist is
hidden); ad start (existing); wheel opened (once per open); pick chip and status line; toasts. Nothing else:
no position ticks, no wheel ticks, no "spinning", no second wheel-result line. The hero is
`<section aria-label>` (`player.playerRegion`); the track title is the `h1` on home; the transport row is a
`role="group"` named `player.playbackGroup`; the action row a group named `player.actionsGroup`.

### 8.5 RTL

Mirrors with direction: top bar, transport order and the prev / next / seek glyphs, action row, the seek
bar (fill origin, time positions, arrow keys), Up next rows (thumb at inline-start, indicator at inline-end,
amber bar at inline-start), tile name position, tooltips.

Never mirrors: the disc and its rotation (clockwise), the wheel, its pointer and rotation, the play
triangle, the buffering arc, the key light and the backdrop, the genre art, clock strings (`m:ss` is one LTR
run inside `<bdi dir="ltr">`).

Title slots:

| Slot | Rule |
|---|---|
| Hero title | 2 lines (1 when short), clamp, `text-wrap: balance`, `dir="auto"`; accessible name = full cleaned title |
| Hero sub line | 1 line; "{artist} · {station}" with each part in `<bdi>`; artist omitted when `displayArtist` is empty |
| Suggestion row | title 1 line, ellipsis; full cleaned title in the row's name |
| Wheel label | 1 line, cut to the spoke at a grapheme boundary; full names in the hidden list |
| Wheel plate | 2 lines (1 when short) + meta line |
| Tile name | 2 lines max, `overflow-wrap: anywhere` |
| Dock | 1 line, ellipsis (existing) |
| Record label, covers | decorative, `aria-hidden` |
| Toasts | never contain a track title |

No marquee anywhere.

---

## 9. Copy keys

All new strings are typed keys in `apps/web/src/i18n/en.ts` and `fa.ts` (`fa.ts` must mirror the shape).
`{n}`, `{max}`, `{total}`, `{a}`, `{b}`, `{name}`, `{title}`, `{meta}`, `{time}` are filled in code with
`Intl.NumberFormat(NUMBER_LOCALE[lang])` digits. New Persian copy is informal singular throughout. New
namespaces: `upnext`, `wheel`, `genres`, `discover`.

### 9.1 Changed keys

| key | en | fa | notes |
|---|---|---|---|
| `documentTitle` | Afrows Radio: Persian music & DJ mixes | Afrows Radio: Persian music & DJ mixes | Identical in both files; also the static `<title>` in `index.html` |
| `player.playerRegion` | Player | پخش‌کننده | Hero region name |
| `app.savedToLibrary` | Saved to your library | در کتابخانه‌ات ذخیره شد | Voice aligned to informal singular |
| `app.removedFromLibrary` | Removed from your library | از کتابخانه‌ات حذف شد | Same |
| `app.noLikedYet` | No liked tracks yet. Tap the heart on anything playing. | هنوز قطعه‌ای نپسندیده‌ای. روی قلبِ هر قطعهٔ در حال پخش بزن. | Same |
| `player.shortcutList` | see 9.6 | see 9.6 | |

### 9.2 `player.*` and `app.*` (new)

| key | en | fa | notes |
|---|---|---|---|
| `player.seekBack` | Back {n} seconds | {n} ثانیه عقب | n = 10 or 30 |
| `player.seekForward` | Forward {n} seconds | {n} ثانیه جلو | |
| `player.seekSpoken` | {a} of {b} | {a} از {b} | Slider value text; a and b built from the unit keys |
| `player.hourOne` / `player.hourMany` | 1 hour / {n} hours | ۱ ساعت / {n} ساعت | |
| `player.minuteOne` / `player.minuteMany` | 1 minute / {n} minutes | ۱ دقیقه / {n} دقیقه | |
| `player.secondOne` / `player.secondMany` | 1 second / {n} seconds | ۱ ثانیه / {n} ثانیه | Zero units are omitted |
| `player.playbackGroup` | Playback | کنترل پخش | Group label |
| `player.actionsGroup` | Like, skip and random | پسند، رد کردن و شانسی | Group label |
| `player.nowPlayingTitle` | Now playing: {title} | در حال پخش: {title} | Used when the artist is hidden |
| `player.adStatus` | Advertisement · The music continues after this message | آگهی · موسیقی بعد از این پیام ادامه پیدا می‌کند | The one described-by line |
| `player.backToPlayer` | Back to the player: {title} | بازگشت به پخش‌کننده: {title} | Dock |
| `player.playingFromAll` | Playing from All music | ادامه از همهٔ موسیقی‌ها | Toast when a station hands over (D24) |
| `app.dislike` | Skip and hide from rotation | رد کن و دیگر پخش نکن | Name and tooltip, off state |
| `app.undislike` | Put back in rotation | برگردان به پخش | On state |
| `app.dislikedToast` | Skipped. It will not come up again. | رد شد. دیگر پخش نمی‌شود. | 6 s, with Undo |
| `app.dislikedPausedToast` | Hidden from rotation. | از پخش کنار گذاشته شد. | Paused: marks only; with Undo |
| `app.undislikedToast` | Back in rotation | به پخش برگشت | |
| `app.undo` | Undo | برگردان | Toast action |
| `app.hiddenList` | Hidden from rotation ({n}) | کنار گذاشته‌ها ({n}) | Library disclosure |
| `app.restore` | Put {title} back in rotation | برگرداندن {title} به پخش | Row button in that list |
| `app.originalTitle` | Original title: {title} | عنوان اصلی: {title} | Track page, when raw differs from cleaned |

Copy never says "hate", "bad", "blocked", "for you", "recommended", "popular" or "trending".

### 9.3 `upnext.*`

| key | en | fa | notes |
|---|---|---|---|
| (heading) | reuse `player.upNext` | بعدی‌ها | h2 |
| `upnext.rowPick` | Play next: {title}, {meta} | بعدی پخش شود: {title}، {meta} | Row name, unpicked. `{meta}` = spoken duration, or the long-mix text, plus the wildcard label |
| `upnext.rowPicked` | {title}, {meta}. Number {n} in your picks | {title}، {meta}. نوبت {n} | Row name, picked |
| `upnext.chipPicked` | {n} of {max} | {n} از {max} | Header chip |
| `upnext.chipWidened` | From All music | از همهٔ موسیقی‌ها | Header chip |
| `upnext.hint` | Pick up to {max} to play next | تا {max} قطعه برای پخش بعدی انتخاب کن | Status line, no picks yet |
| `upnext.full` | You have picked {max}. Take one off to choose another. | {max} قطعه انتخاب کرده‌ای. برای انتخاب تازه یکی را بردار. | Refusal |
| `upnext.refresh` | New suggestions | پیشنهادهای تازه | Button |
| `upnext.empty` | Nothing else to suggest right now. | فعلاً پیشنهاد دیگری نیست. | 0 found |
| `upnext.widened` | {name} has only {n}; the rest are from All music. | «{name}» فقط {n} دارد؛ بقیه از همهٔ موسیقی‌هاست. | `{n}` = `trackCount()` output ("۱ قطعه") |
| `upnext.wildcard` | Something different | یه چیز متفاوت | Meta label on the wildcard |
| `upnext.longMix` | Long mix · {time} | میکس بلند · {time} | Meta line of a long track; `{time}` = `upnext.minutes` |
| `upnext.minutes` | {n} min | {n} دقیقه | |
| `upnext.then` | Then: {name} | بعدش: {name} | Disclosure; `{name}` = station name or All music |
| `upnext.localNote` | Suggestions are worked out on this device. | پیشنهادها روی همین دستگاه ساخته می‌شوند. | Once, in the playback-settings popover |

### 9.4 `wheel.*`

| key | en | fa | notes |
|---|---|---|---|
| `wheel.open` | Random | شانسی | Pill label and name |
| `wheel.spin` | Spin | بچرخان | |
| `wheel.spinning` | Spinning… | در حال چرخش… | |
| `wheel.close` | Close the wheel | بستن گردونه | |
| `wheel.opened` | Wheel open. {n} of {total} tracks. Press Spin. | گردونه باز شد. {n} قطعه از {total}. «بچرخان» را بزن. | Live region, once per open |
| `wheel.imgLabel` | Wheel with {n} of {total} tracks | گردونه با {n} قطعه از {total} | `role="img"` name |
| `wheel.namesList` | Tracks on the wheel | قطعه‌های روی گردونه | Hidden list label |
| `wheel.nowLine` | Now: {title} | الان: {title} | Plate line 1, idle |
| `wheel.count` | {n} of {total} tracks | {n} قطعه از {total} | Plate line 2 |
| `wheel.countAll` | All {n} tracks | هر {n} قطعه | When every eligible track is shown |
| `wheel.from` | From {name} | از {name} | Appended to line 2 after " · " |
| `wheel.tooFew` | Only {n} to choose from. Playing one. | فقط {n} قطعه هست؛ یکی پخش می‌شود. | Toast |
| `wheel.nothing` | Nothing else to spin yet | فعلاً چیزی برای چرخاندن نیست | Disabled reason |
| `wheel.adCancelled` | Advertisement · spin again after this message | آگهی · بعد از این پیام دوباره بچرخان | Plate |

### 9.5 `genres.*` and `discover.*`

| key | en | fa | notes |
|---|---|---|---|
| `genres.title` | Genres | ژانرها | h2; replaces `app.stationsRow` on home |
| `genres.persianDance` | Persian dance | شاد ایرانی | |
| `genres.foreignDance` | Foreign dance | شاد خارجی | |
| `genres.love` | Love | عاشقانه | |
| `genres.hipHop` | Hip-Hop | رپ و هیپ‌هاپ | Longest fa name: fits one line at 13px bold in 76px |
| `genres.deepHouse` | Deep House | دیپ هاوس | |
| `genres.gym` | Gym | باشگاه | |
| `genres.instrumental` | Instrumental | بی‌کلام | |
| `genres.soonTitle` | On the way | در راه | Panel heading and list label |
| `genres.soonNote` | We are still filling these genres. | داریم این ژانرها را پر می‌کنیم. | Always shown |
| `genres.soonNamed` | {name}, coming soon | {name}، به‌زودی | Accessible text of an item |
| `genres.soonBody` | This genre has no tracks yet. It is on the way. | این ژانر هنوز قطعه‌ای ندارد. به‌زودی پر می‌شود. | Hand-typed empty route |
| `genres.showAll` | All genres | همهٔ ژانرها | Inline expander on phones |
| `discover.djMixes` | DJ mixes | میکس‌های دی‌جی | Shelf heading |
| `discover.yours` | Yours | مال خودت | Section heading |
| `discover.allTracksLink` | All {n} tracks | همهٔ {n} قطعه | Link to `#/all` |
| `discover.kindFilter` | Track type | نوع قطعه | Radiogroup label |
| `discover.kindAll` | All | همه | |
| `discover.kindSongs` | Songs | آهنگ‌ها | |
| `discover.kindLong` | Long mixes | میکس‌های بلند | |
| `discover.filterIn` | Search in {name} | جستجو در {name} | In-list filter |
| `discover.showMore` | Show {n} more | {n} تای بعدی | Incremental list button |
| `discover.shownOf` | {a} of {b} | {a} از {b} | Status under a long list |

The listener-facing copy does not use the nouns "station" or "category" for a genre; it uses the name.

### 9.6 `player.shortcutList` (replaces the list in both files)

| keys | en | fa |
|---|---|---|
| Space · K | Play or pause | پخش یا توقف |
| ← · → | Seek 10 seconds (30 in long mixes) | جابه‌جایی ۱۰ ثانیه (در میکس‌های بلند ۳۰) |
| Shift+← · Shift+→ · P · N | Previous or next track | قطعهٔ قبلی یا بعدی |
| ↑ · ↓ | Volume up or down | بلندتر یا آرام‌تر کردن صدا |
| L · D | Like, or skip and hide a track | پسندیدن، یا رد کردن و کنار گذاشتن قطعه |
| Z | Undo the last skip | برگرداندن آخرین رد |
| 1 – 5 | Pick a suggestion to play next | انتخاب یک پیشنهاد برای پخش بعدی |
| W | Open the wheel; Enter spins | باز کردن گردونه؛ Enter می‌چرخاند |
| M | Mute or unmute | بی‌صدا یا باصدا |
| S | Shuffle on or off | روشن یا خاموش کردن پخش تصادفی |
| R | Change repeat mode | تغییر حالت تکرار |
| / | Search, then ↓ to the results and Enter to play | جستجو، بعد ↓ برای نتیجه‌ها و Enter برای پخش |
| ? | Show this list | نمایش همین فهرست |
| Esc | Close the wheel or a dialog | بستن گردونه یا پنجره |

The arrow row's wording carries no direction: forward follows the layout (D18).

### 9.7 Keys retired in the cleanup step

`app.mainNav`, `app.quickAccess`, `app.browseMood`, `app.openNowPlaying`, `app.closeNowPlaying`,
`app.continueListening`, `app.continueTrack`, `app.latest`, `app.allMixes`, `player.openPlayer`,
`player.closePlayer`, `player.stationsNav`. Remove a key only when no source file references it.

---

## 10. Assets

No raster image, no font, no request. Everything is inline SVG in `src/components/genre-art.tsx` or CSS in
`styles.css`. Provenance line for every asset: "Drawn in-house as original vector geometry for Afrows Radio,
2026-12; no source imagery." No faces, flags, logos, instruments as clip art, religious or political forms.

### 10.1 Genre motifs: shared construction

- One component per motif, `aria-hidden="true"`, static on every tier.
- `viewBox="0 0 240 240"`. The motif sits inside x 40 to 200, y 24 to 184; y above 184 stays clear for the
  HTML name. Motifs are centred and are never mirrored in `fa`.
- Ink: `stroke="currentColor"` with `color: white`, `fill="none"` unless stated, `stroke-width="10"`,
  `stroke-linecap="round"`, `stroke-linejoin="round"`. Two tones only: strong `opacity="0.9"`, soft
  `opacity="0.35"` (one stated ramp in the deep-house motif).
- No ground in the SVG. The tile's ground is CSS: `linear-gradient(135deg, oklch(0.50 0.13 H) 0%,
  color-mix(in oklch, oklch(0.50 0.13 H) 45%, #0b0910) 100%)`. A manifest `color` replaces the
  `oklch(...)` term; a manifest `cover` image replaces the SVG.
- No text, filter, mask, gradient or raster inside a motif; at most 8 elements. Budget: 1.2 KB each
  uncompressed, 8 KB for the set, about 3 KB gzipped, in the main bundle.
- Check at 64px: the strong tone alone must still read as the motif.
- Reference render of all eight at 240px and 64px (made from exactly the geometry below):
  `docs/design/radio-v0139/03-genre-motifs-reference.png`, source `03-genre-motifs-reference.html`.

### 10.2 The eight motifs (exact geometry)

| Motif | File export | Hue | Elements |
|---|---|---|---|
| Scalloped hem (`persian-dance`) | `ArtPersianDance` | 172 | Outer hem, strong, one path of six outward scallops along the upper half of a circle (centre 120,144, radius 76; shallow scallops of radius 30 so it reads as a hem, not a cloud): `M44 144 A30 30 0 0 1 54.2 106 A30 30 0 0 1 82 78.2 A30 30 0 0 1 120 68 A30 30 0 0 1 158 78.2 A30 30 0 0 1 185.8 106 A30 30 0 0 1 196 144`. Inner hem, soft, same construction at radius 40: `M80 144 A16 16 0 0 1 85.4 124 A16 16 0 0 1 100 109.4 A16 16 0 0 1 120 104 A16 16 0 0 1 140 109.4 A16 16 0 0 1 154.6 124 A16 16 0 0 1 160 144`. A filled dot, strong: `circle cx=120 cy=144 r=7`, no stroke. Six scallops are the 6/8 count; a half ring, never a closed six-fold figure |
| Fan of four beams (`foreign-dance`) | `ArtForeignDance` | 216 | Four lines from a common origin (120,172), the 4/4 count; beams 1 and 3 strong, 2 and 4 soft, left to right: `line 100.2,152.2 to 40.8,92.8` (strong); `line 112.8,145 to 83.8,36.8` (soft); `line 127.2,145 to 156.2,36.8` (strong); `line 139.8,152.2 to 199.2,92.8` (soft) |
| Two lines becoming one (`love`) | `ArtLove` | 348 | Strand A, strong: `M40 72 C70 72 80 128 110 128 C135 128 140 100 160 100`. Strand B, soft: `M40 128 C70 128 80 72 110 72 C135 72 140 100 160 100`. Tail, strong: `M160 100 L200 100`. The strands cross once near (75,100) and meet at (160,100). No heart. Runs left to right in both languages |
| Three offset slabs (`hip-hop`) | `ArtHipHop` | 304 | Three filled rounded rectangles, no stroke, `rx=8`, each 96 by 28: `x=44 y=44` (strong); `x=100 y=86` (soft); `x=64 y=128` (strong) |
| Sinking half-disc (`deep-house`) | `ArtDeepHouse` | 260 | Half disc, strong: `M64 100 A56 56 0 0 1 176 100 Z`. Three echo bars under it, lines: `64,124 to 176,124` opacity 0.9; `82,146 to 158,146` opacity 0.55; `100,168 to 140,168` opacity 0.3 (the only tone ramp: it is the depth) |
| Pulse line (`gym`) | `ArtGym` | 30 | Strong: `polyline 40,92 88,92 102,68 116,132 134,36 150,92 200,92`. Soft: the same polyline translated by (0, 34): the next rep |
| Five strings, one plucked (`instrumental`) | `ArtInstrumental` | 128 | Four soft vertical lines from y=32 to y=168 at x = 64, 92, 148, 176. The middle string, strong, as one wave: `M120 32 Q98 66 120 100 T120 168`. No stave, no notation, no instrument silhouette |
| Record rings (generic) | `ArtGeneric` | manifest `color`; else `coverHue` slot of `hashIndex(id) % 10`; All music uses the neutral plum `oklch(0.42 0.06 330)` | Three concentric circles centred (120,104), an echo of the hero record: `r=30` (strong), `r=54` (soft), `r=78` (soft). A filled dot, strong: `circle cx=120 cy=104 r=9`, no stroke. (The round-2 "broadcast arcs" were dropped by the director after rendering: three quarter arcs and a dot are the feed icon, a known mark) |

Tile use: live tile = square, art fills it, name bottom-start in `--text-section` (13px bold on the 76px
phone "On the way" size), count under it. "On the way" item = the same art at 55% opacity over `--card`
(opacity only, no filter). White text on the lightest corner of the 0.50 ground measures 4.8:1.

### 10.3 Track covers (`art.tsx`, CSS only)

- Hue: `coverHue(track)` (section 6). Ground: `oklch(var(--cover-l) var(--cover-c) H)` at 135 degrees.
- Tone, `hashIndex(key) >> 4 & 1`: 0 = runs to near-black (today's recipe); 1 = runs to the neighbouring
  hue `H + 36` at lightness 0.34 (`H - 36` when `H + 36` falls inside 55 to 105).
- Motif, `(hashIndex(key) >> 5) % 6`, each one or two gradients on `.art-motif`, white at 5 to 9% alpha:

| # | Name | Recipe |
|---|---|---|
| 0 | ring | the existing `radial-gradient` ring at `--mx` / `--my` |
| 1 | bars | `repeating-linear-gradient(135deg, transparent 0 14cqmin, rgb(255 255 255 / .06) 14cqmin 20cqmin)` |
| 2 | half sun | `radial-gradient(60% 60% at 50% 100%, rgb(255 255 255 / .08) 0 99%, transparent 100%)` |
| 3 | dot grid | `radial-gradient(circle, rgb(255 255 255 / .09) 0 1.6cqmin, transparent 1.7cqmin) 0 0 / 12cqmin 12cqmin` |
| 4 | quarters | `radial-gradient(circle at 0 0, rgb(255 255 255 / .07) 0 45%, transparent 45.5%), radial-gradient(circle at 100% 100%, rgb(255 255 255 / .05) 0 35%, transparent 35.5%)` |
| 5 | band | `linear-gradient(180deg, transparent 0 58%, rgb(255 255 255 / .07) 58% 72%, transparent 72%)` |

- Size rule: 112px and above: series or title line (2-line clamp), hero (number or first word), artist line
  when `displayArtist` is not empty. Below 112px: the episode number if there is one; otherwise the motif
  only, enlarged, no words.
- Wordless rule (every size): the cleaned title has no letters, or its `titleKey` equals the artist's.
- `variant="label"` (the record only): circular; nothing in the middle 16%; hero in the upper half at
  22cqmin; title in the lower half, 2 lines at 6.5cqmin; motif behind. Decorative.
- Ad and empty-library label: the existing `NEUTRAL_ART` plum; during an ad the word `player.advertisement`.
- All cover text reads `displayTitle`, never the raw title.

---

## 11. Acceptance criteria

Review order for the build: 360px `fa` on `lite` first, then `static`, then 1440 `full`.

Layout and fold
1. With the UI in `fa` at 360 by 640, with no bottom tab bar, the hero through the action row, the Up next
   header and one full 64px suggestion row are visible without scrolling, and the disc is at least 200px.
2. At 360 by 560 the hero through the action row is fully visible and the disc is at least 168px.
3. At 390 by 844 the centre of PLAY is between 55% and 70% of the viewport height.
4. At 1024 by 768 and at 1440 by 900 four suggestion rows are visible without scrolling.
5. The page scrolls as one document; no element other than the opened queue disclosure has its own scrollbar.
6. Nothing overflows horizontally at 320, 360, 390, 768, 1024 and 1440 in either language.
7. No sidebar, right panel, bottom tab bar or player sheet exists at any width. The dock is absent while the
   hero's transport row is on screen and present when it is not, and on every sub-route.

Function and state
8. From a cold load, one tap on PLAY starts audio; the glyph changes on the press, before any media event.
9. With the link throttled so playback stalls for under 400 ms the disc does not stop and no "Buffering"
   text appears; for a stall over 400 ms the disc rests, the ring is half amber and the text appears; PLAY
   shows the Pause glyph throughout and never a spinner in place of the glyph.
10. While paused, during an ad and while buffering the record is not rotating. On `static` it never rotates
    and the playing state is still readable from the ring, the equaliser and the Pause glyph.
11. During an ad: focus on Next stays on Next; pressing next, prev, seek, like, dislike, Spin or a row does
    nothing; each reads "Advertisement" as its description; Space still pauses; no element moves; row titles
    keep their contrast.
12. With a 58-minute mix one arrow press on the focused slider moves 30 s and PageDown 300 s; with a
    3-minute song 10 s and 30 s. The seek buttons show 30 and 10.
13. Dislike while playing skips at once; Undo within 6 s returns to the same track within 2 s of the old
    position. Dislike while paused does not start audio.
14. A disliked track never appears in Up next or on the wheel, is skipped by automatic advance and by Next,
    still plays from search, and is listed under "Hidden from rotation" with a restore control.
15. In a 1-track category, disliking the playing track starts a track from All music, the station chip reads
    All music, and the toast reads "Playing from All music". With repeat off, the end of that single track
    continues in All music instead of going silent, and the "Then:" line said so beforehand.

Up next
16. Keys 1, 3, 2, 4 give numbers 1, 2, 3, 4 on those rows; pressing 3 again removes its number and renumbers
    the rest in order. Focus stays on a row after it is picked. No row changes position.
17. With four rows picked, pressing the fifth changes nothing and the status line reads the limit message
    once. Its title is still at full contrast.
18. Next plays pick number 1; that row leaves, the others keep their order, the list refills to five.
19. A track ending while a finger is down on the list changes no row until 1000 ms after the finger lifts.
20. The vote slot of every row is empty: no digit, icon or placeholder. No request leaves the device as a
    result of a like, dislike, pick or spin other than the audio file itself.
21. In a 1-track category the chip reads "From All music" and the status line names the category and its count.

Wheel
22. Random then Spin are two activations of the same element; the transport and action rows do not move by a
    pixel when the wheel opens or closes; focus is on that element before, during and after.
23. `drawWheel` over 187 distinct ids with a seeded source, 100,000 runs: a chi-square test over the winner
    counts passes at p = 0.001; the winner's sector index is flat over the sectors; the function has no
    notion of the motion tier.
24. No two sectors of one wheel show the same cleaned title, with the live manifest loaded.
25. Pressing Spin five times during one spin produces exactly one track change.
26. Start a spin, then hide the tab or lock the phone for 10 s: on return the winner is playing, it was
    announced once, and the button reads Random.
27. In `fa` and in `en` the pointer is at the physical right, the wheel turns clockwise, and the winning
    label rests horizontal and upright beside the pointer. No label is rendered flipped.
28. On `static` pressing Spin produces no rotation: the wheel fades, the result is shown and announced, and
    the stage returns to the disc after 1600 ms. The winner cannot be inferred from the idle wheel's position.
29. While the wheel is open and idle the current track's title and a playing indicator are visible on the plate.
30. In a 1-track category the wheel opens with names from All music and says so. With only 2 playable
    tracks in the whole library Random plays one directly and shows the too-few toast.
31. A vertical drag that starts on the disc or on the open wheel scrolls the page.

Motion and performance
32. With the page idle and audio paused on `lite`, no `requestAnimationFrame` callback fires (DevTools
    performance recording of 5 s). On `full` the only rAF source is the analyser loop.
33. In the hero at most 3 layers animate at once; `backdrop-filter` is present only on the top bar and
    overlay dialogs, only on `full`.
34. With the tab hidden, or the hero scrolled off screen, the disc animation is paused.
35. The production build adds no dependency; `react-router-dom` is gone from `package.json`; the network
    panel shows no image request and no third-party request on first load.
36. On a phone (no fine pointer) no `AudioContext` is created; playback continues with the screen locked.

Accessibility, RTL, i18n
37. With a screen reader on `static`: a track change is announced once; opening the wheel once; a spin
    produces exactly one announcement, the "Now playing" line; 60 s of plain playback produces none.
38. The slider reads "12 minutes 40 seconds of 58 minutes", not digits with colons. Like and dislike are
    announced as toggle buttons with their state; pressing one releases the other.
39. In `fa`: Next is left of PLAY and points left; the seek fill grows from the right; the Left arrow seeks
    forward; the disc and the wheel are not mirrored; clock strings read left to right.
40. "Dokhte Bandar Naze Vala Hamegi Begin Mashala [ MusicViral.ir ]" and "Boombastic-Shaggy- (nicmusic)"
    never overflow the hero, a row, a wheel label, the plate or the dock; the site tag is neither shown nor
    announced; the track page shows the original title. A 60-character Persian title clamps the same way.
41. `document.title` is "Afrows Radio: Persian music & DJ mixes" with `?lang=fa` and `?lang=en`, including
    before the script runs.
42. Text contrast is at least 4.5:1 on the hero tint, on rows, on tile names and on both wheel sector tones,
    in both languages. Every target is at least 44 by 44px. Every control shows the violet focus ring.

Sparse and scale
43. Today's manifest: the Genres grid shows All music, the four manifest categories, and an "On the way"
    panel with seven covers that are not focusable and not links. With one track tagged `gym` in a test
    manifest, Gym is a live tile directly after All music and the panel holds six.
44. `#/station/foreign-selection` renders 30 rows, offers "Show 30 more", and the kind control shows counts.
45. Manifest failure: the hero shows the record at rest and the error notice with Retry; no section is
    rendered below; nothing looks broken. First visit: "Yours" is absent and Up next works.
46. Long lists of generated covers: among the first 30 rows of the 145-track category at least 6 different
    hues and 4 different motifs appear, and no thumbnail under 112px shows a clipped word.

Stress scenarios (from the critique protocol)
47. (a) 360px, `fa`, `lite`, throttled link, one thumb: criteria 1, 8, 9, 16, 22 pass.
48. (b) Keyboard and screen reader on `static`: criteria 10, 11, 28, 37, 38 pass using the keyboard only.
49. (c) During a voice ad, inside a 1-track category, with the "Dokhte Bandar ..." title: criteria 11, 15,
    21, 30, 40 pass.

Quality-bar gate (run by the director against this spec): every line of the skill's section 3 is met by a
section above, with one waiver. **Waived:** "the disc does not spin while audio is not advancing" is relaxed
for the first 400 ms of a stall (D17), because on a throttled link the alternative is a record that stops
and restarts several times a minute. PLAY's glyph and the 150 ms arc keep the state honest in that window.

---

## 12. Out of scope and later

Deliberately not in v0.139:
- Crowd voting, a "popular" signal, or any endpoint (D1). The row slot is reserved.
- Accounts, sync, social, lyrics, a native app, a PWA install prompt.
- A scope control in the wheel (D15). Drag or flick to spin. A scrubbable disc.
- Client-side genre inference or id aliases (D2).
- Sorting menus on long lists; recent searches.
- Moving the analyser's nine custom properties from `<html>` to the hero (finding F3): profile first; it
  affects `full` only.
- Re-examining which devices get `static`: Save-Data and 2 GB phones get no disc rotation today. If the
  owner wants the record to turn for them, that is a change to `motion/tier.ts` and needs a device test.

Open risks for the implementer:
1. The move from a `100dvh` grid to a document scroll touches `home.tsx` scroll-to-top and focus-on-route
   code that targets the inner scroll area. Largest single change.
2. A delayed `play()` after Spin on iOS when audio was never started may be refused. Prime the audio element
   inside the Spin press where the platform allows; the fallback is specified (result stays, focus to PLAY).
3. `--disc-turn`, `--disc-coast` and `--disc-coast-angle` must change together.
4. Wheel text is rasterised into the rotating layer; a one-frame sharpen at landing is possible on some
   Android GPUs when `will-change` is dropped.
5. D18 changes a documented behaviour; it is isolated behind one constant.
6. `displayTitle` may over-strip an unusual legitimate title; the fixture over all 200 live titles is the guard.

### Owner follow-ups outside the radio app

None of these blocks the build; each changes how the launch looks.

1. **Tag the seven genres in the Borjino DJ library.** Until then all seven are "On the way". This is gated
   on the known superadmin tagging bug there.
2. **Re-key `irani-party` to `persian-dance`** (same idea, already 2 tracks). Persian dance is then live on
   day one, and the page stops showing "ایرانی شاد" and "شاد ایرانی" side by side.
3. **Tag the 9 untagged long mixes**, at least "DEEP HOUSE SET 44" into `deep-house`.
4. **Retitle or unpublish**: 33 tracks titled "famous singer", 4 titled with a bare number, about 26
   duplicate copies (a duplicated song has double the wheel odds). No client rule can repair these.
5. **Strip download-site suffixes at ingest** (`[ MusicViral.ir ]`, `(nicmusic)`, ...). `displayTitle` then
   becomes a safety net and its two-entry tag list can be deleted.
6. **The 200-track cap.** `MAX_TRACKS = 200` in `lib/tracks.ts` and the manifest is at exactly 200: the next
   upload is silently dropped by the parser. Raising it is a one-line change the owner should approve
   together with a look at list performance.
7. **Confirm two wording choices**: English "Foreign dance" (kept as the owner's word; the alternative was
   "International dance") and the mirrored timeline in Persian (D18).
8. No endpoint, dependency or licensed imagery is requested by this spec.

---

## Appendix A. Implementation order

Each step is independently verifiable and leaves the app working. Pure modules first. After every step:
`npm run typecheck` and `npm run build` in `apps/web`, and `node --test apps/web/test/*.test.ts`.

| Step | What | Files touched | Done when |
|---|---|---|---|
| 0 | English tab title | `index.html`, `src/i18n/en.ts`, `src/i18n/fa.ts` | Criterion 41 |
| 1 | `lib/title.ts`: `displayTitle`, `displayArtist`, `titleKey`, `hasLetters`, `isLong`; move `seriesKey`, `hashIndex` | `src/lib/title.ts` (new), `src/lib/player.tsx` (import and re-export), `test/title.test.ts`, `test/fixtures/titles.json` (the 200 live titles with expected output) | The fixtures in 4.3 pass; every one of the 200 results is non-empty; the app renders unchanged |
| 2 | `lib/wheel.ts` | `src/lib/wheel.ts` (new), `test/wheel.test.ts` | Criterion 23; `drawWheel` returns `null` under 3 entries; no two shown entries share a key; `finalAngle` puts the winner's sector centre within 0.35 of a sector of the pointer for every index |
| 3 | `lib/suggest.ts` | `src/lib/suggest.ts` (new), `test/suggest.test.ts` | Tests: never returns the current, a disliked, a picked or an unavailable id; no shared key; at most 1 long after a song; the wildcard is outside the category; a 1-track scope returns `widened = true` and 5 items; same input and salt give the same output |
| 4 | `lib/next.ts` and the engine: `peekNext`, `seekStep`, `wantPlay`, `picks`, `togglePick`, `upNext`, `setSkipIds`, `restore`; ambient hue from `coverHue` | `src/lib/next.ts` (new), `test/next.test.ts`, `src/lib/player.tsx` | Tests cover every branch of `peekNext` in 4.3, including the 1-track station and "everything disliked". In the running app, with picks set from the console, Next plays the pick and Prev returns |
| 5 | Dislike in the collection; toast action and duration | `src/lib/collection.tsx`, `src/components/toast.tsx`, `src/pages/home.tsx` (SkipBridge), `src/styles.css` | `afrows.disliked` survives a reload; a toast with `onAction` and `durationMs: 6000` works; the toast is solid on `full` |
| 6 | Seek bar: remove the rAF loop, mirror with direction, keyboard steps, spoken value text, touch tooltip, ad state | `src/components/seek-bar.tsx`, `src/lib/use-shortcuts.ts`, `src/styles.css`, `src/i18n/*` | Criteria 12, 32, 38, 39 (seek parts). The old shell still works with the new bar |
| 7 | Shell and hero: document scroll, sticky top bar, hero (disc, title, status, seek, transport, actions with dislike), dock; the old panels leave the layout (their files stay until step 12) | `src/pages/home.tsx`, `src/components/hero.tsx` (new), `disc.tsx` (new), `dock.tsx` (new), `top-bar.tsx`, `transport.tsx`, `mini-player.tsx`, `state-notice.tsx`, `art.tsx` (label variant only), `src/styles.css`, `src/i18n/*` | Criteria 1 to 3, 5 to 11, 13, 14, 34, 36, 42. The action row shows dislike and like with the Random slot reserved |
| 8 | Up next | `src/components/up-next.tsx` (new), `queue-list.tsx`, `src/pages/home.tsx`, `src/lib/use-shortcuts.ts` (1 to 5), `src/styles.css`, `src/i18n/*` | Criteria 4, 15 to 21 |
| 9 | Wheel | `src/components/wheel.tsx` (new), `hero.tsx`, `transport.tsx`, `src/lib/use-shortcuts.ts` (W, Esc), `src/styles.css`, `src/i18n/*` | Criteria 22, 24 to 31, 37 |
| 10 | Genres and home sections: catalogue, merge, SVG art, tiles, "On the way" panel, DJ mixes, Yours, All tracks link; station page and `#/all` (kind control, 30 at a time, in-list filter, hidden list, original title) | `src/lib/genres.ts` (new), `src/components/genre-art.tsx` (new), `genres.tsx` (new), `cards.tsx`, `track-row.tsx`, `src/pages/views.tsx`, `src/lib/route.ts`, `src/styles.css`, `src/i18n/*` | Criteria 43 to 45; each motif reviewed at 64px and 172px against 10.2 |
| 11 | Track covers v2 and motion polish: hue, tone and motif axes, thumbnail and wordless rules, ambient tint layers, `--station` on `full` only, backdrop light | `src/components/art.tsx`, `backdrop.tsx`, `src/styles.css`, `src/lib/player.tsx` | Criteria 33, 40, 46 |
| 12 | Cleanup and release: delete removed components, dead CSS (`.shell`, `.area-*`, `.panel`, `.np-panel-cover`, `.sheet-cover`, `.cover-shell`, shelf chrome if unused), dead keys (9.7), the unused dependency; shortcuts dialog list; version and changelog | delete `src/components/sidebar.tsx`, `now-playing.tsx`, `player-sheet.tsx`; change `shortcuts-dialog.tsx`, `playback-settings.tsx` (local note; shuffle and repeat on phones), `share-button.tsx` (cleaned title), `src/styles.css`, `src/i18n/*`, `package.json` (0.139.0, remove `react-router-dom`), `CHANGELOG.md` | Criteria 7, 35, 47 to 49; `grep` finds no import of a deleted file and no reference to a retired key; all 49 criteria pass in the review order of section 11 |
