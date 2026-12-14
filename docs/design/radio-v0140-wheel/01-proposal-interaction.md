# v0.140 wheel: interaction proposal

PROPOSAL: player-interaction-designer, the Random / Spin wheel (round 1)

Sources read: `00-brief.md`, all eight screenshots in `current/`, `components/wheel.tsx`, `components/hero.tsx`,
`lib/wheel.ts`, the wheel rules in `styles.css` (lines 857-972), `tests/radio-e2e/wheel.spec.ts`, `wheel-draw.spec.ts`,
`keyboard.spec.ts`, `rtl.spec.ts`, `helpers.ts`, and D10-D17, D23-D31 and criteria 22-31 of `radio-v0139/03-final-spec.md`.

## Position

Keep the v0.139 mechanism: draw first, land on a timer, borrow the stage in place, use one button in one slot, and return to
the record. The mechanism is the part the owner says works, and it is what keeps music playing on a locked phone. The
weak parts are what happens around it: a landing that is hard to read, a result with no label, a Close button out of
thumb reach, labels too short to recognise a song, and nothing to do after landing except wait. I propose six
interaction changes (I-1 to I-6) and a set of requirements the visual and motion layer must meet (section 4). None of
them changes `lib/wheel.ts`, and every existing wheel test still passes as written. Section 3 lists the tests that need
adding.

## 1. Audit of the live wheel (v0.139.1)

### What works (keep)
- **Fairness and landing.** One crypto draw over every eligible track before the animation (D10). Landing is a
  `setTimeout` created in the press (D13), so a hidden tab, a locked phone or a swallowed `transitionend` still lands
  and plays. The token and the `landed` flag make it idempotent. This is the best part of the wheel and it stays as it is.
- **One element, one slot.** Random becomes Spin in the same 148 by 48px pill. Focus never moves, the transport never
  moves, and on phones the pill sits low in the hero (y = 605 of 844 at 390px, y = 497 of 640 at 360px), inside the
  natural thumb arc.
- **No gesture capture.** No drag, no flick, and `touch-action: auto`, so a vertical drag scrolls the page (criterion 31).
- **Honest scope.** "12 of 199 tracks · From All music" tells the listener the wheel is a sample. The scope widens
  automatically below 8 eligible tracks (D15), and 1 or 2 eligible tracks play directly with a toast.
- **Ad handling.** Spin is ad-disabled and the plate gives the reason. An ad mid-spin cancels before any result.
- **Keyboard.** W opens the wheel and focuses the button, Enter or Space spins, Escape closes. The names are in a hidden
  `ol` and are not announced on their own.

