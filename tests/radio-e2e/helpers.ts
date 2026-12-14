import { expect, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
// Copy dictionaries are read (never edited) from the app so tests follow wording changes. Both files are
// plain data (fa.ts only has a type import).
import { en } from '../../apps/web/src/i18n/en';
import { fa } from '../../apps/web/src/i18n/fa';

export type Lang = 'fa' | 'en';
export type Variant = 'rich' | 'today';
export const dict = { en, fa } as const;
export type Dict = typeof en;

const FIX = path.join(__dirname, 'fixtures');
const RATE = 8000;
const LENGTHS: Record<string, number> = { tiny: 1.2, a: 40, mid: 700, long: 3480 };
const MEDIA_HOST = /^https:\/\/media\.borjino\.com\//;
const MAX_CHUNK = 1024 * 1024;

export interface Fixture {
  version: number;
  categories: { id: string }[];
  tracks: { id: string; title: string; file: string; durationSec: number; categories: string[] }[];
}
export function loadManifest(variant: Variant): Fixture {
  const file = variant === 'rich' ? 'tracks.v2.json' : 'tracks.v2.today.json';
  return JSON.parse(fs.readFileSync(path.join(FIX, file), 'utf8')) as Fixture;
}

/** `Hello {name}` + {name:'x'} -> 'Hello x' (same rule as the app's fill()). */
export function fill(tpl: string, vars: Record<string, string | number> = {}): string {
  return tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}
function esc(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
/** Regex for a copy template: `{x}` placeholders become wildcards unless given in `vars`. */
export function tplRegex(tpl: string, vars: Record<string, string | number> = {}): RegExp {
  const src = tpl
    .split(/(\{\w+\})/)
    .map((part) => {
      const m = /^\{(\w+)\}$/.exec(part);
      if (!m) return esc(part);
      return m[1] in vars ? esc(String(vars[m[1]])) : '.*';
    })
    .join('');
  return new RegExp(src, 's');
}
export function digit(n: number, lang: Lang): string {
  return new Intl.NumberFormat(lang === 'fa' ? 'fa-IR' : 'en', { useGrouping: false }).format(n);
}

// ---------------------------------------------------------------------------------------------------------
// Fake media host
// ---------------------------------------------------------------------------------------------------------
function wavFor(file: string): { seconds: number } | null {
  const m = /^(tiny|mid|long|a)\d*\.wav$/.exec(file);
  return m ? { seconds: LENGTHS[m[1]] } : null;
}
function header(seconds: number): Buffer {
  const dataLen = Math.round(seconds * RATE);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + dataLen, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE, 28); h.writeUInt16LE(1, 32); h.writeUInt16LE(8, 34); h.write('data', 36); h.writeUInt32LE(dataLen, 40);
  return h;
}
function slice(seconds: number, start: number, end: number): Buffer {
  const total = 44 + Math.round(seconds * RATE);
  const to = Math.min(end, total - 1);
  const body = Buffer.alloc(to - start + 1, 0x80); // 0x80 = silence
  const h = header(seconds);
  if (start < 44) h.copy(body, 0, start, Math.min(44, to + 1));
  return body;
}

export interface MediaLog {
  /** URLs requested from the fake media host, in order. */
  requests: string[];
  /** Any request that was NOT to the fake media host or the app origin (must stay empty: criterion 20/35). */
  foreign: string[];
}

export interface MediaOptions {
  /** Hold every audio response this long (a slow media host). */
  delayMs?: number;
  /** Never answer for bytes at or past this offset (a link that stalls): fewer seconds can buffer ahead. */
  stallAfterBytes?: number;
  /** The ads feed (`ads.v1.json`) to serve instead of `{}` (no ads). */
  ads?: unknown;
}

/** Serve media.borjino.com from fixtures. Everything else must stay on 127.0.0.1:4200. */
export async function installMedia(page: Page, variant: Variant = 'rich', opts: MediaOptions = {}): Promise<MediaLog> {
  const log: MediaLog = { requests: [], foreign: [] };
  const manifest = fs.readFileSync(path.join(FIX, variant === 'rich' ? 'tracks.v2.json' : 'tracks.v2.today.json'));
  const cors = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range, accept-ranges, content-length' };

  page.on('request', (r) => {
    const u = r.url();
    if (u.startsWith('http://127.0.0.1:4200/') || u.startsWith('data:') || u.startsWith('blob:') || u.startsWith('about:')) return;
    if (MEDIA_HOST.test(u)) log.requests.push(u);
    else log.foreign.push(u);
  });

  await page.route(MEDIA_HOST, async (route) => {
    const url = new URL(route.request().url());
    const name = decodeURIComponent(url.pathname.split('/').pop() ?? '');
    if (name === 'tracks.v2.json') return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: manifest });
    if (name === 'ads.v1.json') return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(opts.ads ?? {}) });
    const w = wavFor(name);
    if (!w) return route.fulfill({ status: 404, headers: cors, body: 'not found' });
    const total = 44 + Math.round(w.seconds * RATE);
    const range = /bytes=(\d*)-(\d*)/.exec(route.request().headers()['range'] ?? '');
    let start = 0;
    let end = total - 1;
    if (range) {
      if (range[1] !== '') start = Number(range[1]);
      if (range[2] !== '') end = Number(range[2]);
      else end = total - 1;
    }
    if (end - start + 1 > MAX_CHUNK) end = start + MAX_CHUNK - 1;
    if (opts.stallAfterBytes !== undefined) {
      // The link stalls: nothing at or past the cut is ever answered (the request stays pending).
      if (start >= opts.stallAfterBytes) return new Promise<void>(() => undefined);
      end = Math.min(end, opts.stallAfterBytes - 1);
    }
    if (opts.delayMs) await new Promise((r) => setTimeout(r, opts.delayMs));
    const partial = Boolean(range) || opts.stallAfterBytes !== undefined;
    return route.fulfill({
      status: partial ? 206 : 200,
      headers: {
        ...cors,
        'content-type': 'audio/wav',
        'accept-ranges': 'bytes',
        ...(partial ? { 'content-range': `bytes ${start}-${Math.min(end, total - 1)}/${total}` } : {}),
      },
      body: slice(w.seconds, start, end),
    });
  });
  return log;
}

