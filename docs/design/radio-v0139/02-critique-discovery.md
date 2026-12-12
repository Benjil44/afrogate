# CRITIQUE — music-discovery-designer on the interaction and visual + motion proposals (v0.139, round 2)

Reviewed: `01-proposal-interaction.md` (INT), `01-proposal-visual-motion.md` (VIS), against the brief and my own
`01-proposal-discovery.md` (DISC). No source file was changed. Pixel sums below use the authors' own row heights;
figures marked "computed" were calculated (hypergeometric odds, oklch to sRGB to WCAG ratio), not estimated.

Reading order: 1 what I accept, 2 challenges to INT, 3 challenges to VIS, 4 the six known conflicts with my
position on each, 5 where I concede, 6 stress scenarios, 7 open conflicts for the director.

---

## 1. Accepted, and strong enough that it must be kept

**From INT (keep):**
- **Same-slot Random to Spin, wheel borrows the stage, not a modal.** Two taps on one spot, pause stays reachable,
  no focus trap. This is the best single idea in the round.
- **One list for suggestions and picks; the whole row is the toggle; rows never move; the badge number carries
  the order.** Better than my "picked row leaves and backfills" (conceded in 5).
- **Two-stage draw (sample the visible names, then draw the winner from them at the Spin press).** Exactly
  1/|E|, and Spin really decides something. Better than my winner-first model (conceded in 5).
- `aria-disabled` instead of `disabled` during an ad; dislike skips now with a 6 s Undo that restores the
  position; seek step 10 s / 30 s by track kind; the "New suggestions" button (it is the only thing that keeps a
  58-minute mix from freezing Up next for an hour, and it is listener-initiated, so it does not break stability).
- Dock shown when the hero **transport row** is off screen (more precise than my "hero fully scrolled away").

**From VIS (keep):**
- **Cover system v2 for track covers (hue x motif x tone, all CSS) and the thumbnail rule "below 112px: no
  words".** It solves the 145-track wall of sameness, which my proposal did not, and it removes the clipped
  "okht" / "oom" thumbnails better than my narrower request did.
- **A category's manifest colour no longer tints its 145 track covers** (their question 8: yes, agreed).
- **Pointer at 3 o'clock.** The only position where a Persian winner label rests horizontal and upright.
- Rejecting the eight-point star; removing the seek-bar rAF loop (F1), which helps the `lite` listener more than
  anything any of us is adding; glass cut to two surfaces.

---

## 2. Challenges to the interaction proposal

```
CRITIQUE — music-discovery-designer on player-interaction-designer
[BLOCKER] Disliking the only track of a 1-track category restarts that same track under a toast that says it
          will not come up again.
Evidence: INT 5: dislike while playing calls next(); guard: "if every track in the current queue is disliked,
          the skip filter is ignored for that queue"; INT Sparse: "1-track category. Next restarts the track
          (existing wrap)". `chill` and `persian-pop` have 1 track each, `irani-party` 2: three of the four
          manifest categories reach this state in one or two taps. Quality bar: "Disliked tracks never appear".
          This is the disliked ghost, as a broken state.
Counter-proposal: when the current queue has no eligible (non-disliked, playable) track other than the one
          being left, advance leaves the station: playStation('all', next eligible) and the toast reads
          "Skipped. Playing from All music." The ignore-the-filter guard applies only when the whole library
          has nothing eligible.
```

```
[CONCERN] Keeping the phone tab bar costs exactly the first Up next row at 360 x 640.
Evidence: INT 1: at 360 x 640 the action row ends at y=534 and the tab bar starts at y=584. The section starts
          at about y=549, so 35px remain: a heading and zero rows ("the Up next heading is visible above the
          tab bar" is INT's own acceptance wording). Without the tab bar, 91px remain. When the dock shows,
          dock 64 + tab bar 56 = 120px, 19% of a 640px screen, for three links.
Counter-proposal: see 4.1 (remove it; top bar sticky on phones).
```

