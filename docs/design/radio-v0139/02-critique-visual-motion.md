# CRITIQUE — Senior Visual + Motion Designer — round 2 (v0.139)

Reviewed: `01-proposal-interaction.md` (player-interaction-designer) and `01-proposal-discovery.md`
(music-discovery-designer), against the brief and my own `01-proposal-visual-motion.md`. No source was
changed. Numbers below are worked from the three proposals' own figures; the manifest facts were re-read
from the live `tracks.v2.json` on 2026-12-12 (200 tracks).

Where this document amends my round-1 proposal, it says so. Eight of my round-1 positions do not survive
contact with the other two proposals; they are listed in section 4.

---

## 1. What I accept and what must be kept

**From the interaction designer (keep these exactly):**

- **Same-slot Random to Spin, focus never moves.** It is the strongest idea in the round. It also removes
  a focus-return animation I would otherwise have to design.
- **The lying-button rule** (`wantPlay` drives the glyph, `playing && !loading` drives rotation). It gives
  me a clean signal for `is-spinning` and for the spin-up.
- **The landing timer is authoritative, not `animationend`.** I wrote `transitionend` in round 1; that is
  wrong for a hidden tab. I keep `transitionend` only to drop `will-change` and normalise the angle.
- **The wheel is not an `Overlay`.** Agreed, and there is a budget reason on top of theirs: overlay sheets
  are a glass surface on `full`, and a wheel rotating inside a blurred sheet over a drifting backdrop is
  the space heater.
- **Result hold 1600 ms, dismissible.** My 900 ms was too short for a two-line Persian title. Accepted.
- **Spin ceilings 4500 / 3200 ms.** My 3800 / 2600 ms sit inside them. No conflict.
- **Final-angle jitter of plus or minus 35% of a sector.** Same rule as mine in other units; adopt theirs
  because it scales with the sector count.
- **`aria-disabled` instead of `disabled` during an ad**, with one described-by status line.

**From the discovery designer (keep these exactly):**

- **The measured library table (section 0).** It changed two of my positions (see 4.5 and 4.6).
- **No client-side genre inference**, and the small "On the way" row instead of seven closed doors.
- **The genre art construction**: motif only in the SVG, ground in CSS, one stroke weight, two tones,
  centred so nothing mirrors, coordinates given. It is more buildable than my round-1 tile table and it
  reads at 64px, which mine did not. I withdraw my seven tile motifs (section 4.4).
- **Winner first, then the displayed sample**, because it allows display de-duplication without touching
  the odds (section 3, conflict 1).
- **"Widen and say so"** for small scopes, on suggestions and on the wheel.

---

## 2. Critique points

### CRITIQUE — motion-visual-designer on player-interaction-designer

