import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLang, type Dict, type Lang } from '@/i18n';
import { useMotionTier } from '@/motion/provider';
import {
  isBreakDue,
  markListening,
  readCounters,
  recordAdStart,
  recordNaturalEnd,
  serializeCounters,
  startBreak,
  type Ad,
  type AdCounters,
  type AdFeed,
} from './ad-schedule';
import {
  ALL_STATION,
  isSameOrigin,
  loadAdFeed,
  loadLibrary,
  stationTracks,
  visibleStations,
  type Category,
  type Library,
  type Track,
} from './tracks';
import { peekNext, type NextResult } from './next';
import { WARM_DEBOUNCE_MS, WARM_LONG_S, bufferOf, canSwap, warmAction } from './warm';
import { displayArtist, displayTitle, hashIndex, seriesKey } from './title';

/**
 * The one audio player behind the whole screen (stations, now playing, queue, transport, phone
 * mini bar + sheet). One `HTMLAudioElement` with `preload="none"` — nothing downloads until the
 * user presses play (streamed with range requests by the media host). No autoplay.
 *
 * Library: the manifest (v1 array or v2 object, see `tracks.ts`) loads once; "All music" is always
 * the first station. Selecting a station replaces the queue; shuffle reorders it (current first);
 * repeat is off / all / one. Volume + mute persist in localStorage.
 *
 * Visualizer: on the first user tap we lazily create an AudioContext + AnalyserNode — ONLY on the
 * `full` tier (desktop). While playing and visible it writes 8 band levels (`--lv0`..`--lv7`,
 * `--level`) to `<html>` once per frame; the equalizers read them in CSS (no React re-render per
 * frame). Phones keep a plain `<audio>` element so lock-screen / background playback survives.
 *
 * Crossfade (0.135.0): two `<audio>` elements; `audioRef` always points at the ACTIVE one (every
 * event handler ignores the other). Near the end of a track the next one starts on the spare element
 * at volume 0 and the two ramp over 3 s / 6 s (setting `afrows.crossfade`, default 3 s on the `full`
 * tier, off elsewhere). Skipped for repeat-one, the "end of track" sleep timer, and on browsers that
 * ignore element volume (iOS); if the browser refuses the second element's play(), the fade is undone
 * and the normal `ended` advance runs. Any user action (play another track, pause) ends a fade at once.
 *
 * Also here: sleep timer (15/30/60 min or end of track, in memory only) and the resume point
 * (`afrows.resume`: station, track, position; written every 5 s while playing and on pause).
 *
 * Voice ads (0.136.0, `ad-schedule.ts`): the public `ads.v1.json` feed loads with the library and
 * every 15 min (any failure = no ads). Only after a track ENDS naturally (or auto-advances through a
 * crossfade) is a break considered; when one is due the crossfade is skipped so the track ends, the
 * break plays on the active element with the ad's `gain_db` (no fades), then the next track starts.
 * During a break `ad` is true: the UI shows "Advertisement", Next / Previous / seek are no-ops, pause
 * and resume work; picking another track or station ends the break. An ad that errors or stalls for
 * 5 s is skipped. Counters persist in `afrows.ads` (try/catch).
 *
 * v0.139: what plays next is ONE rule, `peekNext` (`lib/next.ts`), read by `advance`, Next, the
 * crossfade preload and the "Then:" line (`upNext`): the listener's picks first (max 4, kept in
 * `afrows.picks`), then the next queue entry that is not disliked / failed, and a station that cannot
 * continue hands over to All music (D24, `handoverSeq` lets the UI say so). Disliked ids are pushed
 * in by the collection through `setSkipIds` (the collection provider is a child of this one).
 * `wantPlay` exposes the listener's intent so PLAY never lies while buffering (D17).
 *
 * v0.140 warm next (`lib/warm.ts`, spec 8A): once the current track is buffered 30 s ahead (or fully),
 * the SPARE element loads what Next would play (`peek(true)`; `preload="auto"`, metadata only for long
 * mixes and iOS; never `play()`), so a manual Next / pick / wheel play starts at once by swapping
 * elements. Off with Data Saver, during ads and crossfades, while paused, and while the current track
 * runs low (< 10 s ahead). Driven ONLY by media events and one debounced timer: no rAF, no visibility,
 * no IntersectionObserver. Automatic advances (track end, end of an ad break, skip after a failure) do
 * NOT swap in this release (`WARM_SWAP_ON_AUTO = false`, pending a real locked-phone check); they keep
 * the cold path or the crossfade (which reuses the warmed element without reloading it).
 */
export { hashIndex, seriesKey };

/** The ten cover hues (spec section 6). The amber band (55 to 105) is absent: amber means "playing". */
export const COVER_HUE_SLOTS: readonly number[] = [20, 128, 160, 188, 216, 244, 272, 298, 326, 352];

/** Hue slot of a hash (covers, wheel rim, generic genre art). */
export function hueSlot(hash: number): number {
  return COVER_HUE_SLOTS[hash % COVER_HUE_SLOTS.length];
}

/**
 * Cover hue of a track: keyed by its series (so "Vibes 1…5" share a colour), otherwise by its id.
 * The category colour and the artist field are never inputs (D22, D34). It also drives the hero's
 * ambient tint (`--amb-h`) and `--station`.
 */
export function coverHue(track: Pick<Track, 'id' | 'title'>): number {
  return hueSlot(hashIndex(seriesKey(track.title) || track.id));
}

/**
 * One solid ambient colour for a track (the `--station` wash): its cover hue at L 0.57 C 0.13; the
 * brand primary while there is no track. Returned as a CSS colour string.
 */
export function trackStationColor(track: Track): string {
  return track.src ? `oklch(0.57 0.13 ${coverHue(track)})` : 'oklch(0.62 0.23 345)';
}

/** Display name of a station in the current language ("All music" comes from i18n). */
export function stationName(category: Category | undefined, lang: Lang, t: Dict): string {
  if (!category || category.synthetic) return t.player.allMusic;
  return (lang === 'fa' ? category.name.fa : null) ?? category.name.en;
}

/** Manifest load state. */
export type LibraryStatus = 'loading' | 'ready' | 'empty' | 'error';
export type RepeatMode = 'off' | 'all' | 'one';
/** `skipping`: the track failed and we move on in 3 s; `failed`: a second failure in a row, we stop. */
export type TrackIssue = 'skipping' | 'failed' | null;

/** Stand-in while the library loads or a station is empty, so consumers always have a `track`. */
export const NO_TRACK: Track = { id: 'none', title: '', artist: '', src: '', durationSec: null, cover: null, categories: [] };
const EMPTY_LIBRARY: Library = { categories: [], tracks: [] };
const SKIP_DELAY_MS = 3000;
const VOLUME_KEY = 'afrows.volume';
const MUTED_KEY = 'afrows.muted';
const CROSSFADE_KEY = 'afrows.crossfade';
const RESUME_KEY = 'afrows.resume';
const RESUME_SAVE_MS = 5000;
const FADE_STEP_MS = 100;
const AD_COUNTERS_KEY = 'afrows.ads';
const PICKS_KEY = 'afrows.picks';
/** The listener queues at most this many picks (D1). */
export const MAX_PICKS = 4;
const AD_FEED_REFRESH_MS = 15 * 60_000;
/** An ad that makes no progress for this long is skipped (fail-open: the music goes on). */
const AD_STALL_MS = 5000;
const STATION_ID = /^[a-z0-9_-]{1,40}$/;
const TRACK_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** Crossfade length in seconds (0 = off). */
export type Crossfade = 0 | 3 | 6;
export const CROSSFADE_OPTIONS: readonly Crossfade[] = [0, 3, 6];
/** Sleep timer: minutes, end of the current track, or off. */
export type SleepMode = 'off' | 15 | 30 | 60 | 'track';
export const SLEEP_OPTIONS: readonly SleepMode[] = ['off', 15, 30, 60, 'track'];
export interface SleepState {
  mode: SleepMode;
  /** Epoch ms when a minutes timer pauses playback, else null. */
  endsAt: number | null;
}
/** Where the listener stopped last time (resolved against the current library). */
export interface ResumePoint {
  stationId: string;
  track: Track;
  /** Seconds into the track. */
  position: number;
}

