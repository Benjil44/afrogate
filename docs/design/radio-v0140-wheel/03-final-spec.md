# Radio v0.140: the wheel and player motion (final spec)

Author: radio-design-director. Inputs: `00-brief.md`, both proposals, both critiques, the screenshots in `current/` and
`mock/`, and the source (`components/wheel.tsx`, `hero.tsx`, `disc.tsx`, `backdrop.tsx`, `lib/wheel.ts`, `lib/player.tsx`,
`lib/commands.ts`, `pages/home.tsx`, `motion/tier.ts`, `styles.css`, `tests/radio-e2e/`). Source wins over this document.
Numbers marked (calc) were computed from the curve or the tokens, not measured on a device.

## 1. Summary

- The pie wheel becomes **the two-shot Dial**: one big record platter with 12 upright two-line titles. At rest the
  listener sees a close-up (3 readable names, 2 fading). During the spin the camera pulls back to show the **whole
  spinning circle with all 12 names and covers**, then pushes in again so the last sectors crawl past the stylus legibly.
- The landing gets a result card ("The wheel picked"), a spotlight, a stylus drop, and "Spin again". Bugs A8 to A11 are fixed.
- The page background becomes a music-reactive "light wall" on `full`, with a Calm switch; `lite` and `static` get
  non-reactive versions. Three small player-wide motion items ship; four are parked.
- **Warm next** (owner addition): the track that Next will play is buffered ahead on the spare `<audio>` element once
  the current track is safely buffered, so Next, auto-advance and the crossfade start from a warm element.
- Mechanism unchanged: `lib/wheel.ts` is not edited, the landing is a `setTimeout` created in the press, nothing waits
  on a frame, an animation event or visibility. No new dependency.
- Target version **0.140.0**. Files: `components/wheel.tsx`, `hero.tsx`, `backdrop.tsx`, `playback-settings.tsx`,
  `transport.tsx` (like ping), `lib/player.tsx` (3 smoothed values in the existing loop; warm next), `lib/commands.ts`,
  `pages/home.tsx`, `styles.css`, `i18n/en.ts`, `i18n/fa.ts`, `tests/radio-e2e/*`. Not touched: `lib/wheel.ts`.

## 2. Decisions

**D-1. Form: the two-shot Dial (hybrid).**
Chosen: the Dial's platter and close-up at rest and at landing, plus a wide shot of the full circle during the fast part
of every spin and at the start of the open move.
Rejected: (a) the Dial as proposed, close-up only; (b) a full-circle wheel with upright labels; (c) the polished 8-sector pie.
Reason: the owner asked for "a random spin circle showing many track names" and called the current UI poor. (a) is the
only legible form (15px, two lines, nothing inverted), but at rest it reads as a three-item menu in a dark box and the
owner never sees a circle. (b) needs each label counter-rotated every frame: 12 animating layers or a JS loop, both over
budget. (c) keeps half the labels inverted, which is the complaint. The wide shot costs one extra transform layer on the
same texture and gives the owner the spinning circle full of names exactly when the wheel is moving; the close-up gives
legibility exactly when names can be read. It also halves on-screen rim speed at peak rotation.
Dissent: motion-visual-designer argued for one moving layer during the spin (calm, cheapest). The spin now has three
(platter, camera, edge fades). Kill rule: if the director's phone review shows dropped frames on `lite`, delete the two
`wheel-shot` / `wheel-fades` rules for `lite` only; the Dial then spins in close-up as originally proposed.
Revisit when: the owner sees the build, or the kill rule fires.

**D-2. The Dial is brighter and more colourful than the mock.**
Chosen: lighter vinyl tokens, a cover-hue halo behind each medallion, medallions 0.15 R (was 0.12), a visible brand rim
light, values in section 5. Rejected: the mock's values (L 0.10 to 0.19 everywhere); a rainbow hue rim (the brief names
it as a fault). Reason: the mock reads dark and plain at 272 to 328px. Halos take their hue from the track covers, so the
colour means something, and they live inside the one rasterised platter, so they are free. Dissent: none.

**D-3. 12 sectors at every width.** Chosen: `drawWheel(entries, 12, cryptoSource)` always; `DENSE_FROM_PX`,
`probeRef` and `.wheel-probe` are deleted. Rejected: I-6 (8 sectors on phones), withdrawn by its author. Reason: label
size no longer depends on the sector count. With 3 to 11 distinct titles the same rules apply with wider sectors.
Dissent: none. Revisit when: the fallback pie is ever built (then I-6 applies as written).

**D-4. First spin: 3200 ms `full`, 2400 ms `lite`, 2 turns on both, `--ease-spin`, 5 degree wind-back, no end overshoot.**
Rejected: 4000 / 2800 ms with 3 / 2 turns (visual, round 1); 3400 ms with 3 turns (interaction, round 2).
Reason: both critiques converged on 3200 / 2400. The last 30 degrees take 726 to 874 ms on `full` and 545 to 656 ms on
`lite` (calc; limits 500 / 400). Peak is 12.8 to 19.1 degrees per frame on `full`, 17.0 to 25.4 on `lite` (calc), under
the 30 degree pitch. The curve arrives monotonically; the wind-back is at the start only.
Dissent: interaction wanted 3 turns on `full` for more show. Kill rule: if pegs visibly strobe on a real phone, `lite` goes to 1 turn.

**D-5. Respin: 2400 ms `full`, 1800 ms `lite`, 1 turn on both, and it always redraws.**
Rejected: 2400 ms on both tiers (visual); 2400 / 1800 with 2 turns (interaction as written).
Reason: visual's objection was that 1800 ms broke the settle rule. With 1 turn (360 to 720 degrees) the last 30 degrees
take 492 to 667 ms at 1800 ms and 656 to 890 ms at 2400 ms (calc), so interaction's shorter times stand and the rule
holds. A respin never reuses a draw: `drawWheel` runs again on every respin even if the eligible signature is unchanged.
Dissent: none after the 1-turn fix.

**D-6. Spin targets: the pill and the hub only. The stylus lifts when the phase becomes `spinning`.**
Rejected: tap anywhere on the platter (withdrawn by its author after the fling-scroll blocker); platter click for mouse
and pen only; a stylus cap target; lift on pointer-down. Reason: one rule for every pointer, no new handlers, and the
tonearm can never lift for a scroll. Press feedback within one frame is the pill's own `:active` scale.
Dissent: interaction offered mouse / pen platter clicks; not worth a second rule.

**D-7. Result card: two rows inside the existing `--plate-h`.**
Chosen: row 1 (16px, `--text-micro`) = equaliser + eyebrow + " · " + meta; row 2 = the title at 1rem / 24px, 2 lines when
the plate is 80px, 1 line when it is 56px. Total 64 / 40px. Rejected: three rows (eyebrow, title, meta: 96px in `fa`).
Reason: the plate height is reserved in every phase; three rows would move the page. Dissent: interaction preferred the
meta on its own line; accepted the two-row form in advance.

**D-8. No bold winner label.** Chosen: the winner is marked by the amber outline shape, the 62% dim on every other
sector, the dropped stylus and the card text: four signals, three of them colour-free. Rejected: weight 700 on the winning
label. Reason: a weight change re-wraps a two-line label at landing and repaints the whole platter texture.
Dissent: interaction asked for bold as a non-colour signal; the outline, dim and stylus cover that need.

**D-9. "Spin again" during the hold, with a 600 ms behavioural guard and no dimming.**
Chosen: at landing the pill text changes to `wheel.again` at once (existing `icon-swap`), stays filled, and ignores
presses for 600 ms (a `guardUntil` ref; no `aria-disabled`, no opacity change). After that a press respins (D-5).
Rejected: a dimmed "settling" state (interaction); keeping "Spinning…" on screen for 600 ms after landing (visual).
Reason: a dim flickers on the celebration; "Spinning…" while music plays is a false state. Dissent: both, mildly.
This overturns v0.139 behaviour (a press in the result skipped the hold): the reason is audit item A3.

