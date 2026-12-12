import type { usePlayer } from '@/lib/player';

type Player = ReturnType<typeof usePlayer>;

/**
 * Before the first play of a session the hero shows last session's track (spec 3.4: the old
 * "Continue listening" card is merged into the hero). True while that cued track is still the
 * current one and nothing has been started.
 */
export function isResumeCue(p: Pick<Player, 'started' | 'resumePoint' | 'track'>): boolean {
  return !p.started && p.resumePoint !== null && p.track.id === p.resumePoint.track.id;
}

/**
 * The one "primary press" (hero PLAY, dock PLAY, the disc, Space / K): continue from the saved
 * position while the resume track is cued, otherwise play / pause. Runs inside the user gesture.
 */
export function pressPlay(p: Pick<Player, 'started' | 'resumePoint' | 'track' | 'resume' | 'toggle'>): void {
  if (isResumeCue(p)) p.resume();
  else p.toggle();
}
