# PROPOSAL: motion-visual-designer: the wheel, player motion, and the reactive background (v0.140, round 1)

Mock (static HTML, not app code): `docs/design/radio-v0140-wheel/mock/dial.html`, screenshots
`mock/dial-360-en.png`, `mock/dial-360-fa-result.png`, `mock/dial-800-result.png`. The mock shows geometry, materials and
legibility only; nothing in it moves. Query string: `?w=360&lang=fa&state=result&rot=-75`.

## 1. Position

Stop drawing a pie. **Lean in to the record instead.** Pressing Random pushes the camera into the record until it is a
platter twice the size of the stage, of which the listener sees only the right-hand arc through a rounded dark window.
The stylus sits at 3 o'clock, where it already is. I call it **the Dial**: it is still a wheel (one disc, one rotation,
same `drawWheel` / `finalAngle` maths, same pointer side), but because only the arc from about -45deg to +45deg is ever
on screen, **every visible title is within 45deg of horizontal, upright, two lines, 15 to 16px**. The upside-down half
of the wheel still exists; it is simply outside the window. The winner rests dead horizontal beside the stylus.

Why:
1. **Legibility is solved by geometry, not by type tricks.** Today's label slot is 31% of a 400px wheel: one line of about
   14 characters at 13px, half of them inverted. The Dial's slot is 49% of the radius (160px at 360, 196px at 1440), two
   lines: about 34 to 44 Latin characters, and Persian at line-height 1.5 fits (chord at the inner end is 49px at 360).
   See `mock/dial-360-fa-result.png` with the real "[ MusicViral.ir ]" title.
2. **It belongs with the record by construction.** Same vinyl, same 3px grooves, same key-light angle, same spindle. Open
   and close are one camera move (push in, pull back), which is the continuity move the hero has been missing.
3. **Calm at speed.** A record's texture is concentric, so rotation moves only labels and cover medallions. There are no
   alternating pie fills to strobe at 900 deg/s, which is what makes the current wheel look cheap mid-spin.
4. **Brand as light, not paint.** Pink to violet arrives as a static rim light and on the stylus cap. Amber stays the
   state colour (the winner is "now playing", so amber is correct there). Play keeps the gradient fill to itself.
5. **`lite` gets the whole idea.** No blur, no glass, no analyser anywhere in it. The "dark glass" look is a hairline, a
   top highlight and two edge fades: free on every tier.

## 2. Alternatives considered

| Option | Legibility en / fa | Belongs with the record | Cost | Verdict |
|---|---|---|---|---|
| A. Polished full pie (8 sectors, 2-line labels, new materials) | Medium: two lines fit at 8 sectors, but the left half is still inverted and Persian reads bottom-to-top there | Medium | Lowest | **Fallback** if the director wants a full circle. Same materials, stylus, choreography as below. |
| B. Record-groove wheel (titles set along concentric arcs) | Poor: curved Persian breaks joining rhythm; long titles wrap the disc | High | Medium | Rejected |
| C. Vertical reel / slot | Best: all horizontal | Low: reads as a casino slot and as a copy of the Up next list under it | A 30 to 60 row strip is a tall layer (up to 36 MB at dpr 3), or a JS loop | Rejected |
| D. Card carousel | Good | Low | One layer per card: breaks the 3-layer budget | Rejected |
| **E. The Dial (cropped big platter)** | **Near-best: the reel's legibility with the wheel's physics** | **Highest** | One rotating layer, 2S square | **Recommended** |

The Dial is option C bent around the record: you get the reel's reading comfort without losing the object.

## 3. Geometry (S = `--wheel`, unchanged; R = S; everything physical, `dir="ltr"`, never mirrored)