```
[CONCERN] The Up next header is specified as 36px in the page map but needs about 88px as drawn.
Evidence: INT 1 map: "'Up next' heading + status (36)". INT 6 structure: line 1 heading + [New suggestions]
          (44px), line 2 status sentence + [Clear] (44px target). The fold claims at both phone sizes are
          about 52px optimistic.
Counter-proposal: one 44px header line: h2, a short status chip, the refresh button. Delete "Clear picks"
          (max 4 picks, each un-picked by one tap on its own row; Clear saves at most 3 taps and costs a
          permanent 44px target). Chip text, by priority: "From All music" when widened, plus "2 of 4" when
          picks exist. Sentence-length messages (limit refusal, ad reason) go to a reserved 20px role="status"
          line under the last row, so nothing pushes rows down under a thumb. Combined with 4.1 and a disc
          formula of clamp(184px, min(64vw, 32dvh - 20px), 340px) (identical at 390 x 844, 185px at 360 x 640),
          the hero ends by y=530 and the heading plus one full 60px row are above the fold at 360 x 640.
```

```
[CONCERN] A fixed, empty 44px vote column takes about a quarter of the title's width on a phone, for a
          feature that does not exist.
Evidence: INT 6 row at 360px: 304px inside the row, minus badge 28, art 40, duration about 36, vote slot 44 and
          gaps leaves about 120px for the title, roughly 15 Latin characters at 15px / 600. "Dokhte Bandar Naze
          Vala Hamegi Begin Mashala" shows as "Dokhte Bandar N…". VIS 5 has the same column (2.5rem).
Counter-proposal: reserve the slot at the inline end of the **meta line** (44 x 20px, as in DISC 5), not as a
          column. Title width rises to about 164px (INT) / 192px (VIS). Same promise for D1, no relayout later.
```

```
[CONCERN] The row's second line and accessible name use the artist field, which is junk for 75 of 200 tracks.
Evidence: live manifest: artist is "famous singer" on 33 tracks, a download-site name on 23, empty on 19.
          `upnext.pick` = "Play next: {title}, {artist}" reads "Play next: famous singer, famous singer".
Counter-proposal: in Up next rows line 2 is a meta line: duration, the long-mix label, "Something different"
          on the wildcard. No artist in rows; the hero keeps its artist line, hidden by the DISC 6 rule when it
          is empty, equals the title, or has no letters. Row name: "{title}, {duration}".
```

```
[CONCERN] Screen-reader users hear the download-site tag on 93 of 200 tracks.
Evidence: INT 10: "Announced and shared titles are always the raw manifest title". Stress scenario (b): every
          track change announces "... left bracket MusicViral dot ir right bracket". The quality bar asks that
          "the full text is available to assistive tech"; a cleaned title is not a truncated title.
Counter-proposal: one displayTitle() for eyes and ears (labels, announcements, share text). The raw string
          stays in the `title` attribute and in the search index only.
```

```
[CONCERN] Flipping lower-half wheel labels by 180 degrees makes the winner land upside down about half the time.
Evidence: INT 7: "labels on the lower half are rotated 180 degrees". A flip is fixed to the label, but the
          wheel turns, so a flipped label that arrives under the pointer is inverted. It contradicts VIS 4
          (winner horizontal and upright at 3 o'clock).
Counter-proposal: no per-label flips (VIS construction). Labels on the far side are inverted at rest; the
          plate and the hidden ordered list are where names are read.
```

```
[CONCERN] "This station" has no referent once the shelf is called Genres, and three nouns are in play
          (station / genre / category).
Evidence: INT copy `wheel.scopeStation` "این ایستگاه", `upnext.queue` "صف ایستگاه"; DISC "ژانرها"; VIS "Categories".
Counter-proposal: listener-facing copy never uses the noun; it uses the name. Scope control: "{name} | All
          music". Queue disclosure: `discover.thenStation` "بعدش: {name}" with the count. Section h2: "ژانرها".
```

