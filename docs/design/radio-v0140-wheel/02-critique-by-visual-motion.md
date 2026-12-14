# CRITIQUE: motion-visual-designer on player-interaction-designer (v0.140 wheel, round 2)

Reviewed: `01-proposal-interaction.md` against my `01-proposal-visual-motion.md` ("the Dial"). Numbers below that are
derived from the `--ease-spin` curve are calculated, not measured on a device.

**Strong, must be kept:** I-5 (the listener's pause or Next during a spin wins over the wheel) and I-2 (one utterance,
written by the wheel). Both make the picture and the audio agree, which is the whole point of my state signals. Also
R3's rule against near-miss theatre: I adopt it as a hard limit on my own choreography.

## The clashes

**1. Sector count. I hold 12 everywhere, conditionally; I concede I-6 for the fallback.**
[CONCERN] I-6 solves a pie problem that the Dial does not have.
Evidence: I-6's reasoning is arc height and band length on a 280px pie (104px of text at 8 sectors). On the Dial the
band is 0.49 R = 160px at 360 wide and the inner chord at 12 sectors is 49px: two Persian lines at 15px fit. Going to 8
would show one label and two halves in the window, which reads as a list of one.
Counter-proposal: if the director picks the Dial, 12 at every width and N6 becomes "12 labels at 390 and at 1440". If the
director picks the full pie (my option A), I accept I-6 exactly as written (8 below a 360px wheel, 15px).

**2. Spin length. I concede: 3200 ms full, 2400 ms lite.**
A7 is right that the third spin is a wait, and the Dial's rim moves 2.4 times further per degree than the old wheel, so
it does not need 4 s to feel heavy. My curve meets the settle rule at these lengths: with `cubic-bezier(0.14, 0, 0.1, 1)`
the last 30deg take 22% of the coast, which is about 660 ms on full and about 495 ms on lite (limits: 500 and 400).
Two consequences I need accepted:
- Turns drop to **2 on both tiers** (was 3 / 2), so peak speed stays near 13deg per frame on full. On lite it peaks near
  17deg per frame for about a quarter of a second; if the rim pegs visibly strobe on a real phone, lite goes to 1 turn.
- The 5deg wind-back stays. It is at the start, it is inside the duration, and it is 0.17 of a sector: it never carries
  the stylus across a boundary. There is no overshoot or wobble at the end; the curve arrives monotonically.

[CONCERN] The respin durations in R3 break R3's own settle rule.
Evidence: at 1800 ms on lite the last 30deg take about 370 ms (limit 400); at 2400 ms on full about 495 ms (limit 500).
Counter-proposal: one respin duration, **2400 ms on both tiers**, with the limit for a respin stated as 400 ms.

[CONCERN] Open at most 240 / 200 ms and close at most 200 / 160 ms is right for the open and for a cancel, but the
hand-back after a result is not a close the listener waits on: music is already playing.
Counter-proposal: open 240 full / 200 lite (I concede from 360 / 240); cancel or Esc 140 (as today); **hand-back after
a result 320 full / 200 lite**, exempt from the close limit because press-to-music is not affected by it.

**3. Result card versus spotlight and flying cover. Not a clash: both, with one layout fix.**
I accept the eyebrow, the 1800 / 2000 ms hold, and skipping the hold (and my landing effects) when the page is hidden.
The card answers "what happened"; the spotlight and the cover-to-label move answer "where did it go". Timeline: landing
effects are over by 740 ms, the card is readable for the full hold, the hand-back starts when the hold ends.
[BLOCKER] Three lines do not fit the reserved plate, so the page would jump.
Evidence: `--plate-h` is 80px (56px under 700px of viewport height). Eyebrow 16 + two Persian title lines at
`--lh-hero` 1.5 (60) + meta 20 = 96px; R2 itself says the card height is reserved in every phase.
Counter-proposal: two rows, not three. Row 1 is the eyebrow and the meta on one line in `--text-micro`
("The wheel picked · Long mix · 21 min"), 16px. Row 2 is the title: two lines at 80px, one line at 56px. Total 76 / 46px.
[CONCERN] "The label is bold" at landing (I-1, R4) changes text metrics inside the rotating layer.
Evidence: a weight change re-wraps a two-line label at the instant of landing and repaints the 2S platter.
Counter-proposal: the non-colour signals are the outline shape, the dimming of every other sector (62% black, an
opacity overlay), the stylus position, and the card. That is four, three of them colour-free. No weight change.