// ---------------------------------------------------------------------------------------------------------
// Page instrumentation (init script, runs before app code)
// ---------------------------------------------------------------------------------------------------------
export interface InstrumentOptions {
  /** Swallow every `transitionend` before the app sees it (D13: landing must not depend on it). */
  blockTransitionEnd?: boolean;
  /** navigator.connection.saveData = true (-> `lite` tier, owner decision 3). */
  saveData?: boolean;
  /** crypto.getRandomValues fills zeros: the wheel's draw is known (winner = first eligible track). */
  zeroRandom?: boolean;
}
export async function instrument(page: Page, opts: InstrumentOptions = {}): Promise<void> {
  await page.addInitScript((o) => {
    const w = window as unknown as Record<string, unknown>;
    // Every media element that ever played.
    const audios: HTMLMediaElement[] = [];
    w.__audios = audios;
    // Every Audio element the app creates, played or not (the warm-next standby is never played first).
    const all: HTMLMediaElement[] = [];
    w.__allAudios = all;
    const OrigAudio = window.Audio;
    const Wrapped = function (this: unknown, src?: string) {
      const el = new OrigAudio(src);
      all.push(el);
      return el;
    } as unknown as typeof Audio;
    Wrapped.prototype = OrigAudio.prototype;
    window.Audio = Wrapped;
    // play() calls per src (W4: a winner that is already playing is not started again).
    const plays: string[] = [];
    w.__plays = plays;
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      if (!audios.includes(this)) audios.push(this);
      plays.push(this.getAttribute('src') ?? '');
      return play.call(this);
    };
    // AudioContext count (criterion 36).
    w.__ctx = 0;
    for (const k of ['AudioContext', 'webkitAudioContext']) {
      const Orig = (window as unknown as Record<string, unknown>)[k] as (new (...a: unknown[]) => unknown) | undefined;
      if (!Orig) continue;
      (window as unknown as Record<string, unknown>)[k] = function (...a: unknown[]) {
        (w.__ctx as number)++;
        return new Orig(...a);
      };
    }
    // Media Session handlers the app registers (lock-screen controls).
    const handlers: Record<string, () => void> = {};
    w.__ms = handlers;
    if ('mediaSession' in navigator) {
      const set = navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);
      navigator.mediaSession.setActionHandler = ((action: string, h: (() => void) | null) => {
        if (h) handlers[action] = h;
        else delete handlers[action];
        return set(action as MediaSessionAction, h as MediaSessionActionHandler | null);
      }) as typeof navigator.mediaSession.setActionHandler;
    }
    // Forced visibility (background / locked screen stand-in). window.__setHidden(true|false).
    let hidden = false;
    Object.defineProperty(Document.prototype, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
    Object.defineProperty(Document.prototype, 'hidden', { configurable: true, get: () => hidden });
    w.__setHidden = (v: boolean) => {
      hidden = v;
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event(v ? 'pagehide' : 'pageshow'));
    };
    // rAF counter (criterion 32).
    w.__raf = 0;
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb: FrameRequestCallback) => {
      (w.__raf as number)++;
      return raf(cb);
    };
    if (o.blockTransitionEnd) {
      window.addEventListener('transitionend', (e) => e.stopImmediatePropagation(), true);
      window.addEventListener('animationend', (e) => e.stopImmediatePropagation(), true);
      window.addEventListener('animationcancel', (e) => e.stopImmediatePropagation(), true);
    }
    if (o.zeroRandom && window.crypto) {
      window.crypto.getRandomValues = (<T extends ArrayBufferView | null>(array: T): T => {
        if (array) new Uint8Array(array.buffer, array.byteOffset, array.byteLength).fill(0);
        return array;
      }) as typeof window.crypto.getRandomValues;
    }
    if (o.saveData) {
      Object.defineProperty(navigator, 'connection', {
        configurable: true,
        value: { saveData: true, effectiveType: '3g', addEventListener() {}, removeEventListener() {} },
      });
    }
  }, opts);
}