```
[CONCERN] Settings and the wheel's Close are both assigned the stage's top inline-end corner.
Evidence: INT 1 ("share (start corner), settings (end corner)") and INT 7 ("Close button, top inline-end
          corner of the stage"); the focus order lists all three as present together.
Counter-proposal: see 4.6.
```

```
[SUGGESTION] Fairness test as written fails about 1 run in 11 with a true RNG.
Evidence: computed: 100,000 draws over 187 ids, sd 23.1, plus or minus 15% is 3.48 sd, P(any id outside) = 0.09.
Counter-proposal: run it on the injected seeded rng, or bound a chi-square statistic instead.
[SUGGESTION] `player.rateGroup` "امتیاز و انتخاب تصادفی": "امتیاز" means a score. Use "پسند و شانسی".
```

Answers to INT's questions: (1) ranking: DISC 5 stands, amended in 5 below; (2) tab bar: 4.1; (3) long mixes
stay eligible, equal weight on the wheel, at most one after a song in suggestions, always labelled in words;
(4) "Hidden from rotation" is the last section of `#/library`, a collapsed disclosure with its count;
"کنار گذاشته‌ها" is right (calm, not shaming); (5) "شانسی" is right for the pill: short, colloquial, fits 148px.

---

## 3. Challenges to the visual + motion proposal

```
CRITIQUE — music-discovery-designer on motion-visual-designer
[BLOCKER] The stage leaves 31px of page for everything else at 360 x 640, and less than nothing at 1024 x 768.
Evidence: `--stage: min(86vw, 44dvh, 340px)` is 281px at 360 x 640 (the "309px at 360 wide" figure holds only
          above 704px of height). Top bar 44 + stage 281 + title 64 + status 20 + seek 44 + transport 72 +
          actions 48 + gaps = y 609. With a tab bar the hero itself overflows by 25px. Desktop
          `min(420px, 52dvh)` = 399px at 1024 x 768: 64 + 399 + 64 + 20 + 44 + 72 + 48 + gaps = 771 > 768; at
          1440 x 900 the first Up next row is cut at the fold. Brief item 3 ("Up next under the player") and
          principle 1; INT's own criterion 12 cannot be met with this stage.
Counter-proposal: the record uses INT's formula, amended: clamp(184px, min(64vw, 32dvh - 20px), 340px); the
          wheel may grow into the status and seek rows as INT 7 specifies (about 289px at 360 x 640). Re-state
          the label budget for that size (about 90px of length, 11 Persian graphemes).
```

```
[CONCERN] Cover hue keyed by the artist paints 33 covers one colour, and 23 more another.
Evidence: VIS 2: hue key is "the series key for numbered series, otherwise the artist, otherwise the title",
          and all three axes come "from one hash". Artist "famous singer" x 33 (whose titles are also all
          "famous singer") and one site name x 23 would get identical hue, motif and tone: 33 identical rows.
Counter-proposal: key = series key for a numbered series, else the track id. The artist field is never an input.
```

```
[CONCERN] The genre motif, the "image" the owner asked for, is drawn at watermark contrast and disappears on
          a soon tile.
Evidence: computed over the seven hues: white at 14 to 22% alpha on oklch(0.50 0.13 H) is 1.30 to 1.63:1;
          the soon tile (8% alpha on oklch(0.30 0.03 H)) is 1.28:1. Seven soon tiles become seven identical
          dark squares with a chip. Brief item 8: each category "with an image".
Counter-proposal: keep your grid, light and stroke; the strong tone must reach 3:1 against its ground (about
          65% white on L 0.50; computed 2.94 to 3.42 at 60%), with one soft tone at about 30%. Soon state =
          the whole art at 55% opacity over `--card`, smaller, no chip (DISC 3.3).
```

