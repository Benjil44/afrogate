import { forwardRef, useCallback, useEffect, useRef, useState, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { Heart, Pause, Play, Repeat, Repeat1, RotateCcw, RotateCw, Shuffle, SkipBack, SkipForward, ThumbsDown, Volume1, Volume2, VolumeX } from 'lucide-react';
import { NUMBER_LOCALE, fill, formatNumber, useLang } from '@/i18n';
import { TrackArt } from '@/components/art';
import { useCollection } from '@/lib/collection';
import { AD_STATUS_ID } from '@/lib/ids';
import { seekStep } from '@/lib/next';
import { pressPlay } from '@/lib/play-press';
import { trackDuration, usePlayer } from '@/lib/player';
import { routeHref } from '@/lib/route';
import { displayArtist, displayTitle } from '@/lib/title';
import { useToast } from '@/components/toast';
import { cn } from '@/lib/utils';
import { SeekBar, forwardIsLeft } from '@/components/seek-bar';

/**
 * Transport building blocks shared by the hero and the dock. Icon-only buttons always carry an
 * `aria-label` and show the same text as a tooltip on keyboard focus (and hover) — never hover-only
 * information.
 *
 * Ad-disabled (`blocked`, spec section 5): during an ad a control stays in place and focusable
 * (`aria-disabled`, never `disabled` / `inert`), dims to `--opacity-disabled`, does nothing when
 * pressed, and is described by the one "Advertisement · ..." line (`AD_STATUS_ID`).
 */
type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  /** 'sm' = 36px (44 on touch), 'md' = 44px, 'lg' = 48px, 'xl' = 48px and 56px from 1024px. */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** Ad-disabled: focusable, dimmed, inert; described by the ad status line. */
  blocked?: boolean;
  children: ReactNode;
};

const ICON_SIZES: Record<NonNullable<IconButtonProps['size']>, string> = {
  sm: 'h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11',
  md: 'h-11 w-11',
  lg: 'h-12 w-12',
  xl: 'h-12 w-12 lg:h-14 lg:w-14',
};

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, size = 'md', blocked = false, className, children, onClick, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      aria-disabled={blocked || undefined}
      aria-describedby={blocked ? AD_STATUS_ID : undefined}
      onClick={blocked ? (e: MouseEvent<HTMLButtonElement>) => e.preventDefault() : onClick}
      className={cn(
        'press tip-host relative grid shrink-0 place-items-center rounded-full text-[var(--foreground)] hover:bg-[var(--surface-hover)] disabled:cursor-default disabled:opacity-[var(--opacity-disabled)] disabled:hover:bg-transparent',
        ICON_SIZES[size],
        blocked && 'is-blocked',
        className,
      )}
      {...rest}
    >
      {children}
      <span aria-hidden="true" className="tip">
        {label}
      </span>
    </button>
  );
});

/**
 * Primary Play/Pause: the brand gradient lives here and nowhere else in the page body (D23). The
 * glyph is the listener's INTENT (D17): it turns to Pause on the press, before any media event, and
 * buffering is an arc around the button (shown after 150 ms), never a spinner in place of the glyph.
 * Never ad-disabled: pause works during an ad.
 */
export const PlayButton = forwardRef<HTMLButtonElement, { size?: 'sm' | 'md' | 'xl'; className?: string; id?: string }>(function PlayButton(
  { size = 'md', className, id },
  ref,
) {
  const { t } = useLang();
  const player = usePlayer();
  const { playing, loading, wantPlay, track, status, started, blocked } = player;
  const disabled = status !== 'ready' || !track.src;
  const showPause = playing || (wantPlay && loading);
  const busy = loading && wantPlay;
  const label = showPause ? t.player.pause : !started || blocked ? t.player.start : t.player.play;
  const dims = size === 'xl' ? 'h-[72px] w-[72px]' : size === 'md' ? 'h-14 w-14' : 'h-11 w-11';
  const icon = size === 'xl' ? 'h-8 w-8' : size === 'md' ? 'h-7 w-7' : 'h-5 w-5';
  return (
    <button
      ref={ref}
      id={id}
      type="button"
      // Before the first play the cued resume track continues from its saved position (spec 3.4).
      onClick={() => pressPlay(player)}
      disabled={disabled}
      aria-label={label}
      aria-busy={busy || undefined}
      className={cn(
        'press tip-host relative grid shrink-0 place-items-center rounded-full bg-[image:var(--brand-gradient)] text-white shadow-lg shadow-[color-mix(in_oklch,var(--primary)_40%,transparent)] disabled:cursor-default disabled:opacity-[var(--opacity-disabled)]',
        dims,
        className,
      )}
    >
      <span key={showPause ? 'pause' : 'play'} className="icon-swap grid place-items-center">
        {showPause ? (
          <Pause className={icon} fill="currentColor" aria-hidden="true" />
        ) : (
          // The play glyph is never mirrored (media convention in both directions).
          <Play className={cn(icon, 'translate-x-[6%]')} fill="currentColor" aria-hidden="true" />
        )}
      </span>
      {busy && <span aria-hidden="true" className="play-arc" />}
      <span aria-hidden="true" className="tip">
        {label}
      </span>
    </button>
  );
});

