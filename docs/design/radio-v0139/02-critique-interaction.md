# CRITIQUE — player-interaction-designer — round 2 (v0.139)

Reviewer: player-interaction-designer. Reviewed: `01-proposal-visual-motion.md` (VM) and
`01-proposal-discovery.md` (DISC), against the brief, the skill quality bar and my own
`01-proposal-interaction.md` (IX). No source was changed. Source facts re-checked for this round:
`styles.css` line 31 (`--opacity-disabled: 0.45`), lines 493 to 511 (blanket `transition: none` on
`static`), `seek-bar.tsx` lines 62 to 64 (rAF loop) and 85 / 152 (`dir="ltr"` islands),
`use-shortcuts.ts` line 7 ("Right always seeks forward").

Order: 1 the phone height budget (three of the known conflicts are one conflict), 2 what I accept,
3 critique of VM, 4 critique of DISC, 5 stress scenarios, 6 concessions on my own proposal,
7 open conflicts for the director, 8 amended API and acceptance criteria.

---

## 1. One budget decides three conflicts (tab bar, 452px hero, row height)

Nobody's phone numbers survive being added up with the other two proposals. Using VM's type scale in
`fa` (title 20px x 1.5 x 2 lines = 60, artist line 15px x 1.7 = 26, block 86), my control rows, and the
rows and heading VM and DISC both use (64 / 40), at 360 x 640:

| Slice | px |
|---|---|
| top bar | 44 |
| gap + disc D + gap | 16 + D |
| title block (2 lines + artist) | 86 |
| status line (reserved) | 20 |
| seek (tall) + gap | 48 |
| transport (PLAY 72) + gap | 80 |
| action row (dislike, Random, like) | 48 |
| gap + Up next heading | 52 |
| one full suggestion row | 64 |
| **Total** | **458 + D** |

| Scenario at 360 x 640 | Disc D | Outcome |
|---|---|---|
| DISC hero ceiling 452 (298 of it is not disc) | **154** | 43% of width. DISC's "168" assumed a 72px title block that VM's type does not fit |
| VM stage `min(86vw, 44dvh, 340px)` | stage 281, record 242 | action row ends at y=623; no Up next visible at all. VM's "309px at 360 wide" is only true above 704px of height |
| IX as written (tab bar kept, 64px title block) | 205 | title block is 22px too short for VM's type; with the tab bar, a full row never fits |
| Tab bar kept + one full row | 126 | not a player |
| **Tab bar removed, hero ceiling 480, one full row** | **182** | everything fits; this is my counter-proposal |

Counter-proposal (replaces my `--disc` formula, VM's phone `--stage`, DISC's 452):

```
--disc (phones): clamp(168px, min(74vw, 100dvh - 458px), 340px)
hero ceiling     = 100dvh - top bar 44 - 12 - 40 - 64        (480 at 640, not 452)
```
360 x 640: 182. 360 x 800: 266. 390 x 844: 288 (VM's bigger record on tall phones, PLAY centre at 64% of
height, action row at 72%: inside the thumb arc). When the browser chrome eats height (a 360 x 640
device shows about 560 to 580), priorities are, in order: 1 the whole hero through the action row is
visible, 2 the disc stays at or above 168, 3 one suggestion row is visible. The row is the first thing
to give, never the transport. DISC's fold rule is kept as written for the nominal 640.

The 452 figure contains 36px of unassigned slack and a 48px top bar; 480 is the same fold rule with the
slack given to the disc. That is the whole disagreement on the hero, and it only closes if the tab bar
goes (section 6, concession C1).

---

## 2. What I accept (and what must be kept)