```
 stage S x S, radius 28px, overflow: clip            platter: diameter 2S, centre at (-0.04 S, 0.5 S)
 +--------------------------------------+
 |\  fade-top 24%                       |            hub        r < 0.17 R   (half visible at the left edge)
 |  \   label +30deg                    |            dividers   0.18 R .. 0.945 R, 1px, at sector boundaries
 |)   LABEL 0deg (2 lines)   (o) <|[#]  |            label      0.27 R .. 0.76 R, on the spoke, 2 lines
 |  /   label -30deg                    |            medallion  centre 0.83 R, diameter 0.12 R (cover art)
 |/  fade-bottom 24%                    |            rim        0.945 R .. 1.0 R, pegs (6px) at boundaries
 +--------------------------------------+            stylus     tip at 0.955 R, cap outside the rim, 3 o'clock
```

- Sectors: **12 at every size** (s = 30deg). Three whole labels are visible (0, +30, -30), two more sink into the fades.
  With 3 to 11 shown ids the same rules hold (wider sectors, one or two labels on screen). `DENSE_FROM_PX` and the probe go.
- Label: `width: 0.49R; -webkit-line-clamp: 2; text-wrap: balance; dir="auto"` inside `<bdi>`; ellipsis at the end of
  line 2; break opportunities at spaces and hyphens only (never mid-word; a single unbroken token longer than a line is
  cut with the ellipsis). Full title stays in the sr-only list.
- Visible-angle check: at the rim the window cuts at asin(0.5) = 30deg; at the label's mid radius (0.5R) it cuts at 90deg.
  So neighbours are fully readable and the second neighbours fade out. Nothing readable is ever inverted.
- Stage box, plate, button slot and fold rule are unchanged, so the page layout does not move.

## 4. Layers, materials, light (back to front)