interface PlayerState {
  library: Library;
  status: LibraryStatus;
  /** Fetch the manifest again (after an error). */
  reload: () => void;
  /** Stations with at least one track ("All music" first). */
  stations: readonly Category[];
  stationId: string;
  /** Undefined when a deep link names an unknown station. */
  station: Category | undefined;
  /** Palette index of the current station (fallback art). */
  stationIndex: number;
  queue: readonly Track[];
  position: number;
  /** Current track, or `NO_TRACK` when the queue is empty. */
  track: Track;
  playing: boolean;
  /** Buffering (`waiting` / `loadstart`) — shown inside the Play button only. */
  loading: boolean;
  /** play() was refused by the autoplay policy: the UI asks for a first tap. */
  blocked: boolean;
  /** At least one play was requested this session. */
  started: boolean;
  issue: TrackIssue;
  /** Track ids that failed to load this session ("Unavailable" in lists). */
  failed: ReadonlySet<string>;
  online: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  volume: number;
  muted: boolean;
  /** Durations learned from `loadedmetadata`, by track id. */
  durations: Readonly<Record<string, number>>;
  /** An ad break is playing: show "Advertisement"; next / previous / seek are disabled. */
  ad: boolean;
  /** The listener wants music (set on the press, before any media event; cleared by pause / end of queue). */
  wantPlay: boolean;
  /** Track ids the listener picked to play next: max 4, in the order chosen (`afrows.picks`). */
  picks: readonly string[];
  /** Pick / un-pick a track. `full`: four are picked already; `blocked`: during an ad. */
  togglePick: (id: string) => 'added' | 'removed' | 'full' | 'blocked';
  /** What the automatic advance will play; `all` = the station is about to hand over. null = playback stops. */
  upNext: { track: Track; source: 'pick' | 'station' | 'all' } | null;
  /** Disliked ids (skipped by advance and Next), pushed in by `SkipBridge`. */
  setSkipIds: (ids: ReadonlySet<string>) => void;
  /** Go back to a track at a position (dislike Undo). */
  restore: (point: { stationId: string; trackId: string; time: number }) => void;
  /** Seconds into the loaded track right now (not state: read on demand, e.g. for the dislike Undo point). */
  getTime: () => number;
  /** Counts hand-overs to All music (D24) so the UI can raise "Playing from All music". */
  handoverSeq: number;
  toggle: () => void;
  pause: () => void;
  next: () => void;
  prev: () => void;
  seek: (seconds: number) => void;
  seekBy: (delta: number) => void;
  /** Play the queue entry at `position`; re-tapping the playing entry pauses it. */
  jumpTo: (position: number) => void;
  /** Make `id` the current station (radio-like: if music is playing, the new station starts). */
  selectStation: (id: string) => void;
  /** Make `id` the current station and start it (at `trackId` when given). */
  playStation: (id: string, trackId?: string) => void;
  /** Turn shuffle on and start station `id` from a random track. */
  shuffleStation: (id: string) => void;
  /** Deep link: put track `id` in the queue as the current entry WITHOUT playing (no autoplay). */
  cueTrack: (id: string) => void;
  /** Last session's stop point, when it still exists in the library. */
  resumePoint: ResumePoint | null;
  /** Continue from `resumePoint` (user gesture). */
  resume: () => void;
  sleep: SleepState;
  setSleep: (mode: SleepMode) => void;
  crossfade: Crossfade;
  setCrossfade: (seconds: Crossfade) => void;
  /** False where element volume is read-only (iOS): crossfade is unavailable there. */
  crossfadeSupported: boolean;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  retryTrack: () => void;
}

interface ProgressState {
  currentTime: number;
  duration: number;
  /** Furthest buffered time ahead of the playhead (seconds); 0 when unknown. */
  buffered?: number;
}

/**
 * End of the buffered range covering the playhead, else the last range end, else 0 (an absolute time:
 * the seek bar's buffered fill). Warm next reads seconds AHEAD through `warm.ts` `bufferOf` instead.
 */
function bufferedAhead(audio: HTMLAudioElement): number {
  try {
    const ranges = audio.buffered;
    const at = audio.currentTime;
    for (let i = 0; i < ranges.length; i++) {
      if (at >= ranges.start(i) - 0.5 && at <= ranges.end(i)) return ranges.end(i);
    }
    return ranges.length ? ranges.end(ranges.length - 1) : 0;
  } catch {
    return 0;
  }
}

const PlayerContext = createContext<PlayerState | null>(null);
const ProgressContext = createContext<ProgressState>({ currentTime: 0, duration: 0 });

const BANDS = 8;
/** Frequency-bin edges for fftSize 128 (64 bins, ~344 Hz each at 44.1 kHz): wider bands as pitch rises. */
const BAND_EDGES = [0, 1, 2, 3, 5, 8, 13, 21, 34];

interface Analysis {
  context: AudioContext;
  analyser: AnalyserNode;
  data: Uint8Array<ArrayBuffer>;
  /** Per-element gain (user volume × crossfade): browsers differ on whether element volume reaches Web Audio. */
  gains: Map<HTMLAudioElement, GainNode>;
}

function createAnalysis(audios: readonly HTMLAudioElement[]): Analysis | null {
  if (typeof AudioContext === 'undefined') return null;
  try {
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.8;
    // Both crossfade elements feed the same analyser (the mix is what is heard), each through its own gain.
    const gains = new Map<HTMLAudioElement, GainNode>();
    for (const audio of audios) {
      const gain = context.createGain();
      context.createMediaElementSource(audio).connect(gain);
      gain.connect(analyser);
      gains.set(audio, gain);
    }
    analyser.connect(context.destination);
    return { context, analyser, data: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)), gains };
  } catch {
    return null;
  }
}

/**
 * The light wall's three drives (spec v0.140 section 8): bass, mids, highs from the eight bands, each
 * through a one-pole follower (attack 160 ms, release 450 ms; dt from the frame time, capped at 100 ms)
 * and a slew limit of 0.9 per second, so one full swing takes at least about 1.1 s.
 */
const BG_ATTACK_MS = 160;
const BG_RELEASE_MS = 450;
const BG_SLEW_PER_S = 0.9;
const BG_MAX_DT_MS = 100;
const bgDrive = { lo: 0, mid: 0, hi: 0, at: 0 };

function follow(current: number, target: number, dt: number): number {
  const tau = target > current ? BG_ATTACK_MS : BG_RELEASE_MS;
  const step = (target - current) * (1 - Math.exp(-dt / tau));
  const limit = (BG_SLEW_PER_S * dt) / 1000;
  return current + Math.max(-limit, Math.min(limit, step));
}

function mean(levels: readonly number[], from: number, to: number): number {
  let acc = 0;
  for (let i = from; i <= to; i++) acc += levels[i];
  return acc / (to - from + 1);
}

/** `now`: the frame timestamp. `analysis` null writes zeros and resets the drives. */
function writeLevels(root: HTMLElement, analysis: Analysis | null, now = 0) {
  let sum = 0;
  const levels: number[] = [];
  for (let b = 0; b < BANDS; b++) {
    let level = 0;
    if (analysis) {
      let acc = 0;
      for (let i = BAND_EDGES[b]; i < BAND_EDGES[b + 1]; i++) acc += analysis.data[i];
      // Byte data sits near 255 in the bass bins of loud mixes; a >1 exponent keeps the dynamics visible.
      level = Math.min(1, Math.pow(acc / (BAND_EDGES[b + 1] - BAND_EDGES[b]) / 255, 1.6));
    }
    sum += level;
    levels.push(level);
    root.style.setProperty(`--lv${b}`, level.toFixed(3));
  }
  root.style.setProperty('--level', (sum / BANDS).toFixed(3));
  if (!analysis) {
    bgDrive.lo = 0;
    bgDrive.mid = 0;
    bgDrive.hi = 0;
    bgDrive.at = 0;
  } else {
    const dt = bgDrive.at ? Math.min(BG_MAX_DT_MS, Math.max(0, now - bgDrive.at)) : 0;
    bgDrive.at = now;
    bgDrive.lo = follow(bgDrive.lo, mean(levels, 0, 1), dt);
    bgDrive.mid = follow(bgDrive.mid, mean(levels, 2, 4), dt);
    bgDrive.hi = follow(bgDrive.hi, mean(levels, 5, 7), dt);
  }
  root.style.setProperty('--bg-lo', bgDrive.lo.toFixed(3));
  root.style.setProperty('--bg-mid', bgDrive.mid.toFixed(3));
  root.style.setProperty('--bg-hi', bgDrive.hi.toFixed(3));
}

/** Fisher–Yates copy; `firstId` (the current track) stays at the front. */
function shuffled(list: readonly Track[], firstId?: string): Track[] {
  const rest = list.filter((t) => t.id !== firstId);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  const first = firstId ? list.find((t) => t.id === firstId) : undefined;
  return first ? [first, ...rest] : rest;
}

function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode / blocked storage — the player still works */
  }
}

function initialVolume(): number {
  const v = Number(readStored(VOLUME_KEY));
  return readStored(VOLUME_KEY) !== null && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1;
}