### What is weak
| # | Problem | Evidence |
|---|---|---|
| A1 | **The landing is hard to see.** The winner is picked out by a 14 by 16px white triangle and a 3px amber outline at the far right edge. On a 360px phone that is 16px from the screen edge, where the eye is not looking. | `.wheel-pointer` 14x16 (styles.css 928); screenshots 360/390 |
| A2 | **The result has no label.** At landing the plate swaps "Now: X" for a bare title. Nothing says "the wheel picked this". One second later the stage flips back to the record. A listener who was half looking cannot tell whether the wheel landed, or what it landed on. | wheel.tsx 528-530; hold 1400 ms |
| A3 | **There is nothing to do after landing.** In the result phase the button reads "Random", and pressing it only skips the hold. A listener who wants another pick needs three taps (wait or press, Random, Spin). | `press()` wheel.tsx 299-303 |
| A4 | **Labels are too short to recognise.** The label band is 31% of the diameter: 87px on the 280px wheel at 360px and 109px at 390px. At 13px that holds 10 to 12 characters ("Scorpions-Win…", "Eric Clapton – T…"). The left half reads upside down, so in practice about 4 of 12 labels are legible at a glance. | `.wheel-label` width 31%; screenshots |
| A5 | **12 sectors on ordinary phones.** D11 switches to 12 sectors at a 320px wheel, which includes a 390px phone, so phones get the small 13px labels. | DENSE_FROM_PX = 320; 390 screenshot shows 12 |
| A6 | **Close is a thumb stretch.** On phones the X sits in the stage's top corner (y about 74). It is the only visible way back while the wheel is idle. | screenshots 390/360 |
| A7 | **The spin is long for a picker.** Press to music takes 3.85 s on `full` and 2.65 s on `lite`, and the stage does not return until 5.25 s. Delight wears off on the third spin, but the wait does not. | SPIN_MS, HOLD_MS |
| A8 | **Pause during a spin is overridden.** If the listener pauses mid-spin (a call, a doorbell), the landing still calls `playStation` and audio starts. | `land()` wheel.tsx 225 |
| A9 | **Next during a spin can restart the winner.** If Next or an Up-next pick moves the player onto the winner during the spin, the landing calls `playStation(winner)` again and the track restarts. | `land()` does not check `track.id` |
| A10 | **A failed winner tells a story the audio does not.** If the winner errors at once, the plate shows its title for 1.4 s while the engine is already "skipping". | issue `skipping` (player.tsx 105) |
| A11 | **An ad mid-spin jumps the wheel.** The cancelled wheel snaps to a fresh start angle with new labels. This is correct, but it reads like a glitch. | ad effect wheel.tsx 315-330 |

## 2. Interaction changes

**I-1. A real landing moment: settle, then reveal, then hold 1800 ms.**
- **Settle.** The wheel stops with the winner's sector under the pointer. The pointer and the winner's sector change
  state together: the sector is lit and the label is bold. Colour is never the only signal (see R4).
- **Reveal.** The plate becomes the result card, in three lines:
  - an eyebrow, `wheel.picked` ("The wheel picked");
  - the cleaned title (`displayTitle`), wrapping to 2 lines and then truncating, with `dir="auto"` inside `<bdi>`;
  - a meta line: the artist, or "Long mix · 21 min".
- **Hold.** 1800 ms on moving tiers and 2000 ms on `static` (it was 1400 / 1600). A two-line Persian title needs
  about 1.5 s to read, and the hold now carries the information the spin only teased.
- **Shortened hold.** When the page is hidden at landing (phone locked), the hold is skipped and the stage returns at
  once. Unlocking then shows the record with the new track. Playback never depends on this: visibility only shortens a
  visual timer, and the landing itself never waits for visibility.
- Reason: A1, A2. Tests: the hold timing fits every existing timeout. The static test allows 6000 ms after playing
  (280 + 2000 is fine), and "Spin lands" allows 15 s. The hidden-tab test still passes, and passes faster.

**I-2. One announcement for the landing, written by the wheel.**
- Today the landing is announced by the generic track-change line in `pages/home.tsx` ("Now playing: …").
- Proposed: when the change came from the wheel, that same single utterance becomes `wheel.pickedAnnounce`
  ("Wheel picked {title}. Playing."). There is exactly one utterance, never two in a row.
- Mechanism: `land()` sends `{ name: 'announce-next', reason: 'wheel' }` before `playStation`, and the home announcer
  uses the wheel template for the next track change only. This extends `lib/commands.ts` by one command and adds no
  second live region.
- Reason: a screen-reader user needs to know the wheel caused the change. Tests: none today check the text. Adds N2.

**I-3. In the result phase the button becomes "Spin again", after a 600 ms input guard.**
- The button reads `wheel.again` and a press re-spins from where the wheel rests. The eligible set has changed (the
  winner is now the current track and so is excluded), so the existing sig check redraws first, with a 140 ms label
  fade. Fairness is unchanged.
- For the first 600 ms of the result the button is `aria-disabled` (visual "settling" state). This guard stops a
  burst of presses from chaining into a second spin.
- With no press, the hold ends and the stage returns to the record. The return to the record is an owner decision (D16)
  and is kept.