| # | Layer | Moves? | Construction |
|---|---|---|---|
| 1 | `.wheel-stage` window | no | `background: var(--dial-well)`; `box-shadow: inset 0 0 0 1px var(--hair), inset 0 1px 0 var(--glass-highlight)`; radius 28px; `overflow: clip` |
| 2 | `.wheel-cam` | open / close only | wrapper that carries the camera move (transform + opacity) |
| 3 | `.wheel` platter (`role="img"`) | **the one rotating layer** | vinyl: `radial-gradient(closest-side, var(--dial-vinyl-hi) 0, var(--dial-vinyl) 60%, var(--dial-vinyl-lo) 94%)` + grooves `repeating-radial-gradient(circle, transparent 0, rgb(255 255 255 / .045) 1.5px, transparent 3px)` (the disc's own pitch) + rim ring 94.5 to 100% in `--dial-rim` |
| 3a | per sector `.wheel-seg` (rotated once, static inside the platter) | with platter | 1px divider `linear-gradient(90deg, transparent, var(--hair) 30%)`; peg 6px `--foreground` 75%; label; medallion = `TrackArt` 0.12R round, `box-shadow: 0 0 0 1px rgb(0 0 0 / .5), 0 0 0 3px rgb(255 255 255 / .06)`, 12% spindle dot |
| 3b | `.wheel-hub` | with platter | `--card` with machined rings (`repeating-radial-gradient` 5px pitch, white 5%), spindle as on the disc, 2px ring of `--brand-gradient` (conic). Pointer-only Spin target, as today |
| 4 | `.wheel-sheen` | no | one soft wedge, white 7%, at the disc's key-light angle (top-left source): the light stays put while the platter turns |
| 5 | `.wheel-rimlight` | no | `conic-gradient(from 50deg, transparent, var(--primary) 25deg, var(--secondary) 65deg, transparent 95deg)` masked to the outer 1.4% of R, opacity .85: the brand as an edge light on the upper-right rim |
| 6 | `.wheel-spot` + `.wheel-win` | opacity at landing | spot: `conic-gradient` that is `rgb(0 0 0 / .62)` everywhere except the winner's 30deg, rotated by `-jitter * s` (set once); win: today's amber sector outline, 2px, fill amber 8% |
| 7 | fades | no | top and bottom 24%: `linear-gradient(var(--dial-well), transparent)`. Overlays, **not** `mask-image` (no mask over an animating layer) |
| 8 | `.wheel-ping`, `.wheel-fly` | landing / hand-back | ping: 56px ring at the stylus tip; fly: a second `TrackArt` of the winner sitting exactly on its medallion |
| 9 | `.wheel-pointer` stylus | lift / drop | tip: 22 x 16px triangle, `--foreground` (amber in the result); cap: 26px circle, `--brand-gradient`, `inset 0 1px 0 rgb(255 255 255 / .35)`, hard offset shadow `0 3px 0 rgb(0 0 0 / .35)` (no blur) |

No `backdrop-filter`, no `filter`, no blur anywhere in the wheel on any tier.

### Tokens (new; all on `:root` and repeated on `.amb` like the existing `--wheel-*`)

| Token | Value | Use |
|---|---|---|
| `--dial-well` | `oklch(0.10 0.02 var(--amb-h))` | window ground, edge fades |
| `--dial-vinyl-hi` / `--dial-vinyl` / `--dial-vinyl-lo` | `oklch(0.19 0.035 h)` / `oklch(0.15 0.025 h)` / `oklch(0.12 0.02 h)` | platter body |
| `--dial-rim` | `oklch(0.26 0.03 var(--amb-h))` | rim ring |
| `--dial-label` | `0.9375rem` (S < 380px), `1rem` (S >= 380px) | sector label size, weight 600 |
| `--ease-spin` | `cubic-bezier(0.14, 0, 0.1, 1)` | the spin: accelerates from rest, long friction tail |
| `--ease-pop` | `cubic-bezier(0.34, 1.4, 0.64, 1)` | icon-sized overshoot only (stylus drop, medallion pop) |
| `--wheel-dur` | `2800ms` lite, `4000ms` full (was 2600 / 3800) | spin including the wind-back |
| `--cam-dur` | `240ms` lite, `360ms` full | open and hand-back |

Reused: `--hair`, `--glass-highlight`, `--card`, `--foreground`, `--accent`, `--brand-gradient`, `--amb-h`, `--dur-1/2`,
`--ease-out`, `--ease-in`, `--hold`. Removed: `--wheel-a/b/c` (no pie fills), the hue rim.

Typography: label line-height 1.3 (en), 1.5 (fa); no letter-spacing, no caps. Plate line 1 stays `--text-hero` 700.
Numerals follow the language (already true in the plate).

Contrast: label `--foreground` (L 0.97) on vinyl L 0.15 to 0.19 is above 13:1 in both scripts. Plate text is unchanged.
Stylus tip against rim L 0.26 is above 9:1 (non-text needs 3:1). Labels under the spot or the fades are decorative
duplicates of the sr-only list; the winner is never under either.

## 5. Choreography

`T0` = the Spin press. `L` = the landing timer firing (`--wheel-dur` + 50ms), unchanged in nature: a `setTimeout` set in
the press handler. **Every item below is visual only; none of it is awaited by anything.**

| # | Element | Purpose | Property | full | lite | static |
|---|---|---|---|---|---|---|
| 1 | Open: disc pushes in | continuity | transform, opacity | 360ms: `translateX(-54%) scale(2.4)`, opacity to 0 in the first 200ms, `--ease-in` | 240ms: `scale(1.12)` + fade 140ms | instant swap |
| 2 | Open: Dial arrives | continuity | transform, opacity on `.wheel-cam` | 360ms `--ease-out` from `translateX(54%) scale(0.42)` (origin = platter centre): it starts exactly where the disc was | 240ms from `scale(0.9)`, origin at the stylus, + fade | fade 140ms |
| 3 | Idle | none | none | still (no idle loop: nothing moves without a job) | still | still |
| 4 | Stylus lift at press | feedback | rotate about the cap | 140ms `--ease-out` to -14deg, on **pointer-down** | same | none |
| 5 | Spin | state | rotate on `.wheel` | one keyframe animation, 4000ms, 3 turns | 2800ms, 2 turns | existing 280ms swap (fade, set angle, fade) |
| 6 | Stylus drop at `L` | state (music started) | rotate | 180ms `--ease-pop` | same | none; tip turns amber |
| 7 | Spotlight + outline at `L` | state | opacity | 280ms `--ease-out` (outline 140ms) | same | instant |
| 8 | Ping at `L + 180ms` | feedback | scale 0.6 to 2.2, opacity .6 to 0 | 560ms `--ease-out` | same | none |
| 9 | Medallion pop at `L + 180ms` | feedback | scale 1 to 1.18 to 1 on `.wheel-fly` | 220ms `--ease-pop` | none (appears) | none |
| 10 | Plate: winner title | state | existing `np-text-in` (8px rise + fade) | 280ms | 280ms | instant |
| 11 | Hold | none | none | `--hold` 1400ms | 1400ms | 1600ms |
| 12 | Hand-back: cover flies to the label | continuity | transform on `.wheel-fly`: `translateX(-0.29S) scale(2.8)` | 360ms `--ease-out`, fades out over its last 100ms | none | none |
| 13 | Hand-back: Dial pulls back | continuity | reverse of 2, `--ease-in` | 240ms | fade 140ms | instant |
| 14 | Hand-back: disc returns | continuity | existing `disc-return`, delayed 80ms | 280ms, then the normal 700ms spin-up | fade 240ms + `scale(0.94)` to 1, then spin-up | instant; ring shows playing |
| 15 | Close or Esc mid-spin | feedback | opacity | 140ms fade, no celebration | same | instant |

The spin, exactly (replaces the single transition; the angles are the same numbers `finalAngle` returns today):

```css
@keyframes wheel-spin {
  0%   { transform: rotate(var(--from)); animation-timing-function: cubic-bezier(0.3, 0, 0.5, 1); }
  6%   { transform: rotate(calc(var(--from) - 5deg)); animation-timing-function: var(--ease-spin); } /* wind-back */
  100% { transform: rotate(var(--to)); }
}
.wheel.is-spinning { animation: wheel-spin var(--wheel-dur) both; will-change: transform; }
```

`--from` / `--to` are set inline at the press; at `L` the class goes and the inline transform is the normalised rest angle
(as now). Shape of `--ease-spin`: rest to peak speed in the first 10% (anticipation, then acceleration), half the distance
by 22% of the time, 94% by 65%, and the last 35% of the time (1.3 s on full) covers the final 6% (about two and a half
sectors crawling past the stylus). Peak is about 880 deg/s on full: under 15deg per frame, below the 30deg sector pitch.

Ticks: **no animated flapper.** A CSS chatter cannot track a decelerating wheel and a fake one looks cheap; per-peg JS
needs a frame loop. The pegs passing the fixed stylus are the tick, for free. The stylus has three honest positions
instead: resting (ready), lifted (spinning), dropped (playing). That is the tonearm carrying state.

Layer count: open = 2 (3 with the window fade); spin = 1; landing = at most 3 at once (items 7, 8, 9 are staggered after
6); hand-back = 3 (fly, cam, disc). The disc never spins while covered (already true). `will-change` only for the
duration of each move, set by the same classes.

Low power: unchanged rules stay (`html.wheel-open` pauses the backdrop drift and the buffering arc; `html.is-hidden`
pauses everything visual). If the tab is hidden at `L`, items 6 to 9 are skipped by CSS (`html.is-hidden` disables them);
the result state is simply there on return.

## 6. Tier table

| | `full` | `lite` | `static` |
|---|---|---|---|
| Dial | camera match-cut, 3-turn spin, ping, pop, cover flies to the label | reduced zoom, 2-turn spin, ping, cross-fade back | no rotation, no zoom: fade, result, spotlight and amber tip appear at once |
| Surfaces | no glass in the wheel | same | same |
| State without motion | spotlight, amber outline, amber tip, plate title + equaliser | same | same (all of them are static-safe) |
| Stops while the wheel is open | disc spin, backdrop drift, buffering arc | same, plus the reactive background holds its last value | n/a |

## 7. Player-wide motion, ranked by value over cost

| Rank | Change | Purpose | How (compositor-only) | Cost |
|---|---|---|---|---|
| 1 | **Press is heard on pointer-down** for Play, Next, Prev, Random: `scale(var(--press-scale))` at `:active`, release with `--ease-out` 140ms; the Play glyph swap uses the existing `icon-swap` | feedback | CSS only | ~10 lines |
| 2 | **Track change has a direction.** Title block: old line exits 140ms `--ease-in` by 12px toward the side "previous" lives on, new line enters 280ms `--ease-out` from the other side (`* var(--rtl-sign)`); auto-advance uses the vertical `np-text-in`. Label cross-fade stays | continuity | 2 keyed layers, transform + opacity | ~0.3 kB JS |
| 3 | **Buffering never lies.** On the 400ms stall the record spins down (it does) and the amber ring breathes: `opacity .35 to .7`, 1200ms alternate. One layer; paused when hidden. Static: ring at .5 plus the existing text | state | CSS | ~6 lines |
| 4 | **Needle-drop on first play.** The first spin-up after a cold open runs with the `.disc-sheen` fading from 0 to 1 over `--dur-3`: the light comes on with the music | life | opacity on a static layer | ~4 lines |
| 5 | **Like** keeps `like-pop`; add a 400ms amber ring ping (same keyframes as the wheel ping, shared) | feedback | shared keyframes | 0 |
| 6 | **Up next: promoted row.** When a queued pick starts, its row fades out 140ms and the list closes up with a 200ms opacity dip on the rows below (no FLIP, no measuring) | continuity | opacity only | ~0.2 kB |
| 7 | Seek thumb grows on hover / drag (`scale 1 to 1.3`, 140ms); the fill already moves by transform | feedback | CSS | ~4 lines |
| - | Rejected: progress ring around the disc (animates a gradient), tonearm on the hero disc (decoration there), entrance stagger on load (nothing decorative before play), beat-synced anything on `lite` (no analyser: it would be a lie) | | | |

One easing family for the whole view: `--ease-out` in, `--ease-in` out, `--ease-coast` for the disc, `--ease-spin` for the
Dial, `--ease-pop` for things 56px or smaller. Nothing else.

## 8. Music-reactive background ("light wall")

**Is it worth it: yes, as a `full`-tier feature with an honest non-reactive version below it.** The owner's reference (a
speaker with built-in lights) is light washing a dark wall, softly, in changing colours. That fits "depth from light"
and costs little if no pixel is ever repainted per frame.

