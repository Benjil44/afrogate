import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { Dices, X } from 'lucide-react';
import { TrackArt } from '@/components/art';
import { Equalizer } from '@/components/equalizer';
import { useToast } from '@/components/toast';
import { trackMeta } from '@/components/up-next';
import { IconButton } from '@/components/transport';
import { fill, formatNumber, useLang } from '@/i18n';
import { useCollection } from '@/lib/collection';
import { runCommand, useCommands } from '@/lib/commands';
import { AD_STATUS_ID } from '@/lib/ids';
import { coverHue, stationName, trackDuration, usePlayer } from '@/lib/player';
import { displayTitle, titleKey } from '@/lib/title';
import { ALL_STATION, type Track } from '@/lib/tracks';
import { cn } from '@/lib/utils';
import { WHEEL_MIN, WHEEL_WIDEN_BELOW, cryptoSource, drawWheel, finalAngle, randomInt, type WheelDraw, type WheelEntry } from '@/lib/wheel';
import { useMotionTier } from '@/motion/provider';
import type { MotionTier } from '@/motion/tier';

/** The plate under the wheel: Spin is described by it during an ad (spec 5, "ad-disabled"). */
const WHEEL_PLATE_ID = 'wheel-plate';
/** Hidden reason for the dimmed Random button when nothing can be drawn. */
const WHEEL_NOTHING_ID = 'wheel-nothing';
/** D-3: 12 sectors at every width. */
export const SECTORS = 12;
/** D-4: first spin per tier. The inline `--wheel-dur` is set from these (the JS value is the single source). */
export const SPIN_MS = { full: 3200, lite: 2400 } as const;
/** D-5: a respin (press in the result after the guard). */
export const RESPIN_MS = { full: 2400, lite: 1800 } as const;
/** Full turns before the wheel settles: first spin, respin (both tiers). */
export const TURNS = 2;
export const RESPIN_TURNS = 1;
/** D13: the landing timer runs this long past the visual spin. */
const LAND_SLACK_MS = 50;
/** D28: on `static` there is no rotation: two 140 ms opacity fades, landing at 280 ms. */
const STATIC_SPIN_MS = 280;
/** `--dur-1`: label fade of a redraw, the cancel, the ad fade-through, the respin face fade. */
const FADE_MS = 140;
/** D-10: how long the result stays before the stage returns to the disc. */
export const HOLD_MS = { moving: 1800, static: 2000 } as const;
/** D-11: the hand-back after a result (`plain` uses `lite`). Must equal `--back-dur`. */
const HANDBACK_MS = { full: 320, lite: 200 } as const;
/** D-9: presses on "Spin again" are ignored this long after landing. */
export const GUARD_MS = 600;
/** D-15: one short haptic pulse at landing. */
const HAPTIC_MS = 12;

/**
 * closed    the disc; the button reads "Random"
 * idle      the wheel at its random start angle; the button reads "Spin"
 * spinning  the wheel turns; the button reads "Spinning…" and ignores presses
 * result    landed: outline on the winner, the card shows it; held for `--hold`; the button reads "Spin again"
 * closing   the exit of the wheel while the disc comes back (visual only): a 140 ms cancel or the hand-back
 */
type Phase = 'closed' | 'idle' | 'spinning' | 'result' | 'closing';
/** What the landing did (6.2): the winner plays, is cued (paused during the spin, A8), or failed after it started (A10). */
export type Outcome = 'played' | 'cued' | 'failed';

/** The draw that is on the wheel, with the scope it was drawn from. */
interface Shown {
  draw: WheelDraw;
  /** Station the winner plays in: the current station, or `all` when the wheel was widened (D15). */
  scopeId: string;
  /** Size of the eligible set the winner was drawn from. */
  total: number;
  /** Signature of that eligible set: a different one means the draw is stale. */
  sig: string;
  /** Changes with every draw: keys the wheel face so a redraw fades in. */
  seq: number;
}

interface Scope {
  scopeId: string;
  entries: readonly WheelEntry[];
  sig: string;
}

/** A running rotation. `from` / `to` in degrees; `dur` the spin length; `delay` the face fade before it. */
export interface Spin {
  delay: number;
  swap: boolean;
  dur: number;
  from: number;
  to: number;
}

