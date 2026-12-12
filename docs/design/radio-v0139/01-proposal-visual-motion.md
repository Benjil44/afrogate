# PROPOSAL — Senior Visual + Motion Designer — visual language, disc, wheel, motion and budgets (v0.139, round 1)

Independent round-1 proposal. Scope: how it looks, how it moves, what it costs. Layout (D3), suggestion
logic, catalogue content and control semantics belong to the other two designers; where I depend on them
it is listed under Open questions. Source read: `styles.css`, `motion/tier.ts`, `motion/provider.tsx`,
`backdrop.tsx`, `art.tsx`, `equalizer.tsx`, `now-playing.tsx` (Cover), `seek-bar.tsx`, `lib/player.tsx`
(art palette, analyser loop, `--station`). Contrast figures below were computed (oklch to sRGB to WCAG
ratio, worst case over 12 hues), not estimated.

---

## Position

Build one physical object in a dark room and let everything else be quiet. The language is **"Night
studio"**: a near-black room (`--background`), one fixed key light from the top-left, and a single hero
object, the record, sitting directly on the backdrop with no card behind it. Depth comes from three cheap
things only: a static specular sheen, a 1px rim highlight, and one contact shadow. Glass is cut back to
two non-animating surfaces on `full`. Colour comes from the generated cover: every track gets a hue from a
10-step wheel (amber band excluded), and that single hue number drives the label, the ambient tint and the
wheel's rim chip through tokens with fixed lightness and chroma, so text contrast is guaranteed by
construction. The record spins as one linear CSS rotation, with a real spin-up and spin-down made from a
second, nested `rotate` transition (no JS per frame). The wheel is a 12-segment circle, sampled from the
eligible tracks, with the pointer at 3 o'clock so the winning label lands horizontal and upright; it
spins as one transform transition on a cubic friction curve (3800 ms `full`, 2600 ms `lite`, no rotation
on `static`). Up next is a list of solid rows, not tiles. The seven category tiles are one art system:
one grid, one stroke weight, one light, seven hues, inline SVG.

`lite` is the design. `full` adds a level glow, parallax and two glass surfaces. `static` removes rotation
and keeps every state signal.

## Why

1. **The owner said the page "doesn't have a player".** The live screenshots confirm it: at 1440 the
   cover is a 288px square in a side column and the transport is a 80px strip; at 500 there is only a
   64px mini bar. A record that occupies the centre, catches light and visibly turns is an unmistakable
   player before a word is read.
2. **No track has a cover image, so the generated cover is the brand.** Today's system has 6 hues
   (`COVER_HUES` in `player.tsx`) and one motif, and at thumbnail size the hero word clips ("okht",
   "oom" in the live track list). With 145 tracks in one category that is the wall of sameness. The fix
   costs zero images: more hues, a motif axis, and a thumbnail rule.
3. **The listeners are on mid-range phones on throttled links.** Everything that moves is `transform` or
   `opacity` on a pre-rasterised layer. I add zero rAF loops and I am asking to remove one that already
   runs on phones (see Cost, finding F1).
4. **State must survive `static`.** Rotation is never the only "playing" signal; an amber rim, the
   equaliser and the Pause icon carry it without movement.
5. **Persian first.** The wheel's pointer position, the label truncation rule and the type scale were
   chosen for Vazirmatn and long mixed-script titles, then checked in Latin.

---

## Spec sketch

### 1. Visual language

**Light.** One key light at 315 degrees (top-left), physical, never mirrored in RTL. It appears as:
the sheen on the record, a 1px top highlight on cards (`inset 0 1px 0`), and the brighter backdrop wash
in the top-left. Recommendation: remove the RTL override on `.backdrop-blob-a` / `-b`
(`background-position-x`), so the room is lit the same way in both languages. Text direction mirrors;
light does not.

**Material.** Three elevations, no more:

| Level | Surface | full | lite / static |
|---|---|---|---|
| 0 | Page + living backdrop | drift + parallax | lite: drift; static: still |
| 1 | Hero stage | no surface at all: the record sits on the backdrop, tinted by `--amb-tint` | same |
| 2 | Cards (Up next rows, category tiles, lists) | solid `--card`, `--hair` border, top highlight | same |
| 3 | Floating (sticky mini transport if the hero scrolls away, overlay sheets) | glass (`--glass-bg-2`, blur 24px), max two | solid `--card` |

Today glass is applied to every `.panel` plus `.area-bar` (four blurred surfaces on `full`). In the new
shell that drops to two, and neither animates.

**Colour.** One number per track, `--amb-h` (a hue in degrees), written once per track change on the hero
element (not on `<html>`). Everything ambient derives from it:

