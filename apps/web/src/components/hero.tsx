import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Disc, type DiscState } from '@/components/disc';
import { Equalizer } from '@/components/equalizer';
import { PlaybackSettingsButton, sleepSummary, useMinuteTick } from '@/components/playback-settings';
import { SeekBar } from '@/components/seek-bar';
import { ShareButton } from '@/components/share-button';
import { LibraryState, usePlaybackNotice } from '@/components/state-notice';
import { DislikeButton, LikeButton, NextButton, PlayButton, PrevButton, RepeatButton, SeekButton, ShuffleButton, VolumeControl } from '@/components/transport';
import { RandomButton, WheelClose, WheelLayer, useWheel } from '@/components/wheel';
import { formatTime, useLang } from '@/i18n';
import { HERO_ID, HERO_PLAY_ID, HERO_STAGE_ID, HERO_TRANSPORT_ID } from '@/lib/ids';
import { isResumeCue, pressPlay } from '@/lib/play-press';
import { coverHue, stationName, usePlayer } from '@/lib/player';
import { displayArtist, displayTitle } from '@/lib/title';
import { ALL_STATION } from '@/lib/tracks';
import { cn } from '@/lib/utils';

/** Hue of the neutral plum label (no track, library not ready). */
const NEUTRAL_HUE = 330;
/** D17: the buffering look is entered only after this much continuous stall, and left at once. */
const BUFFERING_AFTER_MS = 400;
/** D27: the ambient tint cross-fades over `--dur-3`. Must match `.hero-tint-in` in styles.css. */
const TINT_MS = 800;

/**
 * Hysteresis for the buffering LOOK (disc rests, ring half amber, status text). True only after
 * `stalled` has been continuously true for 400 ms; false at once when it clears. On a throttled
 * link `waiting` fires several times a minute; without this every short stall would stop the
 * record. Visual only: nothing in playback reads it.
 */
function useBufferingLook(stalled: boolean): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!stalled) {
      setLate(false);
      return;
    }
    const timer = window.setTimeout(() => setLate(true), BUFFERING_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [stalled]);
  return stalled && late;
}

/**
 * Ambient wash behind the record (D27): two stacked layers keyed by track, opacity only. The new
 * hue fades in over the old one, which is dropped when the fade is over. No animated gradient and
 * no registered-property transition. On `static` the swap is instant (styles.css).
 */
function AmbientTint({ id, hue }: { id: string; hue: number }) {
  const [layers, setLayers] = useState<{ cur: { id: string; hue: number }; prev: { id: string; hue: number } | null }>({ cur: { id, hue }, prev: null });
  // Derived state: decided during render so the outgoing layer is under the incoming one from its first frame.
  if (layers.cur.id !== id) setLayers({ cur: { id, hue }, prev: layers.cur.hue === hue ? null : layers.cur });
  const hasPrev = layers.prev !== null;
  useEffect(() => {
    if (!hasPrev) return;
    const timer = window.setTimeout(() => setLayers((l) => ({ cur: l.cur, prev: null })), TINT_MS);
    return () => window.clearTimeout(timer);
  }, [hasPrev, layers.cur.id]);
  const style = (h: number) => ({ '--amb-h': h }) as CSSProperties;
  return (
    <>
      {layers.prev && <span key={layers.prev.id} aria-hidden="true" className="hero-tint amb" style={style(layers.prev.hue)} />}
      <span key={layers.cur.id} aria-hidden="true" className={cn('hero-tint amb', hasPrev && 'hero-tint-in')} style={style(layers.cur.hue)} />
    </>
  );
}

/** A text button that fits the 20px status line; its hit area is extended to 44px (styles.css). */
function StatusButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="hero-status-btn">
      {children}
    </button>
  );
}