export interface WheelController {
  /** The wheel covers the stage (idle, spinning or result): the hero hides the slots under it. */
  open: boolean;
  /** The wheel layer is in the DOM (also during its exit). */
  mounted: boolean;
  phase: Phase;
  /** On `full` while audio is loading the open / close use the opacity-only form (section 7). */
  plain: boolean;
  shown: Shown | null;
  /** Rotation of the wheel in degrees (clockwise). */
  angle: number;
  /** Set while the rotation is animating. */
  spin: Spin | null;
  /** The last spin was cancelled by an ad (plate copy). */
  adCancelled: boolean;
  /** A11: the camera is fading through to a fresh draw (visual only). */
  fading: boolean;
  /** The closing is the hand-back after a result (D-11), not a cancel. */
  handback: boolean;
  /** What the landing did; null before a landing. */
  outcome: Outcome | null;
  /** The running spin is a respin (D-5). */
  respin: boolean;
  /** Eligible tracks right now (0 = Random is dimmed with a reason). */
  eligible: number;
  /** The Random / Spin button: open, spin, or (in the result, after the guard) spin again. */
  press: () => void;
  /** The hub: a pointer-only second Spin target (idle only). `touch`: it was a touch press. */
  spinNow: (touch?: boolean) => void;
  /** Close (also cancels a running spin without changing playback). True when something closed. */
  close: () => boolean;
  /** The pill's `pointerdown`: remembers whether the press is a touch (D-15 haptic). */
  notePointer: (pointerType: string) => void;
  buttonRef: RefObject<HTMLButtonElement | null>;
  layerRef: RefObject<HTMLDivElement | null>;
  closeRef: RefObject<HTMLButtonElement | null>;
}