**From VM. Strong, keep:** the record whose state is carried by ring + label + equaliser so rotation
is never the only signal, and the two-rotation coast (spin-up and spin-down with zero script). That is
"state is never ambiguous" delivered on `static`.
Also accepted without change: pointer at 3 o'clock (C2); 12 sectors (C3); no pointer tick; no bounce or
overshoot at landing; audio starts at landing; static wheel = two 140 ms fades; spin 3800 / 2600 ms
(inside my ceilings); `is-spinning` definition including tab-hidden and off-screen; the disc resting
during ads with a neutral label; rows not tiles for Up next (C5); queue-full rule "only the plus ring
dims, text stays full contrast"; picked = number + shape, not colour; the thumbnail rule (no clipped
words under 112px); `<bdi>` on every title slot; F1 (delete the seek-bar rAF loop) with the two
conditions in 3.9; F2 and F3.

**From DISC. Strong, keep:** section 0 (the measured library) and 3.4 (no client-side genre inference,
tested and shown to mislabel). Every other proposal, mine included, was written against an imagined
library; this one was written against the real one.
Also accepted without change: one document scroll, no nested scroll areas; the fate table (identical to
mine except the tab bar); dock only when the hero is away, activating it returns to the player; the
artist field ignored; dedupe by `titleKey`; widen-and-say-so for small categories; "Something
different" wildcard; never "for you"; `displayTitle` as measured (C10); winner-first wheel draw (C4);
no wheel under 3 eligible; vertical list on phones, no carousel; incremental lists with a real button;
the fold rule itself.

---

## 3. CRITIQUE — player-interaction-designer on motion-visual-designer

**3.1 [BLOCKER] Landing is driven by `transitionend`; when it does not fire the wheel never resolves.**
Evidence: VM section 4 "On `transitionend`: ... the result is announced", and "static ... needs the two
140 ms opacity fades ... an explicit exception to the current blanket `transition: none`"
(`styles.css` 493 to 511). `transitionend` does not fire when the transition is cancelled, when the
computed value does not change, when the element is hidden, or when a rule turns transitions off. The
listener this product is built for locks the phone mid-spin. Result: button stuck on "Spinning", no
track, no announcement. Broken state.
Counter-proposal: one `setTimeout(duration + 50 ms)` started in the Spin press is authoritative for
play, announcement, highlight and return. `transitionend` may only bring the visuals forward; the
handler is idempotent. On `static` the timer is 280 ms whether or not the fade exception is granted.

**3.2 [CONCERN] The phone stage reserves the wheel's size at rest and does not fit 360 x 640.**
Evidence: section 1 table (action row ends at y=623, zero Up next). The record is 86% of a square sized
for the wheel, so 14% of the scarcest dimension is empty whenever the wheel is closed, which is almost
always.
Counter-proposal: on phones the stage is sized to the record (`--disc` in section 1). The open wheel
grows downward over the title, status and seek slots (they keep their box, `visibility: hidden`,
`inert`), so `wheel = min(100vw - 32px, --disc + 90px, 340px)`: 272px at 360 x 640, 340 at 390 x 844.
The transport and action rows do not move by a pixel. Disc-to-wheel on `lite` is already a cross-fade
with no scale, so the 45px centre offset costs nothing; from 1024px, where there is room, keep VM's
shared centre and scale move.

**3.3 [CONCERN] Buffering will flap on the links we design for.**
Evidence: `loading` toggles on every `waiting` / `playing` pair; on a throttled link that is several
times a minute. VM's rule (coast 700 ms to rest, pulse ring, spin up again) turns each stall into about
1.5 s of choreography. Separately, VM's state table keeps "spinner in Play (existing)", which is the
lying button: the glyph disappears exactly when the listener needs to know what a tap will do.
Counter-proposal: hysteresis. Enter the buffering look (coast, ring pulse, status text "Buffering")
only after 400 ms of continuous stall; leave it at once when audio advances. On first load the record
is at rest until audio really starts. PLAY always shows intent (`wantPlay`); the buffering indicator is
a ring around the button, never a replacement of the glyph. The status-line text is mandatory on every
tier, because on `static` VM's buffering ring differs from the playing ring only by opacity of the same
amber.

