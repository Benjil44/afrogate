# Afrows Radio v0.140 — build log

**Spec.** `03-final-spec.md`. Built by one engineer, steps 1 to 9 of section 10, in order. Each step was committed
locally. Nothing was pushed or deployed.

**Machine.** CPU sat at 99–100% the whole session from unrelated processes (other repositories' `vitest` and `tsc`).
Everything ran several times slower than usual. Some timing-sensitive tests failed under two workers and passed when
run alone. Each such case is listed below.

## Owner rules

### Locked phone

Nothing playback-critical waits on rAF, `transitionend`, `animationend`, IntersectionObserver or visibility.

- The wheel lands from the `setTimeout(delay + dur + LAND_SLACK_MS)` created in the press.
- Warm next is driven by the active element's `progress`, `timeupdate` and `playing` events, plus one debounced
  `setTimeout`.
- `blockTransitionEnd` in `tests/radio-e2e/helpers.ts` now also swallows `animationend` and `animationcancel`. The
  criterion 25/D13 test still lands, plays and returns.

### Warm next: `WARM_SWAP_ON_AUTO = false`

This deliberately differs from the spec, which says `true`. It follows the owner's instruction for this release.

- **Where it lives.** The constant is in `apps/web/src/lib/warm.ts`. Its comment says a real locked-phone check on
  Android and iOS is needed before it is turned on.
- **Automatic starts never swap.** These call `startTrack(pos, false)`:
  - a natural track end;
  - the end of an ad break;
  - the skip after a failure (`advance(true, false)`).

  They keep today's cold path, or the crossfade. The crossfade reuses the warmed element without reassigning its src
  (spec 8A).
- **Manual starts may swap.** Next, picks and wheel plays all go through `startTrack(pos)`, where `user` defaults to
  true.
- **Warming still runs.** Buffering the next track on the spare element happens on every tier, except under Data Saver
  or while the spec's step 1 holds.
- **Unit-tested.** `apps/web/test/warm.test.ts` covers it:
  - `WARM_SWAP_ON_AUTO === false`;
  - `canSwap({auto: true})` is false;
  - with `swapOnAuto: true` it is true.

### Other rules

- **The draw.** `lib/wheel.ts` was not touched. The fairness tests (`wheel-draw.spec.ts`) were not changed.
- **Dependencies and loops.** No new dependency was added. No new rAF loop was added:
  - The light wall's three drives are written inside the existing analyser frame (`writeLevels`).
  - Pointer parallax keeps the existing rAF-throttled listener, and only on `full`.
- **Copy.** All new copy is in `i18n/en.ts` and `fa.ts`.
- **Privacy.** The only new storage is `afrows.bgCalm` in localStorage. Warm next makes the same requests the listener
  would make one track later.

## Steps

| # | Commit | What | Verified |
|---|---|---|---|
| 1 | `4b0ce8d` | Copy keys from section 9 (en + fa); the `announce-as` command; the home announcer speaks the wheel's own words once | `tsc` |
| 2 | `e92587f` | `useWheel` rewritten (see the step 2 notes below); `longMixText` / `trackMeta` exported from `up-next.tsx`; e2e helpers gained `MediaOptions`, `zeroRandom`, `__allAudios`, `__plays`, `standbySrc`, `animationcancel` blocking; W1, W2, W3, W4, W7 | `tsc`, build, `wheel.spec` + `keyboard.spec` |
| 3 | `2c4d56f` | The Dial markup and materials (see the step 3 notes below); W6, W8, W10, and "no result revealed before landing" | 15/15 targeted (W1, W6, W8, W10, criteria 27 and 31, static, lands) |
| 4 | `a715707` | Spin choreography keyframes (`wheel-spin`, `wheel-shot`, `wheel-fades`, `dial-pop`, `ring-ping`); stylus states gated with `html:not(.motion-static)`; ping and pop; the A11 fade-through; both reduced-motion lists; W9, W11, W12, W13 | W9, W11, W12, W13, static, hidden tab, five presses: all pass |
| 5 | `2cebe14` | Open, cancel and hand-back moves (`dial-open`, `dial-back`, `dial-fly`, `disc-cover` to 1.5); the well moved to `.wheel-stage::before`; phone Close chip under 768 px (`hero.tsx` `is-wheel-close`, `is-handback`); W5 | `layout`, `rtl`, `wheel`: 68/74 under load, then the 6 reruns passed (see the deviations) |
| 6 | `d440a82` | The light wall (see the step 6 notes below); B1 to B4 in the new `backdrop.spec.ts` | `backdrop`, `background`, `console`: 16 passed and 1 failed (a test locator bug, fixed); `backdrop.spec` then 4/4 |
| 7 | `1538bf6` | Buffering `ring-breathe` (paused under `is-hidden` and `hero-off`; none on static); `.like-ring` ping in `LikeButton`, only when a like is set on the current track; press-feedback audit | `playback`, `keyboard`, `console`: 27/33 under load; the failures passed alone (4/4) |
| 8 | `d1799a1` | Warm next (see the step 8 notes below); P1 to P7 | P1 to P7 all pass (one worker; P3 and P6 after the fixes below) |
| 9 | (release) | `apps/web` 0.140.0 and the package-lock; CHANGELOG; this log; screenshots | full suite (below) |

### Step 2: `useWheel`

- 12 sectors.
- Landing order A9, then A8, then `announce-as` + play.
- Haptic on touch landings.
- The 600 ms guard.
- A fresh respin from rest (`RESPIN_MS`).
- A10 (failure in the result) and A11 (an ad mid-spin).
- Hand-back close.
- The two-row result card.

### Step 3: the Dial

- A 2S platter at (-4%, 50%).
- Spokes, dividers and pegs.
- Clamped labels with container queries.
- `TrackArt variant="label"` medallions.
- Hub, sheen, rim light and spot.
- Winner outline and stylus.
- Edge fades.

### Step 6: the light wall

- **`backdrop.tsx`.** Four cover-hue pools per track:
  - tl = h, tr = h+40, bl = h-50, br = 290;
  - hues 60 to 100 become 110;
  - chroma .09 for hues 0 to 40;
  - the set is memoised by hue;
  - an 800 ms cross-fade on track change;
  - `useCalmBackground()` is a module store with `useSyncExternalStore`, and `html.bg-calm` is set in a layout effect.
- **`writeLevels` in `player.tsx`.** lo, mid and hi each pass a one-pole filter (attack 160 ms, release 450 ms, dt
  capped at 100 ms) and then a 0.9/s slew limit. The values go to `--bg-lo`, `--bg-mid` and `--bg-hi`. A null analysis
  writes zeros and resets the filter.
- **`playback-settings.tsx`.** A Background fieldset (Animated / Calm) after the sleep timer, hidden on static.
- **CSS.** All the old `.backdrop-blob` rules were removed: base, static, both reduced-motion lists, low-power, and
  `wheel-spinning`.

### Step 8: warm next

- **`lib/warm.ts` (new).** Pure decisions with no imports, so `node --test` can run them:
  - `bufferOf`, `isSafe` and `isLow`;
  - `warmAction`, which covers spec steps 1 to 4;
  - `canSwap`.
- **`player.tsx`.**
  - Refs `warmIdRef`, `warmSkipIdRef`, `swapAllowedRef`.
  - Functions `clearWarm`, `startWarm` and `considerWarm`, plus the debounced effect.
  - The swap in `startTrack`. A refused `play()` sets `swapAllowedRef = false`, swaps back, and runs the cold path on
    the original element.
  - The `startCrossfade` guard.
  - A standby `error` sets `warmSkipIdRef`; the track is not marked failed.
  - An updated header comment.

## Deviations from the spec, and why

1. **`WARM_SWAP_ON_AUTO = false`** instead of `true`, on the owner's instruction (see above).
   - P7 was written to match. Test one: with the default 3 s desktop crossfade, the next track plays from the element
     that was the standby, through the crossfade path. Test two: with crossfade off, the automatic advance stays on
     the same element (the cold path, no swap) and keeps playing while hidden.
2. **`bufferedAhead()` keeps its meaning.** In the source it returns an absolute range end, which the seek bar's
   buffered fill reads. Spec 8A redefines it as "seconds ahead". Rather than change what the seek bar reads, the
   seconds-ahead rule lives in `warm.ts` `bufferOf`.
3. **The cold path empties the standby only when it holds the track being started.** Spec 8A says "otherwise today's
   path, unchanged". A standby holding a different target is left to `considerWarm`'s step 2. So resuming after a
   pause keeps the warmed next track instead of throwing it away.
4. **Step 3 also carries markup that the spec puts in steps 4 and 5:**
   - the inline `--from`, `--to`, `--wheel-dur` and `--spin-delay`;
   - `.wheel-ping` and `.wheel-fly`;
   - the `.wheel-cam.is-fading` hook.

   The markup was written once. The behaviour arrived with each step's CSS. Step 3 shipped a temporary `transition`
   on `.wheel`, which step 4 replaced.
5. **Test-mechanics changes to existing tests** (the intent of each is unchanged):
   - **Criterion 25, "five presses".** The five presses now fire inside the page, 40 ms apart. Under load the
     Playwright clicks were spread over about 13 s (seen in the trace). The later clicks landed in the v0.140 result
     phase after the 600 ms guard and rightly respun.
   - **W1, W9 and W12.** The press and the reading (or the seek) happen in the same page task, so a slow runner
     cannot let the spin land first. W12 reads after one zero-delay timer, because React commits the click's update
     after the event.
6. **P6 uses a 29 s cut, not 20 s.** With the stall at 160 KB (20 s), Chrome stayed at `readyState` 0: its first read
   wanted more data. At 29 s the long mix plays and the standby correctly stays empty.
7. **P3 has a 120 s timeout.** It opens two pages, and every media response is held for 800 ms.
8. **Step 7 skipped its full-suite gate.** It ran a targeted set instead; the full suite ran once at step 9, on the
   final tree.
9. **`npm run version:check` fails.** It expects every workspace to equal the root `afrows` version (0.136.0, the VPN
   platform). `apps/web` was already 0.139.1 before this release, so the check failed before too. The radio is
   versioned separately (see memory "Radio vs VPN deploys"). The root was not touched.

## Test results

- **Unit tests** (`node --test --experimental-strip-types test/*.test.ts`): 64 passed, 0 failed. That is 56 existing
  plus 8 new in `warm.test.ts`.
- **Type check** (`tsc --noEmit`): clean.
- **Full e2e suite** (159 tests: the 130 from before plus 29 new; two workers; 38.4 min under 100% CPU): 147 passed
  and 12 failed. The 12 were then rerun alone (`--last-failed --workers=1`), and all 12 passed in 2.1 min.
  - **Result: 159 of 159 pass on the release tree.** This includes the 5 `drawWheel` fairness tests.
  - The 12 timing-sensitive tests that failed only under load:
    - `console` en and fa (45 s timeout);
    - keyboard N/P and playback Next/Prev (the playhead passed 3 s before Prev);
    - long-mix slider;
    - dislike Undo;
    - P3;
    - Up next criteria 19 and 20 (en; criterion 19 fa);
    - W1 and W2 (en).
  - The new tests:
    - W1 to W13: 13 ids, 17 tests across en / fa / tiers;
    - B1 to B4: 4 tests;
    - P1 to P7: 8 tests (P7 has two).
- **Bundle** (vite build, gzip), against v0.139.1:

  | | v0.139.1 | v0.140.0 | Change |
  |---|---|---|---|
  | JS (`index-*.js`) | 48.1 kB | 51.52 kB | +3.4 kB |
  | CSS (`index-*.css`) | 14.8 kB | 16.50 kB | +1.7 kB |

## Still to do

- **Locked-phone check (D-21 release gate).** Before setting `WARM_SWAP_ON_AUTO = true`, run on a real Android phone
  and a real iPhone, screen locked, through at least three automatic advances, with crossfade off and on.
- **Deploy** (afrows.com, the `feat/player-app` track) is human-gated and was not done.

## Screenshots (`shots/`, Playwright against `vite preview`, fixture library, deviceScaleFactor 1)

- `home-1440-en.png`, `home-1440-fa.png`, `home-390-en.png`, `home-390-fa.png`
- `wheel-rest-1440-en.png`, `wheel-rest-1440-fa.png`, `wheel-rest-390-en.png`, `wheel-rest-390-fa.png`
- `spin-wide-390-en.png`: the wide shot, 700 ms into a lite spin.
- `result-390-fa.png`, `result-1440-en.png`: the landed result card.
- `background-reactive-1440.png`: the bands are forced high. The fixture audio is silence, so the analyser alone
  reads 0.
- `background-calm-1440.png`: Calm, with every pool at .55.
