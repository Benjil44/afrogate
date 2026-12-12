/* Generates the fixture manifests (tracks.v2.json = "rich", tracks.v2.today.json = like today's live library:
 * 0 of 7 built-in genres tagged) and two tiny silent WAV files. Long/mid WAVs are synthesised on request by the
 * route handler in helpers.ts (a 58-minute file is never written to disk).
 * Run: node fixtures/generate.cjs   (also run by globalSetup.ts). Deterministic output. */
const fs = require('node:fs');
const path = require('node:path');

const RATE = 8000;
function wavHeader(seconds) {
  const dataLen = Math.round(seconds * RATE);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + dataLen, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE, 28); h.writeUInt16LE(1, 32); h.writeUInt16LE(8, 34); h.write('data', 36); h.writeUInt32LE(dataLen, 40);
  return h;
}
function wav(seconds) {
  return Buffer.concat([wavHeader(seconds), Buffer.alloc(Math.round(seconds * RATE), 0x80)]); // 0x80 = silence (8-bit unsigned)
}

const SHORT = 40; // seconds, file names a*.wav
// Length by file-name prefix. The route handler uses the same table.
const LENGTHS = { tiny: 1.2, a: SHORT, mid: 700, long: 3480 };

const categories = [
  { id: 'chill', name: { fa: 'چیل', en: 'Chill' }, sort: 0, color: '#8D99AE', cover: null },
  { id: 'irani-party', name: { fa: 'ایرانی شاد', en: 'Irani Party' }, sort: 1, color: '#F15BB5', cover: null },
  { id: 'persian-pop', name: { fa: 'پاپ فارسی', en: 'Persian pop' }, sort: 3, color: '#E07A5F', cover: null },
  { id: 'foreign-selection', name: { fa: 'Foreign Selection', en: 'Foreign Selection' }, sort: 8, color: '#3BA7C9', cover: null },
];
// Built-in genre ids that only exist in the "rich" manifest (manifest name wins for a shared id, spec D2).
const richOnly = [
  { id: 'foreign-dance', name: { fa: 'شاد خارجی', en: 'International dance' }, sort: 9, color: null, cover: null },
  { id: 'gym', name: { fa: 'باشگاه', en: 'Gym' }, sort: 10, color: null, cover: null },
  { id: 'love', name: { fa: 'عاشقانه', en: 'Love' }, sort: 11, color: null, cover: null },
];

let n = 0;
const tracks = [];
function add(title, artist, cats, extra = {}) {
  n += 1;
  const id = extra.id || `t${String(n).padStart(2, '0')}`;
  const file = extra.file || `a${String(n).padStart(2, '0')}.wav`;
  const kind = file.replace(/[0-9]*\.wav$/, '');
  tracks.push({ id, title, artist, file, durationSec: extra.durationSec || LENGTHS[kind] || SHORT, categories: cats, ...(extra.energy ? { energy: extra.energy, bpm: extra.bpm || 110 } : {}) });
}

// --- messy titles from the spec (criterion 40) ---
add('Dokhte Bandar Naze Vala Hamegi Begin Mashala [ MusicViral.ir ]', 'نیک موزیک - جناب موزیک', []);
add('Boombastic-Shaggy- (nicmusic)', 'Shaggy', ['foreign-dance']);
add('یک عنوان بسیار طولانی فارسی برای آزمایش بریده شدن متن در همه جاهای صفحه', 'خواننده', []);
add('A Very Long Song Title That Keeps Going And Going Without Any Break For Testing Overflow Behaviour Everywhere', 'Someone', []);
// --- six tracks with the same title (wheel must not show one label twice, criterion 24) ---
for (let i = 1; i <= 6; i++) add('famous singer', 'famous singer', i <= 2 ? ['irani-party'] : [], { id: `dup-${i}` });
// --- small categories ---
add('Calm Waters', 'Chill Artist', ['chill'], { id: 'only-chill' }); // 1-track category
add('Gole Sorkh', 'Pop Artist', ['persian-pop'], { id: 'only-pop' }); // 1-track category
// --- a bigger foreign set ---
for (let i = 1; i <= 8; i++) add(`Foreign Hit ${i}`, `Artist ${i}`, ['foreign-selection'], { energy: (i % 5) + 1, bpm: 100 + i });
// --- genre tagged sets (rich only; stripped for "today") ---
for (let i = 1; i <= 4; i++) add(`Dance Floor ${String.fromCharCode(64 + i)}`, `DJ ${i}`, ['foreign-dance']);
add('Iron Pulse', 'Gym DJ', ['gym'], { id: 'only-gym' });
for (let i = 1; i <= 3; i++) add(`Love Letter ${i}`, `Singer ${i}`, ['love']);
// --- long mixes ---
add('DJ Rokoshaa Night Mix', 'DJ Rokoshaa', [], { id: 'mix-58', file: 'long1.wav' }); // 58 min
add('DJ Rokoshaa Short Mix', 'DJ Rokoshaa', [], { id: 'mix-12', file: 'mid1.wav' }); // 11:40
// --- ordinary uncategorised filler so All music is bigger than any station ---
for (let i = 1; i <= 4; i++) add(`Filler Song ${i}`, `Filler ${i}`, []);

const rich = { version: 2, generatedAt: '2026-12-12T00:00:00.000Z', categories: [...categories, ...richOnly], tracks };
const richIds = new Set(richOnly.map((c) => c.id));
const today = {
  version: 2,
  generatedAt: '2026-12-12T00:00:00.000Z',
  categories,
  tracks: tracks.map((t) => ({ ...t, categories: t.categories.filter((c) => !richIds.has(c)) })),
};

const dir = __dirname;
fs.writeFileSync(path.join(dir, 'tracks.v2.json'), JSON.stringify(rich, null, 2));
fs.writeFileSync(path.join(dir, 'tracks.v2.today.json'), JSON.stringify(today, null, 2));
fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
fs.writeFileSync(path.join(dir, 'media', 'short.wav'), wav(SHORT));
fs.writeFileSync(path.join(dir, 'media', 'tiny.wav'), wav(LENGTHS.tiny));
module.exports = { LENGTHS, RATE, wavHeader };
if (require.main === module) console.log(`fixtures written: ${tracks.length} tracks`);
