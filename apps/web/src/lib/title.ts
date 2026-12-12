/**
 * The one title module (spec v0.139, D19 to D21). Pure: no runtime imports, so `node --test` can
 * load it without a bundler. Every visible slot, accessible name, announcement and share text reads
 * `displayTitle`; search and the track page keep the raw manifest title.
 *
 * The cleanup removes download-site noise only. It never guesses artists, reorders words, changes
 * case, or removes "(Remix)" / "(Remastered)".
 */

/** Site tags that carry no domain (D20). A new entry needs a fixture line and an owner follow-up. */
const SITE_TAGS: readonly string[] = ['nicmusic', 'sunmusicdaily'];

const DOMAIN_TOKEN = /[\p{L}\p{N}-]+\.(ir|com|net|org|site)\b/iu;
const BRACKET_GROUP = /\([^()]*\)|\[[^[\]]*\]|\{[^{}]*\}/gu;
/** A trailing bare domain with the separator in front of it (`_Gratomic.com`, `~ Music-Fa.Com`). */
const TRAILING_DOMAIN = /[\s\-_|~·]*[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.(?:ir|com|net|org|site)\s*$/iu;
const TRAILING_HANDLE = /[\s\-_|~·]*@[\p{L}\p{N}_.]+\s*$/u;
const EDGE_SEPARATORS = /^[\s\-_|~·]+|[\s\-_|~·]+$/gu;

/** Steps 1 to 5 of the rule; may return an empty string (the caller decides the fallback). */
function clean(original: string): string {
  // 1. Bracketed groups holding a domain-like token or a known site tag.
  let text = original.replace(BRACKET_GROUP, (group) => {
    const inner = group.slice(1, -1).trim();
    return DOMAIN_TOKEN.test(inner) || SITE_TAGS.includes(inner.toLowerCase()) ? ' ' : group;
  });
  // 2. Trailing separator plus bare domain. 3. Trailing @handle.
  text = text.replace(TRAILING_DOMAIN, '');
  text = text.replace(TRAILING_HANDLE, '');
  // 4. Underscores are spaces; hyphens too when the title has no whitespace at all.
  // ("No whitespace" is judged on the trimmed text: "Boombastic-Shaggy- " is still one hyphenated word.)
  text = text.replace(/_/g, ' ').trim();
  if (!/\s/u.test(text)) text = text.replace(/-/g, ' ');
  // 5. Collapse whitespace, trim separators at both ends.
  return text.replace(/\s+/gu, ' ').replace(EDGE_SEPARATORS, '');
}

/** Cleaned title for eyes and ears. Never empty for a non-empty input. */
export function displayTitle(raw: string): string {
  const original = raw.trim();
  const text = clean(original);
  // 6. Too little left: the cleanup was wrong for this title.
  return text.length < 2 ? original : text;
}

/** Dedupe key: cleaned title, lower-cased, NFKD, punctuation folded to single spaces. */
export function titleKey(raw: string): string {
  return displayTitle(raw)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function hasLetters(text: string): boolean {
  return /\p{L}/u.test(text);
}

/** Cleaned artist, or '' when it should be hidden (empty, no letters, or the same as the title). */
export function displayArtist(artist: string, title: string): string {
  // `clean`, not `displayTitle`: an artist that is ONLY a site tag ("[ blogmusic.ir ]") must hide,
  // not fall back to the raw text the way a title does.
  const cleaned = clean(artist.trim());
  if (cleaned.length < 2 || !hasLetters(cleaned) || titleKey(cleaned) === titleKey(title)) return '';
  return cleaned;
}

/** A long mix (10 minutes or more): 30 s seek steps, its own meta line, its own suggestion quota. */
export function isLong(durationSec: number | null | undefined): boolean {
  return typeof durationSec === 'number' && durationSec >= 600;
}

/**
 * Series name of a mix: the title with any trailing number (and its separators) removed, folded to
 * lower case — e.g. "RokoshaA Vibes 3" -> "rokoshaa vibes", so "RokoshaA Vibes 1…5" share a series.
 * Empty when the title is only a number (then the cover uses the neutral fallback).
 */
export function seriesKey(title: string): string {
  return title.replace(/[\s._#:·-]*\d+\s*$/u, '').trim().toLowerCase();
}

/** Stable small hash -> palette index (a series key or a category id). */
export function hashIndex(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h);
}