/**
 * The hero player (spec 3, 4, 5.1): the first block of the home route and the whole player.
 * Rows, top to bottom, each with a fixed height so nothing below ever moves:
 *
 *   Stage      the record (`Disc`), share in the start corner, playback settings in the end corner
 *   TitleBlock h1 = cleaned title (`dir="auto"`, 1 or 2 lines per `--title-lines`), sub line
 *              "{artist} · {station}" with the equaliser
 *   StatusLine 20px, never collapses; priority: track issue, advertisement, offline, buffering,
 *              sleep-timer note, start / resume hint
 *   SeekBar    44px
 *   Transport  seek-back, prev, PLAY, next, seek-forward (DOM order = visual order, mirrors in fa)
 *   Actions    dislike, Random / Spin (148 x 48px, one element), like; from 1024px also shuffle,
 *              repeat (start) and volume (end)
 *
 * The wheel (components/wheel.tsx, D16) borrows the stage in place: while it is open the record,
 * the title block, the status line and the seek bar keep their boxes but are hidden and `inert`,
 * and the wheel with its plate is laid over exactly that area. Share and settings are hidden and
 * Close takes the end corner. The transport and action rows do not move by a pixel. Up next is
 * rendered right after this section (see pages/home.tsx).
 */
export function Hero() {
  const { t, lang } = useLang();
  const player = usePlayer();
  const { status, track, station, playing, loading, wantPlay, started, blocked, ad, issue, sleep, resumePoint, playStation } = player;
  const ready = status === 'ready';
  const hasTrack = ready && Boolean(track.src);

  const bufferingLook = useBufferingLook(hasTrack && loading && wantPlay && !ad);
  const notice = usePlaybackNotice();
  const now = useMinuteTick(sleep.mode !== 'off');
  const wheel = useWheel();
  /** Hidden + inert while the wheel is over it (the box stays, so nothing below moves). */
  const under = wheel.open;

  // Disc state (5.3). The record turns only while audio is advancing: not during an ad, an issue or the buffering look.
  const discState: DiscState = !hasTrack
    ? 'idle'
    : ad
      ? 'ad'
      : issue
        ? 'issue'
        : bufferingLook
          ? 'buffering'
          : playing
            ? 'playing'
            : started && !wantPlay && !blocked
              ? 'paused'
              : 'idle';

  const title = displayTitle(track.title);
  const artist = displayArtist(track.artist, track.title);
  const hue = hasTrack ? coverHue(track) : NEUTRAL_HUE;

  // Status line (5.1 priority). `live` is announced (role="status"); `quiet` is visible text only:
  // the ad is announced once by the page's live region, and a countdown or a hint must not talk.
  let live: ReactNode = null;
  let quiet: ReactNode = null;
  if (!ready) {
    /* the title slot carries the library state */
  } else if (!hasTrack) {
    quiet = <StatusButton onClick={() => playStation(ALL_STATION)}>{t.player.playAll}</StatusButton>;
  } else if (notice && notice.kind !== 'offline') {
    live = (
      <span className="hero-status-issue">
        <span className="truncate">{notice.text}</span>
        {notice.retry && <StatusButton onClick={notice.retry}>{t.player.retry}</StatusButton>}
      </span>
    );
  } else if (ad) {
    quiet = t.player.adStatus;
  } else if (notice) {
    live = notice.text;
  } else if (bufferingLook) {
    live = t.player.buffering;
  } else {
    const sleepNote = sleepSummary(sleep, now, lang, t);
    if (sleepNote) quiet = sleepNote;
    else if (isResumeCue(player) && resumePoint && resumePoint.position > 0) {
      // "From 12:40": the clock string is one LTR run wherever the template puts it.
      const [before, after = ''] = t.app.continueFrom.split('{time}');
      quiet = (
        <>
          {before}
          <bdi dir="ltr">{formatTime(resumePoint.position, lang)}</bdi>
          {after}
        </>
      );
    } else if (!started || blocked) quiet = t.player.startHint;
  }

  return (
    <section id={HERO_ID} tabIndex={-1} aria-label={t.player.playerRegion} aria-busy={status === 'loading' || undefined} className="hero amb" style={{ '--amb-h': hue } as CSSProperties}>
      <AmbientTint id={hasTrack ? track.id : 'none'} hue={hue} />

      <div className={cn('hero-stage', wheel.plain && 'is-plain', wheel.phase === 'closing' && wheel.handback && 'is-handback')}>
        <span className={cn('hero-corner hero-corner-start', under && 'is-under-wheel')} inert={under}>
          <ShareButton track={track} className="tip-down tip-start" />
        </span>
        {/* D-12: while the wheel is open, Close takes this corner (a chip at the window's bottom end corner under 768px). */}
        <span className={cn('hero-corner hero-corner-end', under && 'is-wheel-close')}>
          {under ? <WheelClose wheel={wheel} /> : <PlaybackSettingsButton className="tip-down tip-end" />}
        </span>
        <Disc id={HERO_STAGE_ID} track={track} state={discState} covered={under} onPress={hasTrack && !under ? () => pressPlay(player) : undefined} />
        {wheel.mounted && <WheelLayer wheel={wheel} />}
      </div>

      {status === 'error' || status === 'empty' ? (
        // Library error / empty: the notice (with Retry) takes the title slot; the rows below stay, disabled.
        <div className="hero-notice">
          <h1 data-view-heading tabIndex={-1} className="sr-only">
            {t.brandRadio}
          </h1>
          <LibraryState />
        </div>
      ) : (
        <div key={ad ? 'ad' : track.id} className={cn('hero-title-block np-text-in', under && 'is-under-wheel')} inert={under}>
          <h1 data-view-heading tabIndex={-1} dir="auto" className="hero-title">
            <bdi>{!ready ? t.player.loading : !hasTrack ? t.player.stationEmpty : ad ? t.player.advertisement : title}</bdi>
          </h1>
          <p className="hero-sub">
            {hasTrack && <Equalizer active={playing && !bufferingLook} bars={4} className="hero-eq" />}
            <span className="truncate">
              {!ready ? null : !hasTrack ? (
                <bdi>{t.player.stationEmptyBody}</bdi>
              ) : ad ? (
                <bdi>{t.player.adNote}</bdi>
              ) : (
                <>
                  {artist && (
                    <>
                      <bdi>{artist}</bdi>
                      {' · '}
                    </>
                  )}
                  <bdi>{stationName(station, lang, t)}</bdi>
                </>
              )}
            </span>
          </p>
        </div>
      )}

      <div className={cn('hero-status', under && 'is-under-wheel')} inert={under}>
        {/* Always mounted so assistive tech registers the live region before it has anything to say. */}
        <p role="status" className={cn('hero-status-line', notice && notice.kind !== 'offline' && 'is-issue', !live && 'sr-only')}>
          {live}
        </p>
        {!live && quiet && <p className="hero-status-line">{quiet}</p>}
      </div>

      <div className={cn('hero-seek-slot', under && 'is-under-wheel')} inert={under}>
        <SeekBar tall className="hero-seek" />
      </div>

      <div id={HERO_TRANSPORT_ID} role="group" aria-label={t.player.playbackGroup} className="hero-transport">
        <SeekButton direction="back" size="xl" />
        <PrevButton size="xl" />
        <PlayButton id={HERO_PLAY_ID} size="xl" />
        <NextButton size="xl" />
        <SeekButton direction="forward" size="xl" />
      </div>

      <div role="group" aria-label={t.player.actionsGroup} className="hero-actions">
        <div className="hero-actions-side hero-actions-start">
          <ShuffleButton />
          <RepeatButton />
        </div>
        <div className="hero-actions-main">
          <DislikeButton size="lg" />
          <RandomButton wheel={wheel} />
          <LikeButton size="lg" />
        </div>
        <div className="hero-actions-side hero-actions-end">
          <VolumeControl size="md" />
        </div>
      </div>
    </section>
  );
}
