# Afrows Radio: crowd voting (design and security review)

Status: proposal for owner decision. No code, no deploy. Author: CTO / principal architect. Date: 2026-12-12.
Scope: afrows.com radio (`apps/web`, branch `feat/player-app`). Out of scope: the VPN product (`app.afrows.com`,
NestJS on `127.0.0.1:7000`), which must stay decoupled from anything in this document.

Inputs read: `docs/design/radio-v0139/03-final-spec.md` (D1, section 5.5, the `peekNext` rule),
`apps/web/src/lib/tracks.ts` (manifest load), `infra/ubuntu/media/README.md` (how afrows.com reaches visitors),
`SECURITY.md`, `docs/security-performance-policy.md`.

---

## 1. Summary

The owner wants listeners to choose among about five suggested tracks, and the most-chosen track to "play next".
The radio has no shared broadcast: every listener runs their own player on demand, so "plays next for everyone"
does not exist today and would be expensive to build. The recommendation is:

1. Ship **option (a), a popularity signal** ("trending picks"): an anonymous, time-decayed count per track, shown
   in the reserved 44 by 20px vote slot of each Up next row.
2. Then ship a small, **opt-in form of option (c)**: the crowd's top eligible track is offered as one labelled
   Up next suggestion ("Crowd's pick"), and, only if the listener turns on "Follow the crowd", it becomes the
   default next track when they have no picks of their own.
3. **Reject option (b)** (a shared live stream) for now.
4. Host the counter on a **Cloudflare Worker with one Durable Object** on a route under `afrows.com`. That adds
   no port, no process and no traffic on the VPS or its single reverse tunnel. Store **aggregate counts only**.
5. Fail open: any error hides the counts, and Up next behaves exactly as the current personal spec.

This reverses spec decision D1 ("Rejected: a vote-count endpoint") only after the owner approves it. D1 itself
says to revisit it "when the owner approves a backend for the radio"; this document is the input for that.

---

## 2. Facts that constrain the design (verified)

| Fact | Source | Consequence |
|---|---|---|
| Playback is per listener; the engine picks the next track locally (`peekNext`: picks, then queue, then All music) | final spec D-peekNext, section 5.5 | A vote cannot change what a *different* listener hears unless their client chooses to follow it |
| Up next rows are personal (`localStorage`) with an empty `data-slot="votes"` 44 by 20px slot, `aria-hidden` | spec D1, section 5.5 | The UI slot exists. If counts are shown, `aria-hidden` must be revisited (see 8.3) |
| Media and manifest come from `https://media.borjino.com/music/` (`tracks.v2.json`, v1 fallback); fetch uses `credentials: 'omit'` | `apps/web/src/lib/tracks.ts` | A vote service can check track ids against the same public manifest. Audio never touches the Afrows box |
| afrows.com reaches Cloudflare through **one ssh reverse tunnel** (`afrows-web-tunnel`). Heavy traffic through it caused Cloudflare 502s on 2026-10-15 | `infra/ubuntu/media/README.md` | Every request served by the origin travels this fragile path. A vote API on the box adds load to the radio's single point of failure |
| The VPN backend runs on the same box | brief | Anything new on the box widens the attack surface of the VPN host. The two products must not share code, ports or data |
| Project rules: every public endpoint is a risk; no accounts, tracking or PII; low-resource VPS | `AGENTS.md`, `SECURITY.md` | Prefer no new process on the VPS, no identifiers, and nothing worth seizing |

The library today: about 200 tracks, 145 of them in one category, and other categories with 1 or 2 tracks
(spec, discovery notes). This matters for the honest risk in section 10.1.

---

## 3. What "plays next" can mean

### (a) Popularity signal: "trending picks"

Each Up next row shows how many listeners recently picked that track (binned, for example "12" or "50+"). Picks
still only change the listener's own queue.