**3.4 [CONCERN] Ad state: "rows at `--opacity-disabled`, pick controls inert".**
Evidence: `--opacity-disabled` is 0.45; `--muted-foreground` text measured by VM at 5.6:1 drops to
roughly 2:1, and the row titles are content a listener reads during a 20-second ad, not controls.
`inert` on a control that has focus drops focus to `<body>` (focus black hole) the moment an ad starts.
Counter-proposal: apply VM's own queue-full rule to ads: only the pick indicator dims, titles keep full
contrast, one "Advertisement" chip in the section header. Controls use `aria-disabled="true"` plus
`aria-describedby` to the status line; never `disabled`, never `inert`, for anything that can hold
focus when an ad begins. (I withdraw my own "40% opacity rows", C8.)

**3.5 [CONCERN] The pick control is a separate 44px target and the row body is undefined.**
Evidence: VM section 5 gives the row a pressed state (`scale(0.98)`) and a trailing 44px control, and
never says what pressing the row does. On a 328px row in `fa` the trailing control is at the far left,
the worst spot for a right thumb, while a 64px-high full-width surface next to it does nothing or
something unstated.
Counter-proposal: the whole row is one `<button aria-pressed>` whose only action is toggle-pick. VM's
ring / amber numbered disc is the indicator inside it, not a second target. I accept its trailing
position (C6).

**3.6 [CONCERN] "Play and Spin are never visible together" is false in the borrowed-stage model.**
Evidence: the wheel replaces the disc; the transport row stays (pause must stay reachable during a
spin, which is why the wheel is not a modal). PLAY (72px, brand gradient) and Spin would both carry the
gradient 60px apart: two primaries.
Counter-proposal: the gradient stays on PLAY alone. Spin is a filled `--foreground` pill with
`--background` text (the highest-contrast non-brand surface), same slot and size as Random. VM to
confirm the look; the constraint is one gradient control on screen.

**3.7 [CONCERN] The idle wheel can give the result away, and the current track disappears.**
Evidence: with the winner fixed before the animation (any model), a wheel drawn at a fixed start angle
on `static` shows the winner's distance from the pointer. And "Wheel open: equaliser by the title keeps
the playing signal" assumes the title is visible; the plate replaces it, so while the wheel is open
nothing says what is playing (principle 2).
Counter-proposal: the wheel's start angle and the winner's sector index are both independent uniform
draws. Plate before the spin: line 1 "Now: {current title}" (one line, equaliser), line 2 "12 of 187 ·
From All music". After landing the plate holds the winner's full title in the same slot the hero title
uses, so at return the text does not move. With that, I accept VM's 900 ms hold (1200 on `static`) in
place of my 1600.

**3.8 [SUGGESTION] Label alignment at the rim.** With the pointer at 3 o'clock, anchor every label's
readable start or end at the rim side (physical right at 0 degrees) where the arc is widest, so Persian
and Latin labels share one tidy edge. Keep `nowrap`, cut at a grapheme boundary, no flip of the labels
on the far half (a flipped label lands upside down at the pointer; this is why I drop my flip rule).

**3.9 [SUGGESTION] F1 conditions.** Accepted, with: the 250 ms linear fill transition is off while
dragging and for the frame of any seek or track change (otherwise the fill lags the thumb, a lying
position), and the fill's origin is a logical edge so it follows the direction decision in 7 (OC6).

**Answers to VM's open questions.** 1: the disc rests during ads and buffering (with 3.3). 2: winner
first, see C4. 3: audio at landing; a second Spin press during the spin is ignored; Escape or Close
mid-spin cancels, closes, changes nothing and announces nothing; during the hold the button already
reads Random and pressing it skips the hold and opens a new wheel. 4: tap-only, no drag, so no fight
with the coast. 5: widened to All music, never disabled for a small category. 6: centre of the action
row, the same element becomes Spin.

---

## 4. CRITIQUE — player-interaction-designer on music-discovery-designer