How audio analysis works today (read in `lib/player.tsx`): an `AnalyserNode` (fftSize 128, smoothing 0.8) is created on
the first tap, **only on `full`**; both crossfade elements feed it; media is loaded with `crossOrigin = 'anonymous'`
(or same-origin), so the data is readable; one rAF loop writes `--lv0..--lv7` and `--level` to `<html>` while playing
and visible. Phones use a plain `<audio>` on purpose: routing through Web Audio would tie playback to an AudioContext
and risk the lock-screen rule. **That does not change. No analyser on `lite`, ever.**

Construction (replaces the two washes in `components/backdrop.tsx`; still `position: fixed`, `aria-hidden`):
- **Four light pools**, each a `radial-gradient` painted once at half size and shown at `scale(2)` (a quarter of the
  texture memory; the gradient is soft anyway). Anchored to the edges like wall-washers: top-left, top-right,
  bottom-left, bottom-right. The centre column, where the hero text sits, stays the darkest part of the page.
- **Colour comes from the track, within the system:** pool hues are `--amb-h`, `--amb-h + 40`, `--amb-h - 50` and the
  brand violet (290), all at fixed `oklch(0.42 0.14 h)`, peak alpha 0.5. Amber's hue band (60 to 100) is skipped
  (shifted to 110) so ambient light never impersonates state. Hues change per track by cross-fading a keyed set over
  `--dur-3` (the `hero-tint` pattern): one paint per track change, never per frame.