export interface AudioState {
  count: number;
  /** The element that is playing, else the most recent one. */
  src: string;
  paused: boolean;
  time: number;
  duration: number;
  ended: boolean;
  /** The other (paused, not current) element's src: the warmed next track (spec 8A), '' when empty. */
  standbySrc: string;
}
export function audioState(page: Page): Promise<AudioState> {
  return page.evaluate(() => {
    const w = window as unknown as { __audios?: HTMLMediaElement[]; __allAudios?: HTMLMediaElement[] };
    const list = (w.__audios ?? []).filter((a) => a.currentSrc || a.src);
    const a = list.find((x) => !x.paused) ?? list[list.length - 1];
    const standby = (w.__allAudios ?? []).find((x) => x !== a && x.paused && x.getAttribute('src'));
    return {
      standbySrc: standby ? standby.getAttribute('src') ?? '' : '',
      count: list.length,
      src: a ? a.currentSrc || a.src : '',
      paused: a ? a.paused : true,
      time: a ? a.currentTime : 0,
      duration: a ? a.duration : 0,
      ended: a ? a.ended : false,
    };
  });
}
/** Wait until something is audibly advancing; returns its src. */
export async function waitPlaying(page: Page, timeout = 15_000): Promise<string> {
  await expect.poll(async () => { const s = await audioState(page); return !s.paused && s.time > 0.05; }, { timeout }).toBe(true);
  return (await audioState(page)).src;
}
export async function seekAudioTo(page: Page, seconds: number): Promise<void> {
  await page.evaluate((s) => {
    const list = (window as unknown as { __audios: HTMLMediaElement[] }).__audios;
    const a = list.find((x) => !x.paused) ?? list[list.length - 1];
    a.currentTime = s;
  }, seconds);
}
export async function setHidden(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate((h) => (window as unknown as { __setHidden: (v: boolean) => void }).__setHidden(h), hidden);
}

// ---------------------------------------------------------------------------------------------------------
// Opening the app + locators
// ---------------------------------------------------------------------------------------------------------
export interface OpenOptions {
  lang?: Lang;
  variant?: Variant;
  hash?: string;
  instrument?: InstrumentOptions;
  media?: MediaOptions;
  /** Wait for the Up next section (home only). Default true for home. */
  ready?: boolean;
}
export interface App {
  page: Page;
  lang: Lang;
  t: Dict;
  media: MediaLog;
  errors: string[];
  hero: Locator;
  play: Locator;
  next: Locator;
  prev: Locator;
  like: Locator;
  dislike: Locator;
  random: Locator;
  slider: Locator;
  title: Locator;
  upnext: Locator;
  rows: Locator;
  upnextStatus: Locator;
  dock: Locator;
}