```
[CONCERN] No designed state for today: 0 of 7 genres live, 5 live tiles that are not in the catalogue.
Evidence: VIS 6 specifies "seven tiles, one recipe", 4:3 in 2 columns on phones. Today that is four rows
          (about 530px) of closed doors, and the live tiles (All music, Foreign Selection, Chill, ایرانی شاد,
          پاپ فارسی) have no art in the system. Quality bar: "0 / some / all seven genres populated".
Counter-proposal: adopt DISC 3.2 / 3.3 (live first; soon as one small quiet row, 82 to 112px), and add the
          eighth, generic motif for manifest-only categories and All music.
```

```
[CONCERN] Random disabled in a 1-track scope kills the owner's feature in three of four manifest categories.
Evidence: VIS Sparse: "1-track category: no wheel ... Random shows its disabled style". Stress scenario (c).
Counter-proposal: widen to All music below 8 eligible, labelled (INT and DISC agree). Consequence for your
          question 10: with widening, the wheel has 8 to 12 sectors in practice; 3 to 7 occur only when the
          listener has disliked nearly the whole library, so the 2-sector and 15px-label designs are not needed.
```

```
[CONCERN] "Two overlapping circles" for Love is a well-known payment-brand mark; two of seven motifs are waves.
Evidence: art rule "no logos, no brand marks"; instrumental (sine through lines) and deep-house (wave strata)
          plus the track motif "wave band" are indistinct at 64px.
Counter-proposal: merged motif table in 4.5.
[CONCERN] Long mixes get "no special badge", only digits in the meta slot.
Evidence: "۵۸:۰۲" and "۳:۵۱" differ by one glyph at 13px; a 58-minute pick after a 3-minute song is the
          mis-pick my rules exist to prevent.
Counter-proposal: same slot, no chip: for a long track the slot prints words, `discover.longBadge`
          ("میکس بلند · ۵۸ دقیقه").
[CONCERN] Putting the wheel in a lazy chunk stalls "tap, tap, music" on a throttled link.
Evidence: VIS Cost: "the wheel and category SVGs can sit in a lazy chunk". First Random press then waits on a
          request that may stall; the art is about 3 KB gzipped, less than the cost of a second round trip.
Counter-proposal: genre art in the main bundle; wheel code in the main bundle or preloaded after first play.
[SUGGESTION] Tone 2 ("neighbouring hue +36") moves slot 20 to 56, inside the amber band you exclude; use -36 there.
[SUGGESTION] Ascending stacked chevrons (Gym) can read as rank insignia; I would keep the pulse line.
```

Answers to VIS's questions: (7) one shared `displayTitle`, rule in 5; (8) yes; (9) hues in 4.5, manifest
categories keep their manifest colour on the tile; (10) current scope when it has 8 or more eligible, else All.

---

## 4. The known conflicts, one by one

### 4.1 Phone tab bar: removed (I hold)
Evidence in 2. INT's argument (navigation within thumb reach) is real, so the amendment is: **the top bar is
sticky on phones** (48px, solid on `lite`), which costs nothing at scroll 0 and keeps Home / Search / Library one
tap away at any scroll depth; bottom chrome is then 0px with the hero in view and 64px with the dock (INT asked
for at most 56 / 120). Fallback if the director keeps a bottom bar: it appears only together with the dock, never
while the hero is in view.

### 4.2 Wheel scope and fairness
- **Fairness: INT's two-stage draw. I withdraw winner-first.** Same odds, but in mine the result is fixed when
  Random is pressed and Spin is theatre.
- **Scope:** current scope when it has at least 8 eligible, else All music with the caption. Minimum wheel 3;
  with 1 or 2 eligible, play directly; 0, disabled with a reason. VIS's 2-sector wheel and disabled-at-1 are dropped.
- **The scope control** appears today in exactly one place (Foreign Selection, 144 eligible). Keep it, since it
  becomes meaningful as genres fill, but label it with names (2, noun concern) and test it at 360px in `fa`.
