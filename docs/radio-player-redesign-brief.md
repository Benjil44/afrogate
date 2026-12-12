# Afrows Radio: player-first redesign brief (v0.139 target)

Owner request, 2026-12-12. Product: **afrows.com = the Radio app only** (`apps/web`, branch `feat/player-app`,
worktree `C:/borjino-work/afrows-player`, currently 0.138.0). Not the VPN; never touch `apps/dashboard`, backend, or `main`.

## What the owner asked for
1. **Primary player at the centre of the page.** Today the page is a Spotify-style shell (sidebar | browse panel |
   now-playing side panel, bottom transport bar). The owner finds it not user-friendly and says it "doesn't have a
   player". The new home must put one big hero player in the centre. **On mobile the player sits at the top.**
2. Player shows a **disc** (spinning vinyl/record motif carrying the cover), **play/pause, forward/backward (next/prev
   and seek)**, **like / dislike**.
3. **"Up next" suggestions under the player**: about **5 tracks** the listener can choose between. The owner said:
   "when many users select more than 4 music, it should be played next". See open decision D1 below.
4. **Random / spin mode**: a **wheel (circle) showing many track names**. User presses **Spin**: the wheel spins and
   stops on one track, which then plays. After selection, the view **returns to the disc player**. Pressing Random
   again shows the wheel again; Spin again picks a new random track.
5. **Design quality**: "we are in 2026, design it like a 2030 system, very modern, fantastic player". Senior design team.
6. **Browser tab title must be English** (today it's Persian when lang=fa): e.g. `Afrows Radio: Persian music & DJ mixes`.
7. **Multilingual** (fa + en, typed i18n layer in `apps/web/src/i18n/{en,fa}.ts`, no hard-coded UI strings, RTL correct).
8. **Categories**: Hip Hop, Gym, Love, Without singer (instrumental), Persian dance, Foreign dance, Deep House,
   each with an image (find or generate).

## Hard facts about the codebase (read the source, it wins)
- React 19 + Vite 7 + Tailwind 4, no router (hash routes in `src/lib/route.ts`), lucide icons, self-hosted fonts
  (Vazirmatn, Plus Jakarta Sans). CSP: `font-src 'self'`, images and media from `media.borjino.com` only.
- `src/lib/player.tsx` (1.5k lines) is the single audio engine: two `<audio>` elements (crossfade), queue,
  shuffle/repeat, sleep timer, resume point, voice ads (`ad` flag blocks next/prev/seek), analyser bands written as CSS
  vars `--lv0..--lv7`, `--level` (full motion tier only). API: `toggle, next, prev, seek, seekBy, jumpTo,
  selectStation, playStation(id, trackId?), shuffleStation, cueTrack, queue, position, track, playing, ...`.
  There is **no "play next / enqueue" API yet**; add it in player.tsx rather than duplicating playback logic.
- `src/lib/collection.tsx`: liked ids + recently played, localStorage only (no accounts, no tracking). Dislike does
  not exist yet; add it here the same way (local only). Disliked tracks should be skipped/deprioritised in
  suggestions and the wheel, never deleted.
- `src/motion/tier.ts` + `provider.tsx`: motion tiers `full` (desktop) / `lite` / `static` (prefers-reduced-motion).
  Every new animation must respect them: the disc spin and the wheel spin need reduced-motion fallbacks (no spin, just a
  short fade and the result).
- Library: `media.borjino.com/music/tracks.v2.json` (untrusted, validated in `src/lib/tracks.ts`). Live today:
  **200 tracks (the parser cap)**: 190 are normal songs (<10 min), 10 are long DJ mixes (20–60 min). 4 manifest
  categories (`chill` 1, `irani-party` 2, `persian-pop` 1, `foreign-selection` 145 tracks); 51 tracks untagged.
  151 have `energy`/`bpm`. **No track has a cover image**, so all art is generated (`art.tsx`, typographic covers).
  Titles are often long and messy (e.g. "Boombastic-Shaggy- (nicmusic)", "Dokhte Bandar ... [ MusicViral.ir ]").
  The design must look good with 200 tracks AND with a sparse category (1 track).
  Screenshots of the current live UI: C:/Users/BenJiL/AppData/Local/Temp/claude/s/599422347481/scratchpad/baseline/live-1440.png and live-500.png.
- Existing components worth reusing: `art.tsx` (generated gradient art), `seek-bar.tsx`, `transport.tsx`
  (LikeButton etc.), `queue-list.tsx`, `equalizer.tsx`, `backdrop.tsx` (living backdrop), `overlay.tsx`,
  `playback-settings.tsx`, `share-button.tsx`, `toast.tsx`.
- Design tokens in `src/styles.css`: dark oklch palette, magenta→violet brand gradient, amber = active/playing/liked,
  glass surfaces (full tier only), motion tokens `--dur-1/2/3`, `--ease-out`.

## Constraints (non-negotiable)
- **Low-resource**: many listeners are in Iran on slow, throttled mobile links and mid/low-end phones. No new heavy
  dependencies (no three.js, no lottie, no animation libs); CSS transforms + one rAF loop max. No images downloaded
  before they're needed; generated category art should be small SVG (a few KB each) or tiny WebP.
- **Privacy**: no accounts, no tracking, no third-party requests. Likes/dislikes/picks stay in localStorage.
- **Accessibility**: 44px tap targets, keyboard operable (wheel: Space/Enter spins, result announced via the existing
  polite live region), focus rings, contrast AA, RTL mirroring (the disc and wheel do NOT mirror; transport arrows do).
- **Phone background playback** must keep working (plain `<audio>` on phones; no AudioContext there).
- Voice ads: during `ad`, next/prev/seek/spin/pick are disabled with a clear "Advertisement" state.

## Open decisions (state your recommendation)
- **D1, crowd "play next" voting.** Playback is per-listener on demand, not a shared live broadcast, and there is no
  backend for the radio. A real "many users voted, so it plays next" needs a tiny vote-count endpoint (new
  unauthenticated public endpoint = security + abuse risk, needs rate limiting) or a shared live stream.
  **Default for v0.139:** the listener picks from 5 suggestions; picks go into their own "Up next" (up to 4 queued
  picks, in the order chosen, then the station continues). Show "popular" signals only once a backend exists. Design
  the UI so a vote count can slot in later without a redesign.
- **D2, categories.** Ship a built-in genre catalogue (`hip-hop`, `gym`, `love`, `instrumental`, `persian-dance`,
  `foreign-dance`, `deep-house`) with bundled generated cover art and fa/en names, merged with manifest categories by
  id (manifest wins on name/colour/cover when it publishes the same id). A genre with zero tagged tracks shows as a
  calm "coming soon" tile, not a dead link. Tagging happens in the Borjino DJ library.
- **D3, information architecture.** Hero player first; browsing (categories, all mixes, liked, search) below or
  beside it. Decide whether the left sidebar / right now-playing panel survive.
