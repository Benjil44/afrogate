import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { Dices, X } from 'lucide-react';
import { Equalizer } from '@/components/equalizer';
import { useToast } from '@/components/toast';
import { IconButton } from '@/components/transport';
import { fill, formatNumber, useLang } from '@/i18n';
import { useCollection } from '@/lib/collection';
import { runCommand, useCommands } from '@/lib/commands';
import { AD_STATUS_ID } from '@/lib/ids';
import { coverHue, stationName, usePlayer } from '@/lib/player';
import { displayTitle, titleKey } from '@/lib/title';
import { ALL_STATION, type Track } from '@/lib/tracks';
import { cn } from '@/lib/utils';
import { WHEEL_MIN, WHEEL_WIDEN_BELOW, cryptoSource, drawWheel, finalAngle, randomInt, type WheelDraw, type WheelEntry } from '@/lib/wheel';
import { useMotionTier } from '@/motion/provider';

/** The plate under the wheel: Spin is described by it during an ad (spec 5, "ad-disabled"). */
const WHEEL_PLATE_ID = 'wheel-plate';
/** Hidden reason for the dimmed Random button when nothing can be drawn. */
const WHEEL_NOTHING_ID = 'wheel-nothing';
/** D11: 12 sectors when the wheel is at least this wide, otherwise 8. Read once per open. */
const DENSE_FROM_PX = 320;
/** Spin length per tier. MUST equal `--wheel-dur` in styles.css (3800 ms on `full`, 2600 ms on `lite`). */
const SPIN_MS = { full: 3800, lite: 2600 } as const;
/** Full turns before the wheel settles (section 7). */
const TURNS = { full: 4, lite: 3 } as const;
/** D13: the landing timer runs this long past the visual spin. */
const LAND_SLACK_MS = 50;
/** D28: on `static` there is no rotation: two 140 ms opacity fades, landing at 280 ms. */
const STATIC_SPIN_MS = 280;
/** `--dur-1`: label fade of a redraw, and the wheel's exit. */
const FADE_MS = 140;
/** `--hold`: how long the result stays before the stage returns to the disc (D16). */
const HOLD_MS = { moving: 1400, static: 1600 } as const;

/**
 * closed    the disc; the button reads "Random"
 * idle      the wheel at its random start angle; the button reads "Spin"
 * spinning  the wheel turns; the button reads "Spinning…" and ignores presses
 * result    landed: the winner plays, outline on its sector, plate shows it; held for `--hold`
 * closing   140 ms exit of the wheel while the disc comes back (visual only)
 */
type Phase = 'closed' | 'idle' | 'spinning' | 'result' | 'closing';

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

export interface WheelController {
  /** The wheel covers the stage (idle, spinning or result): the hero hides the slots under it. */
  open: boolean;
  /** The wheel layer is in the DOM (also during its 140 ms exit). */
  mounted: boolean;
  phase: Phase;
  /** On `full` while audio is loading the open / close use the opacity-only form (section 7). */
  plain: boolean;
  shown: Shown | null;
  /** Rotation of the wheel in degrees (clockwise). */
  angle: number;
  /** Set while the rotation is animating: `delay` is the label fade of a redraw at the press. */
  spin: { delay: number; swap: boolean } | null;
  /** The last spin was cancelled by an ad (plate copy). */
  adCancelled: boolean;
  /** Eligible tracks right now (0 = Random is dimmed with a reason). */
  eligible: number;
  /** The Random / Spin button: open, spin, or (in the result) return. */
  press: () => void;
  /** The hub: a pointer-only second Spin target. */
  spinNow: () => void;
  /** Close (also cancels a running spin without changing playback). True when something closed. */
  close: () => boolean;
  buttonRef: RefObject<HTMLButtonElement | null>;
  probeRef: RefObject<HTMLSpanElement | null>;
  layerRef: RefObject<HTMLDivElement | null>;
  closeRef: RefObject<HTMLButtonElement | null>;
}