- Close, Escape, or a tap on the result card still return at once.
- The copy is neutral: no counter, no streak, no "try your luck".
- Reason: A3. Another pick now takes one tap, and the result is still the decided draw.
- Tests: criterion 25 is unchanged, because all five forced presses land inside the spin. "Spin lands…" still sees
  "Random" after the return. The keyboard Space test is unaffected. Adds N1.

**I-4. Close moves into the thumb zone on phones.**
- Under 768px the Close button (44 by 44px, `wheel.close`) sits at the end side of the result card, level with the
  plate, at about 55% of a 640px screen. From 768px up it stays in the stage's top end corner.
- Focus order is unchanged: Close comes before the transport and the action row in the DOM. "End" mirrors in `fa`.
- Escape still closes. "Tap outside to close" is rejected: the transport is outside, and a pause must never close the
  wheel by accident.
- Reason: A6, thumb stretch. Tests: none reads the Close position, and `layoutOfRows` (play, next, prev, like, dislike)
  does not move. Adds N5.

**I-5. Respect what the listener did during the spin.**
- (a) If the listener paused during the spin (`wantPlay` went false after the press), the landing calls `cueTrack`
  instead of `playStation`. The card reads `wheel.cued` ("Ready. Press Play.") and focus does not move (D16).
- (b) If the winner is already the current track at landing (moved there by Next or an Up-next pick), the landing shows
  the result and does not restart the track.
- (c) If the engine reports `issue === 'skipping'` for the winner during the hold, the card switches to
  `wheel.failedAfter` ("Couldn't play this one. Moving on.") and the hold continues. The engine's own skip decides what
  plays next. There is no automatic re-spin: that would be a second random choice the listener did not ask for.
- (a) and (b) read refs at landing. Nothing waits on a frame.
- Reason: A8, A9, A10. A pause the listener gave mid-spin must win over the wheel. Tests: adds N3, N4, N7.

**I-6. Fewer, longer labels on phones.**
- The 12-sector threshold rises from a 320px to a 360px wheel diameter. Every phone up to 430px wide gets 8 sectors at
  15px, and tablets and desktop keep 12.
- With 8 sectors the label band can start at 22% of the radius, which leaves 21px of arc at the inner end. That gives
  about 37% of the diameter for text: 104px on a 280px wheel and 130px on a 353px wheel.
- Reason: A4, A5. D11 is overturned on its threshold only. Its own argument was arc height for 13px Persian, and 8
  sectors gives more arc and a bigger font. D11's other reason (the owner asked for "many track names") is still met
  where there is room.
- Tests: no e2e test counts sectors. `wheel-draw.spec` passes `sectors` as a parameter and is unaffected. Adds N6.

## 3. Test impact

| Test (tests/radio-e2e/) | Effect |
|---|---|
| wheel.spec: Random opens in place (22) | Passes. Selectors kept: `[data-slot=random]`, the `role=img` name, the `ol` name. |
| wheel.spec: Spin lands, returns, reads Random (26, 22) | Passes. Return at about 5.1 s on `full`, inside the 15 s limit. |
| wheel.spec: five presses, one change (25) | Passes. Presses fall inside the spin, and the 600 ms guard (I-3) also covers the result. |
| wheel.spec: static (28) | Passes: 280 + 2000 ms is under 6000 ms. |
| wheel.spec: transitionend swallowed, hidden tab (26) | Pass. The timer is unchanged, and the hidden-tab hold is now shorter. |
| wheel.spec: W, Escape; keyboard.spec: Space | Pass. |
| wheel.spec / rtl.spec: never mirrored (27, 39) | Passes **if the visual layer keeps the class `.wheel-pointer` on the physical right**. |
| wheel.spec: scope (30), touch-action (31) | Pass. `touch-action: auto` must survive any new wheel markup. |
| wheel-draw.spec | Untouched, because `lib/wheel.ts` does not change. |

