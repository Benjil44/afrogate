import { useEffect, useRef, useState } from 'react';
import { TrackArt } from '@/components/art';
import { useLang } from '@/i18n';
import type { Track } from '@/lib/tracks';
import { useMotionTier } from '@/motion/provider';
import { cn } from '@/lib/utils';

/**
 * States of the record (spec 5.3). `playing` is the only one that turns; `buffering` is entered by
 * the hero only after 400 ms of continuous stall (D17) and left at once.
 */
export type DiscState = 'idle' | 'playing' | 'paused' | 'buffering' | 'issue' | 'ad';

/** Must equal `--disc-coast` in styles.css: how long `will-change` stays on the coasting layer. */
const COAST_MS = 700;
/** `--dur-2`: the record's return when the wheel closes. Must match `.disc-stage.is-returning`. */
const RETURN_MS = 280;
/** Label change (section 7): the old label fades out for this long while the new one fades in. Must match `.disc-label-layer.is-out`. */
const LABEL_OUT_MS = 200;

/** What the centre label shows: a track's art, or the neutral plum (with the word during an ad). */
interface LabelFace {
  key: string;
  track: Track | null;
  ad: boolean;
}

function LabelLayer({ face, word, className }: { face: LabelFace; word: string; className?: string }) {
  return (
    <span className={cn('disc-label-layer', className)}>
      {face.track ? (
        <TrackArt track={face.track} variant="label" className="h-full w-full" />
      ) : (
        // Neutral plum label: library loading / empty, and during an ad (the word only).
        <span className="art art-label art-neutral relative block h-full w-full overflow-hidden rounded-full">{face.ad && <span className="art-label-word">{word}</span>}</span>
      )}
    </span>
  );
}

/**
 * The hero record (spec section 7, "Disc construction"). Back to front:
 *
 *   .disc-shadow  static   contact shadow (a radial gradient, no blur)
 *   .disc-glow    static   `full` only: --amb-glow, opacity follows the analyser `--level`
 *   .disc-body    static   vinyl + grooves + 1px rim light
 *   .disc-coast   transition  rotate 70deg at rest, 0deg while spinning (spin-up / spin-down)
 *     .disc-spin  animation   one turn per 1800 ms, paused at rest
 *       .disc-gaps / .disc-label / .disc-spindle
 *   .disc-sheen   static   two opposed wedges at the key-light angle (never mirrored)
 *   .disc-ring    static   2px state ring: hairline, amber (playing / buffering) or destructive
 *
 * Everything is CSS on the compositor: no rAF, no timers on the audio path. The spin is also paused
 * by CSS alone while the tab is hidden (`html.is-hidden`, set by the engine) or the stage is off
 * screen (`html.hero-off`, set by the dock's IntersectionObserver); those signals only gate visuals.
 *
 * Tap-only (D31): a tap toggles play; no drag, no pointer-move handlers, `touch-action: auto`, so a
 * vertical drag that starts on the record scrolls the page. Decorative for assistive tech
 * (`aria-hidden`, not focusable): PLAY is the accessible control. Never mirrored in RTL.
 *
 * `covered`: the wheel is open over the stage. The record fades out (140 ms), stops turning and
 * gives up `will-change`, so the disc and the wheel are never both promoted (section 7).
 */
export function Disc({
  id,
  track,
  state,
  covered = false,
  onPress,
}: {
  id?: string;
  track: Track;
  state: DiscState;
  /** The wheel has borrowed the stage (5.3 "Wheel open"): the record is hidden and paused, never promoted. */
  covered?: boolean;
  /** Undefined = nothing to play (library not ready, empty queue). */
  onPress?: () => void;
}) {
  const { t } = useLang();
  const tier = useMotionTier();
  const spinning = state === 'playing' && !covered;

  // `will-change` on the coasting layer only for the 700 ms of a spin-up / spin-down (visual only).
  const [coasting, setCoasting] = useState(false);
  const wasSpinning = useRef(spinning);
  useEffect(() => {
    if (wasSpinning.current === spinning) return;
    wasSpinning.current = spinning;
    if (tier === 'static') return;
    setCoasting(true);
    const timer = window.setTimeout(() => setCoasting(false), COAST_MS);
    return () => window.clearTimeout(timer);
  }, [spinning, tier]);

  // Wheel to disc (section 7): the record comes back with a 280 ms fade (and scale on `full`), then
  // the normal spin-up. Decided during render so there is no frame between "covered" and "returning".
  const [cover, setCover] = useState({ covered, returning: false });
  if (cover.covered !== covered) setCover({ covered, returning: !covered && tier !== 'static' });
  useEffect(() => {
    if (!cover.returning) return;
    const timer = window.setTimeout(() => setCover((c) => ({ covered: c.covered, returning: false })), RETURN_MS);
    return () => window.clearTimeout(timer);
  }, [cover.returning]);

  // Label change (section 7): the old label fades out (200 ms) under the new one fading in (280 ms).
  // Two keyed layers, opacity only; instant on `static`. A timer drops the old layer: visual only.
  const neutral = state === 'ad' || !track.src;
  const face: LabelFace = { key: state === 'ad' ? 'ad' : track.src ? track.id : 'none', track: neutral ? null : track, ad: state === 'ad' };
  const [faces, setFaces] = useState<{ cur: LabelFace; prev: LabelFace | null }>({ cur: face, prev: null });
  if (faces.cur.key !== face.key) setFaces({ cur: face, prev: tier === 'static' ? null : faces.cur });
  const prevKey = faces.prev?.key;
  useEffect(() => {
    if (prevKey === undefined) return;
    const timer = window.setTimeout(() => setFaces((f) => ({ cur: f.cur, prev: null })), LABEL_OUT_MS);
    return () => window.clearTimeout(timer);
  }, [prevKey, faces.cur.key]);
  return (
    <div
      id={id}
      aria-hidden="true"
      tabIndex={-1}
      onClick={onPress}
      className={cn('disc-stage', `is-${state}`, spinning && 'is-spinning', coasting && !covered && 'is-coasting', covered && 'is-covered', cover.returning && 'is-returning', onPress && 'is-live')}
    >
      <span className="disc-shadow" />
      {tier === 'full' && <span className="disc-glow" />}
      <span className="disc-body" />
      <span className="disc-coast">
        <span className="disc-spin">
          <span className="disc-gaps" />
          <span className="disc-label">
            {faces.prev && <LabelLayer key={faces.prev.key} face={faces.prev} word={t.player.advertisement} className="is-out" />}
            <LabelLayer key={face.key} face={face} word={t.player.advertisement} className={faces.prev ? 'is-in' : undefined} />
            <span className="disc-dim" />
          </span>
          <span className="disc-spindle" />
        </span>
      </span>
      <span className="disc-sheen" />
      <span className="disc-ring" />
      <span className="disc-ring disc-ring-on" />
    </div>
  );
}