- Pros: smallest change; the engine is untouched; worst-case abuse is a wrong number on a row; fits the slot the
  spec already reserved.
- Cons: it does not literally make a track "play next". Each listener's five suggestions are personal, so votes
  are spread over about 200 tracks and many rows will show nothing at low traffic.

### (b) Shared live "community channel" stream

A server-side stream (Icecast or Liquidsoap) that everyone hears in sync. Votes decide the next track of the
channel.

- Pros: exactly the owner's mental model, a real radio.
- Cons, each decisive:
  - **Bandwidth and CPU**: the server must pull audio from `media.borjino.com`, encode it and fan it out to every
    listener (128 kbps times N listeners). The Afrows box is low-resource, and the web tunnel already failed
    under media load. Streaming through it is forbidden by `infra/ubuntu/media/README.md`.
  - **New always-on services**: a stream server, a scheduler and a vote service, with new public ports.
  - **Product breakage**: seek, skip, like and dislike, the wheel and per-listener ads all assume on-demand
    playback. A live channel needs its own UI.
  - **Rights posture changes**: rebroadcasting a live stream differs from offering on-demand files. That is an
    owner and legal question, not an engineering one.
- Verdict: **reject now.** Revisit only with a dedicated streaming host, a real audience, and an owner decision
  on rights.

### (c) Per-listener reorder by popularity

Each client reads the crowd counts and uses them to choose what it plays next (for example, the top eligible
track becomes the next track when the listener has no picks).

- Pros: gives the "the crowd chose it, so it plays" feeling with no shared stream; each client stays
  independent; still cheap.
- Cons: it changes the engine's `peekNext` rule and so overrides station context. It creates a popularity
  feedback loop (a track that plays more gets picked more). An attacker who games the counts changes what other
  people actually hear, not just a number.
- Verdict: **ship it opt-in, after (a)**, in two steps:
  1. "Crowd's pick": the top eligible trending track takes one Up next suggestion slot, labelled as such. It is
     still a suggestion that the listener taps.
  2. A "Follow the crowd" setting, off by default. When on and the listener has no picks, `peekNext` uses the
     crowd's pick before step (2) of the current rule. Disliked, failed and just-played tracks stay excluded.

### Recommendation

(a) now, (c) as opt-in in phase 2, (b) rejected. Phrase the owner-facing promise as "the crowd's favourite can
play next for you", not "the crowd controls the radio".

---

## 4. What counts as a vote

| Choice | Privacy | Signal | Verdict |
|---|---|---|---|
| Every play is reported | Behavioural tracking of listening; sends data the listener never chose to send | Strong | **Reject**: tracking |
| A pick in Up next counts as a vote, disclosed, with an opt-out | One explicit act, one anonymous increment, nothing stored per person | Medium | **Recommended** |
| A separate "vote" button next to the pick | Most explicit | Weak (extra tap, little use) | Reject: costs a 44px target per row, and the spec already rejected extra row targets (D on row anatomy) |

Rules:
- A vote is sent only when a row moves from unpicked to picked. Un-picking does not send a decrement. That avoids
  "vote, unvote" churn and avoids a second request revealing more.
- At most one vote per track per listener per 6 hours, enforced in the client (`localStorage` set of
  `{trackId, expiry}`; local only, never sent). The server enforces its own cap (section 7).
- Setting "Count my picks anonymously", default **on**, with a one-line disclosure in the Up next status line on
  first use and in playback settings: "Picks are counted anonymously. No account, no history."
  (Wording goes through the typed i18n layer in fa and en.) Owner decision: default on or off (section 11).

---

## 5. Architecture options

All options sit behind Cloudflare on the existing `afrows.com` hostname, so reachability from Iran is the same
as the page itself and the browser makes no new third-party connection. Path: `POST /api/radio/vote` and
`GET /api/radio/trending`.

### Option 1: tiny standalone service on the VPS