**4.1 [BLOCKER] Rule 8: "the picked row leaves the suggestions ... the freed slot is backfilled".**
Evidence: quality bar, "Up next: ... max 4 queued picks in chosen order, un-pick supported"; brief D1.
If the row leaves on press: (a) the button that has focus is removed on activation (focus black hole);
(b) there is no surface left on which the pick shows its number or can be tapped again to remove it;
(c) a second tap on the same spot within the backfill picks a different track. The proposal names no
other place where picks are listed.
Counter-proposal: a fixed list of five rows. Picked rows stay where they are and show their number;
pressing one again un-picks and renumbers. Nothing is backfilled at pick time. The list refills from
the bottom only when a pick is consumed (it starts playing) or when "New suggestions" is pressed, which
replaces unpicked rows only. `suggest()` gets `salt + refreshCount`. Height never changes, so the fold
rule holds. "Queue is full" then means exactly one row, refused calmly through the section status line.

**4.2 [CONCERN] The 452px hero.** Evidence and counter-proposal: section 1. With the three proposals'
own numbers 452 yields a 154px disc; the same fold rule holds at 480 with a 182px disc once the 36px of
slack is assigned.

**4.3 [CONCERN] The desktop hero row has no seek buttons and no room for them.**
Evidence: DISC 1.1 draws "dislike prev PLAY next like [Random]" in a 520px hero with a 300px disc.
Brief item 2 asks for "forward/backward (next/prev and seek)". With the seek buttons, the status line
and the action row the non-disc part is 306px, so 520 holds a 214px disc, not 300.
Counter-proposal: my two rows at every width (transport: seek-back, prev, PLAY, next, seek-forward;
actions: dislike, Random, like). Desktop hero height is `--disc + 306px`; see OC7 for the disc size
that keeps four suggestions above the fold.

**4.4 [CONCERN] Identical-looking tiles do different things, and one of them replaces the music.**
Evidence: DISC 3.3, a tile of 4 or more tracks navigates on its body and plays from its button; a tile
of 1 to 3 tracks plays from its whole body. Three of today's five live tiles are the second kind, so on
day one a listener exploring categories loses the track they were hearing, with no undo.
Counter-proposal: one rule for every live tile: the body is a link to the station page (DISC already
renders that page for 1 track), the 44px play button plays. Link and button are siblings, never nested.

**4.5 [CONCERN] "On the way" tiles look tappable on touch.**
Evidence: the non-interactive signals listed are no hover and `cursor: default`, neither of which
exists on a phone; what remains is cover art in a tile shape at 82px, the same shape as a live tile.
Dead taps, seven of them.
Counter-proposal: soon items lose the tile affordances on phones (no card radius, border or elevation;
a 24 to 32px motif beside the name, as a plain list), the caption is always shown rather than dropped
at three, and VM's "soon" chip is used from 1024px. Not focusable, as specified.

**4.6 [CONCERN] Suggestions recompute "when `current.id` changes", which is not the listener's timing.**
Evidence: a track ends while the thumb is travelling to row 3; the rows swap; the tap picks the wrong
track. My own proposal has the same hole.
Counter-proposal: on an automatic track change the swap is deferred while a pointer is down in the
section and for 1000 ms after the last pointer or key event there; a row whose track just became the
current one is the only immediate change. During VM's 140 ms fade-out rows ignore presses; content
swaps at the midpoint, so a press always acts on the title that is visible.

**4.7 [CONCERN] Accessible names use the cleaned title; raw goes to the `title` attribute.**
Evidence: `title` is not exposed on touch and is read inconsistently by screen readers, so the raw
string becomes unreachable. Cleanup is a lossy heuristic (DISC risk 3). My position stays: announced
and shared text is the raw manifest title; `displayTitle` is pixels only. I state the counter-argument
fairly in OC9 because it is a good one.

**4.8 [SUGGESTION]** The kind control (All / Songs / Long mixes) is a `radiogroup` with arrow keys, not
tabs. After "Show 30 more", focus moves to the first new row. The dock ignores presses for its first
300 ms on screen so it cannot slide under a thumb already travelling to a list row. The wildcard label
and the long-mix badge are part of the row's accessible name.