function mod360(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

/**
 * The random wheel (spec 5.6, D10 to D16, section 7). It borrows the hero's stage in place: no
 * Overlay, no route, no focus trap. `useWheel` is called once by the hero and its controller is
 * handed to `RandomButton` (the action row), `WheelLayer` (the stage) and `WheelClose` (the corner).
 *
 * Fairness (D10, D14): `drawWheel` picks the winner with ONE unbiased draw over every eligible track
 * when the wheel opens; the other sectors are decoys. The draw is repeated whenever the eligible set
 * changed (while idle, and checked again in the Spin press), so the winner is always uniform over
 * what is eligible now. No label changes during a spin. The component has no say in who wins.
 *
 * Landing (D13) is a TIMER: a plain `setTimeout(spin + 50 ms)` created inside the Spin press. Its
 * handler is the only place that starts the winner, shows the result and schedules the return, and
 * it is idempotent (a token and a `landed` flag). Nothing depends on `transitionend`,
 * `requestAnimationFrame`, `IntersectionObserver` or page visibility, so a spin started before the
 * phone is locked or the tab is hidden still lands and the music changes.
 */
export function useWheel(): WheelController {
  const { t, lang } = useLang();
  const tier = useMotionTier();
  const toast = useToast();
  const player = usePlayer();
  const { library, status, track, stationId, failed, ad, blocked, playing, loading, wantPlay } = player;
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
  const [spin, setSpin] = useState<WheelController['spin']>(null);
  const [adCancelled, setAdCancelled] = useState(false);
  const [plain, setPlain] = useState(false);

  // Handlers run from timers and from several presses in one task: the refs are the truth, the
  // state above is what is drawn.
  const phaseRef = useRef<Phase>('closed');
  const shownRef = useRef<Shown | null>(null);
  const setPhase = (next: Phase) => {
    phaseRef.current = next;
    setPhaseState(next);
  };
  const setShown = (next: Shown | null) => {
    shownRef.current = next;
    setShownState(next);
  };
  const live = useRef({ scope, ad, tier, ready: status === 'ready', playStation: player.playStation, t, lang, heavy: loading && wantPlay });
  live.current = { scope, ad, tier, ready: status === 'ready', playStation: player.playStation, t, lang, heavy: loading && wantPlay };

  const timers = useRef({ land: 0, hold: 0, close: 0 });
  /** Bumped by every spin and every cancel: a landing whose token is old does nothing. */
  const token = useRef(0);
  const landed = useRef(false);
  const sectors = useRef(8);
  const seq = useRef(0);
  /** The hold was stopped because `play()` was refused at landing (5.6): the result stays. */
  const heldByBlock = useRef(false);

  const buttonRef = useRef<HTMLButtonElement>(null);
  const probeRef = useRef<HTMLSpanElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  /** A fresh draw from the current scope; null when no wheel can be built from it. */
  const draw = (startAngle?: number): Shown | null => {
    const { scopeId, entries, sig } = live.current.scope;
    const result = drawWheel(entries, sectors.current, cryptoSource);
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
    timers.current.land = 0;
    timers.current.hold = 0;
  };

  const close = (): boolean => {
    if (phaseRef.current === 'closed' || phaseRef.current === 'closing') return false;
    // Also the cancel of a running spin: no landing will follow, playback is untouched.
    token.current += 1;
    stopTimers();
    heldByBlock.current = false;
    // 8.3: focus returns to the button only when it was inside the wheel region (the Close button).
    const active = document.activeElement;
    if (active && (closeRef.current === active || layerRef.current?.contains(active))) buttonRef.current?.focus({ preventScroll: true });
    window.clearTimeout(timers.current.close);
    if (live.current.tier === 'static') {
      setPhase('closed');
      setShown(null);
      setSpin(null);
      return true;
    }
    // Visual only: the wheel fades out (still turning, if it was) while the disc comes back.
    setPhase('closing');
    timers.current.close = window.setTimeout(() => {
      if (phaseRef.current !== 'closing') return;
      setPhase('closed');
      setShown(null);
      setSpin(null);
    }, FADE_MS);
    return true;
  };
  const closeLatest = useRef(close);
  closeLatest.current = close;

  /** D13: the one place a spin becomes a result. Runs from the landing timer; safe to run twice. */
  const land = (spinToken: number, result: Shown, restAngle: number) => {
    if (spinToken !== token.current || landed.current) return;
    // An ad owns the audio: never land on top of it. The ad effect below resets the wheel (5.6).
    if (live.current.ad) return;
    landed.current = true;
    timers.current.land = 0;
    // A widened spin plays through All music, so the station chip changes with it (D15).
    live.current.playStation(result.scopeId, result.draw.winnerId);
    // After landing: the transition goes off and the angle is normalised (same resting position).
    setSpin(null);
    setAngle(mod360(restAngle));
    setPhase('result');
    timers.current.hold = window.setTimeout(() => closeLatest.current(), live.current.tier === 'static' ? HOLD_MS.static : HOLD_MS.moving);
  };

  const spinNow = () => {
    const l = live.current;
    // A second press during a spin is ignored: exactly one landing, one track change.
    if (phaseRef.current !== 'idle' || l.ad) return;
    let current = shownRef.current;
    if (!current) return;
    let delay = 0;
    // Re-validated at the press (D10): a stale draw is replaced before the animation, labels fade 140 ms.
    if (current.sig !== l.scope.sig) {
      current = draw(mod360(current.draw.startAngle));
      if (!current) {
        closeLatest.current();
        return;
      }
      setShown(current);
      delay = l.tier === 'static' ? 0 : FADE_MS;
    }
    const swap = l.tier === 'static';
    const target = swap ? mod360(finalAngle(current.draw, 0)) : finalAngle(current.draw, TURNS[l.tier === 'full' ? 'full' : 'lite']);
    const length = swap ? STATIC_SPIN_MS : delay + SPIN_MS[l.tier === 'full' ? 'full' : 'lite'] + LAND_SLACK_MS;
    token.current += 1;
    const spinToken = token.current;
    landed.current = false;
    heldByBlock.current = false;
    setAdCancelled(false);
    setPhase('spinning');
    setSpin({ delay, swap });
    setAngle(target);
    // THE landing timer (D13): a plain setTimeout, created here in the press handler. It does not
    // wait for the animation, a frame or a visible page.
    const result = current;
    window.clearTimeout(timers.current.land);
    timers.current.land = window.setTimeout(() => land(spinToken, result, target), length);
  };

  /** Random: open the wheel, or play directly when there are too few to spin. False when nothing happened. */
  const openWheel = (): boolean => {
    const l = live.current;
    if (phaseRef.current !== 'closed' || l.ad || !l.ready) return false;
    const { entries, scopeId } = l.scope;
    if (entries.length === 0) return false;
    // D11: the sector count follows the wheel's diameter, read once per open.
    sectors.current = (probeRef.current?.offsetWidth ?? 0) >= DENSE_FROM_PX ? 12 : 8;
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
    setShown(first);
    setAngle(first.draw.startAngle);
    setPhase('idle');
    // Once per open, through the page's one polite live region (8.4).
    runCommand({
      name: 'announce',
      text: fill(l.t.wheel.opened, { n: formatNumber(first.draw.shownIds.length, l.lang), total: formatNumber(first.total, l.lang) }),
    });
    return true;
  };

  const press = () => {
    if (phaseRef.current === 'closed') openWheel();
    else if (phaseRef.current === 'idle') spinNow();
    else if (phaseRef.current === 'result') close(); // skips the hold
  };

  // Idle and the eligible set changed (track change, dislike, a failed track): redraw, labels fade.
  useEffect(() => {
    if (phaseRef.current !== 'idle' || !shownRef.current || shownRef.current.sig === scope.sig) return;
    const next = draw(mod360(shownRef.current.draw.startAngle));
    if (next) setShown(next);
    else closeLatest.current();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope.sig, phase]);

  // An ad starts mid-spin: the spin is cancelled before any result; the wheel resets (5.6).
  useEffect(() => {
    if (!ad || phaseRef.current !== 'spinning') return;
    token.current += 1;
    stopTimers();
    const next = draw();
    if (!next) {
      closeLatest.current();
      return;
    }
    setSpin(null);
    setShown(next);
    setAngle(next.draw.startAngle);
    setAdCancelled(true);
    setPhase('idle');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ad]);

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
      timers.current.hold = window.setTimeout(() => closeLatest.current(), live.current.tier === 'static' ? HOLD_MS.static : HOLD_MS.moving);
    }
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
    eligible: scope.entries.length,
    press,
    spinNow,
    close,
    buttonRef,
    probeRef,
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
 *   result    "Random" again; a press skips the hold and returns to the disc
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
  const label = phase === 'idle' ? t.wheel.spin : spinning ? t.wheel.spinning : t.wheel.open;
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
        onClick={off ? undefined : wheel.press}
        className={cn('random-btn tip-host', (phase === 'idle' || spinning) && 'is-spin', off && 'is-off')}
      >
        {phase !== 'idle' && !spinning && <Dices className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />}
        <span className="truncate">{label}</span>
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
      {/* Measures `--wheel` (the diameter the wheel will have) at the moment it opens: D11. */}
      <span ref={wheel.probeRef} aria-hidden="true" className="wheel-probe" />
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
 * The wheel and its plate, laid over the hero's disc, title, status and seek slots (which keep
 * their boxes, hidden and inert). Section 7, "Wheel construction":
 *
 *   .wheel-stage    square, --wheel; opens and closes around the disc's centre
 *     .wheel-shadow   static
 *     .wheel          the ONE rotating layer (`role="img"`, `dir="ltr"`: never mirrored)
 *       .wheel-face     keyed by draw: N hard-stop sectors, the rim of cover hues, the labels
 *       .wheel-hub      18% disc: pointer-only second Spin target
 *     .wheel-win      static amber outline of the sector at the pointer; shown at landing
 *     .wheel-pointer  static notch at 3 o'clock, physical right in both languages (D12)
 *   .wheel-plate    what is playing now and what the wheel holds; the winner after landing
 *
 * Geometry (lib/wheel.ts): at rotation 0 sector i spans [i*s, (i+1)*s) clockwise from the pointer
 * and its label lies on the spoke at (i + 0.5)*s. Every label has the same orientation along its
 * spoke, reading from the hub outwards, so the winner rests horizontal and upright beside the
 * pointer; nothing is flipped. The wheel only ever turns clockwise.
 *
 * No drag, no flick, no pointer-move handlers, `touch-action: auto`: a vertical drag that starts on
 * the wheel scrolls the page. The names are also a visually hidden ordered list (never announced).
 */