A small HTTP service (Go about 10 MB RSS, or Node about 40 to 60 MB) on `127.0.0.1:<port>`, proxied by nginx
under `afrows.com/api/radio/`, holding counts in memory and snapshotting to a file.

- Pros: everything in our repo and deploy pipeline; no vendor lock-in; trivial logic.
- Cons: **all vote traffic crosses the single `afrows-web-tunnel`**, the component that already failed under
  load. It adds a new process, a new systemd unit and a new nginx location on the box that also hosts the VPN
  backend (shared fate and a larger attack surface). Abuse traffic lands on our CPU. It needs its own rate
  limiting, logging hygiene and patching.
- Verdict: acceptable fallback, not preferred.

### Option 2: Cloudflare Worker plus one Durable Object (recommended)

A Worker on the route `afrows.com/api/radio/*`. It forwards to **one global Durable Object** (SQLite-backed),
which holds the decayed counts in memory and persists one small snapshot row.

- Pros:
  - **Zero load on the VPS and the tunnel.** No new port, process or unit on the box. Full decoupling from the
    VPN backend by construction: different runtime, different host, no shared credentials.
  - Abuse traffic is absorbed at the edge. Cloudflare's WAF rate-limiting rule applies before our code runs.
  - A single Durable Object is single-threaded and strongly consistent, so there are no counter races. One
    object handles hundreds of requests per second, far beyond this load.
  - Cloudflare already terminates TLS for afrows.com and already sees every visitor's IP for page loads. The
    Worker adds no new party.
- Cons:
  - Vendor dependency. Code runs outside our VPS, and deploying needs a Cloudflare API token (a new secret;
    store it like the others, never in the repo, human-gated deploy).
  - Durable Objects are a newer surface for this team; the logic must stay small enough to audit in one sitting.
  - **Observability must be turned off on purpose.** Workers Logs, Logpush and Tail must stay disabled for this
    Worker, or Cloudflare will retain per-request metadata (IP, user agent) that our design otherwise never keeps.
- KV alone is **rejected** as the counter store: it is eventually consistent (lost increments under concurrency),
  and the free plan allows about 1,000 writes per day.
- Verdict: **recommended.**

### Option 3: nginx plus njs (`js_shared_dict_zone`)

nginx keeps counts in a shared-memory dictionary through an njs handler on the existing box.

- Pros: no new process.
- Cons: it still crosses the tunnel; it puts application logic into the nginx that also fronts the VPN; it
  depends on the installed nginx/njs version supporting shared dictionaries (unverified on the box); counts are
  lost on every reload unless we add file snapshots; njs is harder to test than a small TypeScript module.
- Verdict: **reject.**

### Comparison

| | Load on VPS / tunnel | New attack surface on VPN host | Consistency | Ops / secrets | Cost |
|---|---|---|---|---|---|
| 1. Standalone service | Yes, all votes | New port, unit, nginx location | Good | Our pipeline | Free, uses VPS RAM |
| **2. Worker + Durable Object** | **None** | **None** | **Strong (single object)** | CF token, wrangler | Free tier at expected load; $5/month paid plan as ceiling |
| 3. nginx + njs | Yes | Logic inside VPN-host nginx | Good until reload | Our pipeline | Free |

---

## 6. Data model

Stored state, in full (one Durable Object):

```
counts: Map<trackId, { score: number, updatedAt: number }>    // at most |manifest| entries (~200)
manifestIds: Set<trackId>, manifestFetchedAt: number          // cache of valid ids, refreshed every 10 min
```

- **Aggregate only.** There is no per-vote row, no per-user row, no vote timestamp list, no IP, no user agent, no
  cookie and no client id. A vote is `score = decayed(score) + 1`.
- **Time decay**, exponential with half-life H = 6 hours: `decayed = score * 2^(-(now - updatedAt) / H)`, applied
  lazily on read and on write. Entries below 0.05 are pruned. "Trending" therefore means the last day or so, and
  old abuse fades by itself.