**D-10. Hold 1800 ms moving, 2000 ms `static`; skipped when the page is hidden at landing.** Rejected: 1400 / 1600.
Reason: a two-line Persian title needs about 1.5 s. Visibility only shortens a visual timer; the landing never reads it.

**D-11. Timing: open 240 / 200 ms; cancel (Close or Esc in idle or mid-spin, ad, language change) 140 ms; hand-back
after a result 320 / 200 ms.** Rejected: close at most 200 / 160 ms for everything (interaction R3); 360 / 240 ms open.
Reason: the hand-back is not waited on: music is already playing and the hero slots are interactive from its first
frame. Press-to-music is unchanged by it. Dissent: interaction wanted one short close; the cancel path keeps it.

**D-12. Close on phones: the bottom end corner of the stage window.**
Chosen: under 768px the Close button sits 8px inside the window's bottom end corner on a 44px `--dial-well` chip; its
centre is at about 46% of a 360 by 640 viewport and 44% of 390 by 844 (calc). From 768px it stays in the stage's top end
corner. One element; DOM order unchanged. Rejected: beside the result card (interaction I-4). Reason: beside the card it
takes 88px from the only surface that shows the full title. Dissent: interaction's position is lower (55%); both pass N5.

**D-13. One landing announcement, written by the wheel.** Chosen: a new command `announce-as { trackId, text }`; the
shell's track-change announcer uses that text once for that track instead of "Now playing". Cued, already-current and
failed cases use the existing `announce` directly (section 6). Rejected: a second live region; two utterances.

**D-14. A8 to A11 are fixed as specified in section 6.** Reason: a pause the listener gave must beat the wheel.

**D-15. One haptic pulse at landing.** `navigator.vibrate?.(12)` in try / catch, only when the Spin press was a touch
press, the page is visible, and the tier is not `static`. Never per sector, never on open, not in the cued case.

**D-16. No ticks, no flapper, no sound.** The pegs passing the fixed stylus are the tick. The stylus has three positions:
resting, lifted, dropped. Rejected: a CSS flick (cannot track a decelerating wheel), per-peg JS (needs a frame loop).

**D-17. Medallions and the flying cover use `TrackArt variant="label"`.** Reason: it is the record's own label art, so
the cover that flies back lands on an identical picture. Rejected: a new `medallion` variant (no reason to invent one).

**D-18. Reactive background: the "light wall", opacity only, with a Calm switch.**
Chosen: four edge-anchored light pools; on `full` their opacity follows bass / mids / highs from the existing analyser
loop; `lite` gets drift plus a slow cross-breathe while playing; `static` a still picture. A two-option control in
playback settings (Animated / Calm), stored in `localStorage`, shown on `full` and `lite`.
Rejected: the bass scale swell (interaction's concern: a near full-screen scaling layer is the riskiest vestibular
motion); shipping without a switch (WCAG 2.2.2); any analyser on phones; a fake beat on `lite`.
Dissent: visual would have shipped the switch on request only. The owner asked for the feature; the switch is its price.

**D-19. Player-wide motion in this release:** (1) press feedback audit, (2) buffering ring breathe, (3) like ring ping.
**Later:** directional track change (needs a direction signal from the engine), needle-drop sheen on first play, Up next
promoted-row fade, seek-thumb growth. Reason: the wheel and the background are already a full release; each parked item
touches a component with its own tests. Rejected for good: progress ring on the disc, a tonearm on the hero disc,
entrance stagger on load.

**D-21. Warm next: one track, buffered ahead on the spare element, gated by the current track's own buffer.**
Chosen: the id that Next would play (`peek(true)`) is loaded on the non-active `<audio>` element as soon as the current
track is buffered 30 s ahead of the playhead (or to its end). `startTrack` swaps to that element when it holds the track
it was asked to start, so Next, auto-advance, a pick, a wheel landing and the crossfade all use it. Warming is not
skipped on 2g or slow links: slow links are the reason for it. It is off only when the listener turned Data Saver on
(`navigator.connection.saveData === true`). Full rules in section 8A.
Rejected: (a) the first brief's rule "skip on 2g / slow-2g" (replaced by the owner: protect the current track by its
buffer instead); (b) warming two or more tracks (metered data); (c) warming by a timer after "a few seconds of play"
(a slow link may have nothing spare by then; the buffer is the honest signal); (d) priming only the HTTP cache and
keeping one element (cache reuse across elements is not guaranteed in any browser); (e) `fetch()` into a blob (holds
whole files in memory, breaks range requests).
Reason: one tap to sound applies to Next as much as to Play, and on a throttled link a cold Next is seconds of silence.
The engine already owns two elements and an element swap with a refusal fallback (the crossfade), so this extends an
existing path instead of adding a second one.
Dissent (director, recorded as an open risk): auto-advance on a locked phone now starts a different element than the one
the listener's tap started. Android Chrome allows it and the crossfade already does it, but the owner's first rule is
that music never stops on a locked phone. Therefore: a refused `play()` falls back to today's cold path at once, iOS
never swaps, and one constant (`WARM_SWAP_ON_AUTO`) turns the swap off for automatic advances only. A real locked-phone
check on Android and iOS is a release gate for this decision.
Revisit when: the device check fails, or the owner reports data cost.