function readCrossfade(): Crossfade | null {
  const v = Number(readStored(CROSSFADE_KEY));
  return readStored(CROSSFADE_KEY) !== null && (CROSSFADE_OPTIONS as readonly number[]).includes(v) ? (v as Crossfade) : null;
}

interface StoredResume {
  s: string;
  t: string;
  p: number;
}

function readResume(): StoredResume | null {
  try {
    const raw: unknown = JSON.parse(readStored(RESUME_KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') return null;
    const { s, t, p } = raw as Record<string, unknown>;
    if (typeof s !== 'string' || !STATION_ID.test(s) || typeof t !== 'string' || !TRACK_ID.test(t)) return null;
    const pos = typeof p === 'number' && Number.isFinite(p) && p >= 0 && p <= 12 * 3600 ? Math.floor(p) : 0;
    return { s, t, p: pos };
  } catch {
    return null;
  }
}

function readPicks(): string[] {
  try {
    const raw: unknown = JSON.parse(readStored(PICKS_KEY) ?? '[]');
    if (!Array.isArray(raw)) return [];
    return Array.from(new Set(raw.filter((v): v is string => typeof v === 'string' && TRACK_ID.test(v)))).slice(0, MAX_PICKS);
  } catch {
    return [];
  }
}

/** iOS ignores (and reads back 1 for) element volume: no volume ramps there. */
function probeVolumeControl(): boolean {
  if (typeof Audio === 'undefined') return false;
  try {
    const probe = new Audio();
    probe.volume = 0.5;
    return Math.abs(probe.volume - 0.5) < 0.01;
  } catch {
    return false;
  }
}

/** Data Saver (`navigator.connection.saveData`): warming is off. `effectiveType` is deliberately not read. */
function saveDataOn(): boolean {
  const connection = typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return connection?.saveData === true;
}

function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const tier = useMotionTier();
  const { lang, t } = useLang();
  /** The ACTIVE element (swapped by a crossfade). */
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audiosRef = useRef<[HTMLAudioElement, HTMLAudioElement] | null>(null);
  /** Crossfade gain per element (multiplied with the user volume). */
  const gainsRef = useRef(new WeakMap<HTMLAudioElement, number>());
  const fadeRef = useRef<{ outgoing: HTMLAudioElement; timer: number } | null>(null);
  const pendingSeekRef = useRef<{ id: string; position: number } | null>(null);
  const analysisRef = useRef<Analysis | null>(null);

  const [library, setLibrary] = useState<Library>(EMPTY_LIBRARY);
  const [status, setStatus] = useState<LibraryStatus>('loading');
  const [attempt, setAttempt] = useState(0);
  const statusRef = useRef(status);
  statusRef.current = status;
  const libraryRef = useRef(library);
  libraryRef.current = library;

  const [stationId, setStationId] = useState<string>(ALL_STATION);
  const [queue, setQueue] = useState<readonly Track[]>([]);
  const [position, setPosition] = useState(0);
  const queueRef = useRef(queue);
  const positionRef = useRef(position);
  const stationRef = useRef(stationId);
  /** Id of the track whose URL is on the audio element. */
  const loadedIdRef = useRef<string | null>(null);

  const [playing, setPlaying] = useState(false);
  const playingRef = useRef(false);
  playingRef.current = playing;
  const [loading, setLoading] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [started, setStarted] = useState(false);
  const [issue, setIssue] = useState<TrackIssue>(null);
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  const [online, setOnline] = useState(isOnline);
  /** The listener wants music (cleared by pause / end of queue) — used to resume after `online`. */
  const wantPlayRef = useRef(false);
  const [wantPlay, setWantPlay] = useState(false);
  const setWant = useCallback((want: boolean) => {
    wantPlayRef.current = want;
    setWantPlay(want);
  }, []);
  const failedRef = useRef(failed);
  failedRef.current = failed;
  const [picks, setPicksState] = useState<readonly string[]>(readPicks);
  const picksRef = useRef(picks);
  const setPicks = useCallback((next: readonly string[]) => {
    picksRef.current = next;
    setPicksState(next);
    writeStored(PICKS_KEY, JSON.stringify(next));
  }, []);
  const [skipIds, setSkipState] = useState<ReadonlySet<string>>(() => new Set());
  const skipRef = useRef(skipIds);
  const setSkipIds = useCallback((ids: ReadonlySet<string>) => {
    skipRef.current = ids;
    setSkipState(ids);
  }, []);
  const [handoverSeq, setHandoverSeq] = useState(0);
  const errorStreakRef = useRef(0);
  const skipTimerRef = useRef(0);

  const [shuffle, setShuffle] = useState(false);
  const shuffleRef = useRef(shuffle);
  shuffleRef.current = shuffle;
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const repeatRef = useRef(repeat);
  repeatRef.current = repeat;
  const [volume, setVolumeState] = useState(initialVolume);
  const [muted, setMuted] = useState(() => readStored(MUTED_KEY) === '1');
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const [crossfadeSupported] = useState(probeVolumeControl);
  const [storedCrossfade, setStoredCrossfade] = useState<Crossfade | null>(readCrossfade);
  const crossfade: Crossfade = crossfadeSupported ? (storedCrossfade ?? (tier === 'full' ? 3 : 0)) : 0;
  const crossfadeRef = useRef(crossfade);
  crossfadeRef.current = crossfade;
  /** Cleared for the session when the browser refuses to start the second element. */
  const fadeAllowedRef = useRef(true);

  const [sleep, setSleepState] = useState<SleepState>({ mode: 'off', endsAt: null });
  const sleepRef = useRef(sleep);
  sleepRef.current = sleep;
  const [savedResume] = useState(readResume);

  const [durations, setDurations] = useState<Record<string, number>>({});
  const [progress, setProgress] = useState<ProgressState>({ currentTime: 0, duration: 0 });

  const adFeedRef = useRef<AdFeed | null>(null);
  const [storedCounters] = useState(() => readCounters(readStored(AD_COUNTERS_KEY)));
  const adCountersRef = useRef<AdCounters>(storedCounters);
  /** The running break: its ads, the one playing, and the track to continue with afterwards. */
  const adBreakRef = useRef<{ ads: readonly Ad[]; index: number; resumeId: string; resumePos: number } | null>(null);
  const adWatchRef = useRef(0);
  /** Play the next ad of the break, or end it (kept in a ref: the element events call it). */
  const adNextRef = useRef<() => void>(() => undefined);
  /** Warm next: the id loaded on the standby element (null = empty). */
  const warmIdRef = useRef<string | null>(null);
  /** A target whose warm load errored: not retried until the target changes. */
  const warmSkipIdRef = useRef<string | null>(null);
  /** False for the session after the browser refused to play a swapped-in element. */
  const swapAllowedRef = useRef(true);
  const [ad, setAd] = useState(false);

  const updateCounters = useCallback((counters: AdCounters) => {
    adCountersRef.current = counters;
    writeStored(AD_COUNTERS_KEY, serializeCounters(counters));
  }, []);

  const commitQueue = useCallback((list: readonly Track[], pos: number) => {
    queueRef.current = list;
    positionRef.current = pos;
    setQueue(list);
    setPosition(pos);
  }, []);

  // The library is read from the manifest at runtime (one small JSON request, no audio).
  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    loadLibrary(controller.signal)
      .then((lib) => {
        setLibrary(lib);
        libraryRef.current = lib;
        setStatus(lib.tracks.length ? 'ready' : 'empty');
        const known = new Set(lib.tracks.map((x) => x.id));
        if (picksRef.current.some((id) => !known.has(id))) setPicks(picksRef.current.filter((id) => known.has(id)));
        const list = stationTracks(lib, stationRef.current);
        commitQueue(shuffleRef.current ? shuffled(list) : list, 0);
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error');
      });
    return () => controller.abort();
  }, [attempt, commitQueue, setPicks]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  // Ads feed: with the library, then every 15 min. Any failure clears it (stale ads never play).
  useEffect(() => {
    let controller: AbortController | null = null;
    const load = () => {
      controller?.abort();
      const current = new AbortController();
      controller = current;
      void loadAdFeed(current.signal).then((feed) => {
        if (!current.signal.aborted) adFeedRef.current = feed;
      });
    };
    load();
    const timer = window.setInterval(load, AD_FEED_REFRESH_MS);
    return () => {
      window.clearInterval(timer);
      controller?.abort();
    };
  }, []);

  const getAudios = useCallback((): [HTMLAudioElement, HTMLAudioElement] => {
    if (!audiosRef.current) {
      const make = () => {
        const audio = new Audio();
        audio.preload = 'none';
        return audio;
      };
      audiosRef.current = [make(), make()];
      audioRef.current = audiosRef.current[0];
    }
    return audiosRef.current;
  }, []);

  const getAudio = useCallback(() => {
    getAudios();
    return audioRef.current as HTMLAudioElement;
  }, [getAudios]);

  /**
   * Level = user volume × crossfade gain (clamped; element `volume` throws outside 0..1). With the
   * desktop analyser graph the level goes on the element's GainNode and the element stays at 1, so it
   * is applied exactly once whatever the browser does with element volume under Web Audio.
   */
  const applyVolume = useCallback((audio: HTMLAudioElement) => {
    const level = Math.min(1, Math.max(0, volumeRef.current * (gainsRef.current.get(audio) ?? 1)));
    const node = analysisRef.current?.gains.get(audio);
    if (node) {
      node.gain.value = mutedRef.current ? 0 : level;
      audio.volume = 1;
    } else {
      audio.volume = level;
    }
    audio.muted = mutedRef.current;
  }, []);

  const setGain = useCallback(
    (audio: HTMLAudioElement, gain: number) => {
      gainsRef.current.set(audio, gain);
      applyVolume(audio);
    },
    [applyVolume],
  );

  /** End a running crossfade now: stop and unload the outgoing element, full gain on the active one. */
  const finishFade = useCallback(() => {
    const fade = fadeRef.current;
    if (!fade) return;
    fadeRef.current = null;
    window.clearInterval(fade.timer);
    fade.outgoing.pause();
    fade.outgoing.removeAttribute('src');
    fade.outgoing.load();
    setGain(fade.outgoing, 1);
    if (audioRef.current) setGain(audioRef.current, 1);
  }, [setGain]);

  const clearIssue = useCallback(() => {
    window.clearTimeout(skipTimerRef.current);
    skipTimerRef.current = 0;
    setIssue(null);
  }, []);

  const clearAdWatch = useCallback(() => {
    window.clearTimeout(adWatchRef.current);
    adWatchRef.current = 0;
  }, []);

  /** (Re)start the stall watchdog of the playing ad. */
  const armAdWatch = useCallback(() => {
    window.clearTimeout(adWatchRef.current);
    adWatchRef.current = window.setTimeout(() => {
      adWatchRef.current = 0;
      adNextRef.current();
    }, AD_STALL_MS);
  }, []);

  /** Leave ad mode (the element keeps the ad URL until the next track replaces it). */
  const endAdState = useCallback(() => {
    clearAdWatch();
    if (!adBreakRef.current) return;
    adBreakRef.current = null;
    setAd(false);
    if (audioRef.current) setGain(audioRef.current, 1);
  }, [clearAdWatch, setGain]);

  /** The element that is not `audioRef.current`. */
  const getStandby = useCallback((): HTMLAudioElement => {
    const [a, b] = getAudios();
    return audioRef.current === a ? b : a;
  }, [getAudios]);

  /** Empty the standby element (pause, unload, back to `preload="none"`). */
  const clearWarm = useCallback(() => {
    if (warmIdRef.current === null) return;
    warmIdRef.current = null;
    const standby = getStandby();
    standby.pause();
    standby.removeAttribute('src');
    standby.load();
    standby.preload = 'none';
  }, [getStandby]);

  /**
   * Load (if needed) and play queue entry `pos`. Must run inside a user gesture the first time.
   * `user`: false for the automatic starts (track end, end of an ad break, skip after a failure); only
   * user starts may swap in the warmed standby element while `WARM_SWAP_ON_AUTO` is false.
   */
  const startTrack = useCallback(
    (pos: number, user = true) => {
      const track = queueRef.current[pos];
      if (!track) return;
      finishFade();
      endAdState();
      if (!adCountersRef.current.lastAt) updateCounters(markListening(adCountersRef.current, Date.now()));
      if (pendingSeekRef.current && pendingSeekRef.current.id !== track.id) pendingSeekRef.current = null;
      const audio = getAudio();
      window.clearTimeout(skipTimerRef.current);
      skipTimerRef.current = 0;
      if (pos !== positionRef.current) {
        positionRef.current = pos;
        setPosition(pos);
      }
      // A picked track that starts (by any route) is no longer "next".
      if (picksRef.current.includes(track.id)) setPicks(picksRef.current.filter((id) => id !== track.id));
      const prepare = () => {
        // Analyser: created on the first user tap (autoplay policy), and ONLY on desktop (`full` tier: wide screen +
        // fine pointer). Routing the element through Web Audio ties playback to the AudioContext, which mobile browsers
        // suspend when the screen locks or the tab is hidden, so the music stopped on lock. Phones/tablets keep a plain
        // <audio> element (background + lock-screen playback; equalizers use the CSS beat).
        if (!analysisRef.current && tier === 'full') {
          analysisRef.current = createAnalysis(getAudios());
          for (const element of getAudios()) applyVolume(element);
        }
        const ctx = analysisRef.current?.context;
        if (ctx && ctx.state === 'suspended') void ctx.resume();
        setWant(true);
        setStarted(true);
        setLoading(true);
      };
      /** Today's path: (re)load the track on `element` if needed and play it. */
      const cold = (element: HTMLAudioElement) => {
        if (loadedIdRef.current !== track.id || !element.currentSrc) {
          loadedIdRef.current = track.id;
          setProgress({ currentTime: 0, duration: track.durationSec ?? 0 });
          // Cross-origin media (the Borjino share) is fetched in CORS mode so Web Audio may read it;
          // the media host must send Access-Control-Allow-Origin for afrows.com.
          element.crossOrigin = isSameOrigin(track.src) ? null : 'anonymous';
          element.src = track.src;
        }
        prepare();
        element.play().then(
          () => setBlocked(false),
          (err: unknown) => {
            const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : '';
            if (name === 'AbortError') return; // superseded by a newer src / pause
            setLoading(false);
            setPlaying(false);
            // Autoplay policy: stay paused, no error tone; the next tap on Play starts it.
            if (name === 'NotAllowedError') setBlocked(true);
            // Media / network failures also fire the element's `error` event, handled below.
          },
        );
      };
      // Warm next (spec 8A): the standby already holds this track. Swap elements instead of loading.
      const warmId = warmIdRef.current;
      const swap = canSwap({ warm: warmId, trackId: track.id, allowed: swapAllowedRef.current, supported: crossfadeSupported, auto: !user });
      if (!swap) {
        // Today's path, unchanged. A standby holding THIS track (an automatic start) is emptied; any other
        // warm target is re-checked by considerWarm (resuming after a pause keeps the warmed next track).
        if (warmId === track.id) clearWarm();
        cold(audio);
        return;
      }
      const standby = getStandby();
      warmIdRef.current = null;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      audio.preload = 'none';
      audioRef.current = standby;
      loadedIdRef.current = track.id;
      setGain(standby, 1);
      const known = Number.isFinite(standby.duration) && standby.duration > 0 ? standby.duration : 0;
      if (known) setDurations((d) => (d[track.id] === known ? d : { ...d, [track.id]: known }));
      setProgress({ currentTime: standby.currentTime || 0, duration: known || (track.durationSec ?? 0), buffered: bufferedAhead(standby) });
      prepare();
      standby.play().then(
        () => setBlocked(false),
        (err: unknown) => {
          const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : '';
          if (name === 'AbortError' || audioRef.current !== standby || loadedIdRef.current !== track.id) return;
          // Refused: never swap again this session; swap back and run today's path on the original element.
          swapAllowedRef.current = false;
          standby.pause();
          standby.removeAttribute('src');
          standby.load();
          standby.preload = 'none';
          audioRef.current = audio;
          loadedIdRef.current = null;
          cold(audio);
        },
      );
    },
    [applyVolume, clearWarm, crossfadeSupported, endAdState, finishFade, getAudio, getAudios, getStandby, setGain, setPicks, setWant, tier, updateCounters],
  );

  /** Play ad `index` of the running break; past the last one, continue with the music. */
  const playAdAt = useCallback(
    (index: number) => {
      const brk = adBreakRef.current;
      if (!brk) return;
      const item = brk.ads[index];
      if (!item) {
        const found = queueRef.current.findIndex((x) => x.id === brk.resumeId);
        const pos = found >= 0 ? found : Math.min(brk.resumePos, queueRef.current.length - 1);
        endAdState();
        if (pos >= 0) startTrack(pos, false);
        else {
          setWant(false);
          setPlaying(false);
        }
        return;
      }
      brk.index = index;
      const audio = getAudio();
      loadedIdRef.current = null; // the music track must be loaded again afterwards
      updateCounters(recordAdStart(adCountersRef.current, Date.now()));
      setGain(audio, item.gain); // user volume x gain_db, through the same path as the music
      audio.crossOrigin = isSameOrigin(item.src) ? null : 'anonymous';
      audio.src = item.src;
      setProgress({ currentTime: 0, duration: item.durationS ?? 0 });
      setLoading(true);
      setWant(true);
      armAdWatch();
      audio.play().then(
        () => setBlocked(false),
        (err: unknown) => {
          const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : '';
          // Only once per ad: the element's `error` event may already have moved the break on.
          if (name === 'AbortError' || adBreakRef.current !== brk || brk.index !== index) return;
          if (name === 'NotAllowedError') {
            // Needs a tap: stay on the ad, paused; Play resumes it.
            clearAdWatch();
            setLoading(false);
            setPlaying(false);
            setBlocked(true);
            return;
          }
          adNextRef.current();
        },
      );
    },
    [armAdWatch, clearAdWatch, endAdState, getAudio, setGain, startTrack, updateCounters],
  );
  adNextRef.current = () => {
    const brk = adBreakRef.current;
    if (brk) playAdAt(brk.index + 1);
  };

  /**
   * After a natural end: start a break when one is due. `resumePos` is the entry to continue with
   * (-1 = the queue is over: no ad, nothing follows it). True when a break started.
   */
  const tryBreak = useCallback(
    (resumePos: number): boolean => {
      const resume = resumePos >= 0 ? queueRef.current[resumePos] : undefined;
      if (!resume) return false;
      const { ads, counters } = startBreak(adFeedRef.current, adCountersRef.current, Date.now());
      if (!ads.length) return false;
      updateCounters(counters);
      adBreakRef.current = { ads, index: 0, resumeId: resume.id, resumePos };
      setAd(true);
      playAdAt(0);
      return true;
    },
    [playAdAt, updateCounters],
  );

  const pause = useCallback(() => {
    setWant(false);
    finishFade();
    clearAdWatch();
    audioRef.current?.pause();
  }, [clearAdWatch, finishFade]);

  /** Play from where we are: the paused ad, else the current queue entry. */
  const play = useCallback(() => {
    const audio = audioRef.current;
    const brk = adBreakRef.current;
    if (brk && audio) {
      const index = brk.index;
      setWant(true);
      armAdWatch();
      audio.play().then(
        () => setBlocked(false),
        (err: unknown) => {
          const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : '';
          if (name === 'AbortError' || adBreakRef.current !== brk || brk.index !== index) return;
          if (name === 'NotAllowedError') {
            clearAdWatch();
            setBlocked(true);
            return;
          }
          adNextRef.current();
        },
      );
      return;
    }
    startTrack(positionRef.current);
  }, [armAdWatch, clearAdWatch, startTrack]);

  const toggle = useCallback(() => {
    clearIssue();
    if (playingRef.current) pause();
    else play();
  }, [clearIssue, pause, play]);

  const buildQueue = useCallback((id: string, keepId?: string) => {
    const list = stationTracks(libraryRef.current, id);
    return shuffleRef.current ? shuffled(list, keepId && list.some((t) => t.id === keepId) ? keepId : undefined) : list;
  }, []);

  /** The single "what plays next" rule (`lib/next.ts`), on the live refs. */
  const peek = useCallback(
    (manual: boolean): NextResult =>
      peekNext({
        queue: queueRef.current.map((x) => x.id),
        position: positionRef.current,
        picks: picksRef.current,
        skip: skipRef.current,
        failed: failedRef.current,
        repeat: repeatRef.current,
        manual,
        stationId: stationRef.current,
        allIds: libraryRef.current.tracks.map((x) => x.id),
      }),
    [],
  );

  /**
   * Make a `peekNext` result real WITHOUT starting it: a pick is inserted right after the current
   * entry (any other copy of it leaves the queue, so Prev, the queue list and the resume point keep
   * working); a hand-over switches the station to All music. Returns the queue position to start,
   * or -1 when playback stops.
   */
  const materialise = useCallback(
    (result: NextResult): number => {
      const pos = positionRef.current;
      switch (result.kind) {
        case 'repeat':
          return pos;
        case 'queue':
          return result.position;
        case 'pick': {
          const lib = libraryRef.current;
          const pick = lib.tracks.find((x) => x.id === result.id);
          // Failed picks ahead of the chosen one are dropped with it.
          const at = picksRef.current.indexOf(result.id);
          setPicks(picksRef.current.slice(at + 1));
          const list = queueRef.current.slice();
          const currentId = list[pos]?.id;
          if (!pick || pick.id === currentId) return pos < list.length - 1 ? pos + 1 : list.length > 0 ? 0 : -1;
          const dup = list.findIndex((x) => x.id === pick.id);
          if (dup >= 0) list.splice(dup, 1);
          const here = dup >= 0 && dup < pos ? pos - 1 : pos;
          list.splice(here + 1, 0, pick);
          commitQueue(list, here);
          return here + 1;
        }
        case 'leave': {
          const currentId = queueRef.current[pos]?.id;
          const list = buildQueue(ALL_STATION, currentId);
          const target = list.findIndex((x) => x.id === result.id);
          if (target < 0) return -1;
          stationRef.current = ALL_STATION;
          setStationId(ALL_STATION);
          commitQueue(list, Math.max(0, list.findIndex((x) => x.id === currentId)));
          setHandoverSeq((n) => n + 1);
          return target;
        }
        default:
          return -1;
      }
    },
    [buildQueue, commitQueue, setPicks],
  );

  /** `manual`: user pressed Next (wraps at the end); automatic advance obeys repeat. `user`: a listener's action. */
  const advance = useCallback(
    (manual: boolean, user = manual) => {
      if (!queueRef.current.length) return;
      const pos = materialise(peek(manual));
      if (pos >= 0) startTrack(pos, user);
      else {
        setWant(false);
        setPlaying(false);
      }
    },
    [materialise, peek, setWant, startTrack],
  );

  const next = useCallback(() => {
    if (adBreakRef.current) return;
    clearIssue();
    advance(true);
  }, [advance, clearIssue]);

  const seek = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (adBreakRef.current) return; // ads cannot be scrubbed
    // Only the loaded track can be scrubbed (after a station switch the element may still hold the old one).
    if (!audio || !Number.isFinite(audio.duration) || loadedIdRef.current !== queueRef.current[positionRef.current]?.id) return;
    audio.currentTime = Math.max(0, Math.min(audio.duration, seconds));
    setProgress((p) => ({ ...p, currentTime: audio.currentTime }));
  }, []);

  const seekBy = useCallback((delta: number) => seek((audioRef.current?.currentTime ?? 0) + delta), [seek]);

  const prev = useCallback(() => {
    if (adBreakRef.current) return;
    clearIssue();
    const audio = audioRef.current;
    // Classic player behaviour: a few seconds in, Previous restarts the current track.
    if (audio && audio.currentTime > 3 && loadedIdRef.current === queueRef.current[positionRef.current]?.id) {
      seek(0);
      return;
    }
    const count = queueRef.current.length;
    if (count) startTrack((positionRef.current - 1 + count) % count);
  }, [clearIssue, seek, startTrack]);

  const jumpTo = useCallback(
    (pos: number) => {
      clearIssue();
      if (pos === positionRef.current && playingRef.current) pause();
      else startTrack(pos);
    },
    [clearIssue, pause, startTrack],
  );

  const selectStation = useCallback(
    (id: string) => {
      clearIssue();
      const currentId = loadedIdRef.current ?? undefined;
      const list = buildQueue(id, currentId);
      stationRef.current = id;
      setStationId(id);
      const keep = currentId ? list.findIndex((t) => t.id === currentId) : -1;
      if (keep >= 0) {
        // The current track belongs to the new station too: keep playing it, just swap the queue.
        commitQueue(list, keep);
        return;
      }
      commitQueue(list, 0);
      if (playingRef.current && list.length) startTrack(0);
      else {
        if (playingRef.current) pause();
        setProgress({ currentTime: 0, duration: list[0]?.durationSec ?? 0 });
      }
    },
    [buildQueue, clearIssue, commitQueue, pause, startTrack],
  );

  const playStation = useCallback(
    (id: string, trackId?: string) => {
      clearIssue();
      const list = buildQueue(id, trackId);
      stationRef.current = id;
      setStationId(id);
      const pos = trackId ? Math.max(0, list.findIndex((t) => t.id === trackId)) : 0;
      commitQueue(list, pos);
      startTrack(pos);
    },
    [buildQueue, clearIssue, commitQueue, startTrack],
  );

  const shuffleStation = useCallback(
    (id: string) => {
      clearIssue();
      shuffleRef.current = true;
      setShuffle(true);
      const list = shuffled(stationTracks(libraryRef.current, id));
      stationRef.current = id;
      setStationId(id);
      commitQueue(list, 0);
      startTrack(0);
    },
    [clearIssue, commitQueue, startTrack],
  );

  const cueTrack = useCallback(
    (id: string) => {
      if (playingRef.current) return;
      const lib = libraryRef.current;
      const track = lib.tracks.find((t) => t.id === id);
      if (!track) return;
      // Keep the current station when it holds the track, else "All music".
      const sid = stationTracks(lib, stationRef.current).some((t) => t.id === id) ? stationRef.current : ALL_STATION;
      const list = buildQueue(sid, id);
      stationRef.current = sid;
      setStationId(sid);
      const pos = Math.max(0, list.findIndex((t) => t.id === id));
      commitQueue(list, pos);
      if (loadedIdRef.current !== id) setProgress({ currentTime: 0, duration: track.durationSec ?? 0 });
    },
    [buildQueue, commitQueue],
  );

  const toggleShuffle = useCallback(() => {
    const current = queueRef.current[positionRef.current];
    const nextShuffle = !shuffleRef.current;
    shuffleRef.current = nextShuffle;
    setShuffle(nextShuffle);
    const list = stationTracks(libraryRef.current, stationRef.current);
    const ordered = nextShuffle ? shuffled(list, current?.id) : list;
    commitQueue(ordered, current ? Math.max(0, ordered.findIndex((t) => t.id === current.id)) : 0);
  }, [commitQueue]);

  const cycleRepeat = useCallback(() => setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off')), []);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.min(1, Math.max(0, Number.isFinite(v) ? v : 1));
    setVolumeState(clamped);
    if (clamped > 0) setMuted(false);
  }, []);

  const toggleMute = useCallback(() => setMuted((m) => !m), []);

  const retryTrack = useCallback(() => {
    const track = queueRef.current[positionRef.current];
    if (!track) return;
    clearIssue();
    errorStreakRef.current = 0;
    setFailed((f) => {
      if (!f.has(track.id)) return f;
      const copy = new Set(f);
      copy.delete(track.id);
      return copy;
    });
    loadedIdRef.current = null; // force a fresh `src`
    startTrack(positionRef.current);
  }, [clearIssue, startTrack]);

  // Volume / mute -> element + storage. (iOS ignores element volume; hardware keys rule there.)
  useEffect(() => {
    for (const audio of getAudios()) applyVolume(audio);
    writeStored(VOLUME_KEY, volume.toFixed(2));
    writeStored(MUTED_KEY, muted ? '1' : '0');
  }, [getAudios, applyVolume, volume, muted]);

  /** Remember where the listener is (station, track, position) for "Continue listening". */
  const saveResume = useCallback(() => {
    const audio = audioRef.current;
    const id = loadedIdRef.current;
    if (!audio || !id || !TRACK_ID.test(id)) return;
    writeStored(RESUME_KEY, JSON.stringify({ s: stationRef.current, t: id, p: Math.floor(audio.currentTime || 0) }));
  }, []);

  /** Start queue entry `pos` on the spare element and ramp the two over `seconds`. */
  const startCrossfade = useCallback(
    (pos: number, seconds: number) => {
      const outgoing = audioRef.current;
      const track = queueRef.current[pos];
      if (!outgoing || !track) return;
      const [a, b] = getAudios();
      const incoming = outgoing === a ? b : a;
      const prevPos = positionRef.current;
      const prevId = loadedIdRef.current;
      const fade = { outgoing, timer: 0 };
      fadeRef.current = fade;
      audioRef.current = incoming;
      loadedIdRef.current = track.id;
      positionRef.current = pos;
      setPosition(pos);
      setProgress({ currentTime: 0, duration: track.durationSec ?? 0 });
      setGain(incoming, 0);
      // Warm next: the spare element may already hold this track (keep its buffer); anything else is replaced.
      const warmed = warmIdRef.current === track.id && Boolean(incoming.currentSrc);
      warmIdRef.current = null;
      if (!warmed) {
        incoming.crossOrigin = isSameOrigin(track.src) ? null : 'anonymous';
        incoming.src = track.src;
      }
      const startedAt = performance.now();
      fade.timer = window.setInterval(() => {
        const k = Math.min(1, (performance.now() - startedAt) / (seconds * 1000));
        setGain(incoming, k);
        setGain(outgoing, 1 - k);
        if (k >= 1 && fadeRef.current === fade) finishFade();
      }, FADE_STEP_MS);
      incoming.play().catch((err: unknown) => {
        const name = err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : '';
        if (name === 'AbortError' || fadeRef.current !== fade) return;
        // The browser refused a second element: undo, let the outgoing track end and advance normally.
        fadeAllowedRef.current = false;
        // That `ended` counts the natural end again, so take back the one counted for the fade.
        updateCounters({ ...adCountersRef.current, since: Math.max(0, adCountersRef.current.since - 1) });
        fadeRef.current = null;
        window.clearInterval(fade.timer);
        incoming.removeAttribute('src');
        incoming.load();
        setGain(incoming, 1);
        setGain(outgoing, 1);
        audioRef.current = outgoing;
        loadedIdRef.current = prevId;
        positionRef.current = prevPos;
        setPosition(prevPos);
        setLoading(false);
        setPlaying(!outgoing.paused);
      });
    },
    [finishFade, getAudios, setGain, updateCounters],
  );

  /** Load `track` on the standby element. Never `play()`. */
  const startWarm = useCallback(
    (track: Track) => {
      const standby = getStandby();
      standby.preload = (track.durationSec ?? 0) >= WARM_LONG_S || !crossfadeSupported ? 'metadata' : 'auto';
      standby.crossOrigin = isSameOrigin(track.src) ? null : 'anonymous';
      standby.src = track.src;
      warmIdRef.current = track.id;
      standby.load();
    },
    [crossfadeSupported, getStandby],
  );

  /**
   * Warm next, spec 8A steps 1 to 4 (`warm.ts` `warmAction`). Called from the active element's
   * `progress`, `timeupdate` and `playing` events and from one debounced timer. Never rAF, never
   * visibility, never IntersectionObserver.
   */
  const considerWarm = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !queueRef.current.length) return;
    const upcoming = peek(true);
    const raw =
      upcoming.kind === 'pick' || upcoming.kind === 'leave' ? upcoming.id : upcoming.kind === 'queue' ? queueRef.current[upcoming.position]?.id : undefined;
    const target = raw && raw !== loadedIdRef.current ? raw : null;
    if (warmSkipIdRef.current !== null && warmSkipIdRef.current !== target) warmSkipIdRef.current = null;
    let buffer = { ahead: 0, full: false };
    try {
      buffer = bufferOf(audio.buffered, audio.currentTime, audio.duration);
    } catch {
      /* no buffered ranges yet */
    }
    const action = warmAction({
      saveData: saveDataOn(),
      ad: adBreakRef.current !== null,
      fading: fadeRef.current !== null,
      wantPlay: wantPlayRef.current,
      target,
      warm: warmIdRef.current,
      skip: warmSkipIdRef.current,
      buffer,
    });
    if (action === 'clear' || action === 'clear-start') clearWarm();
    if ((action === 'start' || action === 'clear-start') && target) {
      const track = libraryRef.current.tracks.find((x) => x.id === target) ?? queueRef.current.find((x) => x.id === target);
      if (track) startWarm(track);
    }
  }, [clearWarm, peek, startWarm]);

  // Warm next: queue, picks, skip / failed sets, repeat, shuffle or station changed: re-check once things settle.
  useEffect(() => {
    const timer = window.setTimeout(considerWarm, WARM_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [considerWarm, queue, position, picks, skipIds, failed, repeat, shuffle, stationId]);

  // Audio element events -> React state. Both elements are wired; only the ACTIVE one counts.
  useEffect(() => {
    const unbinds = getAudios().map((audio) => {
      let lastPosition = 0;
      let lastSave = 0;
      let lastAdTime = -1;
      const active = () => audio === audioRef.current;
      const onPlay = () => {
        if (active()) setPlaying(true);
      };
      const onPause = () => {
        if (!active()) return;
        setPlaying(false);
        setLoading(false);
        saveResume();
      };
      const onWaiting = () => {
        if (active()) setLoading(true);
      };
      const onPlaying = () => {
        if (!active()) return;
        setLoading(false);
        setBlocked(false);
        errorStreakRef.current = 0;
        considerWarm();
      };
      const onCanPlay = () => {
        if (active()) setLoading(false);
      };
      const onMeta = () => {
        const id = loadedIdRef.current;
        if (!active() || !id || !Number.isFinite(audio.duration)) return;
        // "Continue listening": jump to the saved position once the track's metadata is known.
        const pending = pendingSeekRef.current;
        if (pending && pending.id === id) {
          pendingSeekRef.current = null;
          if (pending.position < audio.duration - 10) audio.currentTime = pending.position;
        }
        setDurations((d) => (d[id] === audio.duration ? d : { ...d, [id]: audio.duration }));
        setProgress({ currentTime: audio.currentTime, duration: audio.duration });
      };
      const onProgress = () => {
        if (!active()) return;
        setProgress((p) => ({ ...p, buffered: bufferedAhead(audio) }));
        considerWarm();
      };
      const onTime = () => {
        if (!active()) return;
        const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
        setProgress({ currentTime: audio.currentTime, duration, buffered: bufferedAhead(audio) });
        const now = Date.now();
        // Ad progressing: push the stall watchdog back.
        if (adBreakRef.current && !audio.paused && audio.currentTime !== lastAdTime) {
          lastAdTime = audio.currentTime;
          armAdWatch();
        }
        // Sleep timer (also checked here: background tabs throttle timeouts).
        const sleepState = sleepRef.current;
        if (sleepState.endsAt !== null && now >= sleepState.endsAt) {
          setSleepState({ mode: 'off', endsAt: null });
          setWant(false);
          finishFade();
          audio.pause();
          return;
        }
        if (now - lastSave >= RESUME_SAVE_MS) {
          lastSave = now;
          saveResume();
        }
        considerWarm();
        // Lock-screen scrubber, at most once per second.
        const session = typeof navigator !== 'undefined' ? navigator.mediaSession : undefined;
        if (session && 'setPositionState' in session && now - lastPosition >= 1000 && duration > 0) {
          lastPosition = now;
          try {
            session.setPositionState({ duration, position: Math.min(audio.currentTime, duration), playbackRate: audio.playbackRate || 1 });
          } catch {
            /* unsupported */
          }
        }
        // Crossfade into the next track near the end of this one.
        const seconds = crossfadeRef.current;
        if (
          seconds > 0 &&
          fadeAllowedRef.current &&
          !fadeRef.current &&
          !adBreakRef.current &&
          wantPlayRef.current &&
          !audio.paused &&
          repeatRef.current !== 'one' &&
          sleepRef.current.mode !== 'track' &&
          duration > seconds * 3 &&
          duration - audio.currentTime <= seconds
        ) {
          const upcoming = peek(false);
          const nextId =
            upcoming.kind === 'pick' || upcoming.kind === 'leave' ? upcoming.id : upcoming.kind === 'queue' ? queueRef.current[upcoming.position]?.id : undefined;
          // An ad break is due after this track: no fade, let it end so the break plays.
          const breakDue = isBreakDue(adFeedRef.current, recordNaturalEnd(adCountersRef.current), now);
          if (nextId && nextId !== loadedIdRef.current && !breakDue) {
            const nextPos = materialise(upcoming);
            if (nextPos >= 0) {
              updateCounters(recordNaturalEnd(adCountersRef.current)); // the fade is a natural advance
              startCrossfade(nextPos, seconds);
            }
          }
        }
      };
      const onEnded = () => {
        if (!active()) return;
        if (adBreakRef.current) {
          lastAdTime = -1;
          clearAdWatch();
          adNextRef.current();
          return;
        }
        if (sleepRef.current.mode === 'track') {
          setSleepState({ mode: 'off', endsAt: null });
          setWant(false);
          setPlaying(false);
          return;
        }
        // A natural end: the only place (with the crossfade above) where an ad break may start.
        updateCounters(recordNaturalEnd(adCountersRef.current));
        if (repeatRef.current === 'one') {
          // Repeat-one: the automatic advance repeats and picks wait (Next consumes a pick).
          if (tryBreak(positionRef.current)) return;
          audio.currentTime = 0;
          void audio.play().catch(() => setPlaying(false));
          return;
        }
        // One rule for what follows (`peekNext`): a pick, the queue, or a hand-over to All music.
        const nextPos = materialise(peek(false));
        if (nextPos < 0) {
          setWant(false);
          setPlaying(false);
          return;
        }
        if (tryBreak(nextPos)) return;
        startTrack(nextPos, false);
      };
      const onError = () => {
        if (!active()) {
          // The standby's warm load failed: drop it and do not retry this target (it is NOT marked failed).
          const warmId = warmIdRef.current;
          if (warmId && !fadeRef.current && audio.getAttribute('src')) {
            clearWarm();
            warmSkipIdRef.current = warmId;
          }
          return;
        }
        if (adBreakRef.current) {
          // Fail-open: skip the broken ad, the music goes on.
          lastAdTime = -1;
          clearAdWatch();
          adNextRef.current();
          return;
        }
        setLoading(false);
        setPlaying(false);
        // Offline: not the track's fault. Keep it; resume when the connection returns.
        if (!isOnline()) return;
        const id = loadedIdRef.current;
        if (id) setFailed((f) => (f.has(id) ? f : new Set(f).add(id)));
        if (errorStreakRef.current === 0) {
          errorStreakRef.current = 1;
          setIssue('skipping');
          window.clearTimeout(skipTimerRef.current);
          skipTimerRef.current = window.setTimeout(() => {
            skipTimerRef.current = 0;
            setIssue(null);
            if (libraryRef.current.tracks.length > 1) advance(true, false); // automatic: the listener did not press Next
            else setIssue('failed');
          }, SKIP_DELAY_MS);
        } else {
          setWant(false);
          setIssue('failed');
        }
      };
      const events: [string, () => void][] = [
        ['play', onPlay],
        ['pause', onPause],
        ['waiting', onWaiting],
        ['loadstart', onWaiting],
        ['playing', onPlaying],
        ['canplay', onCanPlay],
        ['loadedmetadata', onMeta],
        ['durationchange', onMeta],
        ['timeupdate', onTime],
        ['progress', onProgress],
        ['ended', onEnded],
        ['error', onError],
      ];
      for (const [name, handler] of events) audio.addEventListener(name, handler);
      return () => {
        for (const [name, handler] of events) audio.removeEventListener(name, handler);
      };
    });
    return () => unbinds.forEach((unbind) => unbind());
  }, [getAudios, advance, armAdWatch, clearAdWatch, clearWarm, considerWarm, finishFade, materialise, peek, saveResume, setWant, startCrossfade, startTrack, tryBreak, updateCounters]);

  // Leaving the page: keep the exact stop point.
  useEffect(() => {
    const onHide = () => {
      // `.is-hidden` pauses the ambient loops (disc, buffering arc, backdrop) while the tab is hidden.
      document.documentElement.classList.toggle('is-hidden', document.visibilityState === 'hidden');
      if (document.visibilityState === 'hidden') saveResume();
    };
    window.addEventListener('pagehide', saveResume);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', saveResume);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [saveResume]);

  useEffect(
    () => () => {
      const fade = fadeRef.current;
      if (fade) window.clearInterval(fade.timer);
    },
    [],
  );

  const setSleep = useCallback((mode: SleepMode) => {
    setSleepState({ mode, endsAt: typeof mode === 'number' ? Date.now() + mode * 60_000 : null });
  }, []);

  // Minutes timer: pause when it runs out (onTime re-checks it in throttled background tabs).
  useEffect(() => {
    if (sleep.endsAt === null) return;
    const timer = window.setTimeout(() => {
      setSleepState({ mode: 'off', endsAt: null });
      pause();
    }, Math.max(0, sleep.endsAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [sleep, pause]);

  const setCrossfade = useCallback((seconds: Crossfade) => {
    setStoredCrossfade(seconds);
    writeStored(CROSSFADE_KEY, String(seconds));
    if (seconds > 0) fadeAllowedRef.current = true;
  }, []);

  const resumePoint = useMemo<ResumePoint | null>(() => {
    if (!savedResume || status !== 'ready') return null;
    const track = library.tracks.find((x) => x.id === savedResume.t);
    if (!track) return null;
    const inStation = stationTracks(library, savedResume.s).some((x) => x.id === track.id);
    return { stationId: inStation ? savedResume.s : ALL_STATION, track, position: savedResume.p };
  }, [savedResume, status, library]);

  /** Start `trackId` in station `sid` at `at` seconds (resume, dislike Undo). */
  const playAt = useCallback(
    (sid: string, trackId: string, at: number) => {
      const audio = audioRef.current;
      if (audio && loadedIdRef.current === trackId && Number.isFinite(audio.duration)) {
        if (at < audio.duration - 10) audio.currentTime = at;
      } else {
        pendingSeekRef.current = at > 0 ? { id: trackId, position: at } : null;
      }
      playStation(sid, trackId);
    },
    [playStation],
  );

  const resume = useCallback(() => {
    if (!resumePoint) return;
    playAt(resumePoint.stationId, resumePoint.track.id, resumePoint.position);
  }, [resumePoint, playAt]);

  const restore = useCallback(
    (point: { stationId: string; trackId: string; time: number }) => {
      const lib = libraryRef.current;
      if (!lib.tracks.some((x) => x.id === point.trackId)) return;
      const inStation = stationTracks(lib, point.stationId).some((x) => x.id === point.trackId);
      playAt(inStation ? point.stationId : ALL_STATION, point.trackId, Math.max(0, Math.floor(point.time)));
    },
    [playAt],
  );

  const getTime = useCallback(() => audioRef.current?.currentTime ?? 0, []);

  const togglePick = useCallback(
    (id: string): 'added' | 'removed' | 'full' | 'blocked' => {
      if (adBreakRef.current || !TRACK_ID.test(id)) return 'blocked';
      const current = picksRef.current;
      if (current.includes(id)) {
        setPicks(current.filter((x) => x !== id));
        return 'removed';
      }
      if (current.length >= MAX_PICKS) return 'full';
      setPicks([...current, id]);
      return 'added';
    },
    [setPicks],
  );

  useEffect(
    () => () => {
      window.clearTimeout(skipTimerRef.current);
      window.clearTimeout(adWatchRef.current);
    },
    [],
  );

  // Connectivity: offline notice; on `online` retry a failed manifest and resume wanted playback.
  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      if (statusRef.current === 'error') setAttempt((n) => n + 1);
      const audio = audioRef.current;
      if (audio && wantPlayRef.current && audio.paused) {
        if (audio.error) audio.load();
        void audio.play().catch(() => undefined);
      }
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // `.is-playing` on <html> drives every CSS beat loop (equalizers).
  useEffect(() => {
    document.documentElement.classList.toggle('is-playing', playing);
  }, [playing]);

  // Analyser loop: one frame -> 8 band levels + the light wall's 3 drives as CSS custom properties.
  // Stops when paused, hidden or on `static`. Phones never get here (no analyser below `full`).
  useEffect(() => {
    const root = document.documentElement;
    const analysis = analysisRef.current;
    if (!playing || !analysis || tier === 'static') {
      root.classList.remove('is-live');
      return;
    }
    let raf = 0;
    const frame = (now: number) => {
      raf = 0;
      if (document.hidden) return;
      analysis.analyser.getByteFrequencyData(analysis.data);
      writeLevels(root, analysis, now);
      raf = requestAnimationFrame(frame);
    };
    const onVisibility = () => {
      if (!document.hidden && !raf) raf = requestAnimationFrame(frame);
    };
    root.classList.add('is-live');
    document.addEventListener('visibilitychange', onVisibility);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
      root.classList.remove('is-live');
      writeLevels(root, null);
    };
  }, [playing, tier]);

  const track = queue[position] ?? NO_TRACK;
  const station = library.categories.find((c) => c.id === stationId);

  // Ambient station colour: `--station` on the shell root follows the current track's series colour.
  // The @property gate in styles.css animates the change (~800ms); the Now-Playing panel and the
  // bottom bar read it for their soft radial wash, and the seek fill for its gradient.
  useEffect(() => {
    document.documentElement.style.setProperty('--station', trackStationColor(track));
  }, [track]);
  const stations = useMemo(() => visibleStations(library), [library]);

  // What the automatic advance will play (the "Then:" line reads it before it happens, D24).
  const upNext = useMemo<PlayerState['upNext']>(() => {
    if (!queue.length) return null;
    const result = peekNext({
      queue: queue.map((x) => x.id),
      position,
      picks,
      skip: skipIds,
      failed,
      repeat,
      manual: false,
      stationId,
      allIds: library.tracks.map((x) => x.id),
    });
    const byId = (id: string) => library.tracks.find((x) => x.id === id);
    if (result.kind === 'repeat') return queue[position] ? { track: queue[position], source: 'station' } : null;
    if (result.kind === 'queue') return queue[result.position] ? { track: queue[result.position], source: 'station' } : null;
    if (result.kind === 'pick' || result.kind === 'leave') {
      const found = byId(result.id);
      return found ? { track: found, source: result.kind === 'pick' ? 'pick' : 'all' } : null;
    }
    return null;
  }, [queue, position, picks, skipIds, failed, repeat, stationId, library]);
  const stationIndex = Math.max(0, stations.findIndex((c) => c.id === stationId));
  const album = stationName(station, lang, t);

  // Lock-screen / headset metadata: title, artist, album = station, artwork = cover.
  useEffect(() => {
    const session = typeof navigator !== 'undefined' ? navigator.mediaSession : undefined;
    if (!session || typeof MediaMetadata === 'undefined') return;
    if (ad) {
      // Ads carry no title: the lock screen only says "Advertisement".
      session.metadata = new MediaMetadata({ title: t.player.advertisement, artist: t.brandRadio, album: '', artwork: [] });
      return;
    }
    if (track === NO_TRACK) return;
    const art = track.cover ?? station?.cover ?? null;
    session.metadata = new MediaMetadata({
      title: displayTitle(track.title),
      artist: displayArtist(track.artist, track.title),
      album,
      artwork: art ? [{ src: art, sizes: '512x512' }] : [],
    });
  }, [track, station, album, ad, t]);

  useEffect(() => {
    const session = typeof navigator !== 'undefined' ? navigator.mediaSession : undefined;
    if (session) session.playbackState = playing ? 'playing' : 'paused';
  }, [playing]);

  useEffect(() => {
    const session = typeof navigator !== 'undefined' ? navigator.mediaSession : undefined;
    if (!session) return;
    // During an ad only play / pause are offered (null removes the lock-screen buttons).
    const handlers: [MediaSessionAction, MediaSessionActionHandler | null][] = [
      ['play', play],
      ['pause', pause],
      ['previoustrack', ad ? null : prev],
      ['nexttrack', ad ? null : next],
      // Lock-screen scrubbing and ±10 s buttons (the audio keeps playing in the background on phones).
      ['seekto', ad ? null : (details) => { if (typeof details.seekTime === 'number') seek(details.seekTime); }],
      ['seekbackward', ad ? null : (details) => seekBy(-(details.seekOffset ?? 10))],
      ['seekforward', ad ? null : (details) => seekBy(details.seekOffset ?? 10)],
    ];
    for (const [action, handler] of handlers) {
      try {
        session.setActionHandler(action, handler);
      } catch {
        /* unsupported action */
      }
    }
    return () => {
      for (const [action] of handlers) {
        try {
          session.setActionHandler(action, null);
        } catch {
          /* unsupported action */
        }
      }
    };
  }, [play, pause, prev, next, seek, seekBy, ad]);

  const value = useMemo<PlayerState>(
    () => ({
      library,
      status,
      reload,
      stations,
      stationId,
      station,
      stationIndex,
      queue,
      position,
      track,
      playing,
      loading,
      blocked,
      started,
      issue,
      failed,
      online,
      shuffle,
      repeat,
      volume,
      muted,
      durations,
      ad,
      wantPlay,
      picks,
      togglePick,
      upNext,
      setSkipIds,
      restore,
      getTime,
      handoverSeq,
      toggle,
      pause,
      next,
      prev,
      seek,
      seekBy,
      jumpTo,
      selectStation,
      playStation,
      shuffleStation,
      cueTrack,
      resumePoint,
      resume,
      sleep,
      setSleep,
      crossfade,
      setCrossfade,
      crossfadeSupported,
      toggleShuffle,
      cycleRepeat,
      setVolume,
      toggleMute,
      retryTrack,
    }),
    [
      library, status, reload, stations, stationId, station, stationIndex, queue, position, track, playing, loading,
      blocked, started, issue, failed, online, shuffle, repeat, volume, muted, durations, ad, wantPlay, picks, togglePick, upNext,
      setSkipIds, restore, getTime, handoverSeq, toggle, pause, next, prev,
      seek, seekBy, jumpTo, selectStation, playStation, shuffleStation, cueTrack, resumePoint, resume, sleep, setSleep,
      crossfade, setCrossfade, crossfadeSupported, toggleShuffle, cycleRepeat, setVolume, toggleMute, retryTrack,
    ],
  );

  return (
    <PlayerContext.Provider value={value}>
      <ProgressContext.Provider value={progress}>{children}</ProgressContext.Provider>
    </PlayerContext.Provider>
  );
}

export function usePlayer(): PlayerState {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within PlayerProvider');
  return ctx;
}

/** Subscribe to playback position separately so only seek bars re-render on `timeupdate`. */
export function usePlayerProgress(): ProgressState {
  return useContext(ProgressContext);
}

/** Best known duration of a track: manifest, then metadata. */
export function trackDuration(track: Track, durations: Readonly<Record<string, number>>): number {
  return track.durationSec ?? durations[track.id] ?? 0;
}