New tests:
- **N1.** After landing, within 600 ms a press does nothing. After 600 ms a press spins again: exactly one more track
  change, and the new winner is not the previous one.
- **N2.** A landing produces exactly one live-region utterance, and it matches `wheel.pickedAnnounce`.
- **N3.** Pause mid-spin: at landing the winner is the current track, the audio is paused, and the card shows
  `wheel.cued`.
- **N4.** Next mid-spin onto the winner (forced with a fixture): no second `play()` of the same src.
- **N5.** At 360 by 640 in `fa`, the open wheel's Close is at least 44 by 44px and its centre y is more than 40% of
  the viewport height.
- **N6.** At 390px wide the wheel has 8 labels, and at 1440px it has 12.
- **N7.** A winner whose src returns 404 shows `wheel.failedAfter`, and the stage returns.

## 4. Requirements on the visual and motion layer

**R1. Label legibility (the minimum, not the target).**
- **Font size.** Labels are at least 15px with 8 sectors and at least 13px with 12 sectors. Weight is at least 600.
- **Length.** At least 14 Latin or 12 Persian characters are visible before the ellipsis on a 360px phone, and at
  least 18 / 16 on desktop. These are measured on "Boombastic-Shaggy- (nicmusic)" and a 60-character Persian title.
- **Truncation and full text.** The ellipsis goes at the reading end, which is the behaviour today with
  `dir="auto"` and right alignment. The full cleaned title is always available in the result card and in the hidden
  `ol`.
- **Contrast.** Label contrast is AA (4.5:1) against its own sector on every tier, including the lit winner sector.
- **One cleanup.** Any shortening beyond `displayTitle` is one pure function in `lib/title.ts`, never CSS tricks or
  per-component slicing. It never changes the announced or shared text.
- **Form.** If the visual designer leaves the radial pie (for example for a disc-like dial), these numbers still apply
  and so do D12's rules: no label is flipped by screen position, and the winner rests upright.

**R2. Where the result appears.**
- The winner is shown in two places at once: the lit sector at the pointer, and the result card directly under the
  wheel, in the same box as today's plate. The card's height is reserved in every phase, so nothing below it moves.
- Nothing appears in a modal, a toast or a corner.
- The result card is the only place a long title is shown in full (2 lines).

**R3. Timing limits, per tier.** Time from press to music must not exceed the "max press to music" column.

| Tier | Spin (press to landing) | Max press to music | Final settle | Open / close | Hold |
|---|---|---|---|---|---|
| full | 3200 ms (was 3800) | 3250 ms | last 30° take at least 500 ms | at most 240 / 200 ms | 1800 ms |
| lite | 2400 ms (was 2600) | 2450 ms | last 30° take at least 400 ms | at most 200 / 160 ms | 1800 ms |
| static | 280 ms (two 140 ms fades, D28) | 330 ms | none | opacity only, at most 140 ms | 2000 ms |

- `SPIN_MS` in `wheel.tsx` must equal `--wheel-dur`. The landing timer stays `spin + 50 ms`.
- The motion layer may choose any easing and number of turns. It may not add an overshoot or wobble that carries the
  pointer across a sector boundary: the end of the jitter plus any overshoot stays within 0.45 of a sector. That is
  near-miss theatre, and a pointer resting for a moment on a neighbour is a lie about the result.
- **Respin.** A re-spin from the result card (I-3) may run shorter: full 2400 ms, lite 1800 ms. The first spin is the
  show; the second is a request.

**R4. Feedback during the spin.**
- **Pointer-down.** The Spin pill changes visibly within one frame of pointer-down, before any network activity.
- **During the spin.** The pill reads "Spinning…" (`aria-busy`), and only the wheel moves. There is no per-sector
  reaction driven by JavaScript: no timers per tick and no rAF (perf budget). A pure-CSS pointer flick is acceptable
  only if it is not presented as synced to sectors and does not run on `static`.
- **Landing.** The lit winner sector, a bold label, a pointer state change and the result card together. At least two
  of these signals do not depend on colour.