**[BLOCKER] "Labels on the lower half are rotated 180 degrees" cannot hold on a wheel that turns.**
Evidence: the labels are children of the one rotating layer (their Cost line: "one SVG or CSS conic
element with at most 12 text nodes"; my construction: one layer rasterised once, then only rotated).
"Lower half" is a property of the screen, not of the wheel. After a spin of 3 or 4 turns plus an
arbitrary offset, a different half is the lower half, so flipped labels are upside down at rest. Fixing
that needs either a per-frame counter-rotation (new rAF work, budget breach) or a relayout and
re-rasterisation of the text at landing (a visible jump in the frame the listener is reading). It is a
broken state on `full` and `lite`.
Counter-proposal: no flipping. All labels share one orientation relative to their spoke (reading along
the radius), and the one place where that orientation is horizontal and upright is where the pointer
goes: 3 o'clock (next point). Full names stay in the readout and the hidden list, as they specify.

**[CONCERN] Pointer at 12 o'clock puts the winning label at 90 degrees, the worst angle for Persian.**
Evidence: a radial label under a top pointer is vertical. On `static` the wheel is "already drawn in its
final position" with the winner highlighted, so the one label the listener is asked to look at is
sideways on every tier. Persian has no vertical reading convention and joins break visually when turned.
Their own principle is "segment labels are for recognition": recognition should not need a tilted head.
Counter-proposal: pointer fixed at 3 o'clock, physical right in both languages, never mirrored. The
winner's label is horizontal and upright on the wheel, directly beside the notch. At 285px wide on a
360px screen (see conflict 8) there are 37px of margin each side, so a 14px notch fits. I accept the
strongest argument against (a top pointer is the convention): the readout carries the reading either
way, so this is a CONCERN, not a BLOCKER, and I will build 12 o'clock if the director prefers
convention. The flip rule above goes regardless.

**[BLOCKER] The wheel region arithmetic leaves 32px for a two-line readout, a scope control and Close.**
Evidence: their wheel diameter is `min(stage width, stage height + 72px - 32px)`. At 360 x 640 the
borrowed region (stage + status + seek) is 341px tall and the wheel is 309px, leaving 32px. The readout
is specified as "a 2-line horizontal text slot directly under the wheel" plus an artist line; two lines
of 16px Vazirmatn at line-height 1.5 are 48px before any gap. The segmented scope control is a further
44px "in the readout row". The same 32px remainder appears at every width because it is in the formula.
Either the readout overlaps the wheel or the transport row moves, which their own acceptance criterion
14 forbids.
Counter-proposal: size the wheel from what is left after the plate, not the other way round.
`--wheel: min(var(--disc) + 80px, 100cqw - 16px)`; plate fixed at 56px (two lines) on viewports under
700px tall and 80px (two lines plus artist) above. At 360 x 640 that is a 285px wheel; at 390 x 844,
330px; at 1024 x 768, 326px; at 1440 x 900, 368px. The scope control does not live in the readout row:
it is a v0.140 item, or it replaces line 2 of the idle readout as two 44px toggles (director's call).
Close stays in the stage's top inline-end corner, outside the wheel circle.

**[CONCERN] 64px for "title 2 lines + artist line" is not possible in Vazirmatn.**
Evidence: their 390 x 844 map gives the title block 64px. Three lines in 64px is 21px per line; at the
Persian line-height of 1.5 that is a 14px hero title. My type scale puts the hero title at 20px minimum
(`--text-hero`), 30px per line, 25px for the sub line: 86px for the block.
Counter-proposal: the title slot is 86px (two lines + sub) on viewports 700px tall and above, and 56px
(one line + sub, `-webkit-line-clamp: 1`) under 700px tall. Fixed height per breakpoint, so nothing
below moves. This is what makes 360 x 640 fit (conflict 8).

**[CONCERN] Three buffering signals for one fact, two of them animated.**
Evidence: their rotating arc around PLAY, plus my round-1 pulsing amber disc ring, plus the status text.
In round 1 I removed the paused-cover scale for exactly this reason (a second signal for one fact). The
arc is the better home: it sits where the listener just pressed and it also works in the dock, where no
disc is visible.
Counter-proposal: one buffering animation, theirs. Spec: one arc element, `rotate` 900 ms linear
infinite, mounted only while `loading`, shown after 150 ms of continuous loading (so a fast start never
flashes it; the glyph flip is the immediate feedback), `static`: dashed ring, no rotation. My disc ring
during buffering becomes a fixed amber at 0.5 opacity on all tiers; the pulse is withdrawn. This also
answers their open question 3: paused = disc at rest, hairline ring, label dimmed 12%, Play glyph;
buffering = disc at rest, half-amber ring, label undimmed, Pause glyph, arc on PLAY, text after 400 ms.

**[CONCERN] The layer count "disc or wheel, never both" is not true during the hand-over on `full`.**
Evidence: disc scaling out, wheel scaling in, the Random button's release, and the buffering arc if the
track is loading: four animating layers, against a budget of three. My round-1 hand-over (200 ms out,
80 ms delay, 320 ms in) also totals 400 ms, over their 280 ms ceiling and over my own 200 to 350 ms
vocabulary.
Counter-proposal: disc out 140 ms (`--dur-1`, `--ease-in`), wheel in 280 ms (`--dur-2`, `--ease-out`),
both starting together: 280 ms total, existing tokens only. The disc spin is paused before the move
(it is fading out). If `loading` is true when the wheel opens or closes, `full` uses the `lite`
cross-fade (opacity only, same durations). Peak: 3.

**[CONCERN] The wheel and the disc do not share a centre once the wheel borrows the rows below.**
Evidence: the disc is centred in the top of the stage; a wheel that also covers status and seek is
centred about 40 to 68px lower. "The wheel arrives from the same centre" (my round 1, and the role
brief) would then show two objects scaling about two different points, which reads as a jump, not a
change of state.
Counter-proposal: keep their borrowed region (I accept it, conflict 5) and set the wheel's
`transform-origin` to the disc's centre in wheel coordinates (one `calc()` from `--disc` and
`--wheel`). The wheel then grows out of the spot where the record was. `lite`: cross-fade, no origin
needed.

**[CONCERN] Spin cannot carry the brand gradient in the same-slot model.**
Evidence: I wrote in round 1 that the gradient may appear on Play and on Spin because "the two are never
visible together". Under their layout the 72px PLAY is one row above Spin and the transport does not
move. Two gradient buttons 60px apart is the start of gradient-everywhere.
Counter-proposal: gradient on PLAY only. Random is a quiet pill (`--card`, hairline). As Spin it gains a
2px `--foreground` border and weight 700; as Spinning it drops to `--opacity-disabled`. No fill change
is animated.

**[SUGGESTION] One press scale, one disabled opacity.** Their press scales are 0.95 and 0.98, PLAY hover
1.05, mine 0.94; their disabled opacities are 40% and 60%. Use `--press-scale: 0.95` for controls,
0.98 for rows and the disc, and the existing `--opacity-disabled` everywhere. I give up 0.94.

**[SUGGESTION] Escape mid-spin: fade, do not snap.** On cancel the wheel fades out over 140 ms while its
transition keeps running, then the angle is reset with the transition off. Stopping a 3 rev/s wheel in
one frame is the instant-freeze bug in another place. The same rule covers "ad starts mid-spin".

**[SUGGESTION] Seek fill.** Whichever timeline direction the director picks, the fill must move by
`transform: scaleX()` with a `transform-origin` that follows the decision, and my round-1 finding F1
(the seek bar's own `requestAnimationFrame` loop, running on phones while paused) should be closed in
the same change. Neither proposal mentions that loop; it is still a second rAF.

**Answers to their open questions.** (1) Yes, within three layers, with the amendments above.
(2) I commit to 13px minimum at 12 sectors and 15px at 8 or fewer, AA on both sector tones (16.4:1 and
14.4:1); I will not go below 13px for Persian. (3) Above. (4) During an ad the label is the neutral plum
art with the word "Advertisement" only, never the hidden track's cover. (5) Accepted.

**Stress scenarios run against this proposal.**
(a) 360px, `fa`, `lite`, throttled, one thumb: passes with the title-slot and wheel-size amendments;
without them the readout does not fit. Wheel mount is 8 text nodes and one 285px layer (2.9 MB at DPR 3).
(b) Keyboard + screen reader, `static`: passes. Focus stays on one button; the result is one
announcement. The sideways winner label under a top pointer is the remaining defect for sighted
keyboard users.
(c) Voice ad, 1-track category, "Dokhte Bandar ... [ MusicViral.ir ]": passes. Scope widens to All
music, the status line carries the reason, the disc rests. One gap: with the wheel open during an ad
the status row is hidden under the wheel, so the plate must be the element every disabled control is
described by while the wheel is open.

### CRITIQUE — motion-visual-designer on music-discovery-designer

**[CONCERN] "Track covers unchanged" ships the wall of sameness the brief warns about.**
Evidence: `trackBackground` paints a track with its category colour, so the 145-track category page
(their "30 rows at a time") is one hue from top to bottom; today there are 6 cover hues and one motif.
Their own table adds the proof: 33 tracks are titled "famous singer {melovy.ir}" with artist "famous
singer", all in `foreign-selection`, so 33 covers carry the same word on the same colour.
Counter-proposal: the three CSS axes from my round 1 (10 hues, 6 motifs, 2 tones; zero images, zero
SVG), with the hue key corrected by their data (see 4.5): series key for numbered series, otherwise the
track id. A cover is wordless (motif only, at every size) when the cleaned title has no letters or
equals the artist field. That rule is generic, needs no deny-list, and covers the 33 and the 4 bare
numbers; it replaces their "fall back to the generic motif" request with the same intent.

**[CONCERN] Genre names sit on a ground that measures below AA.**
Evidence: I measured white on `oklch(0.57 0.13 H)`: 3.66:1 in the worst hue. Their tile puts the name
(13px bold at the 82px size) "bottom-start" over that gradient. In `en` bottom-start is the lighter
half of a 135-degree gradient.
Counter-proposal: tiles use a ground of `oklch(0.50 0.13 H)` (4.8:1 in the lightest corner, measured).
Keep their hues. Track covers use 0.52 because their text is decorative. Both come from `--cover-l`
with a tile override, so it is still one recipe.

**[CONCERN] A 44px play button on every live tile in the `StationCard` pattern is twelve brand gradients.**
Evidence: `live-1440.png` already shows four magenta play discs competing with the real Play. Their
layout allows up to 12 live tiles. The gradient is the one thing that says "this starts the music".
Counter-proposal: tile play affordance is a 44px circle of `oklch(0.16 0.02 H / 0.72)` with a
`--foreground` glyph; no gradient, no glow. Hover on `full` only: `--surface-hover` wash.

**[CONCERN] Fixed disc sizes (300 / 240 / 208 / 168) fail between and beyond the four viewports.**
Evidence: 168px on a 360px screen is 47% of the width: on the smallest phone the "player" is smaller
than two genre tiles side by side, which is the owner's original complaint. At 1440 x 700 (a laptop
with a docked window) a fixed 300 keeps the hero at 520px and pushes Up next under the fold; at
768 x 1024 nothing is specified.
Counter-proposal: the interaction designer's formula, one token for all three of us:
`--disc: clamp(184px, min(64vw, 32dvh), 340px)` (205 at 360 x 640, 250 at 390 x 844, 246 at
1024 x 768, 288 at 1440 x 900). Their fold rule (heading + one full row at 360 x 640) still holds with
a 205px disc; the budget is in conflict 8.

**[SUGGESTION] "Broadcast arcs ... opening up and toward the end" is the only directional motif.** The
other seven are centred, so nothing mirrors. Fix this one to a physical direction (opening up and to
the right in both languages); art and light never follow `dir`.

**[SUGGESTION] Six-petal ring.** Sound idea (6/8 against 4/4 is a good pair). Check the render at 64px
with only the strong tone: two opposite strong petals must read as petals, and the six arcs must not
close into a six-pointed figure. If it does at small sizes, widen the arcs to 140 degrees.

**[SUGGESTION] The compact player is solid on every tier.** They ask how it appears. Enter: `translateY`
from 100% plus opacity, 280 ms `--ease-out`; leave: 200 ms `--ease-in`; `static`: no movement. Because
it animates, it cannot be glass (my own rule), so I withdraw my round-1 line that made it one of the
two glass surfaces. Glass on `full`: the top bar and overlay sheets, nothing else.

**Answers to their open questions.** The art construction survives; the hues work with the tinted hero
(the hero tint comes from the track, the genre hue colours the tile and the station chip, all outside
the amber band). Wheel sectors: section 3, conflict 2. Soon tiles: name in `--muted-foreground` on
`--background` is above 5.6:1 (that figure is on the lighter `--amb-tint`), AA at 13px.

**Stress scenarios run against this proposal.**
(a) 360px, `fa`, `lite`, throttled: passes; nothing loads, nothing animates. The 168px disc is the weak
point.
(b) Keyboard + screen reader, `static`: passes; soon tiles are not focusable and carry text.
(c) Ad, 1-track category, messy title: passes; the widened caption is honest. Tile play buttons dimmed
with a reason is correct.

---

## 3. The eight known conflicts

**1. Wheel fairness: "pick among the shown" or "uniform over all eligible, then show a sample with the
winner".** These are the same distribution. Sampling N uniformly and then picking uniformly among them
gives each pair (sample, winner) probability `1 / (N * C(|E|, N))`; drawing the winner from E and then
N - 1 others uniformly gives `1 / (|E| * C(|E| - 1, N - 1))`, which is the same number. Every track is
`1 / |E|` either way, and in both the picture shows exactly the names that could have won. The only
real difference is implementation order, and winner-first is better for one reason: the decoys can skip
a name whose cleaned title is already on the wheel without changing anyone's odds, which matters in a
library with 33 identical titles and 24 duplicate groups. Sample-first cannot de-duplicate without bias.
**My position: concede to winner-first** (discovery), with the interaction designer's module and tests:
`drawWheel(eligibleIds, n, rng)` returns `{ winnerId, shownIds }`, `shownIds` shuffled so the winner's
sector is uniform, `crypto.getRandomValues` with rejection sampling, drawn when the wheel opens and
after every spin. At the Spin press the winner is re-validated against E (the current track may have
changed since the wheel opened); if it is no longer eligible, the whole wheel is redrawn before the
animation starts (140 ms label fade). No label is ever swapped during a spin. The quality-bar line
("drawn uniformly from eligible tracks before the animation") is then true word for word.

**2. Sector count: 8 on phones and 12 above, or 12 everywhere.** Neither. The limit is the wheel's
diameter, not the viewport's width. A label starts at 30% of the radius, and 13px Persian needs about
24px of arc there: that needs a wheel of at least 306px. **Rule: 12 sectors when `--wheel` is 320px or
more, otherwise 8** (never fewer than 3). With the sizes in the next conflict: 360px phones get 8
sectors with 15px labels; 390px phones and everything larger get 12 with 13px labels. I concede that
12 at 13px on the smallest phones was too tight; I do not accept 8 on a 430px phone that has room for
12, because the owner asked for "many track names". Read once on open; no resize handling mid-spin.

**3. Pointer position.** 3 o'clock, for the reasons in section 2. The lower-half label flip is a
BLOCKER whichever pointer wins.

**4. Disc at rest during ads and buffering.** The interaction designer and I agree: the record turns
only when the music itself is advancing (`playing && !loading && !ad`, no issue). The argument for
spinning during an ad is that sound is coming out; my answer is that the record is the track, and the
track is not what is playing. A turning record under an advert says "this is your song". The ad's signs
of life are the neutral "Advertisement" label on the resting record, the equaliser (which keeps moving
and has a static form), the Pause glyph and the status line. The ring stays hairline during an ad:
amber plus a still disc is the buffering look, and those two must not be confused on `static`.

**5. Wheel in place or a separate view.** In place, on the hero's stage, no `Overlay`, no route. I also
accept that it borrows the status and seek rows while open, because a wheel confined to the disc's box
would be 238px on a 360px phone (87px of label is the floor; 74px is not enough). Conditions: the
transport and action rows do not move; the plate is the status element while the wheel is open
(buffering, ad and issue text appear there); the wheel is sized by `--wheel`, not by the leftover-32px
formula; `transform-origin` at the disc's centre.

**6. Eight SVG motifs or six CSS motifs.** They are two layers of one system, not rivals, and the round-1
documents made them look like a choice. **Genre tiles: discovery's eight inline SVG motifs** (icons,
centred, strong tone 0.9); I withdraw my seven. **Track covers: my six CSS motifs** (texture at 5 to 9%
alpha, plus hue and tone axes), because discovery leaves track covers unchanged and that is the wall of
sameness. They cannot be confused: one is a bright centred figure, the other a faint ground pattern.
Shared rules: 135-degree light, `--cover-l`, amber band excluded, nothing mirrors. Cost: about 8 KB raw
of SVG in the bundle and about 40 lines of CSS; no request.