- **Persistence**: the whole map is written as one snapshot row at most once every 60 seconds (and on idle). After
  eviction or restart the object reloads it. Losing up to 60 seconds of votes is acceptable.
- **Bounded size**: only ids present in the current public manifest are accepted (the Worker fetches
  `https://media.borjino.com/music/tracks.v2.json` server-side, with the v1 fallback, cached for 10 minutes). So
  the map holds at most about 200 entries, a few kilobytes. Unknown ids are rejected with 204 and not counted,
  which blocks key flooding and stops the store from ever holding attacker-chosen strings.
- **Read output** (`GET /api/radio/trending`): up to 20 entries of `{ id, n }`, where `n` is the decayed score
  rounded and **binned** (1 to 9 exact is not shown; shown values: 3+, 5+, 10+, 20+, 50+, 100+), and **only when
  the score is at least k = 3**. The threshold hides one-person signals and makes small-scale gaming invisible.
  Response headers: `Cache-Control: public, max-age=60`, no `Set-Cookie`.
- **Write input** (`POST /api/radio/vote`): body `{"id":"<trackId>"}`, at most 256 bytes, `Content-Type:
  application/json` required (this forces a CORS preflight for any cross-site caller), and a same-origin
  `Origin` check (`https://afrows.com` or `https://www.afrows.com`; anything else gets 403). Response: `204`, no
  body. The client never learns whether the vote counted (no oracle for an attacker tuning a bot).

---

## 7. Anti-abuse

Threat: a script inflates one track (vanity, spam, or, in phase 2, steering what "Follow the crowd" listeners
hear). Stakes are low in phase 1 (a wrong number) and moderate in phase 2. Controls, in order of preference:

| Control | Where | Privacy cost | Verdict |
|---|---|---|---|
| Cloudflare WAF rate-limiting rule on `POST /api/radio/vote`: for example 20 requests per 10 seconds per IP, then block for 60 s | Cloudflare edge, before the Worker | None added: Cloudflare already sees the IP; we store nothing | **Phase 1, required** |
| Manifest-id validation, size cap, `Origin` and `Content-Type` checks | Worker | None | **Phase 1, required** |
| Per-source token bucket in the Durable Object: key = `HMAC-SHA256(daily_salt, ip)` truncated to 64 bits; at most 30 votes per key per hour and 1 per track per key per 6 h; **held in memory only**, never written to storage, map dropped and salt regenerated every UTC day and on every eviction | Durable Object | Low: a short-lived pseudonym that is unlinkable across days and never persisted | **Phase 1, recommended** |
| Damping: one source can move a track's score by at most 1 per 6 h (from the bucket above), and binning plus k = 3 hide small manipulation | Durable Object | None | **Phase 1** |
| Proof of work: the client solves a small hashcash (target about 200 to 400 ms on a low-end phone) over `{id, minute, serverNonce}` before voting | Client and Worker | None (no third party) | **Phase 3, only if abuse is observed** |
| Cloudflare Turnstile | Third-party script on every page | Adds client fingerprinting by a third party; unverified reliability from Iranian ISPs; extra JS weight and CSP widening | **Reject** unless PoW fails |
| Accounts, cookies, device ids | | Tracking | **Reject** (project rule) |

Why not "nothing at all" for per-source limits: the WAF rule alone stops floods but not a slow script (one vote
every few seconds from one IP, all day). The in-memory HMAC bucket stops that at almost no privacy cost.

Shared IPs: Iranian mobile carriers use heavy carrier-grade NAT, so many real listeners share one IP. The caps
above are per hour and per track, not "one vote per IP ever", so a shared IP costs real users little. Counts at
such sources will be undercounted, which is the safe direction.