export function PrevButton({ size }: { size?: IconButtonProps['size'] }) {
  const { t, dir } = useLang();
  const { prev, queue, ad } = usePlayer();
  // RTL: "previous" sits on the right, so swap the glyphs rather than the semantics.
  const Icon = dir === 'rtl' ? SkipForward : SkipBack;
  return (
    <IconButton label={t.player.previous} size={size} onClick={prev} disabled={queue.length === 0} blocked={ad}>
      <Icon className="h-5 w-5" fill="currentColor" aria-hidden="true" />
    </IconButton>
  );
}

export function NextButton({ size }: { size?: IconButtonProps['size'] }) {
  const { t, dir } = useLang();
  const { next, queue, ad } = usePlayer();
  const Icon = dir === 'rtl' ? SkipBack : SkipForward;
  return (
    <IconButton label={t.player.next} size={size} onClick={next} disabled={queue.length === 0} blocked={ad}>
      <Icon className="h-5 w-5" fill="currentColor" aria-hidden="true" />
    </IconButton>
  );
}

/**
 * Seek back / forward by the track's step (10 s songs, 30 s long mixes; the number is on the
 * button). Press and hold repeats every 250 ms after 500 ms. The glyph follows the timeline
 * direction (D18): "forward" curls toward inline-end.
 */