**7. Disc size: clamp or fixed 300 / 240.** The clamp, as one shared token (`--disc`). I withdraw my own
`--stage: min(86vw, 44dvh, 340px)`: at 360 x 640 it gives a 242px record and a hero that ends at
y = 566, which leaves no room for a single suggestion row. Fixed sizes are four points; a clamp is a
rule.

**8. The hero must fit 360 x 640.** One budget, using the interaction designer's rows, my type metrics
and discovery's fold rule:

| Row | Height | Running y |
|---|---|---|
| Top bar | 44 | 44 |
| Gap | 8 | 52 |
| Disc (`--disc` = 205) | 205 | 257 |
| Gap + title slot (1 line + sub, under 700px tall) | 8 + 56 | 321 |
| Status line (with 4px gaps) | 28 | 349 |
| Seek | 44 | 393 |
| Transport (8px gap) | 80 | 473 |
| Actions (8px gap) | 56 | 529 |
| "Up next" heading | 40 | 569 |
| First suggestion row | 64 | 633 |

It fits with 7px to spare, on three conditions: the title is one line under 700px of height; the disc
uses the clamp; and **the phone tab bar is not on screen while the hero is** (56px of tab bar and the
first suggestion row cannot both exist at this size). That last one is an IA decision between the other
two designers; from my side either "no tab bar" (discovery) or "tab bar, and the fold rule is the
heading only" (interaction) is buildable, but not both rules at once. The wheel at this size is 285px
with a 56px plate: 341px, exactly the borrowed region.