- **"Colours change with the music" without repainting:** each pool's *opacity* follows a band group, so the mix of
  colours on the wall follows the spectrum: bass (`lv0-1`) drives the two bottom pools, mids (`lv2-4`) top-left,
  highs (`lv5-7`) top-right. `opacity: calc(0.35 + var(--bg-lo) * 0.45)`, plus a `scale(calc(2 + var(--bg-lo) * 0.08))`
  swell on the bass pools only.
- **Three new smoothed values** `--bg-lo / --bg-mid / --bg-hi`, computed inside the existing analyser loop (zero new
  rAF loops) and written to the `.backdrop` element, not to `<html>`, so the style recalculation touches 5 elements.

Tiers:

| | `full` | `lite` | `static` |
|---|---|---|---|
| Colour | 4 pools from the track hue | same 4 pools, same hues | same, as one still picture |
| Movement | band-driven opacity + bass swell, existing 42 / 54 s drift, parallax | drift only, plus one slow opacity cross-breathe between the two top pools (16 s, alternate) **while playing**; it stops when paused, so it still says something true | none |
| Analysis | existing analyser | none | none |
| Track change | 800ms cross-fade | 800ms cross-fade | instant |

`lite` deliberately has no fake beat: an unsynchronised pulse would be decorative motion that lies about the audio.