- **Sound: none.** Music is already playing, and a tick or a chime would mix into the listener's audio. Phones also
  must not create an AudioContext (quality bar).
- **Haptics: one pulse at landing only.**
  - `navigator.vibrate?.(12)`, inside try/catch, on `full` and `lite` only.
  - Only when `document.visibilityState === 'visible'` and the press was a touch press (`pointerType === 'touch'`).
  - Never per sector and never on open. iOS ignores it, which is fine.
  - It is not a setting, and it stays off under prefers-reduced-motion (the `static` tier).

**R5. Reduced motion and `static`.**
- No rotation (D28). The result card, the lit sector and all the copy are identical to the moving tiers.
- The idle wheel rests at its random start angle (D10). No ambient motion runs while the wheel is open (already true
  through the `.wheel-open` pause).

**R6. Screen reader and keyboard flow.**
- **Open** (W, or Random): focus stays on the pill, now "Spin". One announcement: `wheel.opened`.
- **Spin** (Enter or Space): `aria-busy` is on and there are no announcements during the spin.
- **Landing:** one announcement (I-2). The pill becomes "Spin again", `aria-disabled` for 600 ms. Focus does not move.
- **Return** (hold ends, Close, Escape, or a tap on the card): the pill reads "Random". If focus was on Close or inside
  the wheel layer it moves to the pill (existing rule); otherwise it stays where it is.
- The result card is plain text, not a second live region. The `role=img` name keeps its count. The hidden `ol` keeps
  sector order.
- **Escape** closes the wheel in every phase. In the spin phase it cancels the spin without changing playback. Escape
  does not close the wheel while focus is in the search field.
- Every new state (settling, again, cued, failed) has a visible focus ring on the pill and Close (`--focus-ring`).

**R7. RTL.**
- The wheel, its pointer at the physical right, and the clockwise turn are never mirrored (criterion 27). The visual
  layer must keep `dir="ltr"` on the rotating element.
- The result card, the eyebrow and Close mirror: Close sits at the card's end side.
- The title in the card uses `<bdi dir="auto">`. Numbers in `fa` use Persian digits through `formatNumber`.

## 5. Edge cases

| Case | Behaviour | Copy / announcement |
|---|---|---|
| Station with fewer than 8 eligible tracks | Widens to All music (D15), and the card says so. | `wheel.from` with All music |
| 3 to 7 distinct titles in scope | The wheel has that many sectors and each sector is a true 1/N. The labels get more room, so the label band may grow. | `wheel.countAll` |
| 1 or 2 eligible | No wheel. One uniform pick plays, with the existing toast. | `wheel.tooFew` |
| 0 eligible | Random is `aria-disabled` with a reason. | `wheel.nothing` |
| Ad while closed or idle | Random / Spin is ad-disabled and stays in place. The card shows the ad reason. Pause works. | `player.adStatus` |
| Ad starts mid-spin | No result. Visually the wheel eases to rest over at most 300 ms and then fades its labels to a fresh draw, instead of snapping. Logically the token is bumped at once, as today. | `wheel.adCancelled` |
| Winner fails right after landing | The card switches to the failed copy (I-5c). The engine skips. No automatic re-spin. "Spin again" stays available. | `wheel.failedAfter` |
| Phone locked or tab hidden mid-spin | The timer lands and the winner plays (D13). Media Session shows it on the lock screen. The hold is skipped and there is no haptic pulse. | Landing announced once |
| Listener pauses mid-spin | The winner is cued, not played (I-5a). | `wheel.cued` |
| Next, prev or an Up-next pick mid-spin | The landing still plays the decided winner. That is what Spin promised, and the transport stayed available. If the winner is already current, the track is not restarted (I-5b). | Landing announced once |
| Dislike mid-spin | The current track is skipped with undo (D25). The winner is unaffected: it was never the current track. | Existing toast |
| Spin pressed repeatedly | Ignored during the spin. Ignored for 600 ms after landing. Then it is "Spin again". A forced press on the hub follows the same rules. | — |
| Language change or route change mid-spin | Cancels. No landing, and playback is unchanged (existing). | — |