**4. "Spin again" versus tap-anywhere. I concede and withdraw my change 5.**
The fling-scroll-stop becoming a click is a real unasked track change; the pill and the hub stay the only targets (the
hub's visible half is about 43 by 111px at 360, fine as a secondary pointer target). I accept I-3.
[CONCERN] A dimmed "settling" pill for 600 ms sits exactly on the celebration and reads as a flicker.
Counter-proposal: the guard is behavioural only (`aria-disabled`, presses ignored). Visually the pill keeps its
"Spinning…" face with no opacity change, then the label cross-fades to "Spin again" at 600 ms (140 ms, `--ease-out`).
What a respin does to my layers: spotlight and outline fade 140 ms, the stylus lifts, the flying cover is dropped, the
labels redraw under the existing 140 ms fade (one raster of the platter, hidden by that fade), then the 2400 ms spin.

**5. Label minimum. Agreed; the Dial exceeds it.**
15px (0.9375rem) at every width, 16px from a 380px stage, weight 600, two lines. At 360 that is about 17 Latin or 20
Persian characters per line, so 14 / 12 are visible on line 1 alone. Ellipsis at the end of line 2, start-aligned by
`dir="auto"`. Contrast is above 13:1 on the vinyl, and the winner is never under the dim. One shared `wheelLabel()` in
`lib/title.ts` is fine by me if discovery wants it; no CSS slicing.

**6. Vibration. Agreed as specified** (12 ms, touch press, visible page, never on `static`, never per sector). Fire it
in the landing handler so it coincides with the stylus drop.

**7. Close on phones. Agree on the goal, counter on the place.**
[CONCERN] Close beside the card takes 44px from the title on each side (it must be padded symmetrically to stay
centred): 232px of title at 360, on the one surface that shows the full name.
Counter-proposal: under 768px, Close sits in the **bottom end corner of the stage window**, 44 by 44px, on a
`--dial-well` chip with a hairline. Its centre is at about 56% of a 640px viewport, so N5 passes as written. In `en`
that corner is empty well; in `fa` it lies over the faded edge of the platter, which the chip covers. From 768px it
stays in the top end corner. If the director prefers the card position, I accept it with the two-row card above.

## Smaller points
- [CONCERN] Ad mid-spin "eases to rest over 300 ms". With a CSS keyframe spin, stopping at the current angle needs a
  computed-style read, and it stages physics for something that is a cancel. Counter: fade through, 140 ms out and
  140 ms in on the fresh draw. Same 280 ms, no read, and it matches Close.
- [SUGGESTION] R4 allows a CSS pointer flick. I would rather have none: the stylus has three honest positions (resting,
  lifted, dropped) and the pegs passing it are the tick.
- Open question answered: on `static` the lit sector is the same spotlight, outline and amber tip, appearing at once.

## Your audit bugs and my design
- **A8 (pause mid-spin, winner cued).** It changes my landing. My stylus drop means "music started", so in the cued case
  the stylus **stays lifted**, there is no ping, no equaliser on the card, and the hand-back returns a record that does
  not spin up. Spotlight, outline and the flying cover still run: the pick is real, the playing is not.
- **A9 (winner already current).** No visual change needed: the cover flies to a label that is already the winner, and
  the label cross-fade is skipped. I only need the landing handler to still enter `result`.
- **A10 (winner fails).** When the card switches to `wheel.failedAfter`, the spotlight and outline fade 140 ms, the
  stylus lifts, and the hand-back is a plain cross-fade with no flying cover, so a dead track is never celebrated.
- **A11** is covered by the fade-through above.

## Stress scenarios
- (a) 360px, `fa`, `lite`, one thumb: pill and Close both in the lower half; 12 labels, three readable; one rotating
  layer; 2400 ms. Passes with the two-row card.
- (b) Keyboard and screen reader on `static`: no change to your flow; my layer adds nothing focusable.
- (c) Voice ad, 1-track category, "[ MusicViral.ir ]" title: stylus resting, platter inert, card carries the reason;
  the title shows in two lines on the Dial and in full in the card.

## What I would agree to as final
1. The Dial, 12 sectors at every width (8 on phones only if the director chooses the full pie).
2. Spin 3200 / 2400 ms, 2 turns, `--ease-spin`, 5deg wind-back, no end overshoot; respin 2400 ms on both tiers.
3. Open 240 / 200 ms, cancel 140 ms, hand-back after a result 320 / 200 ms.
4. Result: two-row card with the eyebrow, hold 1800 / 2000 ms, skipped when hidden; spotlight, outline, ping, stylus
   drop; cover flies to the label on `full`. No bold-on-win.
5. "Spin again" with a 600 ms behavioural guard and no dimming; pill and hub are the only spin targets.
6. Close in the bottom end corner of the stage under 768px.
7. One 12 ms vibration at landing, as specified.
8. I-2 and I-5 as written, with the cued and failed visuals above.
