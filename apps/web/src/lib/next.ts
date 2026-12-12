/**
 * The single "what plays next" rule (spec v0.139, D24). Pure: no runtime imports. `advance`, `next`,
 * the crossfade preload and the "Then:" line under Up next all read one `peekNext` result, so there
 * is no second playback path.
 */

/** Seek step and page by track length: songs 10 s / 30 s, long tracks (10 minutes or more) 30 s / 300 s. */
export function seekStep(durationSec: number | null): { step: 10 | 30; page: 30 | 300 } {
  return typeof durationSec === 'number' && durationSec >= 600 ? { step: 30, page: 300 } : { step: 10, page: 30 };
}

export interface NextInput {
  /** Track ids of the current queue, in play order. */
  queue: readonly string[];
  position: number;
  /** Listener picks, in the order chosen. */
  picks: readonly string[];
  /** Disliked ids. */
  skip: ReadonlySet<string>;
  /** Ids that failed to load this session. */
  failed: ReadonlySet<string>;
  repeat: 'off' | 'all' | 'one';
  /** The listener pressed Next (wraps at the end); otherwise an automatic advance. */
  manual: boolean;
  stationId: string;
  /** All music in library order. */
  allIds: readonly string[];
}

export type NextResult =
  | { kind: 'repeat' } // repeat-one, automatic
  | { kind: 'pick'; id: string }
  | { kind: 'queue'; position: number }
  | { kind: 'leave'; id: string } // switch to All music and play id
  | { kind: 'stop' };

const ALL = 'all';
/** A station smaller than this hands over to All music at its end instead of going silent. */
const SMALL_STATION = 4;

export function peekNext(input: NextInput): NextResult {
  const { queue, position, picks, skip, failed, repeat, manual, stationId, allIds } = input;
  const count = queue.length;
  const currentId: string | undefined = queue[position];
  const eligible = (id: string) => !skip.has(id) && !failed.has(id) && id !== currentId;

  // 1. Repeat-one repeats on an automatic advance; picks wait.
  if (repeat === 'one' && !manual) return { kind: 'repeat' };

  // 2. The first pick that can still play (it was chosen by name, so a dislike does not block it).
  for (const id of picks) if (!failed.has(id)) return { kind: 'pick', id };

  // 3. Forward through the queue; past the end only for Next or repeat-all.
  const wrap = manual || repeat === 'all';
  const walk = (ok: (id: string) => boolean, around = wrap): number => {
    const steps = around ? count - 1 : count - 1 - position;
    for (let step = 1; step <= steps; step++) {
      const at = (position + step) % count;
      if (ok(queue[at])) return at;
    }
    return -1;
  };
  if (count > 0) {
    const found = walk(eligible);
    if (found >= 0) return { kind: 'queue', position: found };
  }

  // 6. The hand-over target: the first eligible track of All music after the current one, wrapping.
  const leave = (): NextResult | null => {
    const total = allIds.length;
    const from = currentId === undefined ? -1 : allIds.indexOf(currentId);
    for (let step = 1; step <= total; step++) {
      const id = allIds[(from + step + total) % total];
      if (eligible(id)) return { kind: 'leave', id };
    }
    return null;
  };
  // Step 5's last resort: ignore dislikes (the player never goes silent because of them) over the
  // whole queue; with nothing else playable, Next / repeat-all restart the current entry (today's
  // single-track behaviour) and an automatic end with repeat off stops.
  const unfiltered = (): NextResult => {
    if (count === 0) return { kind: 'stop' };
    const found = walk((id) => !failed.has(id) && id !== currentId, true);
    if (found >= 0) return { kind: 'queue', position: found };
    return wrap ? { kind: 'queue', position: Math.max(0, Math.min(position, count - 1)) } : { kind: 'stop' };
  };

  // 4. Automatic end, repeat off: a small station hands over, any other station stops.
  if (!wrap) {
    if (stationId !== ALL && count < SMALL_STATION) return leave() ?? unfiltered();
    return { kind: 'stop' };
  }

  // 5. Nothing after a full wrap.
  if (stationId !== ALL) return leave() ?? unfiltered();
  return unfiltered();
}