- **Segments:** 8 under 768px, 12 above (INT). I withdraw my flat "min(12, |E|)".
- A widened spin changes the station to All music; the chip must change with it.

### 4.3 Up next layout and mix
- **Phones and up to 1023px: rows** (all three agree). 60 to 64px, one-line title, one meta line, whole row is
  the toggle. I withdraw my two-line phone title: two Vazirmatn lines plus a meta line is about 85px, not 64.
- **1024px and up: five across (I hold with INT, against VIS's rows).** The brief asks for "about 5 tracks the
  listener can choose between"; rows put 2 of 5 above the fold at 1440 x 900 with INT's hero and 0 at 1024 x 768.
  But VIS is right that the tile as specified cannot hold a title: my own 208px card (56 art + 44 pick button)
  leaves about 68px of text. Amendment: the tile is INT's single button, **stacked**: top line badge + 40px art
  + duration; then the title on two full-width lines (about 188px, 46 Latin characters, enough for the 44-character
  "Dokhte Bandar ..." in full); then the meta line. About 144px tall.
- **Mix: 4 close + 1 wildcard stands**, restated for INT's single list: picked rows keep their place; on track
  change, station change, dislike or the refresh button, `suggest()` fills only the unpicked slots; the last
  unpicked slot is the wildcard whenever at least 2 slots are unpicked and the scope is not widened. Refresh
  increments the salt. No per-pick backfill.

### 4.4 Duplicate titles on the wheel
Computed on the live library (33 of 199 eligible titled "famous singer"): **39% of spins at 8 sectors and 62%
at 12 show two or more identical labels.** My round-1 fix (skip a name already shown) is only odds-neutral under
winner-first; under the two-stage draw any de-duplication at sampling breaks 1/|E|, so I withdraw it.
Recommendation: sample untouched; at render, order the sample so equal `titleKey`s are adjacent and draw **one
label across the run** with no divider. The listener sees one wider wedge, which is exactly its odds; true
duplicate songs (24 groups) show their doubled chance honestly. Fallback: accept identical wedges explicitly.
Never fix it by changing the draw. The real fix is retitling at the source.

### 4.5 Cover art: two layers, not one choice
- **Track covers: VIS v2** (10 hues x 6 CSS motifs x 2 tones), keyed by series or track id.
- **Genre tiles: eight inline SVG motifs** (seven genres plus generic), built on VIS's construction (24-unit
  grid, 1.5-unit stroke, one light; I withdraw my 6/240 stroke, which is 1.6px at 64px) with my contrast floor
  (strong tone at 3:1) and my soon state.
- **Hues:** seven hues fit 44 degrees apart outside the amber band. VIS has Gym 25 and Love 352 at 33 degrees;
  mine had Love 15 and Persian dance 340 at 35. Proposed: gym 30, instrumental 128, persian-dance 172,
  foreign-dance 216, deep-house 260, hip-hop 304, love 348. This is VIS's assignment, evened out. I concede
  **turquoise for Persian dance** over my rose: فیروزه‌ای is heritage carried as colour, not as pastiche.
- **Motifs (merged):** persian-dance: scalloped arcs, six scallops (VIS form, my 6/8 count; I withdraw the
  six-petal ring: any six-fold figure risks a hexagram reading, and that risk is not worth taking);
  foreign-dance: fan of four beams (VIS form, 4/4 count); love: two lines becoming one (DISC); hip-hop: three
  offset slabs (VIS; my 4 x 4 pad grid is a device silhouette); deep-house: sinking half-disc with echo bars
  (DISC; distinct from the other wave); gym: pulse line (DISC); instrumental: five lines with one wave (VIS);
  generic: broadcast arcs (DISC).

### 4.6 Sleep timer, crossfade, share
Accept INT: share at the stage's start corner, playback settings (sleep, crossfade, and on phones shuffle and
repeat) at the end corner, both 44px, same `Overlay` popover as today. Three conditions: (a) while the wheel is
open both hide and Close takes the end corner alone; they return with the disc; (b) on sub-routes the dock keeps
the settings entry at 768px and up (the existing `extra` slot); on phones it is dock, then player, then settings
(two taps), which is acceptable and not orphaned; (c) the one-line note `discover.localNote` lives in that popover.