Accepted residual risk: an attacker with many IPs (botnet, rotating proxies) can still move counts within the
damping limits. Phase 1 consequence: a wrong number. Phase 2 consequence: opt-in followers hear a gamed track
that is still from our own manifest, so no foreign content can be injected. That is acceptable. If it happens,
switch on phase 3 PoW or turn the feature flag off.

---

## 8. Privacy analysis (human-rights posture)

### 8.1 What exists where

| Party | Sees | Keeps |
|---|---|---|
| Listener's browser | own picks | `localStorage`: picks, voted ids with expiry, the setting. Never sent beyond the single `{id}` |
| ISP / national DPI | TLS to afrows.com (already the case for page loads); timing and size of one small POST | Same as today; the payload is encrypted |
| Cloudflare | IP, user agent, path, body of the request (TLS terminates there) | Already true for every afrows.com request. We disable Worker logs, Logpush and Tail for this Worker |
| Our Worker / Durable Object | IP during the request; HMAC pseudonym in memory for at most one day | **Only** `trackId to decayed score`. No IP, no pseudonym, no time series on disk |
| Afrows VPS / VPN backend | nothing | nothing |

### 8.2 Threats considered

- **Seizure or compulsion**: the stored data is a list of about 200 track ids with scores. It names no person and
  contains no history. There is nothing to hand over that links a listener to a song.
- **Sensitive listening**: some content (for example, songs by female solo singers or banned artists) may be
  sensitive for listeners in Iran. Aggregate-only storage, binning and k = 3 mean even a popular sensitive track
  reveals only "some people liked it", never who.
- **Correlation**: a vote request is sent at pick time, which might correlate with a page load in Cloudflare's
  edge logs. That is mitigated by sending only on an explicit act, never on play, and by keeping our own logging
  off. This residual risk equals that of loading the site at all.
- **Cross-product linkage**: the radio and the VPN must never share identifiers. The Worker has no access to the
  VPN database, tokens or the box, and the VPN backend has no knowledge of votes. Keep it that way: no
  "convenience" join later.
- **Function creep**: the Worker must never gain endpoints for per-user history, "your votes", recommendations
  per person, or analytics export. Any such change is a new privacy review, not a patch.

### 8.3 Accessibility note

The spec makes the vote slot `aria-hidden`. Once it shows a number, the count must be part of the row's
accessible name (for example "Track, 3:41, picked by 10+ listeners"). Otherwise screen-reader users get less
information than sighted users. This is a spec change for the radio design director.

---

## 9. Failure mode: fail open, always

- `GET /trending` is fetched on home mount, on "New suggestions", and at most every 5 minutes while the tab is
  visible and Up next is on screen. Timeout 2 s, no retries in a loop, `credentials: 'omit'`.
- On any error (network, timeout, non-200, invalid JSON, schema mismatch, kill switch): the vote slots stay
  **empty**, exactly as in the current spec. No error text, no spinner, no "0". "Crowd's pick" is not shown, and
  "Follow the crowd" falls through to the normal `peekNext` rule.
- `POST /vote` is fire-and-forget (`fetch` with `keepalive`, no `await` in the pick path). A failed vote never
  delays or blocks a pick or playback, and is never retried.
- Parsing of the response is strict and typed: unknown ids (not in the loaded library) are dropped and numbers
  are clamped, so a compromised or misbehaving endpoint cannot inject text into the UI.
- **Kill switch**: a Worker environment flag returns `204` for votes and `{"v":1,"items":[]}` for trending. Turning
  it off needs a config change only, with no client deploy. The client also builds with a
  `VITE_RADIO_VOTES=off` flag.
- CSP: same-origin, so `connect-src 'self'` covers it (confirm the live nginx CSP for afrows.com includes
  `'self'`; it is not in this repo). No new third-party origin.

---

## 10. Cost and resources

Assumptions: 1,000 daily listeners; each loads trending about 10 times a day and votes about 3 times.