export async function open(page: Page, o: OpenOptions = {}): Promise<App> {
  const lang = o.lang ?? 'en';
  const t = dict[lang] as Dict;
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  const media = await installMedia(page, o.variant ?? 'rich', o.media);
  await instrument(page, o.instrument);
  await page.goto(`/?lang=${lang}${o.hash ?? ''}`);
  const home = !o.hash || o.hash === '#/' || o.hash === '#';
  const app = bind(page, lang, t, media, errors);
  if (home && o.ready !== false) {
    // Hero id `player` and the play button id come from lib/ids.ts (HERO_ID, HERO_PLAY_ID).
    await expect(app.play).toBeVisible();
    await expect(app.rows.first()).toBeVisible();
  }
  return app;
}

function bind(page: Page, lang: Lang, t: Dict, media: MediaLog, errors: string[]): App {
  const hero = page.locator('#player');
  const transport = hero.getByRole('group', { name: t.player.playbackGroup });
  const actions = hero.getByRole('group', { name: t.player.actionsGroup });
  const upnext = page.locator('section[aria-labelledby="upnext-title"]'); // from up-next.tsx
  return {
    page, lang, t, media, errors, hero,
    play: page.locator('#hero-play'), // lib/ids.ts HERO_PLAY_ID
    next: transport.getByRole('button', { name: t.player.next }),
    prev: transport.getByRole('button', { name: t.player.previous }),
    like: actions.getByRole('button', { name: new RegExp(`^(${esc(t.app.like)}|${esc(t.app.unlike)})$`) }),
    dislike: actions.getByRole('button', { name: new RegExp(`^(${esc(t.app.dislike)}|${esc(t.app.undislike)})$`) }),
    // Random and Spin are ONE element (D16): found by data-slot (wheel.tsx) so its changing name never loses it.
    random: page.locator('[data-slot="random"]'),
    slider: hero.getByRole('slider', { name: t.player.seek }), // the volume slider is a second one
    title: hero.locator('h1.hero-title'),
    upnext,
    rows: upnext.locator('[data-row]'),
    upnextStatus: upnext.locator('.upnext-status [role="status"]'),
    dock: page.locator('.dock'), // dock.tsx
  };
}
export function rect(l: Locator) {
  return l.evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }; });
}
export async function rowNames(app: App): Promise<string[]> {
  return app.rows.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''));
}
export async function pressedRows(app: App): Promise<boolean[]> {
  return app.rows.evaluateAll((els) => els.map((e) => e.getAttribute('aria-pressed') === 'true'));
}
/** Click PLAY and wait until sound is advancing. */
export async function startPlaying(app: App): Promise<string> {
  await app.play.click();
  return waitPlaying(app.page);
}

/**
 * A regex for i18n copy with placeholders ("Back {n} seconds", "{n} ثانیه عقب"): the longest literal piece
 * between placeholders, escaped. Splitting at the first `{` and taking [0] breaks on copy that starts with a
 * placeholder (Persian word order) or holds regex characters such as "(".
 */
export function partRe(copy: string): RegExp {
  const pieces = copy.split(/\{[a-zA-Z]+\}/).map((p) => p.trim()).filter(Boolean);
  const longest = pieces.sort((a, b) => b.length - a.length)[0] ?? copy;
  return new RegExp(esc(longest));
}

/**
 * The title inside an Up next row's accessible name. Unpicked rows read `rowPick` ("Play next: {title}, {meta}"),
 * picked rows `rowPicked` ("{title}, {meta}. Number {n}…"); Persian separates with "،". Built from the copy.
 */
export function rowTitle(label: string, t: Dict): string {
  for (const tpl of [t.upnext.rowPick, t.upnext.rowPicked]) {
    const [before, rest] = tpl.split('{title}');
    const sep = rest.slice(0, rest.indexOf('{meta}'));
    if (!label.startsWith(before)) continue;
    const body = label.slice(before.length);
    const cut = body.indexOf(sep);
    if (cut >= 0) return body.slice(0, cut).trim();
  }
  return label.trim();
}