export function SeekButton({ direction, size }: { direction: 'back' | 'forward'; size?: IconButtonProps['size'] }) {
  const { t, lang, dir } = useLang();
  const { seekBy, track, durations, ad, status } = usePlayer();
  const total = trackDuration(track, durations);
  const { step } = seekStep(total > 0 ? total : null);
  const delta = direction === 'forward' ? step : -step;
  const pointsRight = (direction === 'forward') !== forwardIsLeft(dir);
  const Icon = pointsRight ? RotateCw : RotateCcw;
  const hold = useRef<{ wait: number; repeat: number; held: boolean }>({ wait: 0, repeat: 0, held: false });
  const stop = useCallback(() => {
    window.clearTimeout(hold.current.wait);
    window.clearInterval(hold.current.repeat);
  }, []);
  useEffect(() => stop, [stop]);
  const disabled = status !== 'ready' || !track.src;
  return (
    <IconButton
      label={fill(direction === 'forward' ? t.player.seekForward : t.player.seekBack, { n: formatNumber(step, lang) })}
      size={size}
      disabled={disabled}
      blocked={ad}
      onPointerDown={() => {
        stop();
        hold.current.held = false;
        if (ad || disabled) return;
        hold.current.wait = window.setTimeout(() => {
          hold.current.held = true;
          seekBy(delta);
          hold.current.repeat = window.setInterval(() => seekBy(delta), 250);
        }, 500);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onClick={() => {
        // A hold already moved the playhead; its release must not add one more step.
        if (!hold.current.held) seekBy(delta);
        hold.current.held = false;
      }}
    >
      <Icon className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
      <span aria-hidden="true" className="absolute inset-0 grid place-items-center pt-0.5 text-[0.5625rem] font-bold tabular-nums">
        {formatNumber(step, lang)}
      </span>
    </IconButton>
  );
}

const ACTIVE_TOGGLE =
  'text-[var(--accent)] after:absolute after:inset-x-0 after:bottom-0.5 after:mx-auto after:h-1 after:w-1 after:rounded-full after:bg-[var(--accent)]';

export function ShuffleButton({ size }: { size?: IconButtonProps['size'] }) {
  const { t } = useLang();
  const { shuffle, toggleShuffle, queue } = usePlayer();
  return (
    <IconButton
      label={t.player.shuffle}
      size={size}
      aria-pressed={shuffle}
      onClick={toggleShuffle}
      disabled={queue.length < 2}
      className={cn(shuffle ? ACTIVE_TOGGLE : 'text-[var(--muted-foreground)]')}
    >
      <Shuffle className="h-[18px] w-[18px]" aria-hidden="true" />
    </IconButton>
  );
}

export function RepeatButton({ size }: { size?: IconButtonProps['size'] }) {
  const { t } = useLang();
  const { repeat, cycleRepeat } = usePlayer();
  const label = repeat === 'one' ? t.player.repeatOne : repeat === 'all' ? t.player.repeatAll : t.player.repeatOff;
  const Icon = repeat === 'one' ? Repeat1 : Repeat;
  return (
    <IconButton
      label={label}
      size={size}
      aria-pressed={repeat !== 'off'}
      onClick={cycleRepeat}
      className={cn(repeat !== 'off' ? ACTIVE_TOGGLE : 'text-[var(--muted-foreground)]')}
    >
      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
    </IconButton>
  );
}

/**
 * Mute toggle + volume slider (LTR island). Not rendered on phones: hardware keys rule there.
 * `size="md"` (hero action row) makes both targets 44px high; `sm` is the compact dock form.
 */
export function VolumeControl({ className, size = 'sm' }: { className?: string; size?: 'sm' | 'md' }) {
  const { t, lang } = useLang();
  const { volume, muted, setVolume, toggleMute } = usePlayer();
  const effective = muted ? 0 : volume;
  const Icon = effective === 0 ? VolumeX : effective < 0.5 ? Volume1 : Volume2;
  const pct = Math.round(effective * 100);
  const pctText = new Intl.NumberFormat(NUMBER_LOCALE[lang], { style: 'percent' }).format(effective);
  return (
    <div dir="ltr" className={cn('flex items-center gap-1', className)}>
      <IconButton label={muted ? t.player.unmute : t.player.mute} size={size} aria-pressed={muted} onClick={toggleMute}>
        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
      </IconButton>
      <div className={cn('seek relative w-24', size === 'md' ? 'h-11' : 'h-6')}>
        <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-[var(--muted)]">
          <div className="h-full rounded-full bg-[var(--foreground)]" style={{ width: `${pct}%` }} />
        </div>
        <input
          type="range"
          className="seek-input absolute inset-0 h-full w-full cursor-pointer"
          min={0}
          max={100}
          step={5}
          value={pct}
          aria-label={t.player.volume}
          aria-valuetext={pctText}
          onChange={(e) => setVolume(Number(e.currentTarget.value) / 100)}
        />
      </div>
    </div>
  );
}

/** Small cover square of the current track (cover image, else generated art); fades in on change. */
export function CoverThumb({ className }: { className?: string }) {
  const { track } = usePlayer();
  return <TrackArt key={track.id} track={track} className={cn('rounded-lg', className)} />;
}

/**
 * Like / un-like the current track, with the confirming toast. One shared action for the button,
 * the dock and the L key. Liking clears a dislike (collection). False when nothing happened.
 */
export function useLikeAction(): () => boolean {
  const { t } = useLang();
  const player = usePlayer();
  const { isLiked, toggleLike } = useCollection();
  const { show } = useToast();
  const live = useRef({ player, isLiked, t });
  live.current = { player, isLiked, t };
  return useCallback(() => {
    const { player: p, isLiked: liked, t: copy } = live.current;
    if (p.status !== 'ready' || !p.track.src || p.ad) return false;
    const was = liked(p.track.id);
    toggleLike(p.track.id);
    if (was) show({ message: copy.app.removedFromLibrary });
    else show({ message: copy.app.savedToLibrary, action: { label: copy.app.view, href: routeHref({ name: 'library' }) } });
    return true;
  }, [show, toggleLike]);
}

/**
 * Dislike = "skip and hide from rotation" (D25): local only, never deletes, never a confirm. While
 * the listener wants music it marks AND advances, with a 6 s Undo that clears the mark and returns
 * to the same track and position; while paused it only marks (no audio starts). Pressing it on a
 * disliked track puts it back in rotation. One shared action for the button and the D key.
 */
export function useDislikeAction(): () => boolean {
  const { t } = useLang();
  const player = usePlayer();
  const { isDisliked, setDisliked } = useCollection();
  const { show } = useToast();
  const live = useRef({ player, isDisliked, t });
  live.current = { player, isDisliked, t };
  return useCallback(() => {
    const { player: p, isDisliked: hidden, t: copy } = live.current;
    const id = p.track.id;
    if (p.status !== 'ready' || !p.track.src || p.ad) return false;
    if (hidden(id)) {
      setDisliked(id, false);
      show({ message: copy.app.undislikedToast });
      return true;
    }
    const point = { stationId: p.stationId, trackId: id, time: p.getTime() };
    setDisliked(id, true);
    if (p.wantPlay) {
      p.next();
      show({
        message: copy.app.dislikedToast,
        durationMs: 6000,
        action: {
          label: copy.app.undo,
          onAction: () => {
            setDisliked(id, false);
            live.current.player.restore(point);
          },
        },
      });
    } else {
      show({ message: copy.app.dislikedPausedToast, durationMs: 6000, action: { label: copy.app.undo, onAction: () => setDisliked(id, false) } });
    }
    return true;
  }, [setDisliked, show]);
}

/** Heart toggle for the current track (liked tracks live in this browser only). Amber AND filled when on. */
export function LikeButton({ size }: { size?: IconButtonProps['size'] }) {
  const { t } = useLang();
  const { track, status, ad } = usePlayer();
  const { isLiked } = useCollection();
  const act = useLikeAction();
  const liked = track.src ? isLiked(track.id) : false;
  // v0.140 (D-19): one ring ping when a like is SET on this track (not when a liked track comes up).
  const seen = useRef({ id: track.id, liked });
  const [ping, setPing] = useState(0);
  useEffect(() => {
    const before = seen.current;
    seen.current = { id: track.id, liked };
    if (before.id === track.id && !before.liked && liked) setPing((n) => n + 1);
  }, [track.id, liked]);
  return (
    <IconButton
      label={liked ? t.app.unlike : t.app.like}
      size={size}
      aria-pressed={liked}
      disabled={status !== 'ready' || !track.src}
      blocked={ad}
      onClick={act}
      className={cn(liked ? 'text-[var(--state-active)]' : 'text-[var(--muted-foreground)]')}
    >
      <Heart key={liked ? 'on' : 'off'} className={cn('h-5 w-5', liked && 'like-pop')} fill={liked ? 'currentColor' : 'none'} aria-hidden="true" />
      {ping > 0 && liked && <span key={ping} aria-hidden="true" className="like-ring" />}
    </IconButton>
  );
}

/** Thumbs-down toggle for the current track: filled glyph in `--foreground` when on (never red, never colour alone). */
export function DislikeButton({ size }: { size?: IconButtonProps['size'] }) {
  const { t } = useLang();
  const { track, status, ad } = usePlayer();
  const { isDisliked } = useCollection();
  const act = useDislikeAction();
  const on = track.src ? isDisliked(track.id) : false;
  return (
    <IconButton
      label={on ? t.app.undislike : t.app.dislike}
      size={size}
      aria-pressed={on}
      disabled={status !== 'ready' || !track.src}
      blocked={ad}
      onClick={act}
      className={cn(on ? 'text-[var(--foreground)]' : 'text-[var(--muted-foreground)]')}
    >
      <ThumbsDown key={on ? 'on' : 'off'} className={cn('h-5 w-5', on && 'like-pop')} fill={on ? 'currentColor' : 'none'} aria-hidden="true" />
    </IconButton>
  );
}

/**
 * Dock from 768px (80px, solid on every tier, D32): track + like (start) · transport above the
 * timeline (centre) · extras + volume (end). The title area goes back to the hero player
 * (`onBack`). Flex order mirrors in RTL for free.
 */
export function TransportBar({ onBack, extra }: { onBack: () => void; /** End-side extras (sleep timer / crossfade button). */ extra?: ReactNode }) {
  const { t } = useLang();
  const { track, ad } = usePlayer();
  const title = ad ? t.player.advertisement : displayTitle(track.title) || t.player.noTrack;
  const artist = ad ? t.player.adNote : displayArtist(track.artist, track.title);
  return (
    <section aria-label={t.player.playerRegion} className="flex h-full items-center gap-4 px-2 lg:px-3">
      <div className="flex w-[28%] min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={fill(t.player.backToPlayer, { title })}
          className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-xl text-start hover:bg-[var(--surface-hover)]"
        >
          <CoverThumb className="h-14 w-14" />
          <span key={ad ? 'ad' : track.id} className="np-text-in block min-w-0">
            <span className="block truncate text-sm font-bold">
              <bdi>{title}</bdi>
            </span>
            {artist && (
              <span className="block truncate text-xs text-[var(--muted-foreground)]">
                <bdi>{artist}</bdi>
              </span>
            )}
          </span>
        </button>
        <LikeButton size="sm" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-center gap-0.5">
        <div role="group" aria-label={t.player.playbackGroup} className="flex items-center gap-1">
          <SeekButton direction="back" size="sm" />
          <PrevButton size="sm" />
          <PlayButton size="sm" />
          <NextButton size="sm" />
          <SeekButton direction="forward" size="sm" />
        </div>
        <SeekBar className="max-w-2xl" />
      </div>
      <div className="flex w-[28%] min-w-0 items-center justify-end gap-1">
        {extra}
        <VolumeControl className="hidden lg:flex" />
      </div>
    </section>
  );
}