function mod360(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

/** The tier column a timing uses: `static` has none, `plain` (full while loading) uses `lite`. */
function speed(tier: MotionTier): 'full' | 'lite' {
  return tier === 'full' ? 'full' : 'lite';
}

/**
 * The random wheel (spec v0.140 sections 6 and 7; v0.139 D10 to D16). It borrows the hero's stage
 * in place: no Overlay, no route, no focus trap. `useWheel` is called once by the hero and its
 * controller is handed to `RandomButton` (the action row), `WheelLayer` (the stage) and `WheelClose`.
 *
 * Fairness (D10, D14): `drawWheel` picks the winner with ONE unbiased draw over every eligible track
 * when the wheel opens; the other sectors are decoys. The draw is repeated whenever the eligible set
 * changed (while idle, and checked again in the Spin press), and a respin always draws again (D-5),
 * so the winner is always uniform over what is eligible now. No label changes during a spin.
 *
 * Landing (D13) is a TIMER: a plain `setTimeout(delay + spin + 50 ms)` created inside the Spin press.
 * Its handler (`land`) is the only place a spin becomes a result, and it is idempotent (a token and a
 * `landed` flag). Nothing depends on `transitionend`, `animationend`, `requestAnimationFrame`,
 * `IntersectionObserver` or page visibility, so a spin started before the phone is locked still lands
 * and the music changes. Visibility may only shorten the visual hold (D-10).
 */
export function useWheel(): WheelController {
  const { t, lang } = useLang();
  const tier = useMotionTier();
  const toast = useToast();
  const player = usePlayer();
  const { library, status, track, stationId, failed, ad, blocked, playing, loading, wantPlay, issue } = player;
  const { disliked } = useCollection();

  // Eligible set E (5.6): has a src, not failed, not disliked, not the current track. Scope (D15):
  // the current station when it has at least 8 of those, otherwise All music.
  const scope = useMemo<Scope>(() => {
    const hidden = new Set(disliked);
    const all = library.tracks.filter((item) => item.src && !failed.has(item.id) && !hidden.has(item.id) && item.id !== track.id);
    const own = stationId === ALL_STATION ? all : all.filter((item) => item.categories.includes(stationId));
    const widen = stationId !== ALL_STATION && own.length < WHEEL_WIDEN_BELOW;
    const list = widen ? all : own;
    const scopeId = widen ? ALL_STATION : stationId;
    return { scopeId, entries: list.map((item) => ({ id: item.id, key: titleKey(item.title) })), sig: `${scopeId}|${list.map((item) => item.id).join(',')}` };
  }, [library.tracks, failed, disliked, track.id, stationId]);

  const [phase, setPhaseState] = useState<Phase>('closed');
  const [shown, setShownState] = useState<Shown | null>(null);
  const [angle, setAngle] = useState(0);
  const [spin, setSpin] = useState<Spin | null>(null);
  const [adCancelled, setAdCancelled] = useState(false);
  const [plain, setPlain] = useState(false);
  const [fading, setFading] = useState(false);
  const [handback, setHandback] = useState(false);
  const [outcome, setOutcomeState] = useState<Outcome | null>(null);
  const [respin, setRespin] = useState(false);

  // Handlers run from timers and from several presses in one task: the refs are the truth, the
  // state above is what is drawn.
  const phaseRef = useRef<Phase>('closed');
  const shownRef = useRef<Shown | null>(null);
  const outcomeRef = useRef<Outcome | null>(null);
  const angleRef = useRef(0);
  const setPhase = (next: Phase) => {
    phaseRef.current = next;
    setPhaseState(next);
  };
  const setShown = (next: Shown | null) => {
    shownRef.current = next;
    setShownState(next);
  };
  const setOutcome = (next: Outcome | null) => {
    outcomeRef.current = next;
    setOutcomeState(next);
  };
  const setRest = (next: number) => {
    angleRef.current = next;
    setAngle(next);
  };
  const live = useRef({
    scope, ad, tier, ready: status === 'ready', playStation: player.playStation, cueTrack: player.cueTrack, t, lang,
    heavy: loading && wantPlay, trackId: track.id, wantPlay,
  });
  live.current = {
    scope, ad, tier, ready: status === 'ready', playStation: player.playStation, cueTrack: player.cueTrack, t, lang,
    heavy: loading && wantPlay, trackId: track.id, wantPlay,
  };

  const timers = useRef({ land: 0, hold: 0, close: 0, fade: 0 });
  /** Bumped by every spin and every cancel: a landing whose token is old does nothing. */
  const token = useRef(0);
  const landed = useRef(false);
  const seq = useRef(0);
  /** The hold was stopped because `play()` was refused at landing (5.6): the result stays. */
  const heldByBlock = useRef(false);
  /** D-9: presses on "Spin again" before this time (ms, `performance.now()`) are ignored. */
  const guardUntil = useRef(0);
  /** The pointer type of the last pill press (D-15); cleared by every press. */
  const pointerType = useRef('');

  const buttonRef = useRef<HTMLButtonElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  /** A fresh draw from the current scope; null when no wheel can be built from it. */
  const draw = (startAngle?: number): Shown | null => {
    const { scopeId, entries, sig } = live.current.scope;
    const result = drawWheel(entries, SECTORS, cryptoSource);
    // D14: fewer than three distinct titles is not a wheel either.
    if (!result || result.shownIds.length < WHEEL_MIN) return null;
    seq.current += 1;
    // A redraw keeps the wheel where it rests: the start angle is independent of the winner, so
    // any angle is as good as the drawn one, and nothing jumps.
    return { draw: startAngle === undefined ? result : { ...result, startAngle }, scopeId, total: entries.length, sig, seq: seq.current };
  };

  const stopTimers = () => {
    window.clearTimeout(timers.current.land);
    window.clearTimeout(timers.current.hold);
    window.clearTimeout(timers.current.fade);
    timers.current.land = 0;
    timers.current.hold = 0;
    timers.current.fade = 0;
  };

  const finishClose = () => {
    setPhase('closed');
    setShown(null);
    setSpin(null);
    setHandback(false);
    setFading(false);
    setRespin(false);
    setOutcome(null);
  };

  const close = (): boolean => {
    if (phaseRef.current === 'closed' || phaseRef.current === 'closing') return false;
    // The hand-back after a result (not a failed one); everything else is the 140 ms cancel.
    const back = phaseRef.current === 'result' && outcomeRef.current !== 'failed';
    // Also the cancel of a running spin: no landing will follow, playback is untouched.
    token.current += 1;
    stopTimers();
    heldByBlock.current = false;
    // 8.3: focus returns to the button only when it was inside the wheel region (the Close button).
    const active = document.activeElement;
    if (active && (closeRef.current === active || layerRef.current?.contains(active))) buttonRef.current?.focus({ preventScroll: true });
    window.clearTimeout(timers.current.close);
    const l = live.current;
    if (l.tier === 'static') {
      finishClose();
      return true;
    }
    // Visual only: the wheel leaves while the disc comes back.
    setHandback(back);
    setPhase('closing');
    const length = back ? HANDBACK_MS[plain || l.heavy ? 'lite' : speed(l.tier)] : FADE_MS;
    timers.current.close = window.setTimeout(() => {
      if (phaseRef.current !== 'closing') return;
      finishClose();
    }, length);
    return true;
  };
  const closeLatest = useRef(close);
  closeLatest.current = close;

  const holdFor = () => (document.visibilityState === 'hidden' ? 0 : live.current.tier === 'static' ? HOLD_MS.static : HOLD_MS.moving);

  /**
   * D13: the one place a spin becomes a result. Runs from the landing timer; safe to run twice.
   * Every input is a ref read: nothing here waits on a frame, an animation event or visibility.
   */
  const land = (spinToken: number, result: Shown, restAngle: number, wantPlayAtPress: boolean, touch: boolean) => {
    if (spinToken !== token.current || landed.current) return;
    const l = live.current;
    // An ad owns the audio: never land on top of it. The ad effect below resets the wheel (5.6).
    if (l.ad) return;
    landed.current = true;
    timers.current.land = 0;
    const winnerId = result.draw.winnerId;
    const winner = library.tracks.find((item) => item.id === winnerId);
    const title = winner ? displayTitle(winner.title) : '';
    const current = l.trackId === winnerId;
    const pausedInSpin = wantPlayAtPress && !l.wantPlay;
    let next: Outcome = 'played';
    if (current && l.wantPlay) {
      // A9: the winner is already playing (Next reached it during the spin): no restart.
      runCommand({ name: 'announce', text: fill(l.t.wheel.pickedAnnounce, { title }) });
    } else if (pausedInSpin) {
      // A8: the listener paused during the spin. Their pause wins: the winner is cued, not started.
      if (!current) l.cueTrack(winnerId);
      next = 'cued';
      runCommand({ name: 'announce', text: fill(l.t.wheel.cuedAnnounce, { title }) });
    } else {
      // The shell says this sentence instead of "Now playing" when the winner starts (D-13).
      runCommand({ name: 'announce-as', trackId: winnerId, text: fill(l.t.wheel.pickedAnnounce, { title }) });
      // A widened spin plays through All music, so the station chip changes with it (D15).
      l.playStation(result.scopeId, winnerId);
    }
    if (next === 'played' && touch && l.tier !== 'static' && document.visibilityState !== 'hidden') {
      try {
        navigator.vibrate?.(HAPTIC_MS);
      } catch {
        /* no vibration API */
      }
    }
    setOutcome(next);
    // After landing: the animation goes off and the angle is normalised (same resting position).
    setSpin(null);
    setRespin(false);
    setRest(mod360(restAngle));
    setPhase('result');
    guardUntil.current = performance.now() + GUARD_MS;
    timers.current.hold = window.setTimeout(() => closeLatest.current(), holdFor());
  };

  /** Start the rotation of `current` (6.4 for a respin). `touch`: the press was a touch press. */
  const startSpin = (current: Shown, delay: number, again: boolean, touch: boolean) => {
    const l = live.current;
    const swap = l.tier === 'static';
    const pace = speed(l.tier);
    const dur = swap ? STATIC_SPIN_MS : (again ? RESPIN_MS : SPIN_MS)[pace];
    const from = angleRef.current;
    const to = swap ? mod360(finalAngle(current.draw, 0)) : finalAngle({ ...current.draw, startAngle: from }, again ? RESPIN_TURNS : TURNS);
    const length = swap ? STATIC_SPIN_MS : delay + dur + LAND_SLACK_MS;
    token.current += 1;
    const spinToken = token.current;
    const wantPlayAtPress = l.wantPlay;
    landed.current = false;
    heldByBlock.current = false;
    setAdCancelled(false);
    setOutcome(null);
    setRespin(again);
    setPhase('spinning');
    setSpin({ delay, swap, dur, from, to });
    setRest(to);
    // THE landing timer (D13): a plain setTimeout, created here in the press handler. It does not
    // wait for the animation, a frame or a visible page.
    window.clearTimeout(timers.current.land);
    timers.current.land = window.setTimeout(() => land(spinToken, current, to, wantPlayAtPress, touch), length);
  };

  const spinNow = (touch = false) => {
    const l = live.current;
    // A second press during a spin is ignored: exactly one landing, one track change.
    if (phaseRef.current !== 'idle' || l.ad) return;
    let current = shownRef.current;
    if (!current) return;
    let delay = 0;
    // Re-validated at the press (D10): a stale draw is replaced before the animation, labels fade 140 ms.
    if (current.sig !== l.scope.sig) {
      current = draw(mod360(angleRef.current));
      if (!current) {
        closeLatest.current();
        return;
      }
      setShown(current);
      delay = l.tier === 'static' ? 0 : FADE_MS;
    }
    startSpin(current, delay, false, touch);
  };

  /** 6.4: "Spin again" after the guard: always a fresh draw from the current scope, from the rest angle. */
  const respinNow = (touch: boolean) => {
    const l = live.current;
    if (phaseRef.current !== 'result' || l.ad || performance.now() < guardUntil.current) return;
    window.clearTimeout(timers.current.hold);
    timers.current.hold = 0;
    const next = draw(mod360(angleRef.current));
    if (!next) {
      closeLatest.current();
      return;
    }
    setShown(next);
    startSpin(next, l.tier === 'static' ? 0 : FADE_MS, true, touch);
  };

  /** Random: open the wheel, or play directly when there are too few to spin. False when nothing happened. */
  const openWheel = (): boolean => {
    const l = live.current;
    if (phaseRef.current !== 'closed' || l.ad || !l.ready) return false;
    const { entries, scopeId } = l.scope;
    if (entries.length === 0) return false;
    const first = draw();
    if (!first) {
      // 1 or 2 eligible, or fewer than three distinct titles: no wheel, one uniform pick, and say so.
      const id = entries[randomInt(entries.length, cryptoSource)].id;
      l.playStation(scopeId, id);
      toast.show({ message: fill(l.t.wheel.tooFew, { n: formatNumber(entries.length, l.lang) }) });
      return true;
    }
    window.clearTimeout(timers.current.close);
    setPlain(l.tier === 'full' && l.heavy);
    setAdCancelled(false);
    setSpin(null);
    setHandback(false);
    setFading(false);
    setOutcome(null);
    setRespin(false);
    setShown(first);
    setRest(first.draw.startAngle);
    setPhase('idle');
    // Once per open, through the page's one polite live region (8.4).
    runCommand({
      name: 'announce',
      text: fill(l.t.wheel.opened, { n: formatNumber(first.draw.shownIds.length, l.lang), total: formatNumber(first.total, l.lang) }),
    });
    return true;
  };

  const press = () => {
    const touch = pointerType.current === 'touch';
    pointerType.current = '';
    if (phaseRef.current === 'closed') openWheel();
    else if (phaseRef.current === 'idle') spinNow(touch);
    else if (phaseRef.current === 'result') respinNow(touch);
  };

  // Idle and the eligible set changed (track change, dislike, a failed track): redraw, labels fade.
  useEffect(() => {
    if (phaseRef.current !== 'idle' || fading || !shownRef.current || shownRef.current.sig === scope.sig) return;
    const next = draw(mod360(angleRef.current));
    if (next) setShown(next);
    else closeLatest.current();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope.sig, phase, fading]);

  // A11: an ad starts mid-spin. Logically at once: no landing, phase idle, "spin again after this
  // message". Visually a fade-through: the camera fades out while the platter keeps turning, then a
  // 140 ms visual-only timer swaps in the fresh draw and the camera fades back in.
  useEffect(() => {
    if (!ad || phaseRef.current !== 'spinning') return;
    token.current += 1;
    stopTimers();
    const next = draw();
    if (!next) {
      closeLatest.current();
      return;
    }
    setAdCancelled(true);
    setRespin(false);
    setPhase('idle');
    const swapIn = () => {
      timers.current.fade = 0;
      setSpin(null);
      setShown(next);
      setRest(next.draw.startAngle);
      setFading(false);
    };
    if (live.current.tier === 'static') swapIn();
    else {
      setFading(true);
      timers.current.fade = window.setTimeout(swapIn, FADE_MS);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ad]);

  // A10: the winner failed after it started. The card says so once, the spot and outline fade, the
  // hold is NOT restarted, and the engine's own skip decides what plays next (no automatic respin).
  useEffect(() => {
    if (phase !== 'result' || outcomeRef.current !== 'played' || (issue !== 'skipping' && issue !== 'failed')) return;
    setOutcome('failed');
    runCommand({ name: 'announce', text: live.current.t.wheel.failedAfter });
  }, [phase, issue]);

  // `play()` refused at landing: the result stays on the plate and focus moves to PLAY. Once the
  // listener starts it, the normal hold runs and the stage returns.
  useEffect(() => {
    if (phase !== 'result') return;
    if (blocked) {
      window.clearTimeout(timers.current.hold);
      timers.current.hold = 0;
      heldByBlock.current = true;
      runCommand({ name: 'focus-play' });
    } else if (heldByBlock.current && playing) {
      heldByBlock.current = false;
      timers.current.hold = window.setTimeout(() => closeLatest.current(), holdFor());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, blocked, playing]);

  // A language change closes the wheel without changing playback. (A route change unmounts the hero.)
  const lastLang = useRef(lang);
  useEffect(() => {
    if (lastLang.current === lang) return;
    lastLang.current = lang;
    closeLatest.current();
  }, [lang]);

  // `lite`: the backdrop drift pauses while the wheel spins, so the wheel is the only moving layer.
  // Every tier: the backdrop drift and the buffering arc hold still while the wheel is open (section 7).
  useEffect(() => {
    const root = document.documentElement.classList;
    root.toggle('wheel-spinning', phase === 'spinning');
    root.toggle('wheel-open', phase === 'idle' || phase === 'spinning' || phase === 'result');
  }, [phase]);

  // Unmount (route change): every timer goes, including a pending landing: playback is unchanged.
  useEffect(() => {
    const held = timers.current;
    return () => {
      window.clearTimeout(held.land);
      window.clearTimeout(held.hold);
      window.clearTimeout(held.close);
      window.clearTimeout(held.fade);
      document.documentElement.classList.remove('wheel-spinning', 'wheel-open');
    };
  }, []);

  // W opens the wheel and puts focus on the button, so Enter spins; Esc closes it.
  useCommands((command) => {
    if (command.name === 'wheel') {
      if (phaseRef.current === 'closed' && !openWheel()) return false;
      buttonRef.current?.focus({ preventScroll: true });
      return true;
    }
    if (command.name === 'wheel-close') return closeLatest.current();
    return false;
  });

  return {
    open: phase === 'idle' || phase === 'spinning' || phase === 'result',
    mounted: phase !== 'closed' && shown !== null,
    phase,
    plain,
    shown,
    angle,
    spin,
    adCancelled,
    fading,
    handback,
    outcome,
    respin,
    eligible: scope.entries.length,
    press,
    spinNow,
    close,
    notePointer: (type: string) => {
      pointerType.current = type;
    },
    buttonRef,
    layerRef,
    closeRef,
  };
}

/**
 * Random / Spin: ONE element in the reserved 148 x 48px slot of the action row, so the row never
 * moves and focus stays on it before, during and after a spin (D16, criterion 22).
 *
 *   closed    quiet pill "Random", `aria-expanded="false"`
 *   idle      filled `--foreground` pill "Spin" (the brand gradient stays on PLAY only, D23)
 *   spinning  "Spinning…", `aria-busy`, `aria-disabled`: presses are ignored
 *   result    "Spin again", filled; presses are ignored for 600 ms (D-9), then a press respins
 *
 * During an ad it is ad-disabled (focusable, described by the plate when the wheel is open, else by
 * the page's ad line). With nothing eligible it is dimmed and described by `wheel.nothing`.
 */
export function RandomButton({ wheel }: { wheel: WheelController }) {
  const { t } = useLang();
  const { status, ad } = usePlayer();
  const { phase } = wheel;
  const spinning = phase === 'spinning';
  const nothing = status === 'ready' && wheel.eligible === 0 && phase === 'closed';
  const off = ad || spinning || nothing;
  const result = phase === 'result';
  const label = phase === 'idle' ? t.wheel.spin : spinning ? t.wheel.spinning : result ? t.wheel.again : t.wheel.open;
  const filled = phase === 'idle' || spinning || result;
  return (
    <>
      <button
        ref={wheel.buttonRef}
        type="button"
        data-slot="random"
        disabled={status !== 'ready'}
        aria-expanded={wheel.open}
        aria-busy={spinning || undefined}
        aria-disabled={off || undefined}
        aria-describedby={ad ? (wheel.open ? WHEEL_PLATE_ID : AD_STATUS_ID) : nothing ? WHEEL_NOTHING_ID : undefined}
        onPointerDown={(e) => wheel.notePointer(e.pointerType)}
        onClick={off ? undefined : wheel.press}
        className={cn('random-btn tip-host', filled && 'is-spin', off && 'is-off')}
      >
        {!filled && <Dices className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />}
        <span key={label} className="truncate icon-swap">
          {label}
        </span>
        {nothing && (
          <span aria-hidden="true" className="tip">
            {t.wheel.nothing}
          </span>
        )}
      </button>
      {/* Out of the flow (display: none / fixed, zero height): the row holds exactly one 148 x 48px box. */}
      <span id={WHEEL_NOTHING_ID} hidden>
        {t.wheel.nothing}
      </span>
    </>
  );
}

/** Close, in the stage's end corner while the wheel is open (also cancels a running spin). */
export function WheelClose({ wheel }: { wheel: WheelController }) {
  const { t } = useLang();
  return (
    <IconButton ref={wheel.closeRef} label={t.wheel.close} onClick={() => wheel.close()} className="tip-down tip-end text-[var(--muted-foreground)]">
      <X className="h-5 w-5" aria-hidden="true" />
    </IconButton>
  );
}

/** Outline of one sector of `s` degrees centred on the pointer (3 o'clock), in a -100..100 box. */
function sectorPath(s: number): string {
  const half = (s / 2) * (Math.PI / 180);
  const at = (r: number, a: number) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  const inner = 19;
  const outer = 98.5;
  return `M${at(inner, -half)} L${at(outer, -half)} A${outer} ${outer} 0 0 1 ${at(outer, half)} L${at(inner, half)} A${inner} ${inner} 0 0 0 ${at(inner, -half)} Z`;
}

/**
 * The Dial (spec v0.140 D-1, sections 3, 4, 5): one big record platter, 2S wide with its centre just
 * left of the stage window, so the window shows a close-up of the sectors near the stylus (3 o'clock).
 * Labels lie on their spokes and read hub-outwards, upright at the stylus; nothing is inverted.
 *
 *   .wheel-stage        the window (S x S, radius 28px, clipped); `is-idle | is-spinning | is-result`
 *     .wheel-cam        open / hand-back camera (transform, opacity)
 *       .wheel-shot     the two-shot camera during a spin: pulls back to show the whole circle
 *         .wheel        THE rotating layer (`role="img"`, `dir="ltr"`: never mirrored); inline rotation
 *           .wheel-face   keyed by draw: per sector a divider, a peg, a cover-hue halo, the label, a medallion
 *           .wheel-hub    pointer-only second Spin target (idle only)
 *         .wheel-sheen .wheel-rimlight .wheel-spot .wheel-win .wheel-pointer (the stylus)   static
 *     .wheel-fades      top and bottom 24% of the window
 *     .wheel-ping / .wheel-fly   the landing (result only; the fly on `full` only)
 *   .wheel-plate        idle: what plays now + the count; result: the card (D-7)
 *
 * Geometry (lib/wheel.ts): at rotation 0 sector i spans [i*s, (i+1)*s) clockwise from the stylus
 * and its label lies on the spoke at (i + 0.5)*s, so the winner rests horizontal beside the stylus.
 * `data-win-index` is rendered only after landing, so the DOM reveals nothing before the result.
 *
 * No drag, no flick, no pointer-move handlers, `touch-action: auto`: a vertical drag that starts on
 * the wheel scrolls the page. The names are also a visually hidden ordered list (never announced).
 */
export function WheelLayer({ wheel }: { wheel: WheelController }) {
  const { t, lang } = useLang();
  const { library, track, station, playing, ad, status, durations } = usePlayer();
  const tier = useMotionTier();
  const { shown, phase, spin } = wheel;
  const byId = useMemo(() => new Map<string, Track>(library.tracks.map((item) => [item.id, item])), [library.tracks]);
  if (!shown) return null;

  const ids = shown.draw.shownIds;
  const count = ids.length;
  const s = 360 / count;
  const items = ids.map((id) => byId.get(id)).filter((item): item is Track => Boolean(item));

  const shownN = formatNumber(count, lang);
  const total = formatNumber(shown.total, lang);
  const countText = count >= shown.total ? fill(t.wheel.countAll, { n: shownN }) : fill(t.wheel.count, { n: shownN, total });
  const scopeName = shown.scopeId === ALL_STATION ? t.player.allMusic : stationName(station, lang, t);
  const [fromBefore, fromAfter = ''] = t.wheel.from.split('{name}');

  // The result stays on screen through the hand-back (it is what flies back to the record).
  const outcome = wheel.outcome;
  const result = outcome !== null && (phase === 'result' || phase === 'closing');
  const winner = byId.get(shown.draw.winnerId);
  const hasTrack = status === 'ready' && Boolean(track.src);

  let plate: ReactNode;
  if (ad) {
    plate = (
      <p key="ad" className="wheel-plate-line">
        {wheel.adCancelled ? t.wheel.adCancelled : t.player.adStatus}
      </p>
    );
  } else if (result && winner) {
    // The result card (D-7): row 1 = equaliser + eyebrow + " · " + meta, row 2 = the title.
    const eyebrow = outcome === 'failed' ? t.wheel.failedAfter : outcome === 'cued' ? t.wheel.cued : t.wheel.picked;
    const meta = outcome === 'failed' ? '' : trackMeta(winner, trackDuration(winner, durations), lang, t);
    plate = (
      <>
        <p key={`row-${outcome}`} className="wheel-card-row np-text-in">
          {outcome === 'played' && <Equalizer active={playing} bars={3} className="wheel-plate-eq" />}
          <span className="wheel-card-eyebrow">{eyebrow}</span>
          {meta && (
            <span className="wheel-card-meta">
              {' · '}
              <bdi>{meta}</bdi>
            </span>
          )}
        </p>
        <p key={`title-${winner.id}`} dir="auto" className="wheel-card-title np-text-in">
          <bdi>{displayTitle(winner.title)}</bdi>
        </p>
      </>
    );
  } else {
    const [before, after = ''] = t.wheel.nowLine.split('{title}');
    plate = (
      <>
        <p key={hasTrack ? 'now' : 'none'} className={cn('wheel-plate-line', hasTrack && 'is-now')}>
          {hasTrack && (
            <>
              <Equalizer active={playing} bars={3} className="wheel-plate-eq" />
              <span className="wheel-plate-now">
                {before}
                <bdi>{displayTitle(track.title)}</bdi>
                {after}
              </span>
            </>
          )}
        </p>
        <p className="wheel-plate-meta">
          {countText}
          {' · '}
          {fromBefore}
          <bdi>{scopeName}</bdi>
          {fromAfter}
        </p>
      </>
    );
  }

  // The winner's spoke rests `jitter` of a sector from the stylus: the spot, outline and fly follow it.
  const rest = -shown.draw.jitter * s;
  const restRad = (rest * Math.PI) / 180;
  const stageStyle = {
    '--fx': (-4 + 83 * Math.cos(restRad)).toFixed(2),
    '--fy': (50 + 83 * Math.sin(restRad)).toFixed(2),
  } as CSSProperties & Record<string, string>;
  if (spin && !spin.swap) {
    stageStyle['--from'] = `${spin.from.toFixed(3)}deg`;
    stageStyle['--to'] = `${spin.to.toFixed(3)}deg`;
    stageStyle['--wheel-dur'] = `${spin.dur}ms`;
    stageStyle['--spin-delay'] = `${spin.delay}ms`;
  }
  const spinning = Boolean(spin && !spin.swap);
  const landedOn = result && outcome !== 'failed';

  return (
    <div ref={wheel.layerRef} className={cn('wheel-layer', phase === 'closing' && 'is-closing', phase === 'closing' && wheel.handback && 'is-handback')}>
      <div
        className={cn(
          'wheel-stage',
          phase === 'idle' && !spinning && 'is-idle',
          spinning && 'is-spinning',
          result && 'is-result',
          result && outcome === 'cued' && 'is-cued',
          result && outcome === 'failed' && 'is-failed',
        )}
        style={stageStyle}
      >
        <div className={cn('wheel-cam', wheel.fading && 'is-fading')}>
          <div className="wheel-shot">
            {/* dir="ltr": the wheel, its stylus and its rotation never mirror (8.5). */}
            <div
              role="img"
              aria-label={fill(t.wheel.imgLabel, { n: shownN, total })}
              dir="ltr"
              className={cn('wheel wheel-big', spin?.swap && 'is-swapping')}
              style={{ transform: `rotate(${wheel.angle.toFixed(3)}deg)` }}
            >
              <div key={shown.seq} className="wheel-face">
                {items.map((item, i) => (
                  <span
                    key={item.id}
                    className="wheel-seg"
                    style={{ '--spoke': `${((i + 0.5) * s).toFixed(3)}deg`, '--half': `${(s / 2).toFixed(3)}deg`, '--h': coverHue(item) } as CSSProperties}
                  >
                    <i className="wheel-div" />
                    <b className="wheel-peg" />
                    <span className="wheel-halo" />
                    <span dir="auto" className="wheel-label">
                      <span>
                        <bdi>{displayTitle(item.title)}</bdi>
                      </span>
                    </span>
                    <span className="wheel-med">
                      <TrackArt track={item} variant="label" className="h-full w-full" />
                    </span>
                  </span>
                ))}
              </div>
              <span
                aria-hidden="true"
                tabIndex={-1}
                className="wheel-hub"
                onClick={(e) => wheel.spinNow((e.nativeEvent as PointerEvent).pointerType === 'touch')}
              />
            </div>
            <span aria-hidden="true" className="wheel-big wheel-sheen" />
            <span aria-hidden="true" className="wheel-big wheel-rimlight" />
            <span
              aria-hidden="true"
              className="wheel-big wheel-spot"
              style={{ background: `conic-gradient(from ${(90 + s / 2).toFixed(3)}deg, rgb(0 0 0 / 0.62) 0 ${(360 - s).toFixed(3)}deg, transparent ${(360 - s).toFixed(3)}deg 360deg)`, rotate: `${rest.toFixed(3)}deg` }}
            />
            <svg aria-hidden="true" viewBox="-100 -100 200 200" className="wheel-big wheel-win" data-win-index={result ? shown.draw.winnerIndex : undefined}>
              <path d={sectorPath(s)} transform={`rotate(${rest.toFixed(3)})`} />
            </svg>
            <span aria-hidden="true" className="wheel-pointer" />
          </div>
        </div>
        <span aria-hidden="true" className="wheel-fades" />
        {landedOn && outcome === 'played' && <span aria-hidden="true" className="wheel-ping" />}
        {landedOn && winner && tier === 'full' && (
          <span aria-hidden="true" className="wheel-fly">
            <TrackArt track={winner} variant="label" className="h-full w-full" />
          </span>
        )}
      </div>

      {/* The same names for assistive tech, in sector order, never auto-announced. */}
      <ol aria-label={t.wheel.namesList} className="sr-only">
        {items.map((item) => (
          <li key={item.id}>
            <bdi>{displayTitle(item.title)}</bdi>
          </li>
        ))}
      </ol>

      {/* Plain text on purpose (not a live region): the landing is announced once, by the wheel (D-13). A tap on the card returns at once. */}
      <div id={WHEEL_PLATE_ID} className={cn('wheel-plate', result && 'is-result', result && `is-${outcome}`)} onClick={result ? () => wheel.close() : undefined}>
        {plate}
      </div>
    </div>
  );
}
