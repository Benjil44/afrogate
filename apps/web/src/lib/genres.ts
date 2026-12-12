/**
 * Built-in genre catalogue (spec v0.139, 4.4 / 4.5, D2 / D35). Pure: type imports only.
 *
 * The client NEVER assigns a track to a genre: a genre is live only when the manifest publishes a
 * category with the same id and at least one track carries it. For a shared id the manifest's
 * `name`, `color` and `cover` win; the built-in motif is used while `cover` is null and the built-in
 * hue while `color` is null. Built-ins with no tracks are listed as "On the way".
 */
import type { Category, Library } from './tracks';

/** Motif ids of `components/genre-art.tsx` (seven genres plus the generic record rings). */
export type GenreMotif = 'persian-dance' | 'foreign-dance' | 'love' | 'hip-hop' | 'deep-house' | 'gym' | 'instrumental' | 'generic';

/** Keys of the `genres` dictionary block that hold a genre name. */
export type GenreNameKey = 'persianDance' | 'foreignDance' | 'love' | 'hipHop' | 'deepHouse' | 'gym' | 'instrumental';

export interface BuiltInGenre {
  id: string;
  nameKey: GenreNameKey;
  /** oklch hue of the tile ground (44 degrees apart, outside the amber band). */
  hue: number;
  motif: GenreMotif;
}

/** Catalogue order is display order. */
export const BUILT_IN_GENRES: readonly BuiltInGenre[] = [
  { id: 'persian-dance', nameKey: 'persianDance', hue: 172, motif: 'persian-dance' },
  { id: 'foreign-dance', nameKey: 'foreignDance', hue: 216, motif: 'foreign-dance' },
  { id: 'love', nameKey: 'love', hue: 348, motif: 'love' },
  { id: 'hip-hop', nameKey: 'hipHop', hue: 304, motif: 'hip-hop' },
  { id: 'deep-house', nameKey: 'deepHouse', hue: 260, motif: 'deep-house' },
  { id: 'gym', nameKey: 'gym', hue: 30, motif: 'gym' },
  { id: 'instrumental', nameKey: 'instrumental', hue: 128, motif: 'instrumental' },
];

export function builtInGenre(id: string): BuiltInGenre | undefined {
  return BUILT_IN_GENRES.find((genre) => genre.id === id);
}

export interface GenreTile {
  category: Category;
  /** Set when the category's id is in the catalogue. */
  builtIn: BuiltInGenre | null;
  /** Tracks in it (All music: the whole library). */
  count: number;
}

/**
 * live = All music (synthetic)
 *      + built-in genres with at least 1 track, in catalogue order
 *      + manifest-only categories with at least 1 track, in manifest order
 * soon = built-in genres with 0 tracks, in catalogue order
 */
export function mergeGenres(library: Library): { live: GenreTile[]; soon: BuiltInGenre[] } {
  const counts = new Map<string, number>();
  for (const track of library.tracks) for (const id of track.categories) counts.set(id, (counts.get(id) ?? 0) + 1);
  const byId = new Map(library.categories.map((category) => [category.id, category] as const));

  const live: GenreTile[] = [];
  const all = library.categories.find((category) => category.synthetic);
  if (all && library.tracks.length > 0) live.push({ category: all, builtIn: null, count: library.tracks.length });

  const soon: BuiltInGenre[] = [];
  for (const genre of BUILT_IN_GENRES) {
    const category = byId.get(genre.id);
    const count = counts.get(genre.id) ?? 0;
    if (category && !category.synthetic && count > 0) live.push({ category, builtIn: genre, count });
    else soon.push(genre);
  }
  for (const category of library.categories) {
    if (category.synthetic || builtInGenre(category.id)) continue;
    const count = counts.get(category.id) ?? 0;
    if (count > 0) live.push({ category, builtIn: null, count });
  }
  return { live, soon };
}
