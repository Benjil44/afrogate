/**
 * Up next suggestions (spec v0.139 section 4.3, D1 / D9 / D34). Pure: no runtime imports. Worked out
 * on this device from the manifest and the listener's own localStorage lists; nothing leaves the
 * browser and there is no crowd signal. The artist field is never an input (D34).
 *
 * Deterministic: the same input and salt give the same output, so a re-render never reshuffles rows.
 */

export interface SuggestTrack {
  id: string;
  /** `titleKey` of the track. */
  key: string;
  /** `seriesKey` of the track ('' when it has none). */
  series: string;
  categories: readonly string[];
  /** 10 minutes or more. */
  long: boolean;
  /** The cleaned title has letters (a title that is only a number is a poor suggestion). */
  lettered: boolean;
  energy?: number;
  bpm?: number;
}

export interface SuggestInput {
  /** The whole library. */
  tracks: readonly SuggestTrack[];
  currentId: string;
  /** 'all' or a category id. */
  stationId: string;
  liked: ReadonlySet<string>;
  disliked: ReadonlySet<string>;
  unavailable: ReadonlySet<string>;
  /** Most recent first, max 20. */
  recent: readonly string[];
  /** Excluded and never duplicated. */
  picks: readonly string[];
  /** How many unpicked rows to fill (0 to 5). */
  slots: number;
  /** Per page load, in memory; + refresh count. */
  salt: number;
}

export interface Suggestion {
  id: string;
  reason: 'close' | 'widened' | 'wildcard';
}

const ALL = 'all';
/** Close picks per list; the fifth slot is the wildcard's. */
const MAX_CLOSE = 4;
const MAX_LIKED = 2;
/** A scope with fewer eligible tracks than this is filled from the whole library. */
const SMALL_SCOPE = 4;

/** Deterministic hash of `(salt, currentId, id)` -> [0, 1). FNV-1a with a final avalanche. */
function unit(salt: number, currentId: string, id: string): number {
  const text = `${salt}|${currentId}|${id}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function suggest(input: SuggestInput): { items: Suggestion[]; widened: boolean } {
  const { tracks, currentId, stationId, liked, disliked, unavailable, salt } = input;
  const slots = Math.max(0, Math.min(5, Math.floor(input.slots)));
  if (slots === 0 || tracks.length === 0) return { items: [], widened: false };

  const byId = new Map<string, SuggestTrack>();
  tracks.forEach((track) => byId.set(track.id, track));
  const current = byId.get(currentId);
  const picks = new Set(input.picks);
  const recent = new Set(input.recent);
  const inStation = stationId !== ALL;

  // 1. Exclude: current, disliked, picked, unavailable, and any title already playing or picked.
  const takenKeys = new Set<string>();
  if (current) takenKeys.add(current.key);
  for (const id of picks) {
    const pick = byId.get(id);
    if (pick) takenKeys.add(pick.key);
  }
  const allowed = (track: SuggestTrack) =>
    track.id !== currentId && !disliked.has(track.id) && !picks.has(track.id) && !unavailable.has(track.id) && !takenKeys.has(track.key);

  // 3. Score.
  const sharesCategory = (track: SuggestTrack) => Boolean(current && track.categories.some((c) => current.categories.includes(c)));
  const score = (track: SuggestTrack): number => {
    let s = 0;
    if (inStation && track.categories.includes(stationId)) s += 3;
    if (!inStation && sharesCategory(track)) s += 2;
    if (current && current.series && track.series === current.series) s += 2;
    if (current && typeof current.energy === 'number' && typeof track.energy === 'number') {
      const diff = Math.abs(current.energy - track.energy);
      s += diff === 0 ? 2 : diff === 1 ? 1 : 0;
    } else {
      s += 0.5;
    }
    if (current && typeof current.bpm === 'number' && typeof track.bpm === 'number' && Math.abs(current.bpm - track.bpm) <= 8) s += 1;
    if (liked.has(track.id)) s += 1;
    if (recent.has(track.id)) s -= 3;
    if (!track.lettered) s -= 2;
    return s + unit(salt, currentId, track.id);
  };
  const order = new Map<string, number>();
  tracks.forEach((track, index) => order.set(track.id, index));
  const ranked = (list: readonly SuggestTrack[]): SuggestTrack[] =>
    list
      .map((track) => ({ track, s: score(track) }))
      .sort((a, b) => b.s - a.s || (order.get(a.track.id) as number) - (order.get(b.track.id) as number))
      .map((entry) => entry.track);

  // 4. The walk: no shared title, at most 2 liked, a cap on long tracks that depends on what is playing.
  const maxLong = current?.long ? 3 : 1;
  const accepted: SuggestTrack[] = [];
  const keys = new Set<string>();
  let likedCount = 0;
  let longCount = 0;
  const take = (candidates: readonly SuggestTrack[], limit: number): SuggestTrack[] => {
    const taken: SuggestTrack[] = [];
    for (const track of candidates) {
      if (accepted.length >= limit) break;
      if (keys.has(track.key)) continue;
      const isLiked = liked.has(track.id);
      if (isLiked && likedCount >= MAX_LIKED) continue;
      if (track.long && longCount >= maxLong) continue;
      keys.add(track.key);
      if (isLiked) likedCount++;
      if (track.long) longCount++;
      accepted.push(track);
      taken.push(track);
    }
    return taken;
  };

  // 2. Scope.
  const eligible = tracks.filter(allowed);
  const scope = inStation ? eligible.filter((track) => track.categories.includes(stationId)) : eligible;

  // 6. Small scope: its own tracks first, the rest from the whole library, no wildcard.
  if (scope.length < SMALL_SCOPE) {
    const own = take(ranked(scope), slots);
    const ownIds = new Set(own.map((track) => track.id));
    const fill = inStation ? take(ranked(eligible.filter((track) => !ownIds.has(track.id) && !track.categories.includes(stationId))), slots) : [];
    return {
      items: [
        ...own.map((track): Suggestion => ({ id: track.id, reason: 'close' })),
        ...fill.map((track): Suggestion => ({ id: track.id, reason: 'widened' })),
      ],
      widened: inStation,
    };
  }

  // 4. Close picks.
  const rankedScope = ranked(scope);
  take(rankedScope, Math.min(slots, MAX_CLOSE));

  // 5. Wildcard, in the last slot only.
  let wildcard: SuggestTrack | null = null;
  if (slots >= 2 && accepted.length >= slots - 1) {
    const close = accepted.slice(0, slots - 1);
    const closeKeys = new Set(close.map((track) => track.key));
    const outside = (track: SuggestTrack): boolean => {
      if (inStation) return !track.categories.includes(stationId);
      if (current && current.categories.length > 0) return !sharesCategory(track);
      return track.categories.length > 0; // the current track is untagged: any tagged track is "different"
    };
    const pool = eligible.filter((track) => !closeKeys.has(track.key) && !recent.has(track.id) && !track.long && outside(track));
    if (pool.length > 0) wildcard = pool[Math.floor(unit(salt, currentId, '*wildcard') * pool.length)];
  }
  if (wildcard) {
    const close = accepted.slice(0, slots - 1);
    return {
      items: [...close.map((track): Suggestion => ({ id: track.id, reason: 'close' })), { id: wildcard.id, reason: 'wildcard' }],
      widened: false,
    };
  }

  // No wildcard to offer: the last slot goes to the next close pick rather than staying empty.
  take(rankedScope, slots);
  // 7. min(slots, found). Never pad, never repeat.
  return { items: accepted.slice(0, slots).map((track): Suggestion => ({ id: track.id, reason: 'close' })), widened: false };
}