---

## 4. Where I concede (amendments to my round-1 proposal)

1. **`--stage` formula withdrawn** in favour of `--disc: clamp(184px, min(64vw, 32dvh), 340px)` and
   `--wheel: min(var(--disc) + 80px, 100cqw - 16px)`.
2. **Sample-first fairness withdrawn** in favour of winner-first (same odds, allows display de-dup).
3. **12 sectors everywhere withdrawn**: 8 when the wheel is under 320px.
4. **My seven genre tile motifs and hues withdrawn**; discovery's set stands, on a 0.50 ground.
5. **Cover hue keyed by artist withdrawn.** The live manifest has 56 of 200 tracks under two artist
   strings ("famous singer" 33, one site name 23) and 19 with none: an artist-keyed hue would paint a
   quarter of the library in two colours. Key: series, otherwise track id.
6. **Two-sector wheel and "Random disabled in a 1-track category" withdrawn.** Minimum 3 sectors; with
   1 or 2 eligible, play directly; a small category widens to All music with a caption. Both colleagues
   are right that a coin-flip wheel is theatre.
7. **Up next as rows at every width withdrawn.** At 900px and above, five cards in one row keep all five
   above the fold (104px against 360px of stacked rows). Condition: one component and one recipe; only
   the grid changes, and the title gets two lines in the card.