**D-20. Inherited and kept from v0.139:** D10 (draw first), D13 (timer landing), D14 (no wheel under 3 titles), D15
(widen below 8), D16 (return to the record, focus stays on the pill), D12 (pointer at 3 o'clock, never mirrored), D23
(gradient fill on Play only), D28 (`static`: no rotation). Needs the owner: nothing new (no endpoint, dependency or imagery).

## 3. Page map and geometry

`S` = `--wheel` (unchanged token). `R` = `S`. The platter is a 2S square, centre at (-4% S, 50% S) of the window.
Everything inside `.wheel-stage` is physical (`dir="ltr"`), never mirrored. The plate, the pill and Close mirror.

```
360 x 640, fa, idle (close-up)            during the fast part of a spin (wide shot)
+--------------------------------+        +--------------------------------+
| top bar 44                     |        |                                |
| +----------- S=272 ----------+ |        | +----------------------------+ |
| |\  fade 24%                 | |        | |        .--------.          | |
| | \ label +30                | |        | |     .'  12 names  '.       | |
| |)  LABEL 0 (2 lines) (o)<|# | |        | |    (   and covers   )<|    | |
| | / label -30                | |        | |     '.            .'       | |
| |[x] fade 24%                | |        | |[x]    '--------'           | |
| +----------------------------+ |        | +----------------------------+ |
|  الان: RokoshaA Vibes 1 (plate 56)|        |  plate unchanged                |
|  transport (does not move)     |        |  pill: Spinning…               |
|  [dislike] [  Spin 148x48 ] [like]      |                                |
```

| Viewport | `--disc` | S = R | Platter | Label box (inner r, length) | Label | Medallion | Hub r (visible w) | Plate | Close |
|---|---|---|---|---|---|---|---|---|---|
| 360 x 640 | 200 | 272 | 544 | 0.30 R = 82, 0.46 R = 125 | 15px | 41 | 46 (35) | 56 | chip, bottom end |
| 390 x 844 | 281 | 353 | 706 | 0.27 R = 95, 0.49 R = 173 | 15px | 53 | 60 (46) | 80 | chip, bottom end |
| 1024 x 768 | 228 | 284 | 568 | 0.30 R = 85, 0.46 R = 131 | 15px | 43 | 48 (37) | 56 | top end corner |
| 1440 x 900 | 324 | 380 | 760 | 0.27 R = 103, 0.49 R = 186 | 16px | 57 | 65 (49) | 80 | top end corner |

- Radii as fractions of R: hub < 0.17; dividers 0.18 to 0.945, 1px; label on the spoke; medallion centre 0.83, diameter
  0.15; halo centre 0.83, radius 0.20; rim ring 0.945 to 1.0; pegs 6px at 0.975 on sector boundaries; stylus tip at 0.955.
- Compact geometry (S under 300px) and the 16px label (S from 380px) are chosen by a container query on `.wheel-stage`
  (`container: dial / inline-size`), not by viewport media queries. Without container-query support the default applies.
- Window: `border-radius: 28px; overflow: hidden; overflow: clip` (second wins where supported). Edge fades: top and
  bottom 24% of the window. Stylus: tip 22 by 16px, cap 26px, tip pointing left at 3 o'clock.
- Wide shot: `.wheel-shot` at `translateX(54%) scale(0.47)`, origin `-4% 50%`: the circle is 0.94 S wide, centred.
- The stage box, `.wheel-layer` height, plate height, pill slot and the fold rule are unchanged: nothing below moves.
- Fate of old elements: pie sectors, hue rim, `--wheel-a/b/c`, `.wheel-shadow`, `.wheel-probe`, `is-dense`: removed.

## 4. Component tree (all in `components/wheel.tsx` unless noted)

```
.wheel-layer [.is-closing] [.is-handback]
  .wheel-stage .is-idle | .is-spinning | .is-result [.is-cued] [.is-failed]
      inline: --from, --to, --wheel-dur, --spin-delay, --fx, --fy
    .wheel-cam                         open / hand-back camera (transform, opacity)
      .wheel-shot                      two-shot camera during a spin (transform)
        .wheel  role="img" dir="ltr"   THE rotating layer; inline transform = rest angle
          .wheel-face  key={shown.seq}
            .wheel-seg x N  (--spoke, --half, --h)   i.wheel-div, b.wheel-peg, .wheel-halo,
                                                     .wheel-label[dir=auto] > span > bdi, .wheel-med > TrackArt label
          .wheel-hub   aria-hidden, tabIndex -1, onClick = spinNow (idle only)
        .wheel-sheen  .wheel-rimlight  .wheel-spot  svg.wheel-win[data-win-index]  .wheel-pointer (stylus)
    .wheel-fades                       one element, two gradients
    .wheel-ping                        result only
    .wheel-fly > TrackArt label        result only, `full` only
  ol.sr-only                           unchanged
  .wheel-plate #wheel-plate            idle: today's two lines; result: the card (D-7)
```

- `data-win-index` is rendered only in the result phase (after landing), so the DOM reveals nothing before the result.
- `.wheel-pointer` keeps its class name and stays on the physical right (criterion 27).
- `WheelController` changes: remove `probeRef`; add `handback: boolean`, `outcome: 'played' | 'cued' | 'failed' | null`,
  `respin: boolean`. `close()` picks its own mode: `handback` when the phase is `result` and the outcome is not `failed`.
- `hero.tsx`: `.hero-stage` gets `is-handback` from the controller; the Close corner gets `is-wheel-close` while open.
- Engine: no new API. Used: `playStation`, `cueTrack`, `wantPlay`, `track.id`, `issue`. `lib/wheel.ts`: untouched.
- `lib/commands.ts`: add `{ name: 'announce-as'; trackId: string; text: string }`.
- Meta line helper: export the "artist, or Long mix · N min" text that `up-next.tsx` builds (around line 415) as
  `trackMeta(track, lang, t)` and use it in both places. No second implementation.

Constants in `wheel.tsx` (the JS values are the single source; `--wheel-dur` is set inline per spin):

| Constant | Value |
|---|---|
| `SECTORS` | 12 |
| `SPIN_MS` | `{ full: 3200, lite: 2400 }` |
| `RESPIN_MS` | `{ full: 2400, lite: 1800 }` |
| `TURNS` / `RESPIN_TURNS` | 2 / 1 (both tiers) |
| `LAND_SLACK_MS`, `STATIC_SPIN_MS`, `FADE_MS` | 50, 280, 140 (unchanged) |
| `HOLD_MS` | `{ moving: 1800, static: 2000 }` |
| `HANDBACK_MS` | `{ full: 320, lite: 200 }` (`plain` uses `lite`) |
| `GUARD_MS` | 600 |

## 5. Tokens, colours, typography

New tokens (on `:root`, and repeated on `.amb` where they use `--amb-h`, like the existing `--amb-*`):

| Token | Value | Use |
|---|---|---|
| `--dial-well` | `oklch(0.11 0.025 var(--amb-h))` | window ground, edge fades, Close chip |
| `--dial-vinyl-hi` / `--dial-vinyl` / `--dial-vinyl-lo` | `oklch(0.23 0.045 h)` / `oklch(0.18 0.035 h)` / `oklch(0.13 0.025 h)` | platter body |
| `--dial-rim` | `oklch(0.30 0.04 var(--amb-h))` | rim ring |
| `--dial-in` / `--dial-len` | `0.27` / `0.49`; compact (S < 300px): `0.30` / `0.46` | label inner radius and length, fractions of R |
| `--dial-label` | `0.9375rem`; `1rem` when S >= 380px | label size |
| `--dial-dy` | `calc((var(--disc) - var(--wheel)) / 2)` | vertical offset from the window centre to the disc centre |
| `--ease-spin` | `cubic-bezier(0.14, 0, 0.1, 1)` | the spin |
| `--ease-pop` | `cubic-bezier(0.34, 1.4, 0.64, 1)` | stylus drop, medallion pop (56px or smaller only) |
| `--ease-cam` | `cubic-bezier(0.45, 0, 0.2, 1)` | two-shot camera moves |
| `--cam-dur` | `200ms`; `html.motion-full`: `240ms` | open |
| `--back-dur` | `200ms`; `html.motion-full`: `320ms` | hand-back |
| `--bg-lo` / `--bg-mid` / `--bg-hi` | `0` (written by the analyser loop on `full`) | pool drive |
| `--pool-l` / `--pool-c` | `0.42` / `0.14` | light pool colour |

Changed: `--wheel-dur` 2400ms, `html.motion-full` 3200ms (fallback only; inline wins). `--hold` 1800ms, `static` 2000ms.
Removed: `--wheel-a`, `--wheel-b`, `--wheel-c` (both declarations). Reused: `--hair`, `--glass-highlight`, `--card`,
`--foreground`, `--muted-foreground`, `--accent`, `--primary`, `--secondary`, `--brand-gradient`, `--dur-1/2/3`,
`--ease-out`, `--ease-in`, `--press-scale`, `--text-micro`, `--focus-ring`.

Materials, back to front:

| Layer | Construction |
|---|---|
| `.wheel-stage` | `background: var(--dial-well)`; `box-shadow: inset 0 0 0 1px var(--hair), inset 0 1px 0 var(--glass-highlight)` |
| `.wheel` | three backgrounds: rim ring `radial-gradient(circle closest-side, transparent 0 94.5%, var(--dial-rim) 95% 100%)`; grooves `repeating-radial-gradient(circle, transparent 0, rgb(255 255 255 / .05) 1.5px, transparent 3px)`; body `radial-gradient(circle closest-side, var(--dial-vinyl-hi) 0, var(--dial-vinyl) 60%, var(--dial-vinyl-lo) 94%)` |
| `.wheel-div` | 1px, `linear-gradient(90deg, transparent, var(--hair) 30%)`, rotated `--half` from the spoke |
| `.wheel-peg` | 6px disc, `color-mix(in oklch, var(--foreground) 75%, transparent)` |
| `.wheel-halo` | `radial-gradient(closest-side, oklch(0.50 0.13 var(--h) / .38), transparent)`, diameter 0.40 R, behind the medallion; `--h` = `coverHue(track)` |
| `.wheel-med` | round `TrackArt` label, `box-shadow: 0 0 0 1px rgb(0 0 0 / .5), 0 0 0 3px rgb(255 255 255 / .08)` |
| `.wheel-hub` | `--card`, rings `repeating-radial-gradient(circle, transparent 0 4px, rgb(255 255 255 / .05) 4px 5px)`, 2px conic ring of `--primary` / `--secondary`; hit area extended 12px by `::after` |
| `.wheel-sheen` | `conic-gradient(from 20deg, transparent 0, rgb(255 255 255 / .08) 22deg, transparent 46deg)`, static |
| `.wheel-rimlight` | `conic-gradient(from 50deg, transparent, var(--primary) 25deg, var(--secondary) 65deg, transparent 95deg)` on a ring 97% to 100% of R (a 2S ring element with a transparent centre via `radial-gradient` mask is allowed here: it never animates), opacity .9 |
| `.wheel-spot` | `conic-gradient` that is `rgb(0 0 0 / .62)` everywhere except the winner's sector; rotated `-jitter * s` once; opacity 0 until the result |
| `.wheel-win` | today's SVG sector outline: stroke `--accent` 2px, fill `--accent` 8% |
| `.wheel-fades` | `linear-gradient(var(--dial-well), transparent 24%, transparent 76%, var(--dial-well))` |
| stylus | tip `--foreground` (result and playing: `--accent`); cap `--brand-gradient`, `inset 0 1px 0 rgb(255 255 255 / .35)`, `0 3px 0 rgb(0 0 0 / .35)` |
| Close chip (under 768px) | 44px circle, `--dial-well`, `inset 0 0 0 1px var(--hair)`, icon `--foreground` |

No `backdrop-filter`, `filter` or blur anywhere in the wheel on any tier. Colour meanings hold: gradient = brand (rim
light, stylus cap, hub ring; the gradient *fill* stays on Play only), amber = playing (winner outline, tip), violet = focus.

Typography: label weight 600, line-height 1.4 in both scripts, `-webkit-line-clamp: 2`, `text-wrap: balance`,
`overflow-wrap: break-word`, 2px block padding, `dir="auto"` with `<bdi>`; ellipsis at the end of line 2; about 16 Latin
characters per line at 272px (calc). Card row 1: `--text-micro`, weight 600, line-height 16px, `--muted-foreground`,
eyebrow never truncates, meta truncates. Card row 2: 1rem, weight 700, line-height 24px, clamp `var(--title-lines)`.
Contrast (calc): label `--foreground` on vinyl L 0.18 to 0.23 is above 11:1; under the halo's edge above 9:1.

## 6. Behaviour, states and the bug fixes

### 6.1 Phases

| Phase | Pill | Stage | Plate | Stylus |
|---|---|---|---|---|
| closed | "Random", quiet | record | (hero title) | - |
| idle | "Spin", filled | close-up, at rest | "Now: {title}" + count line (today's) | resting |
| spinning | "Spinning…", `aria-busy`, presses ignored | two-shot spin | unchanged | lifted |
| result, played | "Spin again", filled; guarded 600 ms | close-up, spot + outline, ping | card: equaliser + `wheel.picked` · meta / title | dropped, amber tip |
| result, cued (A8) | "Spin again" | spot + outline, no ping | card: `wheel.cued` · meta / title, no equaliser | stays lifted |
| result, failed (A10) | "Spin again" | spot and outline fade 140 ms | card: `wheel.failedAfter` / title | lifts |
| closing | "Random" | cancel 140 ms, or hand-back | fades 140 ms | - |
| ad (any open phase) | ad-disabled, described by the plate | platter inert | `player.adStatus` or `wheel.adCancelled` | resting |

Unchanged from v0.139: scope and widening, the 1 or 2 eligible toast, 0 eligible reason, `play()` refused at landing
(hold stops, focus to Play), language change closes, W / Enter / Space / Esc, `touch-action: auto`, no drag.

### 6.2 The landing handler (`land()`), in order

1. Stale token or already landed: return. Ad owns the audio: return (unchanged).
2. `current = live.trackId === winnerId`. `pausedInSpin = wantPlayAtPress && !live.wantPlay` (`wantPlayAtPress` is read
   in the Spin press; `live` gains `trackId` and `wantPlay`). These are ref reads: nothing waits on a frame.
3. **A9.** If `current && live.wantPlay`: no engine call. Outcome `played`. Announce `wheel.pickedAnnounce` with `announce`.
4. **A8.** Else if `pausedInSpin`: `cueTrack(winnerId)` unless `current`. Outcome `cued`. Announce `wheel.cuedAnnounce`
   with `announce`. No haptic. A Spin pressed while nothing was playing (`wantPlayAtPress` false) is not this case: it plays.
5. Else: send `announce-as { trackId: winnerId, text: wheel.pickedAnnounce }`, then `playStation(scopeId, winnerId)`.
   Outcome `played`. Haptic per D-15.
6. Set the rest angle, phase `result`, `guardUntil = now + 600`. Hold: 0 when `document.visibilityState === 'hidden'`,
   else `HOLD_MS`. The hold timer calls `close()`.

### 6.3 A8 to A11, exact behaviour

- **A8, pause during a spin.** The winner is cued, audio stays paused, focus does not move. The card reads `wheel.cued`.
  After the hold the record returns showing the winner, not spinning. Pressing Play starts the winner and the shell says
  the ordinary "Now playing" line once.
- **A9, the winner is already the current track at landing.** It is not restarted: `playStation` is not called. The
  result is shown as usual; the cover flies to a label that is already the winner; no label cross-fade.
- **A10, the winner fails.** While the phase is `result` and `issue` is `skipping` or `failed`: outcome becomes `failed`,
  the card's row 1 becomes `wheel.failedAfter`, spot and outline fade out over 140 ms, the stylus lifts, the equaliser
  goes, `announce` says `wheel.failedAfter` once. The hold is not restarted. The engine's own skip decides what plays;
  there is no automatic respin. The return is a plain 140 ms cross-fade with no flying cover. "Spin again" stays available.
- **A11, an ad starts mid-spin.** Logically at once, as today: token bumped, timers cleared, phase `idle`,
  `adCancelled` true, no result. Visually a fade-through: `.wheel-cam` fades to 0 over 140 ms while the platter keeps
  turning underneath; a 140 ms visual-only timer then swaps in the fresh draw at its start angle and removes
  `is-spinning`; the camera fades back in over 140 ms. No computed-style read, no staged physics.

### 6.4 Respin (press in the result phase after the guard)

Clear the hold timer; spot, outline, ping and fly are removed (140 ms fade); always draw again from the current scope,
keeping the rest angle as the start angle; if the draw is null, close. Then the normal spin path with `RESPIN_MS`,
`RESPIN_TURNS`, `--spin-delay: 140ms` (the new face fades in under the existing 140 ms `amb-in`), same two-shot camera.
The landing timer is `140 + RESPIN_MS + 50`. During an ad the pill is ad-disabled as in idle.

### 6.5 Interaction map

| Input | closed | idle | spinning | result |
|---|---|---|---|---|
| Pill click / Enter / Space | open | spin | ignored | ignored for 600 ms, then respin |
| Hub click (pointer only) | - | spin | ignored | ignored |
| W | open, focus the pill | focus the pill | focus the pill | focus the pill |
| Esc, Close | - | cancel 140 ms | cancel 140 ms, playback untouched | hand-back (plain fade if failed) |
| Tap on the card | - | - | - | hand-back |
| Platter tap or drag | - | nothing; page scrolls | nothing | nothing |

Focus stays on the pill throughout. Closing from Close or from inside the layer returns focus to the pill (existing rule).
Focus order: Close precedes the transport in the DOM on every width. RTL: only the plate, the card, the pill and the Close
corner mirror. Close chip position under 768px, relative to `.hero-stage`:
`top: calc(var(--wheel) - 52px); inset-inline-end: calc((100% - var(--wheel)) / 2 + 8px); z-index: 2`.

## 7. Motion

`T0` = the Spin press. `L` = the landing timer. Every row is visual only; nothing is awaited. All landing effects are
started by the `is-result` class with CSS delays, never by JS timers. `html.is-hidden` sets `animation: none` on rows 6
to 9. `plain` (`full` while audio is loading) uses the `lite` column for rows 1, 2, 12 to 14.

| # | Element | Purpose | Property | full | lite | static |
|---|---|---|---|---|---|---|
| 1 | Disc leaves (`disc-cover`) | continuity | opacity, scale | 140ms `--ease-in`, to `scale: 1.5`, opacity 0 | 140ms fade | instant |
| 2 | Dial arrives (`dial-open` on `.wheel-cam`; `.wheel-stage` fades with `amb-in`) | continuity | transform, opacity | 240ms `--ease-out` | 200ms `--ease-out` | 140ms fade |
| 3 | Idle | - | - | still | still | still |
| 4 | Stylus lift (`is-spinning`) | state | rotate to -14deg about the cap | 140ms `--ease-out` | same | none |
| 5a | Spin (`wheel-spin` on `.wheel`) | state | transform | 3200ms, 2 turns | 2400ms, 2 turns | `is-swapping` 280ms (unchanged) |
| 5b | Two-shot camera (`wheel-shot`) | "many names": show the whole wheel | transform | same duration | same duration | none |
| 5c | Edge fades (`wheel-fades`) | keep the wide circle clean | opacity | same duration | same duration | none |
| 6 | Stylus drop at `L` | state: music started | rotate to 0 | 180ms `--ease-pop` | same | none; tip amber |
| 7 | Spot and outline at `L` | state | opacity | spot 280ms, outline 140ms, `--ease-out` | same | instant |
| 8 | Ping (`ring-ping`), delay 180ms | feedback | transform, opacity | 560ms `--ease-out` | same | none |
| 9 | Medallion pop (`dial-pop` on `.wheel-fly`), delay 180ms | feedback | scale | 220ms `--ease-pop` | none | none |
| 10 | Card rows (`np-text-in`) | state | transform, opacity | 280ms `--ease-out` | 280ms | instant |
| 11 | Hold | - | - | 1800ms | 1800ms | 2000ms |
| 12 | Cover flies to the label (`dial-fly`) | continuity | transform, opacity | 320ms `--ease-out`, fades in its last 100ms | none | none |
| 13 | Dial pulls back (`dial-back` on `.wheel-cam`) | continuity | transform, opacity | 320ms `--ease-in` | 200ms `--ease-in` | instant |
| 14 | Disc returns (existing `disc-return`, delay 80ms on hand-back) | continuity | opacity, scale | 280ms, then the normal spin-up | 200ms fade | instant |
| 15 | Cancel, ad fade-through, respin face fade | feedback | opacity | 140ms | 140ms | instant |
| 16 | Pill text swap (`icon-swap`) | state | transform, opacity | 140ms | 140ms | instant |
| 17 | Buffering ring breathe (`ring-breathe`) | state | opacity .35 to .7 | 1200ms ease-in-out, alternate | same | none; ring at .5 |
| 18 | Like ring ping (`ring-ping` on a 40px ring) | feedback | transform, opacity | 400ms `--ease-out` | same | none |
| 19 | Press feedback | feedback | scale to `--press-scale` | 140ms `--ease-out` (existing `.press`) | same | none |

```css
@keyframes wheel-spin {
  0%   { transform: rotate(var(--from)); animation-timing-function: cubic-bezier(0.3, 0, 0.5, 1); }
  6%   { transform: rotate(calc(var(--from) - 5deg)); animation-timing-function: var(--ease-spin); }
  100% { transform: rotate(var(--to)); }
}
@keyframes wheel-shot {
  0%        { transform: none; animation-timing-function: var(--ease-cam); }
  14%       { transform: translateX(54%) scale(0.47); }
  42%       { transform: translateX(54%) scale(0.47); animation-timing-function: var(--ease-cam); }
  70%, 100% { transform: none; }
}
@keyframes wheel-fades { 0%, 70%, 100% { opacity: 1; } 14%, 42% { opacity: 0; } }
@keyframes dial-open { from { transform: translate(54%, var(--dial-dy)) scale(0.4); } to { transform: none; } }
@keyframes dial-back { from { transform: none; opacity: 1; } to { transform: translate(54%, var(--dial-dy)) scale(0.4); opacity: 0; } }
@keyframes dial-fly {
  0%   { transform: none; opacity: 1; }
  70%  { opacity: 1; }
  100% { transform: translate(calc((50 - var(--fx)) * var(--wheel) / 100), calc((50 - var(--fy)) * var(--wheel) / 100 + var(--dial-dy))) scale(2.8); opacity: 0; }
}
@keyframes dial-pop { 50% { scale: 1.18; } }
@keyframes ring-ping { from { transform: scale(0.6); opacity: 0.6; } to { transform: scale(2.2); opacity: 0; } }
@keyframes ring-breathe { from { opacity: 0.35; } to { opacity: 0.7; } }

.wheel-cam, .wheel-shot { transform-origin: -4% 50%; }
.wheel-stage.is-spinning .wheel       { animation: wheel-spin  var(--wheel-dur) var(--spin-delay, 0ms) both; will-change: transform; }
.wheel-stage.is-spinning .wheel-shot  { animation: wheel-shot  var(--wheel-dur) var(--spin-delay, 0ms) both; will-change: transform; }
.wheel-stage.is-spinning .wheel-fades { animation: wheel-fades var(--wheel-dur) var(--spin-delay, 0ms) both; }
```

- At the press: `--from` = the current rest angle, `--to` = `finalAngle(draw, turns)` (the same numbers as today), the
  inline transform is `rotate(--to)`. At `L` the class goes and the inline transform is the normalised rest angle.
- Camera against the curve (calc): the pull-back covers the wind-back and the acceleration; peak rotation happens in the
  wide shot; the push-in (42% to 70%) covers progress 0.75 to 0.95, about six names passing; the close-up holds for the
  last 30% (960 ms `full`, 720 ms `lite`), in which the last one and a half sectors crawl past the stylus.
- The fly: `--fx = -4 + 83 * cos(a)`, `--fy = 50 + 83 * sin(a)`, `a = -jitter * s` in radians; the element is 0.15 R
  wide at `left: calc(var(--fx) * 1%); top: calc(var(--fy) * 1%); translate: -50% -50%`. The ping is a 56px ring at the stylus tip.
- `static` and `@media (prefers-reduced-motion: reduce)`: add every new animation and transition to the existing two
  lists (`animation: none`, `transition: none`); `wheel-swap` stays exempt as today (D28).
- Low power: `html.wheel-open` keeps pausing the backdrop drift and the buffering arc; pools rest at .55 (section 8).

Animating layers: open 3 (stage, camera, disc); spin 3 (platter, camera, fades); landing at most 3 at once (spot, then
ping and pop); hand-back 3 (fly, camera, disc). The record never spins while covered (already true).

## 8. Reactive background (the light wall)

Replaces the two washes in `components/backdrop.tsx`. Still `position: fixed`, `aria-hidden`, `pointer-events: none`.

```
.backdrop [.is-playing]
  .bg-set  key={track.id}  (one or two during a track change; 800ms opacity cross-fade, the AmbientTint pattern)
    .bg-pool.bg-pool-tl  .bg-pool-tr  .bg-pool-bl  .bg-pool-br
  .backdrop-grain  (unchanged)
```

- Pool: `width: 40vw; height: 40vh; scale: 2;` origin at its own corner, offset 10% outside the viewport;
  `background: radial-gradient(closest-side, oklch(var(--pool-l) var(--pc) var(--ph) / 0.5), transparent)`. Painted
  once per track at half size. The centre column stays the darkest part of the page.
- Hues, computed in `backdrop.tsx` from `coverHue(track)` (`h`): tl = `h`, tr = `h + 40`, bl = `h - 50`, br = `290`.
  A hue that lands in 60 to 100 becomes 110 (ambient light never impersonates amber). Chroma `--pc` is 0.09 for hues 0 to
  40, otherwise `--pool-c`. Memoise the set by hue so player progress updates do not re-render it.
- Drift and parallax move `.bg-set` (the existing `drift-a` 42 s keyframes and the `--px` / `--py` translate). Pools
  themselves only change opacity.

| | `full` | `lite` | `static` | Calm (`html.bg-calm`, any tier) |
|---|---|---|---|---|
| Pool opacity | bl, br: `calc(.35 + var(--bg-lo) * .45)`; tl: same with `--bg-mid`; tr: with `--bg-hi`; only under `html.is-live`, else .55 | .55; while `.backdrop.is-playing`: tl and tr run `pool-breathe` (.45 to .65, 16 s, ease-in-out, alternate / alternate-reverse) | .55 | .55, no animation |
| Drift, parallax | yes | drift only | none | none |
| Transition on opacity | 120ms linear while live, 600ms otherwise | - | none | 600ms |
| Track change | 800ms cross-fade | 800ms cross-fade | instant | 800ms cross-fade |
| While the wheel is open or the tab is hidden | .55, drift paused | drift and breathe paused | - | - |

Analysis (`lib/player.tsx`, inside the existing `writeLevels`; no new loop, no new listener): from the eight band levels
already computed, `lo = mean(lv0, lv1)`, `mid = mean(lv2..lv4)`, `hi = mean(lv5..lv7)`. Each passes a one-pole filter
(attack 160 ms, release 450 ms, `dt` from the frame timestamp, capped at 100 ms) and then a slew limit of 0.9 per second.
Write `--bg-lo`, `--bg-mid`, `--bg-hi` on `<html>` beside `--lv*` (three more `setProperty` calls). `writeLevels(root,
null)` writes zeros and resets the filter state. Nothing else in the engine changes. Phones have no analyser and none is added.

Safety, by construction: one full swing takes at least about 1.1 s (under 1 per second; limit 3); pool opacity never
exceeds .80, gradient alpha .5, so effective alpha is at most .40 of a colour at L 0.42 over L 0.12; no saturated red;
`static` writes nothing. Text (calc): `--muted-foreground` over the brightest pool centre stays above 6:1.

Calm switch: in `playback-settings.tsx`, a `fieldset` after the sleep timer with legend `player.background` and two
existing `Pill` radios (`player.bgAnimated`, `player.bgCalm`), followed by the existing `settingsNote`. Hidden on
`static`. State: `localStorage['afrows.bgCalm'] = '1'` (try / catch), applied as `html.bg-calm` in a layout effect of
`Backdrop`; exported as `useCalmBackground()` from `backdrop.tsx`. Nothing leaves the device.

## 8A. Warm next (`lib/player.tsx` only; no UI, no copy)

Terms: *active* = `audioRef.current`; *standby* = the other element of `getAudios()`; *target* = the track id of
`peek(true)` (`pick`, `queue` or `leave`; none for `stop` or when it equals the current track).

Constants: `WARM_SAFE_AHEAD_S = 30`, `WARM_LOW_AHEAD_S = 10`, `WARM_DEBOUNCE_MS = 1500`, `WARM_LONG_S = 600`,
`WARM_SWAP_ON_AUTO = true`. Refs: `warmIdRef` (id on the standby or null), `warmSkipIdRef` (a target whose warm load
errored; not retried until the target changes), `swapAllowedRef` (false after a refused swap, for the session).

`bufferedAhead(audio)`: the end of the `audio.buffered` range that contains `currentTime`, minus `currentTime` (0 if none).
`full` = that range ends within 1 s of `duration`. `safe` = `full || ahead >= 30`. `low` = `!full && ahead < 10`.

**`considerWarm()`**, called from the active element's `progress`, `timeupdate` and `playing` handlers (they exist), and
from one debounced `setTimeout(WARM_DEBOUNCE_MS)` re-armed by an effect when the queue, position, picks, skip set, failed
set, repeat, shuffle or station changes. No rAF, no visibility read, no IntersectionObserver.

1. Return (leave things as they are) when: Data Saver is on, an ad break is active, a crossfade is running, or
   `wantPlay` is false.
2. No target, or the standby holds a different id: `clearWarm()` (pause, `removeAttribute('src')`, `load()`, ref null).
3. Standby empty, target exists, target is not `warmSkipIdRef`, and `safe`: `startWarm(target)`.
4. Standby warming and `low`: `clearWarm()`. It starts again at step 3 when the current track is `safe` again.

**`startWarm(track)`**: `standby.preload = 'auto'` for a song; `'metadata'` for a long track (`durationSec >= 600`) and
on browsers where `crossfadeSupported` is false (iOS). Then `crossOrigin` (same rule as `startTrack`), `src`, `load()`.
Never `play()`. A standby `error` clears the warm and sets `warmSkipIdRef`; it does not mark the track failed.

**`startTrack(pos)`** (the one place every route goes through: Next, auto-advance, picks, the wheel, after an ad):
if `warmIdRef === track.id`, `swapAllowedRef`, `crossfadeSupported`, and (the call is a user action or
`WARM_SWAP_ON_AUTO`): pause and unload the old active element, make the standby active (`audioRef`, `loadedIdRef`,
gain 1, `applyVolume`), reset `preload` to `'none'` on the element that became the standby, and `play()`. If that
`play()` rejects with anything but `AbortError`: set `swapAllowedRef = false`, swap back, and run today's cold path on
the original element in the same call. Otherwise today's path, unchanged. After either path `warmIdRef` is null, so the
next `progress` event chains to the track after this one. `startCrossfade` does not reassign `src` when the incoming
element already holds the track.

| Topic | Rule |
|---|---|
| Shuffle | Confirmed in source: `buildQueue` and `toggleShuffle` commit a shuffled queue up front, so `peek(true)` already knows the next shuffled track. Toggling shuffle changes the queue, which re-arms the debounce. |
| Chain | Repeated Next presses: each new current track warms its own successor as soon as it is `safe`; a fully cached or short track is `safe` at once. |
| One at a time | There are only two elements; the standby holds at most one track; a crossfade uses both, so nothing warms during it. |
| Long mixes | `preload="metadata"`: the browser fetches the header and, in practice, the first chunk only. How much is the browser's choice; we do not claim a byte cap. |
| Songs | `preload="auto"`: the browser decides how far to buffer a paused element (Chrome and Firefox stop at their own buffer limit). Worst case one unplayed song of data per target change; the debounce and the single slot bound it. |
| Data Saver | `navigator.connection?.saveData === true` turns warming off entirely. `effectiveType` is deliberately not read. |
| iOS Safari | Treats `preload` as a hint and usually loads nothing, or metadata only, before `play()`; it may refuse `play()` on a second element outside a tap. So on iOS warming is metadata-only at best and Next reuses the active element exactly as today. No regression, little gain. |
| Analyser (`full`) | Both elements are already routed through their own gain into the analyser; the swap changes nothing there. |
| Privacy | Same media host, same requests the listener would make one track later. Nothing new leaves the device. |

## 9. Copy keys

| key | en | fa | notes |
|---|---|---|---|
| `wheel.picked` | The wheel picked | گردونه انتخاب کرد | card eyebrow |
| `wheel.again` | Spin again | دوباره بچرخان | pill, result phase |
| `wheel.pickedAnnounce` | Wheel picked {title}. Playing. | گردونه «{title}» را انتخاب کرد. در حال پخش. | live region, once |
| `wheel.cued` | Ready · press Play | آماده است · پخش را بزن | card eyebrow, A8 |
| `wheel.cuedAnnounce` | Wheel picked {title}. Paused. Press Play to start. | گردونه «{title}» را انتخاب کرد. پخش متوقف است؛ برای شنیدن، پخش را بزن. | live region, A8 |
| `wheel.failedAfter` | Couldn't play this one. Moving on. | این یکی پخش نشد؛ می‌رویم سراغ بعدی. | card row 1 and live region, A10 |
| `player.background` | Background | پس‌زمینه | settings legend |
| `player.bgAnimated` | Animated | متحرک | settings option (default) |
| `player.bgCalm` | Calm | آرام | settings option |

Unchanged and still used: `wheel.open`, `spin`, `spinning`, `close`, `opened`, `imgLabel`, `namesList`, `nowLine`, `count`,
`countAll`, `from`, `tooFew`, `nothing`, `adCancelled`, `upnext.longMix`. Numbers through `formatNumber`. No new assets:
all art is the existing generated `TrackArt` (original, bundled, no imagery rights involved).

## 10. Build plan (one engineer, in order; run the named tests after each step)

1. **Copy and commands.** `i18n/en.ts`, `i18n/fa.ts`: the nine keys. `lib/commands.ts`: `announce-as`. `pages/home.tsx`:
   keep `{ trackId, text }` in a ref; the track-change announcer uses it once when `track.id` matches, and clears it on
   any announcement. Verify: type-check; the existing suite stays green.
2. **Wheel logic, old visuals.** `wheel.tsx`: the constants table; `SECTORS = 12`, delete the probe; `live` gains
   `trackId` and `wantPlay`; `wantPlayAtPress`; the `land()` order of 6.2; `outcome`; `guardUntil`; respin (6.4); the
   A10 effect on `issue`; hidden-page hold; haptic with a `pointerType` ref set by the pill's `onPointerDown`; `close()`
   modes and `handback`; pill label and `is-spin` in the result. Export `trackMeta` from `up-next.tsx`. The plate
   becomes the two-row card. Verify: new tests W1 to W4, W7; existing `wheel.spec`, `keyboard.spec`, `wheel-draw.spec`.
3. **Dial markup and materials.** `wheel.tsx` `WheelLayer`: the tree of section 4; `styles.css`: tokens, geometry,
   container query, materials; delete the pie rules, `--wheel-a/b/c`, `.wheel-probe`, `.wheel-shadow`. No motion yet
   beyond the existing fades. Verify: W6, W8, W10; criterion 27 and 31 tests; screenshots at 360 `fa`, 390 `fa`, 1024, 1440.
4. **Spin choreography.** `styles.css`: `wheel-spin`, `wheel-shot`, `wheel-fades`, stylus states, spot, outline, ping,
   pop; `wheel.tsx`: inline `--from`, `--to`, `--wheel-dur`, `--spin-delay`; replace the transition path; A11
   fade-through timer. Add the new rules to both reduced-motion lists. Verify: W9, W11, W12, W13; the static and
   hidden-tab tests.
5. **Open, hand-back, Close.** `styles.css`: `dial-open`, `dial-back`, `dial-fly`, the new `disc-cover` target, the
   80 ms `disc-return` delay under `.hero-stage.is-handback`, the Close chip. `hero.tsx`: `is-handback`,
   `is-wheel-close`. `wheel.tsx`: the fly element and `--fx` / `--fy`. Verify: W5; the layout row-position tests.
6. **Light wall.** `backdrop.tsx`: pools, hue sets, `is-playing`, `useCalmBackground`. `lib/player.tsx`: the three
   smoothed values in `writeLevels`. `playback-settings.tsx`: the fieldset. `styles.css`: pool rules, remove the old
   blob rules. Verify: B1 to B4; `background.spec` and `console.spec` unchanged and green.
7. **Player-wide items.** `styles.css`: `ring-breathe` on `.disc-stage.is-buffering .disc-ring-on` (paused under
   `is-hidden` and `hero-off`); confirm Play, Next, Prev and the pill carry `.press` or an equal `:active` rule.
   `transport.tsx`: one `aria-hidden` ring span in `LikeButton`, animated with `ring-ping` when a like is set. Verify: full suite.
8. **Warm next.** `lib/player.tsx`: section 8A (`bufferedAhead`, `considerWarm`, `startWarm`, `clearWarm`, the swap in
   `startTrack`, the `startCrossfade` guard, the debounce effect); update the file's header comment. `tests/radio-e2e/
   helpers.ts`: `audioState` also returns `standbySrc`; `installMedia` takes `{ delayMs, stallAfterBytes }`. Verify: P1
   to P7; the whole `playback.spec`, `background.spec` and `upnext.spec`. Then the locked-phone check (D-21).
9. **Release.** Bump `apps/web` to 0.140.0, `CHANGELOG.md`, `npm run version:check`; record gzip sizes from `vite build`
   against section 12. Director review order: 360 `fa` `lite`, then `static`, then 1440 `full`.

## 11. Acceptance criteria

1. With the UI in `fa` at 360 by 640, the open wheel shows three whole two-line labels, none inverted, at 15px or more.
2. On `full` and `lite`, between 14% and 42% of a spin the whole platter circle is inside the window; at landing the
   winner's label is horizontal beside the stylus in the close-up.
3. The card title, the outlined sector and the track that plays are the same track, in `fa` and `en`.
4. Opening, spinning, landing and returning move neither the transport nor the action row by a pixel; focus stays on the pill.
5. The page has no horizontal overflow with the wheel open or spinning at 320 and 360px in `fa`.
6. A spin started before the tab is hidden or the phone is locked lands and plays; with `animationend` and
   `transitionend` swallowed it still lands, plays and returns.
7. On `static`: no rotation, no camera, no ping; the result card, the outline and the amber tip appear; the track plays.
8. Pause mid-spin leaves audio paused with the winner cued; Next onto the winner does not restart it; a failing winner
   shows the failed line; an ad mid-spin gives no result.
9. "Spin again" does nothing for 600 ms after landing, then produces exactly one more track change from a fresh draw.
10. A landing produces exactly one live-region sentence. No sentence is spoken during a spin.
11. During an ad the pill is focusable, ad-disabled and described by the plate; pause still works; nothing jumps.
12. Close is at least 44 by 44px; at 360 by 640 in `fa` its centre is below 40% of the viewport height.
13. In a 1-track category the wheel draws from All music and says so; with the "[ MusicViral.ir ]" title the label
    clamps to two lines and the card shows the cleaned title.
14. On a phone viewport no `AudioContext` exists and `--bg-lo` is never written; pools are still visible and coloured.
15. With `--bg-lo/mid/hi` forced to 1 no pool exceeds opacity .80; with Calm on every pool is at .55 and nothing in the
    backdrop animates; the choice survives a reload; no request leaves the device.
16. Only `transform`, `opacity`, `scale`, `rotate` and `translate` animate in everything this spec adds.

17. With Data Saver off, once the current track is buffered 30 s ahead (or fully), the standby element holds the src of
    the track Next will play, with shuffle off and with shuffle on; after Next it holds the following track.
18. Next from a warmed standby reaches "playing" measurably faster than a cold Next against a delayed media host.
19. With Data Saver on, or while the current track cannot buffer 30 s ahead, the standby element stays empty. At no
    time do more than two media URLs (current and one warmed) have elements.
20. With the tab hidden, a track that ends advances from the warmed element and audio keeps playing; a refused swap
    falls back to the cold path in the same call.

New e2e tests:

| Id | File | Name | Asserts |
|---|---|---|---|
| W1 | wheel.spec | result: Spin again is guarded for 600 ms, then respins from a fresh draw | a press at +200 ms changes nothing; a press at +700 ms gives exactly one more src change, and the new winner differs |
| W2 | wheel.spec | the landing is announced once, in the wheel's words | the live region takes `wheel.pickedAnnounce` once; no "Now playing" follows for that track |
| W3 | wheel.spec | pause during the spin cues the winner | audio paused after landing; the card shows `wheel.cued`; after the return the hero title is the winner |
| W4 | wheel.spec | Next onto the winner during the spin does not restart it | with `crypto.getRandomValues` stubbed to zeros (init script) the winner is known; `play()` is not called again for its src and `currentTime` does not reset |
| W5 | wheel.spec | phone fa: Close is in reach | at 360 by 640 `fa`: Close is 44 by 44 or more, centre y above 40% of the height, inside the stage box |
| W6 | wheel.spec | 12 names at 390 and at 1440 | the hidden list and `.wheel-label` count are both 12 with the rich fixture |
| W7 | wheel.spec | a winner that fails says so and the stage returns | stubbed winner whose src returns 404: the card shows `wheel.failedAfter`; the wheel closes; the pill reads Random |
| W8 | wheel.spec | card, sector and title agree | in the result, list item `data-win-index` equals the card title; after the return the hero title equals it |
| W9 | wheel.spec | an ad mid-spin cancels without a result | using the ad trigger `playback.spec` uses: no src change from the wheel; plate shows `wheel.adCancelled`; phase is idle |
| W10 | layout.spec | open and spinning wheel adds no horizontal overflow (fa, 320 and 360) | `scrollWidth <= clientWidth` in idle and 500 ms into a spin |
| W11 | wheel.spec | static: no spin animation and no camera | `getAnimations()` on `.wheel` and `.wheel-shot` has no `wheel-spin` / `wheel-shot`; the result card is present |
| W12 | wheel.spec | two-shot: the camera animation runs with the spin on full and lite | while spinning, `.wheel-shot` has a running `wheel-shot` animation whose duration equals the platter's |
| W13 | wheel.spec | the Dial never mirrors and never captures gestures | `.wheel` `dir` is `ltr`; `touch-action` is `auto` on the stage, platter and hub in `fa` |
| B1 | backdrop.spec | pools follow the bands through opacity only, capped | with `is-live` and `--bg-lo: 1` forced, bottom pools compute to .80; with 0, .35; pool `transform` is unchanged between the two |
| B2 | backdrop.spec | Calm is a stored, local choice | choosing Calm sets `html.bg-calm` and `afrows.bgCalm`; survives reload; pools at .55 with no running animation |
| B3 | backdrop.spec | static: a still picture | reduced motion: no running animations inside `.backdrop`; the Background control is absent |
| B4 | backdrop.spec | phones: no analyser, no reactive values | 360 by 640 after 2 s of playback: no `AudioContext`, `--bg-lo` unset, four pools present |

| P1 | playback.spec | warm next: the standby holds the next track after the safety buffer | 40 s fixture track playing: within 5 s `standbySrc` equals the src that Next then plays |
| P2 | playback.spec | warm next works in shuffle and chains on Next | shuffle on: `standbySrc` equals the active src after Next; then `standbySrc` changes to a third src, which the next Next plays |
| P3 | playback.spec | a warm Next is faster than a cold one | media host `delayMs: 800`: cold Next (Data Saver stubbed on) takes 800 ms or more to `playing`; warm Next takes under 400 ms |
| P4 | playback.spec | Data Saver turns warming off | `navigator.connection.saveData` stubbed true: `standbySrc` is empty after 5 s of playback |
| P5 | upnext.spec | a pick retargets the warm track | after picking a row, `standbySrc` becomes that row's src within 3 s; the old warm request is not held |
| P6 | playback.spec | no warming until the current track is safe | long fixture with `stallAfterBytes` so under 30 s is buffered ahead: `standbySrc` stays empty |
| P7 | background.spec | hidden tab: auto-advance from the warmed element | tab hidden before the end of a short track: the next track is playing, from the element that was the standby |

Existing tests that change, and why:
- Any test that asserts the exact list or count of media requests (`MediaLog.requests`) must allow one request for
  the next track after playback has started. "Nothing downloads before the first Play" stays true and stays asserted.
- `helpers.ts` `instrument({ blockTransitionEnd })` also swallows `animationend` and `animationcancel`: the spin is now
  a CSS animation, so the D13 guard must block the event that could tempt a regression. The two tests using it are unchanged.
- `wheel.spec` hidden-tab and static tests: comments only (3.2 s / 2.4 s spin, 2000 ms hold). Their timeouts still hold.
- `wheel.spec` "Spin lands …": unchanged and passing; during the hold the pill now reads "Spin again", and "Random"
  only after the return, which is what the test waits for.
- `wheel.spec` five presses: unchanged; all presses fall inside the 3.2 s spin, and the guard covers a late one.
- Criterion 27, criterion 31, `rtl.spec`, `wheel-draw.spec`, `keyboard.spec`: unchanged, must pass as written.
  Suite size goes from 130 to 154 or more (W tests run per language where the file already loops).

## 12. Performance and bundle budget; hard constraints

| Line | Budget | This spec |
|---|---|---|
| Animated properties | transform and opacity (and the individual transform properties) | only those; no animated blur, shadow, filter, gradient or layout |
| New rAF loops | 0 | 0: the wheel is CSS; the background rides the existing analyser loop (3 more writes) |
| Animating layers in the hero | 3 | 3 at most in every phase (section 7) |
| `backdrop-filter` | `full` only, 2 static surfaces | none added |
| Dependencies | 0 new | 0 |
| JS growth | under 8 kB gzip (brief); target 3 kB | wheel about +1.5 kB, background about +0.6 kB, rest about +0.4 kB (estimates; report the measured numbers) |
| CSS growth | target 2.5 kB gzip | about +2 kB net after the pie rules leave |
| Platter texture | no long task at open | 2S square: about 8 MB at 360 (dpr 2.6), 18 MB at 390 (dpr 3), 2.3 MB at 1440 (calc); freed when the wheel closes |
| Warm next | at most one extra track in flight; nothing before first Play | one standby element (already allocated); about +0.8 kB JS gzip; no timer except one debounce |
| Background per frame (`full`) | under 4 ms main thread | 3 `setProperty` calls, 4 half-size layers, no paint, no layout |

Kill rules, in order: (1) `lite` drops the two-shot camera (D-1); (2) `lite` spins 1 turn (D-4); (3) `lite` takes
`R = 0.85 S`; (4) the full pie (option A) with I-6. Each is a decision for the director's review, not the implementer.

Hard constraints, restated. They are not tradeable:
- **Background playback never depends on rAF, animation or transition events, IntersectionObserver or visibility.** The
  landing is `setTimeout(delay + spin + 50 ms)` created in the Spin press; its handler is the only place a spin becomes a
  result; it is idempotent. Visibility may only shorten the visual hold. Phones keep a plain `<audio>`: no AudioContext. Warm next runs from
  audio-element events and one timer only; a refused element swap falls back to the cold path in the same call.
- **The draw maths are unchanged.** `lib/wheel.ts` is not edited. One unbiased draw over every eligible track before any
  animation; identical odds on every tier; no label changes during a spin; a respin always draws again.
- **No new dependencies**, no canvas or WebGL, no third-party request, no analytics; new state is one `localStorage` key.
- Tiers `full` / `lite` / `static` and `prefers-reduced-motion` stay; `static` has no rotation and the result still plays.
- The wheel, stylus and rotation are never mirrored; the wheel is `role="img"` with its name; Space / Enter spin; Esc
  closes; the result is announced once; all copy is in `i18n/en.ts` and `fa.ts`; the tab title stays English.

## 13. Out of scope and later

Directional track change, needle-drop sheen, Up next promoted-row fade, seek-thumb growth (D-19). A shared `wheelLabel()`
title shortener (not needed at two lines). A vote count, accounts, lyrics, sound effects. Any change to scope rules,
suggestion logic or the genre pages. Owner decisions pending: none, but D-21 has a release gate (locked-phone check on Android and iOS). The owner should see the two-shot spin on a phone
before release, because D-1 is the one call in this spec that is taste as much as evidence.