**Answers to DISC's open questions.** Hero height: section 1. Sleep, crossfade and Share: two 44px
buttons in the top corners of the stage. Picks: section 4.1; a long mix may be picked, the row shows
its duration. Dislike while playing skips at once, with a 6 s Undo that restores track and position;
while paused it only marks. "Then: {station}" as the disclosure for `queue-list.tsx`: yes.

---

## 5. Stress scenarios

| Scenario | VM | DISC | IX (mine, for honesty) |
|---|---|---|---|
| (a) 360px, `fa`, `lite`, throttled, one thumb | Stage does not fit (3.2). Buffering flaps (3.3). Pick control at far left (3.5). Wheel labels: 84px, about 10 Persian graphemes at 13px; acceptable with the plate | Disc 154 under the 452 ceiling (4.2). Search and Library in a top corner: accepted as secondary. Dead taps on soon tiles (4.5). 1-track tile replaces the music (4.4) | Tab bar plus hero does not leave a row; title block 22px short (C1, C9) |
| (b) Keyboard + screen reader, `static` | Result depends on `transitionend` under `transition: none` (3.1). `inert` rows at ad start drop focus (3.4). Buffering vs playing ring is opacity only: needs the text (3.3) | Activating a pick removes the focused button (4.1). Cleaned name, raw unreachable (4.7). Soon items as a labelled list: fine | Label flip lands winners upside down, visual only; hidden list unaffected (C2) |
| (c) Voice ad, 1-track category, "Dokhte Bandar ... [ MusicViral.ir ]" | Record at rest with neutral label: good. n = 1 "disabled with a reason" is superseded by widening. Dimmed row titles near 2:1 (3.4) | Widened caption, pick and tile play disabled with the reason, tiles still navigate: good. Title cleans correctly; "(nicmusic)" titles do not (OC10) | Readout hid what is playing while the wheel is open (3.7) |

---

## 6. Where I concede my own position

| # | I proposed | I now accept | Why |
|---|---|---|---|
| C1 | Keep the 56px phone tab bar | **Remove it** (DISC) | Section 1: with it the disc is 126px or no suggestion is ever visible. It holds three items, one of which is "here". Conditions: Search and Library are 44px buttons in the top bar; the dock is the thumb-reach way back to the player on every sub-route. Residual cost stated: search is a top-corner reach on a tall phone |
| C2 | Pointer at 12 o'clock; labels on the far half flipped 180 degrees | **Pointer at 3 o'clock, physical right in both languages; no flip** (VM) | Geometry: a radial label is upright only on the 3 o'clock spoke, and a baked flip lands half the winners upside down wherever the pointer is. My acceptance criterion 16 changes to "pointer at the physical right" |
| C3 | 8 sectors under 768px, 12 above | **`N = min(12, eligible)` at every width** | I chose 8 for fear of sub-12px text. VM commits 13px; at the smallest wheel (272px) adjacent labels are 21px apart at their inner end. Guard for the build: if that spacing measures under 20px, N drops to 10. One count also means one caption and one test |
| C4 | Sample N, then draw the winner from the sample | **Draw the winner from the whole eligible set first, then N-1 decoys** (DISC) | The two are the same joint distribution (`C(n,N) x N = n x C(n-1,N-1)`), so no proposal had wrong odds. Winner-first is the literal quality-bar wording, is one auditable draw, and lets the display dedupe by `titleKey` without touching the odds, which my order could not. My "rejected alternative 3" attacked a label swap nobody proposed |
| C5 | Five tiles in a row from 1024px | **The same row component at every width** (VM) | A 184 to 212px tile leaves about 76px for the title once badge, art and slot are in: under 20 characters over two lines, in a library whose longest title is 62. See OC7 for the fold cost |
| C6 | 28px badge at inline-start, 40px art, 44px vote column | **48px thumb leading, indicator trailing (VM), vote slot 44 x 20 in the meta line (DISC)** | DISC's placement gives the title 192px on a 328px row instead of 148. The whole row stays the button (3.5) |
| C7 | "This station / All music" segmented control in the wheel | **Dropped for v0.139** | One primary action. Scope is the current station, widened automatically under 8 eligible, and the caption says which |
| C8 | Rows at 40% opacity during ads | **Only controls dim** | 3.4, VM's own queue-full rule |
| C9 | 64px title block; `--disc: clamp(184px, min(64vw, 32dvh), 340px)` | **86px block; the section 1 formula** | VM's Persian line heights are right; mine clipped the second line |
| C10 | `displayTitle` removes "(nicmusic)" | **DISC's measured function and file (`lib/titles.ts`)** | I asserted a result with no rule that produces it. 23 titles keep the tag unless the director takes OC10 |
| C11 | 1600 ms result hold | **900 ms, 1200 on `static`** | Only because the plate and the hero title are the same slot (3.7) |