Photosensitivity, guaranteed by construction rather than by taste:
- The smoothed values pass a one-pole low-pass with a 160ms attack and a 450ms release, then a slew limit of 0.9 per
  second. A full dark-to-bright-to-dark cycle therefore cannot complete in under about 1.1 s: **at most 1 full swing per
  second**, far under the 3 per second limit. No hard edges in time: there are no steps, only ramps.
- Amplitude cap: pools peak at L 0.42 with alpha 0.5 over `--background` (L 0.12). The largest possible change in
  relative luminance anywhere on the page is about 0.03, well below the 0.10 flash threshold. Saturated red is excluded:
  for hues 0 to 40 chroma drops to 0.09.
- `prefers-reduced-motion` (`static`): no reactive values are written at all; the loop already stops on `static`.
- An off switch is cheap (one class, `html.bg-calm`, stored in localStorage) if the owner wants a setting. Needs a copy
  key; I would ship without it and add it on request.

Playback independence: the feature only *reads* the analyser the engine already runs. The loop already stops when
paused or hidden; the pools' drift is paused by `html.is-hidden`. Nothing in the audio path waits on it; with the screen
locked or the tab hidden it does nothing and the music continues exactly as today.

Frame budget (`full`, per frame while playing): JS under 0.2 ms (3 extra smoothed values, 3 `setProperty` calls on one
element); style under 0.3 ms (5 elements); layout 0; paint 0; composite 4 half-resolution layers (opacity + transform).
Target: no frame over 4 ms of main-thread work attributable to the background, 60 fps held with the disc spinning.
Bytes: about 0.4 kB JS, 0.5 kB CSS gzip. While the wheel is open the pools hold their last values (the stage has one
moving layer).

Readability: the pools sit behind everything and never under body text at more than L 0.27 effective, which keeps
`--foreground` above 11:1 and `--muted-foreground` above 6:1 (AA) in both scripts. Lists stay on solid `--card`. The
wheel window is an opaque well, so the Dial is unaffected. The top bar's glass (full only) keeps sampling this layer;
that is one of the two permitted glass surfaces and it does not animate.