| Token | Value | Use | Text allowed on it |
|---|---|---|---|
| `--amb-tint` | `oklch(0.30 0.07 var(--amb-h))` | hero wash behind the record (radial, fades to transparent) | yes: fg 11.8:1, muted 5.6:1, amber 8.2:1 |
| `--amb-glow` | `oklch(0.62 0.14 var(--amb-h))` | glow element behind the record | never |
| `--amb-edge` | `oklch(0.74 0.10 var(--amb-h))` | 1px rim light on the record, wheel rim chips | never |
| `--cover-l` / `--cover-c` | `0.52` / `0.13` | cover and label gradient base (was 0.57) | decorative text only |

Rules: text is only ever placed on surfaces with lightness 0.32 or below. The hue is computed in JS once
per track change (series or artist hash, or a manifest hex converted to an oklch hue: about 15 lines, no
dependency, no relative-colour syntax needed). Hues inside 55 to 105 degrees are snapped to the nearer
edge, so ambient colour never reads as amber. Amber (`--accent`) stays state only: playing, liked,
picked, the winning wheel segment.

A measured problem in the current art: white on the cover base `oklch(0.57 0.13 h)` is 3.66:1 in the worst
hue, and the 82% white series line is 3.46:1. Dropping the base to 0.52 gives 4.45:1 / 4.17:1, and the
gradient's dark end is higher. Cover text is decorative and `aria-hidden`, so this is polish, not a
blocker, but it is free.

**Typography (designed in Persian, then Latin).** Weight and size carry hierarchy; there are two text
colours (`--foreground`, `--muted-foreground`) plus amber for state.

| Token | Size | Weight | Line height fa / en | Use |
|---|---|---|---|---|
| `--text-hero` | `clamp(1.25rem, 5.2vw, 1.75rem)` | 800 | 1.5 / 1.25 | track title under the record, 2-line clamp, `text-wrap: balance` |
| `--text-sub` | 0.9375rem | 500 | 1.7 / 1.5 | artist, station |
| `--text-section` | 1.125rem | 800 | 1.5 / 1.3 | "Up next", "Categories" |
| `--text-row` | 0.9375rem | 600 | 1.6 / 1.4 | row titles |
| `--text-meta` | 0.8125rem | 500 | 1.6 / 1.4 | durations, counts; the minimum size for Persian words |
| `--text-micro` | 0.75rem | 700 | 1.2 | numerals and Latin badges only, never Persian words |

No letter-spacing and no uppercase in `fa` (the existing `.art-series` applies `uppercase` and
`letter-spacing: 0.04em` to everything: scope both to `html[dir="ltr"]`). Times use `tabular-nums`;
numerals follow the language as they do today. Every title slot wraps its text in `<bdi>` and exposes the
full string to assistive tech.

**Chrome.** Controls are `--foreground` icons on nothing, 44px minimum, with `--surface-hover` on hover
and `scale(0.94)` on pointer-down (140 ms). The brand gradient appears on exactly two things: Play and
the wheel's Spin button (Spin is the "play" of the wheel view, and the two are never visible together).
Category tiles, cards, badges and the logo mark do not use it.

### 2. Generated cover system v2 (art.tsx)

Three deterministic axes from one hash, all CSS, zero images:

- **Hue (10 slots):** 20, 128, 160, 188, 216, 244, 272, 298, 326, 352. Key: the series key for numbered
  series (unchanged meaning: one series, one hue), otherwise the artist, otherwise the title. Proposal:
  a category's manifest colour no longer overrides the track cover (it would paint 145 covers one
  colour); it colours the category tile and the station chip.