Positions I hold: disc tap-only; whole row = pick toggle and picked rows stay (4.1); dislike skips with
Undo; wheel is not a modal and Random becomes Spin in place; timer-authoritative landing (3.1);
`aria-disabled` not `disabled` / `inert` during ads; mirrored timeline in `fa` (OC6); raw titles for
announcements and sharing (OC9); no wheel under 3 eligible.

---

## 7. Open conflicts the director must decide

| # | Conflict | Positions | My recommendation | Tie-break basis |
|---|---|---|---|---|
| OC1 | Wheel fairness model | VM and IX: sample 12 uniformly, pick among them. DISC: winner uniform over all eligible, then decoys | **Winner-first.** Identical odds either way (1/E per track, every tier). Spec: `drawWheel(eligibleIds, n, rng)` returns `{ winnerId, sampleIds, winnerIndex, startAngle }`; winner = one unbiased draw over all of E (`crypto.getRandomValues`, rejection sampling); decoys uniform from the rest, skipping repeated `titleKey`; winner's sector and the start angle are independent uniform draws; VM's landing jitter is cosmetic and independent. Drawn at open, after each spin, and again whenever E changes while idle; at the Spin press the winner is re-validated against E | Quality bar wording; auditability |
| OC2 | Sector count | IX 8 phone / 12; VM and DISC 12 | **12** (C3), with the 20px spacing guard | Coherence |
| OC3 | Pointer position | IX 12 o'clock; VM 3 o'clock | **3 o'clock, never mirrored** (C2) | State clarity |
| OC4 | Disc during ads and buffering | VM and IX agree it rests in both. Residual: quality bar says "does not spin while audio is not advancing", and ad audio is advancing | **Rests in both.** The record means "this track is advancing". During an ad, sound-on is carried by the Pause glyph, the equaliser and the "Advertisement" line. Buffering uses the 400 ms hysteresis (3.3) | State clarity |
| OC5 | Phone tab bar | IX kept; DISC removed | **Removed** (C1) | `lite` listener; section 1 |
| OC6 | Seek direction in `fa` | Quality bar: mirrors. Source: deliberate LTR island (`seek-bar.tsx` 85, 152; `use-shortcuts.ts` 7). VM and DISC silent | **Mirror.** The brief already mirrors the transport arrows, so the LTR-media convention is broken either way; keeping the island puts "next points left" 60px under "time runs right", and forces seek-forward and Next onto opposite sides. One rule: forward is inline-end, for Next, seek buttons, fill, slider arrows and global arrows. Cost: remove two `dir="ltr"` wrappers (native range then mirrors its own arrow keys), logical fill origin, pointer maths, shortcut copy. Clock strings stay one LTR run. If the director keeps the island, the seek buttons must not mirror and the shortcut help must say so | Coherence; dissent recorded if overruled |
| OC7 | Up next: tiles or rows | IX and DISC tiles on desktop; VM rows everywhere | **Rows everywhere; two columns from 1024px** (row-major order, keys 1 to 5 follow it). Fold cost, stated honestly: at 1024 x 768 tiles show 5 with a 238px disc and about 20 title characters; two-column rows show 4 with a 198px disc and 40 or more characters. Desktop `--disc: clamp(198px, 100dvh - 570px, 320px)` (320 at 900). Also decide 4.1: picked rows stay | Honest with the real library |
| OC8 | Phone hero ceiling | DISC 452; IX "whole hero visible" | **480 at 640 by formula; disc 182; priority order hero, disc floor 168, then row** (section 1) | Brief item 1 and 3 together |
| OC9 | What a screen reader hears | IX: raw title always. DISC: cleaned title, raw in `title`. DISC's strongest point: hearing "[ MusicViral.ir ]" on 93 of 200 rows is noise that sighted users are spared, which is its own parity failure | **Raw for share text and search, always. For names and announcements I hold raw**, and if the director prefers cleaned: never truncated, and the raw string must be reachable by a real mechanism (the track's row in `#/all`), not the `title` attribute | Accessibility |
| OC10 | "(nicmusic)" on 23 titles, including the quality bar's own test title | DISC: leave it, no denylist. VM and IX assumed it gone | Director's call. A two-entry list is the smallest fix; the real fix is at ingest. Whatever is chosen, one function | Owner-adjacent |
| OC11 | Small wheel | VM: 2-sector wheel. IX and DISC: no wheel under 3, play directly with a calm toast | **No wheel under 3.** A category of 1 or 2 widens to All music, so this only occurs when almost everything is disliked | Honest with the library |
| OC12 | Live tile behaviour | DISC: by track count. IX: uniform (4.4) | **Uniform: body navigates, button plays** | State clarity |
| OC13 | Brand gradient on Spin | VM: Play and Spin. IX: both are on screen together (3.6) | **Gradient on PLAY only** | Coherence |
| OC14 | `static` fade exception | VM asks for it | **Approve**, with the timer rule in 3.1 so correctness never depends on it | Brief ("a short fade and the result") |

