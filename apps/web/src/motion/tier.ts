/**
 * Capability tiers (docs/landing-wave-station-motion.md §1.2). No gsap import here:
 * this file is part of the initial bundle; the tier drives the CSS motion classes and the analyser.
 */
export type MotionTier = 'full' | 'lite' | 'static';

interface NetworkInformationLike {
  saveData?: boolean;
}

export const REDUCE_QUERY = '(prefers-reduced-motion: reduce)';
export const DESKTOP_QUERY = '(min-width: 1024px) and (pointer: fine)';

/**
 * `static` is reserved for an explicit `prefers-reduced-motion` (owner decision 2026-12-12, v0.139).
 * Save-Data and low-memory phones get `lite`: compositor-only CSS motion (the record turns), no glass,
 * no blur, no analyser, and the ambient loops pause while the document is hidden or the hero is off
 * screen. Only a fine pointer on a wide screen with enough CPU and memory, and no Save-Data, gets `full`.
 */
export function detectMotionTier(): MotionTier {
  if (typeof window === 'undefined') return 'static';
  const nav = navigator as Navigator & { connection?: NetworkInformationLike; deviceMemory?: number };
  if (window.matchMedia(REDUCE_QUERY).matches) return 'static';
  if (nav.connection?.saveData === true) return 'lite';
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2) return 'lite';
  if (!window.matchMedia(DESKTOP_QUERY).matches) return 'lite';
  if (typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 4) return 'lite';
  return 'full';
}