export function WheelLayer({ wheel }: { wheel: WheelController }) {
  const { t, lang } = useLang();
  const { library, track, station, playing, ad, status } = usePlayer();
  const { shown, phase, spin } = wheel;
  const byId = useMemo(() => new Map<string, Track>(library.tracks.map((item) => [item.id, item])), [library.tracks]);
  if (!shown) return null;

  const ids = shown.draw.shownIds;
  const count = ids.length;
  const s = 360 / count;
  const items = ids.map((id) => byId.get(id)).filter((item): item is Track => Boolean(item));
  // Alternating tones; with an odd count the last sector takes a third tone so no two neighbours match.
  const tone = (i: number) => (count % 2 === 1 && i === count - 1 ? 'var(--wheel-c)' : i % 2 ? 'var(--wheel-b)' : 'var(--wheel-a)');
  const sectorStops = ids.map((_, i) => `${tone(i)} ${(i * s).toFixed(3)}deg ${((i + 1) * s).toFixed(3)}deg`).join(', ');
  const rimStops = items.map((item, i) => `oklch(0.57 0.13 ${coverHue(item)}) ${(i * s).toFixed(3)}deg ${((i + 1) * s).toFixed(3)}deg`).join(', ');

  const shownN = formatNumber(count, lang);
  const total = formatNumber(shown.total, lang);
  const countText = count >= shown.total ? fill(t.wheel.countAll, { n: shownN }) : fill(t.wheel.count, { n: shownN, total });
  const scopeName = shown.scopeId === ALL_STATION ? t.player.allMusic : stationName(station, lang, t);
  const [fromBefore, fromAfter = ''] = t.wheel.from.split('{name}');

  const result = phase === 'result';
  const winner = byId.get(shown.draw.winnerId);
  const hasTrack = status === 'ready' && Boolean(track.src);
  // Plate line 1: the ad reason, the winner, or what is playing now (criterion 29).
  let line: ReactNode;
  let lineKey: string;
  if (ad) {
    line = wheel.adCancelled ? t.wheel.adCancelled : t.player.adStatus;
    lineKey = 'ad';
  } else if (result && winner) {
    line = <bdi>{displayTitle(winner.title)}</bdi>;
    lineKey = `win-${winner.id}`;
  } else if (hasTrack) {
    const [before, after = ''] = t.wheel.nowLine.split('{title}');
    line = (
      <>
        <Equalizer active={playing} bars={3} className="wheel-plate-eq" />
        <span className="wheel-plate-now">
          {before}
          <bdi>{displayTitle(track.title)}</bdi>
          {after}
        </span>
      </>
    );
    lineKey = 'now';
  } else {
    line = null;
    lineKey = 'none';
  }

  const wheelStyle: CSSProperties = { transform: `rotate(${wheel.angle.toFixed(3)}deg)` };
  if (spin && !spin.swap && spin.delay) wheelStyle.transitionDelay = `${spin.delay}ms`;

  return (
    <div ref={wheel.layerRef} className={cn('wheel-layer', phase === 'closing' && 'is-closing')}>
      <div className="wheel-stage">
        <span aria-hidden="true" className="wheel-shadow" />
        {/* dir="ltr": the wheel, its pointer and its rotation never mirror (8.5). */}
        <div
          role="img"
          aria-label={fill(t.wheel.imgLabel, { n: shownN, total })}
          dir="ltr"
          className={cn('wheel', count > 8 && 'is-dense', spin && (spin.swap ? 'is-swapping' : 'is-spinning'))}
          style={wheelStyle}
        >
          <div key={shown.seq} className="wheel-face">
            <span className="wheel-sectors" style={{ background: `conic-gradient(from 90deg, ${sectorStops})` }} />
            <span className="wheel-rim" style={{ background: `conic-gradient(from 90deg, ${rimStops})` }} />
            {items.map((item, i) => (
              <span key={item.id} dir="auto" className="wheel-label" style={{ '--spoke': `${((i + 0.5) * s).toFixed(3)}deg` } as CSSProperties}>
                <bdi>{displayTitle(item.title)}</bdi>
              </span>
            ))}
          </div>
          <span aria-hidden="true" tabIndex={-1} className="wheel-hub" onClick={wheel.spinNow} />
        </div>
        <svg
          aria-hidden="true"
          viewBox="-100 -100 200 200"
          className={cn('wheel-win', result && 'is-on')}
        >
          {/* The winner's spoke rests `jitter` of a sector away from the pointer: the outline follows it. */}
          <path d={sectorPath(s)} transform={`rotate(${(-shown.draw.jitter * s).toFixed(3)})`} />
        </svg>
        <span aria-hidden="true" className="wheel-pointer" />
      </div>

      {/* The same names for assistive tech, in sector order, never auto-announced. */}
      <ol aria-label={t.wheel.namesList} className="sr-only">
        {items.map((item) => (
          <li key={item.id}>
            <bdi>{displayTitle(item.title)}</bdi>
          </li>
        ))}
      </ol>

      {/* Plain text on purpose (not a live region): the landing is announced once, as "Now playing". A tap during the hold returns at once. */}
      <div id={WHEEL_PLATE_ID} className={cn('wheel-plate', result && 'is-result')} onClick={result ? () => wheel.close() : undefined}>
        <p key={lineKey} dir={result && !ad ? 'auto' : undefined} className={cn('wheel-plate-line', lineKey === 'now' && 'is-now')}>
          {line}
        </p>
        <p className="wheel-plate-meta">
          {countText}
          {' · '}
          {fromBefore}
          <bdi>{scopeName}</bdi>
          {fromAfter}
        </p>
      </div>
    </div>
  );
}