| Item | Estimate |
|---|---|
| Worker requests | about 13,000 per day (the free plan allows 100,000 per day) |
| Durable Object requests | same order; free-plan SQLite-backed objects cover this. At 10 times the traffic, the Workers Paid plan ($5/month) covers it many times over |
| Durable Object storage | one row of a few KB |
| CPU per request | well under 1 ms (map lookup, one HMAC) |
| VPS CPU / RAM / disk / bandwidth | **zero** (option 2) |
| Client bundle | about 1 to 2 KB gzipped (typed fetch, parse and binning helpers) |
| Client network | one GET of under 1 KB per refresh, one POST of under 300 bytes per pick |

Option 1 for comparison: one more process at 10 to 60 MB RSS on the VPS, plus every request through the tunnel.

### 10.1 Honest product risk

Each listener's five suggestions are personal, drawn from about 200 tracks. With low traffic, votes spread thin,
and with k = 3 most rows will show **nothing** for a while. That is the correct privacy outcome, but the feature
may look empty at launch. Mitigations, in order:

1. Phase 2 "Crowd's pick" puts the top trending track into everyone's Up next. That concentrates votes on a
   shared candidate and makes the feature visible. Limit it to one slot, so the popularity feedback loop stays
   bounded, and let decay erode it.
2. If still empty, lower the display threshold to k = 2 only after an owner decision (weaker privacy).
3. Do **not** seed fake counts. Fabricated popularity is misleading, and the project does not publish fabricated
   records.

---

## 11. Phased plan

| Phase | Content | Effort | Gate |
|---|---|---|---|
| 0. Decisions | Owner approves: reversing D1; option (a) plus opt-in (c); Worker plus Durable Object; vote = pick; disclosure default on or off; binning and k = 3. Set up a Cloudflare API token scoped to Workers on the afrows.com zone only | 0.5 day | Owner |
| 1. Signal (a) | Worker plus Durable Object (vote, trending, kill switch, manifest validation, decay, in-memory HMAC bucket); WAF rate-limit rule; logs off. Client: typed `lib/votes.ts` (fetch, parse, bin), fill the vote slot, accessible name, setting and disclosure strings in fa and en, local per-track cooldown. Tests: unit (decay, binning, k-threshold, id validation, Origin and Content-Type rejection, bucket limits), client fail-open (timeout, 500, garbage JSON), e2e with the endpoint down. Security review by CTO before deploy | 3 to 4 days | CTO review, then human-gated deploy |
| 2. Opt-in (c) | "Crowd's pick" suggestion (one slot, labelled, eligible tracks only); "Follow the crowd" setting, off by default, as a new `peekNext` step. Spec amendment by the radio design director (row label, chip, status line, a11y) | 1 to 1.5 days | Design director spec, CTO review |
| 3. Hardening, only if needed | Proof of work on vote; tune bucket and WAF thresholds | 1 day | Observed abuse |
| Not planned | (b) live community stream | weeks, plus a new host | Owner and rights decision |

Each implementation phase follows the repo ritual: version bump, `CHANGELOG.md`, `npm run version:check`, and
progress, memory and checklist updates.

---

## 12. Must-hold invariants (for reviewers of the implementation)

1. No per-user, per-vote, per-IP or per-pseudonym data is ever written to durable storage. Only `trackId to score`.
2. The HMAC salt and bucket map live in memory only and rotate at least daily.
3. Worker observability (Logs, Logpush, Tail) is disabled for this Worker. Verify in the dashboard at deploy.
4. Only manifest ids are accepted and returned. Payload at most 256 bytes; JSON only; Origin allow-list.
5. No cookies, no `Set-Cookie`, `credentials: 'omit'` on the client.
6. Fail open: any failure leaves the UI identical to the current personal spec, and playback is never blocked.
7. No new port, process, unit or nginx location on the Afrows VPS. No shared code, data or credentials with the
   VPN backend.
8. Votes are sent only on an explicit pick, never on play, skip or like.
9. No seeded or fabricated counts.