## 6. API and code touch points (no second playback path)
- `components/wheel.tsx`:
  - a `settling` sub-state, or a `guardUntil` ref, for the result phase;
  - `press()` in the result phase calls `spinNow()` once the guard has passed;
  - checks in `land()` for `wantPlay` and for "the winner is already current";
  - the hidden-page hold skip;
  - the haptic pulse;
  - the `DENSE_FROM_PX` threshold changes from 320 to 360.
- `lib/player.tsx`: no change. `cueTrack`, `playStation`, `wantPlay`, `issue` and `track` already exist. If
  `cueTrack` cannot switch the station, add `cueStation(stationId, trackId)` next to `playStation`, sharing its code.
- `lib/commands.ts` and `pages/home.tsx`: one command, `announce-next` with a reason, consumed once by the
  track-change announcer.
- `i18n/en.ts` and `fa.ts`:

| key | en | fa |
|---|---|---|
| `wheel.picked` | The wheel picked | گردونه این را انتخاب کرد |
| `wheel.again` | Spin again | دوباره بچرخان |
| `wheel.pickedAnnounce` | Wheel picked {title}. Playing. | گردونه {title} را انتخاب کرد. در حال پخش. |
| `wheel.cued` | Ready. Press Play. | آماده است. پخش را بزنید. |
| `wheel.failedAfter` | Couldn't play this one. Moving on. | این یکی پخش نشد. می‌رویم سراغ بعدی. |

## 7. Tiers, scale, cost
- **Tiers.** The interaction is identical on all three tiers. Only the duration and the motion form differ (R3). The
  odds are identical, because the draw happens before any tier logic, and `wheel-draw.spec` checks this.
- **Scale.**
  - 200 tracks: 8 or 12 of 199 shown, and the card says so.
  - A 145-track category: the same, scoped to that category.
  - A 1-track category: widened to All music.
  - A 3-minute song and a 58-minute mix behave the same, because the wheel only picks. The card's meta line
    distinguishes "Long mix · 58 min".
  - Messy titles go through `displayTitle` and R1.
- **Cost.** About 1 kB of gzip in JS. No new dependency, no rAF, no new live region. The risk is low: the landing
  path gains two ref reads.

## 8. Rejected alternatives
- **A press during the spin to "hurry" the landing.** It adds a state, makes repeated presses ambiguous, and re-times
  the authoritative timer mid-flight. The shorter durations (R3) solve the same impatience.
- **Staying on the wheel after landing until it is closed.** D16 is an owner decision, and the record is the hero.
  "Spin again" inside the hold gives the same benefit.
- **Tapping anywhere on the wheel face to spin.** A tap that stops a fling-scroll on Android can become a click, which
  would mean an unasked track change. The pill and the hub stay the targets.
- **Moving the pointer to 12 o'clock.** D12 still holds: the winner is upright only on the 3 o'clock spoke.
- **Tick sounds, or vibration per sector.** These mix into the music, need timers per tick, and are slot-machine
  feedback.
- **Re-spinning automatically when the winner fails.** That is an unrequested second random choice.

## 9. Open questions
- **Motion and visual.** Can the new form meet R1 at 8 sectors on a 280px wheel? Is there any settle choreography that
  fits R3's 0.45-sector limit? What does the lit winner sector look like on `static`?
- **Discovery.** Is a shorter wheel-only title worth a shared `wheelLabel()` in `lib/title.ts` (for example dropping
  "(nicmusic)" tags), or is `displayTitle` enough? Should the card's meta line show the genre when the scope was
  widened?
- **Director.** I-3 changes what a press in the result phase does: today it skips the hold, and I propose it re-spins.
  It keeps the D16 return to the record. Please confirm before the cross-critique.