---

## 5. Where I concede (amendments to my own proposal)

1. Winner-first wheel model, and display-only de-duplication (4.2, 4.4).
2. "Picked row leaves the list and backfills" (rule 8) and my separate 44px pick button: INT's single list wins.
3. Two-line phone titles in a 64px row; the 208 x 104 card as drawn; the 900px breakpoint (1024 instead).
4. Genre stroke weight, the six-petal ring, the pad grid, rose for Persian dance (4.5).
5. **The "(nicmusic)" residue.** Both other specs and INT's criterion 17 assume it is removed, and it is the
   brief's own example title. `displayTitle` gains a fixed two-entry tag list (`nicmusic`, `SunMusicDaily`;
   110 of 200 titles cleaned instead of 93). Any further entry needs a fixture. One module: `lib/title.ts`.
6. Duplicate copy keys: I withdraw `discover.wheelSample`, `discover.wheelTooFew`, `discover.queueFull`,
   `discover.suggestFew` in favour of INT's `wheel.count`, `wheel.nothing`, `upnext.full`, `upnext.empty`.
7. **A flaw in my own 1-to-3-track tile** found by scenario (c): the tile plays, the track ends, the station
   wraps, and one song loops forever. Amendment: in a station of fewer than 4 tracks, with repeat off, the end
   of the station continues in All music, and the "Then:" line says so before it happens.

---

## 6. Stress scenarios

| Scenario | INT | VIS |
|---|---|---|
| (a) 360px, `fa`, `lite`, throttled, one thumb | Hero fits; zero Up next rows above the fold with the tab bar; header needs 88px not 36; title gets about 120px beside the empty vote column | Hero ends at y=609 (overflows with a tab bar); a lazy wheel chunk stalls the first Random press; genre motif at 1.3 to 1.6:1 |
| (b) keyboard + screen reader, `static` | Passes structurally; hears site tags on 93 titles; "famous singer, famous singer" row names; fairness identical | Passes; thumbnails without words are `aria-hidden`; soon tile needs the accessible "{name}, coming soon" text, not only a chip |
| (c) voice ad, 1-track category, "Dokhte Bandar ... [ MusicViral.ir ]" | Controls disabled in place, good; three messages compete for one status line (priority order in 2); after the ad the single track loops; disliking it restarts it (BLOCKER) | Random is dead in this scope; disc at rest with neutral label, good; title cleaned and cut at a grapheme boundary, good |

---

## 7. Open conflicts for the director

1. **Phone tab bar** (INT keep, DISC remove with a sticky top bar). Decides whether a suggestion row is above
   the fold at 360 x 640.
2. **Stage size** (VIS 281 / 399px against INT 205 / 246px, DISC asks 185px at 360 x 640). The fold rule
   "heading plus one full row at 360 x 640" needs a yes or no.
3. **Up next at 1024px and up:** five stacked tiles (INT, DISC) or rows (VIS).
4. **Wheel pointer** at 12 (INT) or 3 o'clock (VIS, DISC), and with it the no-flip rule.
5. **Duplicate labels on the wheel:** merged run (DISC) or accepted as they are. Never a changed draw.
6. **Screen readers hear cleaned titles** (DISC) or raw titles (INT); and the two-entry tag list.
7. **Genre art:** approve the merged table in 4.5 (hues, motifs, contrast floor, generic eighth).
8. **Small stations:** leave for All music at the end and on dislike (DISC) or wrap (today).
9. **Owner, not the team:** re-key `irani-party` to `persian-dance`, tag the genres and the 9 long mixes,
   retitle the 33 "famous singer" tracks. Without the retitle, 39 to 62% of spins show repeated labels and no
   client rule fully hides it.
