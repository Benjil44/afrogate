# v0.140 wheel: critique by player-interaction-designer on motion-visual-designer ("the Dial")

Read: `01-proposal-visual-motion.md`, the mock screenshots `mock/dial-360-en.png`, `dial-360-fa-result.png` and
`dial-800-result.png`, and the tests it touches (`wheel.spec.ts`, `rtl.spec.ts`, `layout.spec.ts`).
I ran the three stress scenarios against it:
- (a) a 360px phone, `fa`, `lite`, one thumb;
- (b) keyboard and screen reader on `static`;
- (c) during an ad, in a 1-track category, with the "[ MusicViral.ir ]" title.

## Keep (strong)
- **Legibility comes from geometry.** Labels are upright, two lines, 15 to 16px, and about 34 Latin characters long,
  against my R1 minimum of 14. That beats every option in my proposal, including my I-6 (8 sectors). I withdraw I-6
  and accept 12 sectors everywhere.
- **The stylus carries state.** It rests when ready, lifts while spinning and drops when the music plays. This is
  state, not decoration, and it reads on `static` as an amber tip.
- **The mechanism is untouched.** Same `drawWheel` / `finalAngle`, same timer landing, nothing awaited, and no new rAF
  loop.

## Points

**[CONCERN] Only 3 to 5 readable candidates: acceptable for fairness, but idle needs one honest cue.**
- Evidence:
  - Fairness is unaffected. The draw is over all eligible tracks, and the 12 shown were always display (D10). Today
    only about 4 of 12 labels are legible anyway, because the left half is inverted.
  - Perceived fairness and the owner's "many names" depend on the listener seeing that the wheel holds more than they
    can see. In `dial-360-en.png` the idle Dial looks like a three-item menu.
  - During a 2 or 3 turn spin every label passes the window, so "many names" is delivered in motion. On `static` it is
    never delivered.
- Counter-proposal:
  - Keep the plate's "12 of 199 tracks · From …" line in idle, as the mock already does.
  - Keep the pegs and medallions running past the fades, so the platter reads as continuing.
  - The `role=img` name and the hidden `ol` keep all 12 names.
  - No extra UI. I accept change 2 on these conditions.

**[BLOCKER] Tap anywhere on the platter to spin, on touch.**
- Evidence: the platter covers almost the whole 328px stage on a 360px phone, which is exactly where a thumb lands to
  start a vertical scroll (criterion 31).
  - `touch-action: auto` keeps scrolling working, but a short drag of under about 10px, or a tap to steady the page,
    still fires `click`. An unasked track change is the most expensive mistake this page can make.
  - Pairing it with "stylus lift on pointer-down" means every scroll that starts on the Dial would lift the tonearm,
    which is a visual lie about state.
  - The hub was a safe pointer-only target because it was small. The whole platter is not.
- Counter-proposal:
  - Platter click spins only for `pointerType` `mouse` or `pen`, and only in the idle phase.
  - On touch, the Spin pill (already in the thumb zone, 1 tap) and the stylus cap (44px hit area, aria-hidden,
    pointer-only) are the targets.
  - The stylus lifts on the pill's pointer-down and the cap's pointer-down, never on the platter's.
  - A platter tap in the result phase does nothing. The return is through Close, Escape or a tap on the result card.
  - "Spin again" stays on the pill (my I-3, with the 600 ms guard): it is the only path that works with keyboard and
    screen reader.

**[CONCERN] Spin length: 4000 / 2800 ms means 4.05 s from press to music on `full`.**
- Evidence:
  - Their curve already meets my settle rule: the last 35% of the time covers the final 6%, so the last 30° take well
    over 500 ms. I accept the curve and the 5° wind-back. The wind-back moves within the first frame, so the press
    still reads instantly, and it is an anticipation, not a near-miss.
  - The cost is time. The wheel is a picker that people reuse, and every extra 600 ms is paid on every spin.
- Counter-proposal:
  - Full: 3400 ms, 3 turns. Lite: 2400 ms, 2 turns. Peak speed is about 1030°/s on `full`, still under 30° per frame.
  - "Spin again" re-spins at 2400 / 1800 ms.
  - Keep my hard rules: no overshoot across a sector boundary at the end, and `SPIN_MS` equals `--wheel-dur`.
  - The director may split the difference, but `full` must not exceed 3600 ms.

