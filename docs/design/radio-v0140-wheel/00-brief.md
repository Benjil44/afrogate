# Radio v0.140: wheel and player motion redesign (brief)

## Owner request (2026-12-14, verbatim in spirit)
"The spin works, but it is a very poor design. The UX works; the UI is very poor. It should be very professional
and animated. If the UX needs a change, change it. Designers in a team (Fable and Opus) discuss together and reach
the best decisions." Scope: the Random/Spin wheel first; animated motion for the Afrows player as a whole.

## What is live (afrows.com, v0.139.1, branch feat/player-app in C:/borjino-work/afrows-player)
- Screenshots of the current wheel: `docs/design/radio-v0140-wheel/current/wheel-*.png` (1440, 1024, 390, 360; en and fa).
  LOOK AT THEM FIRST.
- Code: `apps/web/src/components/wheel.tsx` (610 lines), wheel rules in `apps/web/src/styles.css` (search "wheel"),
  the draw in `apps/web/src/lib/wheel.ts` (pure, fair, crypto; do NOT change its maths), hero in `components/hero.tsx`,
  record in `components/disc.tsx`, motion tiers in `apps/web/src/motion/tier.ts`.
- v0.139 spec, for the decisions you inherit: `docs/design/radio-v0139/03-final-spec.md` (wheel decisions around D10-D17,
  D23-D31, criteria 22-31). You may overturn any visual decision; overturning a UX decision needs a stated reason.

## What the owner sees as poor (my read of the screenshots)
- Looks like a generic quiz/fortune wheel: 12 flat dark pie slices, a thin rainbow rim of unrelated colours.
- Labels are radial, rotated, truncated ("Scorpions-Wind..."), upside down on the left half, hard to read.
- The hub is a plain black disc; the pointer is a tiny white triangle at 3 o'clock; no depth, light or material.
- It does not feel related to the record it replaces, nor to the Afrows brand gradient (pink/violet).
- The landing moment is weak (no reveal, no celebration), and the hand-back to the record is a plain swap.

## Hard constraints (non-negotiable)
- Playback-critical logic never waits on rAF, transitionend, IntersectionObserver or visibility (owner rule: music
  never stops on a locked phone). The landing already runs on a timer set at the Spin press: keep it so.
- Fairness: every eligible track equally likely; no label changes during a spin; the result is decided before the
  animation (`drawWheel`). The animation only shows a decided result.
- Motion tiers full / lite / static and prefers-reduced-motion must stay; static = no rotation, result still plays.
- Low resource: compositor-only animation (transform/opacity), no canvas/WebGL libraries, no new npm dependencies,
  JS bundle growth under ~8 kB gzip. Low-end Android phones must stay smooth.
- RTL: the wheel geometry and pointer are not mirrored (criterion 27); surrounding UI mirrors.
- Accessibility: the wheel is role=img with a name; the result is announced; keyboard Space/Enter; focus stays.
- i18n: all copy in `apps/web/src/i18n/en.ts` and `fa.ts`. Privacy: no tracking, nothing leaves the device.
- The e2e suite `tests/radio-e2e/` (130 tests, green) encodes many of these; a change that breaks a test must say
  which test and why the new behaviour is better.

## Process
1. Proposals (parallel): motion-visual-designer (Fable) -> `01-proposal-visual-motion.md`;
   player-interaction-designer (Opus) -> `01-proposal-interaction.md`.
2. Cross-critique: each critiques the other -> `02-critique-by-visual-motion.md`, `02-critique-by-interaction.md`.
3. radio-design-director (Fable) synthesises -> `03-final-spec.md`: numbered DECISIONS (chosen / rejected / reason /
   dissent), exact values (sizes, colours as tokens, easing curves, durations per tier), a file-by-file build plan,
   and acceptance criteria an implementer can test.
4. An Opus engineer implements; the orchestrator verifies with the e2e suite and screenshots for the owner.