8. **Smaller items:** gradient on Spin; the 900 ms hold; the 400 ms hand-over; the buffering pulse on
   the disc ring; a glass compact player; `transitionend` as the landing signal; press scale 0.94.

What I do not concede: the pointer at 3 o'clock, no label flipping, the resting record during ads, the
track-cover axes, one buffering animation, the AA ground for tile names, and no gradient on tiles.

---

## 5. Open conflicts for the director

| # | Decision | Options | My recommendation |
|---|---|---|---|
| 1 | Pointer position | 12 o'clock (interaction) / 3 o'clock (mine) | 3 o'clock; the label flip is removed either way |
| 2 | Sector rule | 8 under 768px, else 12 / always 12 / by wheel diameter | 12 at 320px and above, else 8 |
| 3 | Fairness order | sample then pick / winner then decoys | winner then decoys, drawn on open, re-validated at Spin |
| 4 | Tab bar on phones while the hero is in view | keep (interaction) / delete (discovery) | not mine to decide; the fold rule depends on it (conflict 8) |
| 5 | Title slot under 700px of height | 2 lines in 64px / 1 line in 56px | 1 line; 2 lines do not fit Persian metrics |
| 6 | Track covers | unchanged (discovery) / three CSS axes (mine) | three axes, keyed by series then id, wordless rule |
| 7 | Scope control inside the wheel | in the readout row / deferred | defer, or replace idle readout line 2; there is no room for both |
| 8 | Buffering animation | arc on PLAY / pulse on disc ring / both | arc on PLAY only |
| 9 | Tile play buttons | gradient `StationCard` pattern / quiet scrim circle | quiet; gradient on PLAY only, including Spin |
| 10 | Seek-bar rAF loop (my F1) | leave / remove in v0.139 | remove; it is a second loop on phones today |
| 11 | Title cleanup and what assistive tech hears | two `displayTitle` specs disagree on "(nicmusic)" and on raw or cleaned `aria-label` | one function; I need only that every visual slot truncates the same string |
| 12 | `static` exception | two 140 ms opacity fades for the wheel result | approve (carried over from round 1) |