**[BLOCKER] The result in the mock is unlabelled and, in `fa`, contradictory.**
- Evidence:
  - In `dial-360-fa-result.png` the lit winner is "دختر بندر - نسخه …", but the plate says "Peaceful Mind". The
    picture and the text name different tracks. That is a mock-data slip, but the spec must make it impossible.
  - In both result mocks the plate is a bare title with no "picked" wording, and the button reads "Random" or
    "تصادفی", so A2 and A3 from my audit are untouched. The spotlight, ping, medallion pop and cover flight are good
    visual signals, but none of them is text and none survives a screen reader.
- Counter-proposal:
  - The plate is the result card: the eyebrow `wheel.picked`, then the title (2 lines, `<bdi dir="auto">`), then the
    meta line (artist, or "Long mix · 21 min").
  - The lit sector, the card and the announcement all read from the same `winnerId`. Add an e2e test asserting that
    the card's text is the shown name at the pointer's index.
  - Hold 1800 ms; the cover flight runs inside the return, not added to it.
  - The pill reads "Spin again" during the hold.
  - The landing announcement stays single (my I-2).

**[CONCERN] The reactive background on `full` needs a user off switch, and contrast measured at peak.**
- Evidence:
  - WCAG 2.2.2 (Pause, Stop, Hide) covers motion that starts by itself, lasts more than 5 s and runs beside other
    content, including decoration.
  - The only off path today is the OS reduced-motion setting. `playback-settings.tsx` has no motion control, and many
    vestibular-sensitive listeners never set the OS flag.
  - The bass "swell" scales a near full-screen layer, which is the riskiest kind of motion for those listeners.
  - The contrast claims (muted text above 6:1) are estimates. "Up next" headers and the meta text sit on the page
    background, not on `--card`.
  - The flash-safety construction (low-pass filter, slew limit, luminance under 0.03) is good. Keep it as written.
- Counter-proposal:
  - Ship the `html.bg-calm` switch in playback settings, with a copy key, localStorage only. It is a requirement, not
    "on request".
  - Drop the scale swell and keep the opacity-only band drive.
  - Add a gate check of `--muted-foreground` contrast with all four pools forced to their peak, in `en` and `fa`.
  - Keep holding the pools still while the wheel is open, as proposed.

**[SUGGESTION] Camera push and the 2S platter.**
- The platter extends past the stage's left edge. In `fa` the page scrolls from the right, so content that overflows
  on the left does create horizontal scroll. `overflow: clip` on the stage must hold during the push-in transform too.
- Add `layout.spec` coverage with the wheel open and mid-open at 320 and 360px in `fa`; today's overflow test never
  opens the wheel.
- Close and Escape during the 360 ms camera move must cancel cleanly (140 ms fade), as change 4 says.

## E2E impact of the Dial
- **Pass as written:** criterion 27 (pointer right of the platter's centre, equal sizes in `fa` / `en`), criterion 31
  (`touch-action: auto`, provided the new click handler does not change it), "Random opens…" (3 or more unique names
  in the `ol`, the count text visible), the static, hidden-tab, transitionend and five-press tests, and `wheel-draw.spec`.
- **At risk:** `layout.spec` overflow, but only once the wheel-open case is added. A test that compares the wheel's
  bounding box with the viewport would have to use `.wheel-stage`. Both are acceptable with the fixes above.
- **Changes needed:** the class `.wheel-pointer` must stay on the stylus tip. Tests N1, N2, N3 and N5 from my proposal
  plus the winner-match test above are required. N6 (8 sectors at 390) is withdrawn.

## What I would agree to as final
1. The Dial (option E), 12 sectors everywhere, labels upright on two lines, stylus at 3 o'clock, `dir="ltr"`, with
   option A (the full pie) as the fallback under their kill criterion.
2. 3 to 5 labels visible, with the "n of total" line always on the plate.
3. Platter click spins on mouse or pen in idle only. On touch, use the pill and the stylus cap. Stylus lift on the
   pill's and the cap's pointer-down only.
4. Spin: `full` 3400 ms (3600 at most) with 3 turns, `lite` 2400 ms with 2 turns, `static` 280 ms. Respin 2400 /
   1800 ms. The 5° wind-back and `--ease-spin` are kept. No end overshoot across a sector boundary.
5. The landing uses their stylus drop, spotlight and ping, plus my result card (eyebrow, title, meta). Hold 1800 ms.
   "Spin again" with a 600 ms guard. One announcement. The card, the sector and the announcement share one `winnerId`.
6. Close in the thumb zone on phones (my I-4). The pause, winner-already-current and failure rules (my I-5). One haptic
   pulse at landing.
7. The reactive background on `full` with flash safety as written, opacity only (no swell), a shipped off switch, and
   contrast verified at peak.
