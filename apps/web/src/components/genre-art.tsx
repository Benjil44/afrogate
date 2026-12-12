import type { CSSProperties, ReactNode } from 'react';
import { hueSlot } from '@/lib/player';
import { hashIndex } from '@/lib/title';
import type { GenreMotif, GenreTile } from '@/lib/genres';
import { cn } from '@/lib/utils';

/**
 * Genre art (spec section 10.1 / 10.2). Eight inline SVG motifs: seven genres plus the generic
 * record rings. Provenance of every motif: drawn in-house as original vector geometry for Afrows
 * Radio, 2026-12; no source imagery. No faces, flags, logos, instrument clip art, religious or
 * political forms; no text, filter, mask, gradient or raster inside a motif.
 *
 * Shared construction: `viewBox="0 0 240 240"`, the motif inside x 40 to 200, y 24 to 184 (the
 * space under y 184 stays clear for the HTML name), white ink through `currentColor`, stroke 10,
 * round caps and joins, two tones (0.9 strong, 0.35 soft; one stated ramp in deep house). Static
 * on every tier, `aria-hidden`, never mirrored in `fa`. The ground is CSS (`.genre-cover`).
 */
const STRONG = 0.9;
const SOFT = 0.35;

const MOTIFS: Record<GenreMotif, ReactNode> = {
  // Scalloped hem: six outward scallops along the upper half of a circle (the 6/8 count); a half ring.
  'persian-dance': (
    <>
      <path opacity={STRONG} d="M44 144 A30 30 0 0 1 54.2 106 A30 30 0 0 1 82 78.2 A30 30 0 0 1 120 68 A30 30 0 0 1 158 78.2 A30 30 0 0 1 185.8 106 A30 30 0 0 1 196 144" />
      <path opacity={SOFT} d="M80 144 A16 16 0 0 1 85.4 124 A16 16 0 0 1 100 109.4 A16 16 0 0 1 120 104 A16 16 0 0 1 140 109.4 A16 16 0 0 1 154.6 124 A16 16 0 0 1 160 144" />
      <circle opacity={STRONG} cx="120" cy="144" r="7" fill="currentColor" stroke="none" />
    </>
  ),
  // Fan of four beams from a common origin (the 4/4 count).
  'foreign-dance': (
    <>
      <line opacity={STRONG} x1="100.2" y1="152.2" x2="40.8" y2="92.8" />
      <line opacity={SOFT} x1="112.8" y1="145" x2="83.8" y2="36.8" />
      <line opacity={STRONG} x1="127.2" y1="145" x2="156.2" y2="36.8" />
      <line opacity={SOFT} x1="139.8" y1="152.2" x2="199.2" y2="92.8" />
    </>
  ),
  // Two lines becoming one. No heart. Runs left to right in both languages.
  love: (
    <>
      <path opacity={SOFT} d="M40 128 C70 128 80 72 110 72 C135 72 140 100 160 100" />
      <path opacity={STRONG} d="M40 72 C70 72 80 128 110 128 C135 128 140 100 160 100" />
      <path opacity={STRONG} d="M160 100 L200 100" />
    </>
  ),
  // Three offset slabs.
  'hip-hop': (
    <>
      <rect opacity={STRONG} x="44" y="44" width="96" height="28" rx="8" fill="currentColor" stroke="none" />
      <rect opacity={SOFT} x="100" y="86" width="96" height="28" rx="8" fill="currentColor" stroke="none" />
      <rect opacity={STRONG} x="64" y="128" width="96" height="28" rx="8" fill="currentColor" stroke="none" />
    </>
  ),
  // Sinking half-disc with three echo bars (the only tone ramp: it is the depth).
  'deep-house': (
    <>
      <path opacity={STRONG} d="M64 100 A56 56 0 0 1 176 100 Z" fill="currentColor" stroke="none" />
      <line opacity={0.9} x1="64" y1="124" x2="176" y2="124" />
      <line opacity={0.55} x1="82" y1="146" x2="158" y2="146" />
      <line opacity={0.3} x1="100" y1="168" x2="140" y2="168" />
    </>
  ),
  // Pulse line, and the next rep under it.
  gym: (
    <>
      <polyline opacity={SOFT} points="40,126 88,126 102,102 116,166 134,70 150,126 200,126" />
      <polyline opacity={STRONG} points="40,92 88,92 102,68 116,132 134,36 150,92 200,92" />
    </>
  ),
  // Five strings, one plucked. No stave, no notation, no instrument silhouette.
  instrumental: (
    <>
      <line opacity={SOFT} x1="64" y1="32" x2="64" y2="168" />
      <line opacity={SOFT} x1="92" y1="32" x2="92" y2="168" />
      <line opacity={SOFT} x1="148" y1="32" x2="148" y2="168" />
      <line opacity={SOFT} x1="176" y1="32" x2="176" y2="168" />
      <path opacity={STRONG} d="M120 32 Q98 66 120 100 T120 168" />
    </>
  ),
  // Record rings: an echo of the hero record.
  generic: (
    <>
      <circle opacity={SOFT} cx="120" cy="104" r="78" />
      <circle opacity={SOFT} cx="120" cy="104" r="54" />
      <circle opacity={STRONG} cx="120" cy="104" r="30" />
      <circle opacity={STRONG} cx="120" cy="104" r="9" fill="currentColor" stroke="none" />
    </>
  ),
};

/** One motif. Decorative; the name is HTML next to it. */
export function GenreArt({ motif, className }: { motif: GenreMotif; className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 240 240" fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" className={className}>
      {MOTIFS[motif]}
    </svg>
  );
}

/** Neutral plum of All music (and of the record's neutral label). */
const ALL_MUSIC_GROUND = 'oklch(0.42 0.06 330)';

/** Ground colour of a genre cover: the manifest colour wins, then the built-in hue, then a cover-hue slot by id. */
export function genreGround(tile: Pick<GenreTile, 'category' | 'builtIn'>): string {
  const { category, builtIn } = tile;
  if (category.color) return category.color; // validated `#RRGGBB` (lib/tracks.ts)
  if (builtIn) return `oklch(0.50 0.13 ${builtIn.hue})`;
  if (category.synthetic) return ALL_MUSIC_GROUND;
  return `oklch(0.50 0.13 ${hueSlot(hashIndex(category.id))})`;
}

/**
 * A square genre cover: the CSS ground (`--g`, 135 degrees, running to near-black) with the motif
 * on it, or the manifest's cover image when there is one. Decorative.
 */
export function GenreCover({ ground, motif, cover, className }: { ground: string; motif: GenreMotif; cover?: string | null; className?: string }) {
  return (
    <span aria-hidden="true" className={cn('genre-cover', className)} style={{ '--g': ground } as CSSProperties}>
      {cover ? <img src={cover} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" /> : <GenreArt motif={motif} className="genre-cover-art" />}
    </span>
  );
}
