import { Equalizer } from '@/components/equalizer';
import { ProgressHairline } from '@/components/seek-bar';
import { CoverThumb, NextButton, PlayButton } from '@/components/transport';
import { fill, useLang } from '@/i18n';
import { usePlayer } from '@/lib/player';
import { displayArtist, displayTitle } from '@/lib/title';

/**
 * Phone dock (64px, solid on every tier): cover + title go back to the hero player; Play/Pause and
 * Next act in place. A hairline shows progress (decorative; the real slider is in the hero).
 */
export function MiniPlayer({ onBack }: { onBack: () => void }) {
  const { t } = useLang();
  const { track, playing, ad } = usePlayer();
  const title = ad ? t.player.advertisement : displayTitle(track.title) || t.player.noTrack;
  const artist = ad ? t.player.adNote : displayArtist(track.artist, track.title);
  return (
    <section aria-label={t.player.playerRegion} className="mini-bar relative flex h-16 items-center gap-2 ps-2 pe-1">
      <button type="button" onClick={onBack} aria-label={fill(t.player.backToPlayer, { title })} className="flex h-14 min-w-0 flex-1 items-center gap-3 rounded-xl px-1 text-start">
        <CoverThumb className="h-11 w-11" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">
            <bdi>{title}</bdi>
          </span>
          {artist && (
            <span className="block truncate text-xs text-[var(--muted-foreground)]">
              <bdi>{artist}</bdi>
            </span>
          )}
        </span>
        <Equalizer active={playing} bars={4} className="h-4 shrink-0 text-[var(--accent)]" />
      </button>
      <PlayButton size="sm" />
      <NextButton />
      <ProgressHairline />
    </section>
  );
}