For the owner, not the team: re-key `irani-party` to `persian-dance`, tag the nine long mixes, and the
200-track parser cap (DISC section 9). I support all three; none blocks the interaction spec.

---

## 8. Amendments to my proposal after this round

API (unchanged unless listed): `lib/wheel.ts` `drawWheel` signature as in OC1; `suggest()` takes
`salt + refreshCount`; `displayTitle` lives in `lib/titles.ts` (DISC); the scope control and its two
copy keys are removed; `upnext.full` and `discover.queueFull` become one key; `wheel.count` and
`discover.wheelSample` become one key.

Acceptance criteria changed or added:

1. (replaces 12) At 360 x 640 in `fa`, with no bottom tab bar, the hero through the action row and one
   full 64px suggestion row are visible without scrolling, and the disc is at least 182px. At 360 x 560
   the hero through the action row is still fully visible and the disc is at least 168px.
2. (replaces 16) In `fa`, Next is on the left and points left, the seek fill grows from the right, the
   disc and wheel turn clockwise, and the wheel pointer is at the physical right.
3. (new) Start a spin, then hide the tab or lock the phone for 10 s: on return the winner is playing,
   it was announced once, and the button reads Random.
4. (new) `drawWheel` over 187 ids, 100,000 runs: each id wins within 15% of the mean; the winner's
   sector index is flat over 0 to 11; forcing the tier to `static` changes nothing.
5. (new) With the link throttled so playback stalls for under 400 ms, the disc does not stop and no
   "Buffering" text appears; for a stall over 400 ms both happen, and PLAY shows the pause glyph
   throughout.
6. (new) With focus on a suggestion row, pressing it keeps focus on that row and shows its number; an
   ad starting while focus is on any row, Next or Spin leaves focus where it was.
7. (new) A track ending while a finger is down on the Up next list does not change any row until
   1000 ms after the finger lifts.
8. (new) While the wheel is open and idle, the current track's title and a playing indicator are
   visible, and the winner cannot be inferred from the wheel's resting position on `static`.