- **Motif (6):** ring (today's), diagonal bars, half-sun arc, dot grid, offset quarter circles, wave
  band. Each is one or two CSS gradients on `.art-motif`, white at 5 to 9% alpha, positioned by seed.
- **Tone (2):** gradient runs to near-black (today's recipe) or to the neighbouring hue (+36 degrees) at
  lightness 0.34.

That is 120 combinations for 200 tracks, so neighbours in a long list rarely match.

**Size rules.**

| Box | Shows |
|---|---|
| 112px and above | series or title line (2-line clamp), hero (number or first word), artist line |
| below 112px | the episode number if there is one; otherwise the motif only, enlarged, no words |

The second rule removes the clipped "okht" thumbnails: a 48px box cannot carry a word, and the title is
printed beside it.

**Label variant** (new `variant="label"`, used only on the record): a circle with a spindle hole in the
centre, so nothing may sit in the middle 16%. Hero in the upper half at 22cqmin, title (2 lines, 6.5cqmin)
in the lower half, motif behind. It is identity, not information: nobody reads rotating text, and the
real title is typeset below the record.

### 3. The disc

**Stage.** A square, `--stage`: phone `min(86vw, 44dvh, 340px)` (309px at 360 wide), desktop
`min(420px, 52dvh)`. The record is 86% of the stage; the wheel uses 100%. Same centre for both.

**Construction (back to front, 7 elements, 1 animated at rest):**

```
.disc-stage                 square, position: relative
  .disc-shadow   static     contact shadow: a radial-gradient ellipse under the record. No box-shadow blur.
  .disc-glow     static     full only. radial-gradient of --amb-glow; opacity: calc(.35 + var(--level) * .4)
  .disc-body     static     the vinyl: #0c0a10 + repeating-radial-gradient grooves (3px pitch, soft stops,
                            white 0 to 5% alpha) + 1px --amb-edge rim. Radially symmetric, so it never
                            needs to rotate: zero resampling shimmer, crisp at any DPR.
  .disc-coast    transition rotate: 0deg playing / 70deg at rest (spin-up and spin-down, see below)
    .disc-spin   animation  rotate 360deg, 1800ms linear infinite (33 1/3 rpm). Transparent except:
      .disc-gaps            two track-gap rings, 1.2% off-centre: the wobble is what reads as rotation
                            out at the rim
      .disc-label           46% of the record: TrackArt variant="label", circular
      .disc-spindle         7% ring + hole
  .disc-sheen    static     two opposed conic-gradient wedges, white 0 to 10% alpha, fixed at the key-light
                            angle. No blend mode. The light stays put while the record turns.
  .disc-ring     static     2px state ring just outside the record (see states)
```

No tonearm: it would carry no state the ring does not already carry.

**Spin, spin-up and spin-down without JS.** `animation-play-state: paused` freezes instantly, which reads
as a bug. The fix is a second rotation on the parent whose velocity cancels or continues the spin:

```css
.disc-spin  { animation: disc-spin 1800ms linear infinite; animation-play-state: paused; }
.is-spinning .disc-spin  { animation-play-state: running; }
.disc-coast { rotate: 70deg; transition: rotate 700ms cubic-bezier(0.33, 0.67, 0.67, 1); }
.is-spinning .disc-coast { rotate: 0deg; }
```

The spin runs at 200 deg/s. The curve is an exact quadratic ease-out (constant friction), whose initial
slope is 2, so a 70 degree move over 700 ms starts at exactly 200 deg/s. On pause the inner animation
stops and the parent carries on from 200 deg/s down to 0 (a 70 degree coast). On play the inner starts
at +200 deg/s while the parent starts at -200 deg/s and eases to 0, so the record accelerates from rest.
Because it is a transition, a second tap mid-coast reverses from the current angle with no jump.
`will-change: transform` on `.disc-coast` only for those 700 ms.

`is-spinning` is true only when audio is really advancing: `playing && !loading && !ad && issue == null`,
and the wheel is closed, the stage is on screen, and the tab is visible.

**States (the ring and the label carry state; rotation only adds life):**

| State | Rotation (full / lite) | Ring | Label | Other signal | static tier |
|---|---|---|---|---|---|
| Idle, never started | at rest | `--hair` | normal | Play (gradient) | same |
| Playing | spinning | amber, opacity 0.9 | normal | equaliser by the title, Pause icon | no rotation; amber ring + equaliser at fixed height + Pause icon |
| Paused | coasts 700 ms to rest | `--hair` | dimmed 12% (existing `cover-dim`) | Play icon | same, no coast |
| Buffering / stalled | coasts to rest | amber, opacity pulse 0.35 to 0.9, 1200 ms | normal | spinner in Play (existing) | ring at fixed 0.5 opacity + spinner + "Buffering" text |
| Track failed / skipping | at rest | `--destructive` at 0.7 | dimmed | existing notice text | same |
| Advertisement | at rest | `--hair` | neutral ad label (plum `NEUTRAL_ART`, megaphone-free: the word only) | "Advertisement" chip, equaliser still moves | same |
| Wheel open | paused, hidden | n/a | n/a | equaliser by the title keeps the "playing" signal | same |

The paused record no longer shrinks (`.cover-shell.is-paused` scale 0.96 is retired for the disc): the
coast-down and the ring already say "paused", and a scale on top is a second signal for one fact.

**Track change.** The record keeps spinning. Inside the rotating layer the old label fades out (200 ms,
ease-in) and the new one fades in (280 ms, `--ease-out`): the existing two-cover pattern in `Cover`.
The ambient tint cross-fades over 800 ms (two stacked tint layers keyed by track, opacity only). The
title block uses the existing `np-text-in`. Peak is three animating layers for 280 ms. `lite`: identical.
`static`: instant swap.

### 4. The wheel

**Segments: 12, always sectors of equal size.** The wheel shows a uniform random sample of 12 of the
eligible tracks, and the spin picks uniformly among those 12. What you see is exactly what can win, and
every eligible track still has the same overall chance (uniform sample, then uniform pick). A header line
above the wheel says so in words ("12 of 187, picked at random"; copy and exact rule are the other
designers' call). 200 hairline slices are not a wheel, and 24 segments leave 26px of arc per label at
mid-radius on a phone, which is below one line of Persian text.

Fewer eligible tracks: n = 2 to 11 gives n equal sectors, and label size steps up to 15px at n of 6 or
fewer. n = 1: no wheel is drawn (see Sparse + scale).

**Construction (one layer, rasterised once, then only rotated):**

```
.wheel-stage                 same square and centre as the disc stage
  .wheel-shadow    static    same contact shadow as the disc
  .wheel           transform the only moving element
    background 1             conic-gradient, 12 hard-stop sectors alternating --wheel-a / --wheel-b
    background 2 (rim, 7%)   conic-gradient of each track's own cover hue at L 0.57 C 0.13: the rim chip
                             is the track's colour, so the winner's chip matches its label and the
                             ambient tint that follows
    .wheel-label x12         rotate(i * 30deg) translateX(30% of radius); width 62% of radius;
                             13px / 600; nowrap; ellipsis; <bdi>
    .wheel-hub               18% disc, --card, 1px --hair: echoes the record's label
  .wheel-pointer   static    at 3 o'clock (physical right, both languages): a 14px --foreground notch
  .wheel-win       static    amber outline of the sector under the pointer; opacity 0 until landing
.wheel-plate                 below the wheel: fixed 2-line slot, 16px / 700. Before the spin: the prompt.
                             After landing: the winner's full title + artist + duration, upright text.
```

**Legibility.** At 309px (360px phone) a label has 96px of length and 50px of arc at mid-radius: one line
of 13px text, about 12 Persian or 14 Latin graphemes. Rules:
- The label is the cleaned title (bracketed and parenthesised source tails such as `[ MusicViral.ir ]`
  and `(nicmusic)` removed; the cleaning rule belongs to the discovery designer), cut at a grapheme
  boundary with an ellipsis. Never mid-ligature, never by CSS overflow alone in `fa`.
- **The pointer is at 3 o'clock**, not at the top. A radial label is horizontal and upright exactly
  there, so the winner is readable on the wheel itself. At 12 o'clock it would sit at 90 degrees, the
  worst angle for Persian.
- The wheel is never the only place the name appears: the plate prints the full title in normal text,
  and the same string goes to the live region once.
- Contrast: `--foreground` on `--wheel-a` 16.4:1, on `--wheel-b` 14.4:1.
- No flashing: the two sector tones differ by under 1% relative luminance and all rim chips share one
  lightness, so 38 sectors per second at peak speed produces no luminance flicker.

**Spin.**

- Final angle = current + turns x 360 + the offset that brings the winner's sector centre to the pointer
  + a cosmetic jitter of up to 10 degrees either way (always at least 5 degrees clear of a sector edge,
  so the result is never visually ambiguous). The winner is drawn first; the jitter comes from the same
  draw. Always clockwise, in both languages.
- One declaration: `transition: transform var(--wheel-dur) var(--ease-friction)`.
- `--ease-friction: cubic-bezier(0.22, 0.61, 0.36, 1)` (cubic ease-out). Chosen over the existing
  `--ease-out` on purpose: that curve is exponential, covers 99% of the distance in the first 70% of the
  time, and would leave the wheel looking stopped for a full second before the result. The cubic keeps
  the last sector visibly creeping.

| | full | lite | static |
|---|---|---|---|
| Turns | 4 | 3 | 0 |
| Duration | 3800 ms | 2600 ms | 280 ms cross-fade |
| Peak speed | 3.2 rev/s | 3.5 rev/s | n/a |
| Last sector takes | about 1050 ms | about 790 ms | n/a |
| Response to press | starts within one frame at peak speed; Spin button `scale(0.94)` 140 ms | same | Spin button press only |

- **Landing.** No bounce, no overshoot. On `transitionend`: `.wheel-win` fades in (140 ms), the plate
  text fades in (280 ms), the ambient tint starts moving to the winner's hue (800 ms), the result is
  announced once. Hold 900 ms so the name can be read, then return to the disc. I recommend the audio
  starts at landing, so the hold is not dead air.
- **No pointer tick.** A CSS tick cannot stay in step with a decelerating wheel without per-frame JS,
  and an out-of-step tick is a lie. The pointer is static on all tiers.
- After `transitionend`: drop `will-change`, and normalise the angle modulo 360 with the transition off.
- **static:** the wheel never rotates. Press Spin: the wheel fades to 0 (140 ms), is set to the final
  angle with no transition, fades back (140 ms) with `.wheel-win` and the plate already showing. Hold
  1200 ms, then swap to the disc. This needs the two 140 ms opacity fades the brief asks for ("a short
  fade and the result"), an explicit exception to the current blanket `transition: none` on `static`.

**Disc to wheel and back (continuity: same centre, same hue).**

| Move | full | lite | static |
|---|---|---|---|
| Disc to wheel | disc `scale(1 to 0.84)` + fade out, 200 ms ease-in; wheel `scale(0.84 to 1)` + fade in, 320 ms `--ease-out`, 80 ms delay. The disc spin is paused first. | cross-fade 200 ms, no scale | swap |
| Wheel to disc | wheel `scale(1 to 0.86)` + fade out, 200 ms ease-in; disc with the winner's label `scale(0.9 to 1)` + fade in, 320 ms; then the normal 700 ms spin-up | cross-fade 200 ms, then spin-up | swap; amber ring on |

The winner's rim chip, its label and the new ambient tint are the same hue: colour carries the
continuity, so the move itself can stay small.

### 5. Up next rows

Rows, not tiles: a messy 60-character title needs width, and a 168px tile gives it 16 characters.

- Row: min-height 64px, radius `--radius-card` (16px), solid `--card`, 1px `--hair`, top highlight. Gap 8px.
- Leading: 48px cover thumb, radius 10px (thumbnail rule above: number or motif, no words).
- Text: title `--text-row`, one line, ellipsis, `<bdi>`; below it artist and duration in `--text-meta`,
  muted. Long mixes show their duration in the same slot, no special badge.
- Trailing, in order: a **reserved meta slot** (`min-inline-size: 2.5rem`, empty today, where a vote
  count can appear later with no layout change), then the 44px pick control.
- Pick control: rest is a 44px ring with a plus icon; picked is a solid amber disc showing the queue
  position (1 to 4, language numerals) in `--background` text (12.4:1), so the state is a number and a
  shape, not colour alone. Picked rows also get `--surface-active` and a 3px amber bar on the
  inline-start edge.
- Pressed: `scale(0.98)` on the row, 140 ms. Pick: the badge uses the existing `like-pop` (icon-sized, so
  the overshoot is allowed). Suggestions refresh by fading row content (140 ms out, 280 ms in). Rows
  never animate position or height.
- Advertisement: rows at `--opacity-disabled`, pick controls inert, one "Advertisement" chip in the
  section header. No layout change.
- Queue full (4 picks): unpicked rows keep their text at full contrast; only the plus ring dims.

### 6. Category tiles: one art system

Seven tiles, one recipe. Tile ratio 4:3 on phone (2 columns), 1:1 from 1024px. Radius 16px.

- **Ground:** `oklch(0.50 0.13 H)` running at 135 degrees to the same hue mixed 45% toward `#0b0910`
  (the existing `stationArt` recipe at a lower lightness). White text is 4.8:1 on the lightest corner.
- **Motif:** one abstract geometric figure per genre, drawn on a 24-unit grid with a 1.5-unit stroke,
  white at 14 to 22% alpha, anchored bottom-end and bleeding off the corner. Lit from the top-left like
  everything else. Inline SVG in JSX (no request, no CSP question), each 1.4 KB or less.
- **Name:** `--text-section`, top-start. Track count in `--text-meta` beneath.

| Genre | Hue | Motif (abstract; no faces, flags, logos, instruments-as-clipart, religious or political forms) |
|---|---|---|
| hip-hop | 305 | three chunky offset slabs, cut-and-paste rhythm |
| gym | 25 | ascending chevrons |
| love | 352 | two overlapping circles |
| instrumental | 145 | five parallel lines with one sine wave through them |
| persian-dance | 188 (turquoise) | concentric scalloped arcs, like a turning skirt hem. Deliberately not an eight-point star. |
| foreign-dance | 222 | a fan of diagonal beams |
| deep-house | 262 | stacked slow wave strata |

- **Coming soon** (zero tracks): same motif, ground at `oklch(0.30 0.03 H)`, motif at 8% alpha, a
  "soon" chip in `--text-meta`; no hover lift, not a link. Text 12.3:1.
- **Manifest wins:** if the manifest publishes the same id with a colour, H changes; with a cover image,
  the image replaces the SVG under the same name scrim.
- Provenance line for the spec: "Original geometric artwork generated for Afrows; no third-party
  imagery."
- Tiles do not use the brand gradient, and the play affordance is not a gradient disc on every tile
  (today four magenta play buttons compete with the real Play).

### 7. Token additions (extending `styles.css`, no second set)

| Token | Value | Purpose | Tier |
|---|---|---|---|
| `--amb-h` | number, set per track on the hero | the one ambient input | all |
| `--amb-tint` / `--amb-glow` / `--amb-edge` | see section 1 | hero wash / glow / rim | all / full / all |
| `--cover-l`, `--cover-c` | `0.52`, `0.13` | cover gradient base | all |
| `--hair` | `color-mix(in oklch, var(--foreground) 9%, transparent)` | 1px edges on solid cards | all |
| `--radius-card` | `16px` | rows, tiles | all |
| `--stage` | `min(86vw, 44dvh, 340px)`; `min(420px, 52dvh)` from 1024px | disc and wheel square | all |
| `--disc-turn` | `1800ms` | one revolution | full, lite |
| `--disc-coast` | `700ms` | spin-up / spin-down | full, lite |
| `--disc-coast-angle` | `70deg` | must equal 200 deg/s x coast / 2 | full, lite |
| `--ease-coast` | `cubic-bezier(0.33, 0.67, 0.67, 1)` | exact quadratic ease-out | full, lite |
| `--ease-friction` | `cubic-bezier(0.22, 0.61, 0.36, 1)` | wheel | full, lite |
| `--ease-in` | `cubic-bezier(0.5, 0, 0.84, 0.4)` | exits | full, lite |
| `--wheel-dur` | `3800ms` full, `2600ms` lite | wheel spin | full, lite |
| `--wheel-a`, `--wheel-b` | `oklch(0.20 0.03 var(--amb-h))`, `oklch(0.25 0.04 var(--amb-h))` | sector tones | all |
| `--text-*`, `--lh-*` | section 1 table | type scale, per direction | all |

Reused unchanged: `--dur-1/2/3`, `--ease-out`, `--accent`, `--focus-ring`, `--brand-gradient`, `--card`,
`--glass-*`, `--surface-hover/active`, `--opacity-disabled`, `--level`, `--px/--py`. The whole redesign
uses four curves: `--ease-out` (enter), `--ease-in` (exit), `--ease-coast` (disc), `--ease-friction`
(wheel), plus `linear` for the spin.

### 8. Motion table

| Element | Purpose | Property | Duration | Easing | full | lite | static |
|---|---|---|---|---|---|---|---|
| Disc spin | life | rotate | 1800 ms / turn | linear | yes | yes | none |
| Disc spin-up / spin-down | state | rotate (parent) | 700 ms | `--ease-coast` | yes | yes | none |
| State ring colour | state | opacity of two stacked rings | 280 ms | `--ease-out` | yes | yes | instant |
| Buffering pulse | state | opacity | 1200 ms loop | ease-in-out | yes | yes | fixed 0.5 |
| Level glow | life | opacity via `--level` | per frame (existing loop) | linear 120 ms | yes | off, element not rendered | off |
| Label change | continuity | opacity | 200 out / 280 in | `--ease-in` / `--ease-out` | yes | yes | instant |
| Ambient tint change | continuity | opacity (two layers) | 800 ms | `--ease-out` | yes | yes | instant |
| Title change | continuity | opacity + translateY 8px (existing) | 280 ms | `--ease-out` | yes | yes | instant |
| Control press | feedback | scale 0.94 | 140 ms | `--ease-out` | yes | yes | none; colour change only |
| Like / pick pop | feedback | scale (existing `like-pop`) | 280 ms | existing | yes | yes | none; icon swap |
| Disc to wheel | continuity | scale + opacity | 200 out / 320 in | `--ease-in` / `--ease-out` | yes | opacity only, 200 ms | swap |
| Wheel spin | state | rotate | 3800 / 2600 ms | `--ease-friction` | 4 turns | 3 turns | none: 140 + 140 ms fade to result |
| Winner outline + plate | state | opacity | 140 / 280 ms | `--ease-out` | yes | yes | shown with the result |
| Wheel to disc | continuity | scale + opacity | 200 out / 320 in | as above | yes | opacity only | swap |
| Suggestion refresh | state | opacity | 140 out / 280 in | `--ease-in` / `--ease-out` | yes | yes | instant |
| Backdrop drift, parallax | life | transform / translate (existing) | 42 s, 54 s | existing | drift + parallax | drift | still |

Every new animated class must be added to the reduced-motion allow-list block at the end of `styles.css`.

---

## Tiers

| | full (desktop, more than 4 cores) | lite (phones, the product) | static (reduced motion, Save-Data, 2 GB or less) |
|---|---|---|---|
| Disc | spin, coast, sheen, level glow | spin, coast, sheen (static, free), no glow | no rotation; amber ring, equaliser, Pause icon |
| Wheel | 4 turns, 3800 ms | 3 turns, 2600 ms | no rotation; two 140 ms fades, then the result |
| Surfaces | glass on two floating surfaces | solid | solid |
| Ambient | drift, parallax, tint cross-fade | drift, tint cross-fade | still tint, instant change |
| Animating layers at rest while playing | 3 (spin, 2 backdrop blobs) + glow opacity | 3 (spin, 2 blobs) | 0 |

**Low power, all tiers.** Disc spin, buffering pulse and backdrop drift pause when: the tab is hidden
(a class toggled from the `visibilitychange` listener the player already has), the hero is off screen
(one IntersectionObserver), or the wheel is open (the disc is not visible, so it does not rotate). While
the wheel spins on `lite`, the backdrop drift is paused too, so the wheel is the only moving layer.

---

## Sparse + scale

- **200 tracks:** the wheel still shows 12. Cover variation (120 combinations) keeps long lists from
  blurring. Long lists keep `content-visibility: auto` (already on `.track-row-item`).
- **145-track category:** covers vary by artist hue, motif and tone, not by the category colour. The
  wheel header reads "12 of 145".
- **2-track category:** a two-sector wheel, labels at 15px. Honest, a coin flip.
- **1-track category:** no wheel. Drawing one full-circle sector and spinning it is theatre. Visually the
  Random control shows its disabled style with a reason; whether it instead widens to the whole library
  is the interaction designer's decision.
- **0 tracks / manifest failure:** the stage shows the record body with a neutral plum label, no ring, no
  rotation, and the existing `StateNotice` below. No wheel.
- **3-minute song vs 58-minute mix:** identical disc behaviour (constant speed, never tied to position
  or level). On the wheel plate and in Up next rows the duration sits in the same meta slot.
- **Long messy title ("Dokhte Bandar Naze Vala Hamegi Begin Mashala [ MusicViral.ir ]"):** hero title:
  2-line clamp, balanced; row: 1 line, ellipsis; wheel: cleaned and cut at 12 to 14 graphemes; thumb: no
  words at all; label on the record: 2 lines at 6.5cqmin, decorative. Full string always in the
  accessible name.
- **fa and en:** disc, wheel, pointer, spin direction and light are identical in both. Text alignment,
  the pick control side, the amber bar side and transport arrows follow the direction. Latin gets
  uppercase series lines on covers; Persian never does.
- **During an ad:** disc at rest with the neutral label, Up next rows dimmed, Random dimmed. No layout
  movement.

---

## Cost

**Budget, with my estimate against each line.**

| Line | Budget | This proposal |
|---|---|---|
| Animated properties | `transform`, `opacity` only | met. (`rotate` and `translate` are compositor transforms.) No animated shadow, blur, filter or gradient. |
| New rAF loops | 0 | 0. Disc and wheel are CSS; wheel angle is set once per spin. |
| Animating layers in the hero | 3 or fewer | at rest 1 (spin); peak 3 for 280 ms (spin + two labels) or 2 during disc-to-wheel (spin is paused first) |
| `will-change` | only while animating | `.disc-spin` while spinning, `.disc-coast` for 700 ms, `.wheel` during the spin only |
| Layer memory | 4 MB or less per layer | record layer 266px at DPR 3: 2.5 MB; wheel 309px at DPR 3: 3.4 MB; desktop 420px at DPR 2: 2.8 MB. Disc and wheel are never both promoted. |
| `backdrop-filter` | full only, 2 surfaces, none animating, 24px max | met; down from 4 surfaces today |
| New CSS | about 4 KB gzipped | about 230 lines |
| Category art | 7 inline SVGs, 1.4 KB each or less | about 10 KB raw, about 3 KB gzipped, in the JS bundle, no request |
| New dependencies, images, fonts | 0 | 0 |
| First-play path | nothing decorative before play is possible | the record is CSS gradients; the wheel and category SVGs can sit in a lazy chunk |

**Findings in the current source that affect the budget (surfaced, not silently worked around):**

- **F1. There is already a second rAF loop, and it runs on phones.** `seek-bar.tsx` lines 57 to 65 run
  `requestAnimationFrame(tick)` continuously on `full` and `lite`, including while paused, per SeekBar
  instance. The brief and our quality bar both say the analyser loop is the only one. Recommendation:
  drive the fill with `transition: transform 250ms linear` between `timeupdate` ticks and delete the
  loop. This is a larger win for the `lite` listener than anything I am adding.
- **F2. `--station` animates as a registered colour on `<html>`** (`styles.css` line 111). For 800 ms
  after every track change the whole document restyles each frame and every gradient that uses it
  repaints. That is an animated gradient stop, which the budget forbids. My ambient tint uses two
  opacity-faded layers scoped to the hero instead; I recommend the `<html>` transition is kept on `full`
  at most.
- **F3. The analyser writes nine custom properties to `<html>` each frame** (`writeLevels`). Desktop
  only, but with a 200-row list in the DOM it is a document-wide style recalculation per frame. The
  level glow reads `--level`, so it adds no new writes; if profiling shows cost, the variables should be
  written to the hero element and the equalisers moved inside it.
- **F4. Cover text contrast** on the current art base is 3.66:1 worst case (measured). Fixed by
  `--cover-l: 0.52`.

**Engine / API changes I need:** none in `player.tsx` beyond what others will ask for. `art.tsx` gains
the label variant, the motif and tone axes, and the thumbnail rule; `trackBackground` stops using the
category colour for track covers. One small pure function `ambientHue(track, library): number`.

**Risk.** (1) The spin-up math depends on `--disc-turn`, `--disc-coast` and `--disc-coast-angle`
staying consistent; they must be changed together (angle = 360 / turn x coast / 2). (2) Text rasterised
into the wheel layer is slightly soft during the spin and re-rasterises when `will-change` is removed; a
one-frame sharpen at landing is possible on some Android GPUs. (3) Nested `rotate` on two elements is
well supported, but individual transform properties need Safari 14.1+ / Chrome 104+; the fallback is the
same values written as `transform: rotate()`. (4) Removing the category colour from track covers changes
how today's four stations look.

---

## Rejected alternatives

- **A vertical drum / slot reel instead of a circle.** It is the most legible option for Persian (every
  name upright, one `translateY`). Rejected because the owner asked for "a wheel (circle) showing many
  track names"; the 3 o'clock pointer and the plate recover most of the legibility.
- **All eligible tracks on the wheel (up to 200 slices).** 1.8 degrees per slice, no label possible.
- **24 segments.** 26px of arc at mid-radius on a 360px phone, under one line of 13px Persian text.
- **Pointer at 12 o'clock.** Conventional, but the winning label would rest at 90 degrees.
- **Rotating the whole record including the grooves.** The grooves are radially symmetric, so rotation
  adds nothing visible and makes fine rings shimmer as the compositor resamples them. Static body, with
  off-centre gap rings on the rotating layer, looks more real and costs less.
- **Spin-down driven by JS (read the computed angle, animate with rAF or WAAPI).** Works, but adds
  per-frame or per-toggle script for something two CSS declarations do exactly.
- **Disc speed or wobble tied to the audio level.** Phones have no analyser by design, so `lite` would
  look broken, and a record that changes speed reads as a fault.
- **Sampling colour from artwork with canvas.** There are no images to sample, and it would add
  per-track work for a result the hue hash gives for free.
- **A glass hero card.** A blurred surface the size of the hero behind an always-rotating layer is the
  space heater. The record sits on the backdrop.
- **A tonearm.** Decorative unless it carries state; the ring carries it better and survives `static`.
- **Up next as five tiles in a row.** Titles truncate to about 16 characters in a 168px tile.
- **An eight-point star for Persian dance.** Reads as a religious form (Rub el Hizb). Replaced by
  scalloped arcs.

---

## Open questions

For the **interaction designer**
1. Does the disc rest during an ad (my position: yes, with a neutral label; the equaliser shows that
   audio is running), or keep turning?
2. Fairness model: I propose "sample 12 uniformly, then pick uniformly among the 12", so the wheel shows
   exactly the candidates. If you need "draw from all N first", the winner must then be placed among 11
   decoys, and the header copy has to stay honest about it.
3. Does audio start at landing (my preference) or after the 900 ms hold? Can Spin be pressed again
   during the hold, and is the spin cancellable (Escape mid-spin)? I need the answer to specify the
   interrupted-transition case.
4. Is the disc itself a control (tap to toggle, drag to scrub)? If it is draggable, the coast transition
   and a scrub gesture will fight; I would keep the disc tap-only.
5. In a 1-track scope, is Random disabled with a reason or widened to the whole library?
6. Where is the Random control, and does it morph into Spin? The gradient is reserved for Play and Spin;
   Random itself is a quiet control.

For the **discovery designer**
7. The title-cleaning rule (source tails such as `[ MusicViral.ir ]`, `(nicmusic)`) for wheel labels and
   rows: one shared function, please, so every slot truncates the same string.
8. Do you accept that a category's manifest colour no longer tints its tracks' covers (it would give 145
   identical covers), and tints the tile and the station chip only?
9. Hue assignments for the seven genres above, and whether today's four manifest stations keep their
   colours or move onto the same wheel.
10. Is the wheel scoped to the current station or the whole library? It changes how often the sparse
    wheel (2 to 11 sectors) is seen.

For the **director**
11. Approve the `static` exception: two 140 ms opacity fades on the wheel result (the brief asks for a
    short fade; the stylesheet currently forbids all transitions on `static`).
12. Approve F1 (remove the seek-bar rAF loop) as in scope for v0.139; it touches a reused component.
13. The document currently cannot scroll (`html, body { overflow: hidden }`). If D3 makes the page
    scroll, the off-screen pause rule above becomes mandatory, and the sticky mini transport is one of
    the two glass surfaces.