## 9. Performance budget (my estimate against each line)

| Line | Budget | This proposal |
|---|---|---|
| Animated properties | transform, opacity | only those. The winner dim is an opacity overlay, not a repaint of the platter |
| rAF loops added | 0 | 0 (spin is a CSS animation; background rides the existing loop) |
| Animating layers in the hero | 3 | open 2 to 3, spin 1, landing 3 (staggered), hand-back 3 |
| Blur / backdrop-filter | full only, 2 static surfaces | 0 added |
| Dependencies | 0 | 0 |
| JS growth | under 8 kB gzip | about 1.3 kB (segments, fly layer, class timing, background smoothing; the probe and the hue-rim code leave) |
| CSS growth | small | about 1.6 kB gzip net |
| Platter raster | no long task at open | about 60 nodes, rasterised once while still under the open fade |
| Platter texture | watch | 2S square: 656 css px on a 360 phone = about 12 MB at dpr 2.6, 15.5 MB at dpr 3; desktop 2.6 to 10 MB |

The last line is the real risk. Kill criterion: if a 2 to 3 GB Android drops frames in the spin, `lite` takes R = 0.85 S
(28% less texture, labels 0.9375rem unchanged) before anything else is cut. Option A (full pie) is the fallback after that.

## 10. UX changes I am asking for (each overturns or touches a v0.139 decision)

1. **12 sectors at every width; D11's 8 / 12 switch and the width probe go.** Reason: label size no longer depends on
   the sector count. `drawWheel(entries, 12, src)` is called as today; the lib is untouched.
2. **Only 3 to 5 candidates are readable at once; the spin reveals the rest.** Reason: legibility. It is also more honest:
   the 12 are dressing, the draw is over all eligible tracks, and the plate already says "12 of 199".
3. **Spin 4000 / 2800ms with 3 / 2 turns** (was 3800 / 2600, 4 / 3). `SPIN_MS`, `TURNS` and `--wheel-dur` change
   together. The hidden-tab test waits 6500ms and still holds.
4. **Close takes `--cam-dur`** (360 / 240ms) instead of 140ms when it is the hand-back after a result; a cancel keeps 140ms.
5. **A tap anywhere on the platter spins** (pointer-only, exactly like the hub today, which is now half outside the
   window). Tap only: no drag, `touch-action: auto`, page scroll untouched.
6. For the interaction designer to decide: one `navigator.vibrate(12)` at landing on devices that have it. Never per tick.

Tests I expect to touch: criterion 27 still passes as written (the pointer is right of the wheel's centre, sizes equal in
fa and en). Any test asserting 8 names below 320px breaks by design (change 1). The wheel's box now extends past the
viewport's left edge but sits inside `overflow: clip`, so it adds no scrollable overflow; a test that reads the wheel's
own bounding box against the viewport would need the stage instead.

## 11. Sparse and scale

200 tracks / 145-track category: unchanged draw, 12 medallions with series hues give landmarks. 1-track category: scope
widens to All music as today. 3 to 7 shown ids: sectors of 51 to 120deg, one label on screen at a time, dividers and
pegs keep the wheel readable as a wheel. 58-minute mix: the label is the title only. 60-character Persian title: two
lines, ellipsis, full text in the list. During an ad: the stylus rests, the platter does not respond, the plate carries
the reason (unchanged).

## 12. Open questions

- Interaction: do you accept changes 2 and 5? Is the pointer-down stylus lift acceptable before the click is confirmed
  (it returns in 140ms if the press is cancelled)?
- Discovery: `TrackArt` at 40 to 48px round with a spindle dot: does the thumbnail typography survive, or do we need a
  `variant="medallion"` (hue + motif, no text)?
- Director: Dial (E) or the safe full pie (A)? Everything in sections 4 to 9 except the geometry applies to both.
- Owner (via director): a "calm background" switch, yes or no.
