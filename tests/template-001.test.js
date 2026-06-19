import test from 'node:test';
import assert from 'node:assert/strict';

const {
  normalizeWhatsApp,
  buildWaUrl,
  rotatePinMessage,
  shouldShowSkipIntro,
  buildTimelineItems,
  isCountdownEnabled,
  parseSafeDate,
  buildActivityChoices,
  sanitizeText,
  getMusicTrigger,
} = await import('./template-001-helpers.js');

// ════════════════════════════════════════════════════════════════
// 1. normalizeWhatsApp
// ════════════════════════════════════════════════════════════════

test('normalizeWhatsApp: 08xxx → 628xxx', () => {
  assert.equal(normalizeWhatsApp('08123456789'), '628123456789');
});

test('normalizeWhatsApp: 8xxx → 628xxx (tanpa leading zero)', () => {
  assert.equal(normalizeWhatsApp('8123456789'), '628123456789');
});

test('normalizeWhatsApp: 628xxx tetap tidak berubah', () => {
  assert.equal(normalizeWhatsApp('628123456789'), '628123456789');
});

test('normalizeWhatsApp: strip non-digits (+62, spasi, tanda hubung)', () => {
  assert.equal(normalizeWhatsApp('+62 812-3456-789'), '628123456789');
});

test('normalizeWhatsApp: 62xxx (tanpa leading +) tetap tidak berubah', () => {
  assert.equal(normalizeWhatsApp('6281234'), '6281234');
});

// ════════════════════════════════════════════════════════════════
// 2. buildWaUrl
// ════════════════════════════════════════════════════════════════

test('buildWaUrl: URL mengandung nomor yang sudah dinormalisasi', () => {
  const url = buildWaUrl('08123456789', 'Haii! 💕');
  assert.ok(url.includes('628123456789'), 'URL harus mengandung nomor yang dinormalisasi');
  assert.ok(url.startsWith('https://wa.me/'), 'URL harus dimulai dengan https://wa.me/');
});

test('buildWaUrl: pesan di-encode (spasi menjadi %20 atau +)', () => {
  const url = buildWaUrl('081234567890', 'Haii cinta');
  assert.ok(url.includes('text='), 'URL harus mengandung parameter text=');
  assert.ok(!url.includes(' '), 'URL tidak boleh mengandung spasi tidak ter-encode');
});

test('buildWaUrl: nomor terlalu pendek mengembalikan "#"', () => {
  assert.equal(buildWaUrl('123', 'test'), '#');
});

// ════════════════════════════════════════════════════════════════
// 3. rotatePinMessage
// ════════════════════════════════════════════════════════════════

test('rotatePinMessage: percobaan ke-1 mengembalikan messages[0]', () => {
  const msgs = ['A', 'B', 'C'];
  assert.equal(rotatePinMessage(msgs, 0), 'A');
});

test('rotatePinMessage: rotasi setelah melewati akhir array', () => {
  const msgs = ['X', 'Y'];
  assert.equal(rotatePinMessage(msgs, 2), 'X'); // 2 % 2 = 0
  assert.equal(rotatePinMessage(msgs, 3), 'Y'); // 3 % 2 = 1
});

test('rotatePinMessage: array kosong mengembalikan fallback', () => {
  assert.equal(rotatePinMessage([], 0), 'PIN salah.');
});

test('rotatePinMessage: input bukan array mengembalikan fallback', () => {
  assert.equal(rotatePinMessage(null, 0), 'PIN salah.');
});

// ════════════════════════════════════════════════════════════════
// 4. shouldShowSkipIntro
// ════════════════════════════════════════════════════════════════

test('shouldShowSkipIntro: false ketika skipIntro=false', () => {
  assert.equal(shouldShowSkipIntro({ skipIntro: false }), false);
});

test('shouldShowSkipIntro: true ketika skipIntro=true', () => {
  assert.equal(shouldShowSkipIntro({ skipIntro: true }), true);
});

test('shouldShowSkipIntro: false ketika skipIntro tidak ada', () => {
  assert.equal(shouldShowSkipIntro({}), false);
});

// ════════════════════════════════════════════════════════════════
// 5. buildTimelineItems
// ════════════════════════════════════════════════════════════════

test('buildTimelineItems: membangun array item dari 3 array paralel', () => {
  const items = buildTimelineItems(
    ['Jan 2022', 'Mar 2023'],
    ['Pertama ketemu', 'Jadian'],
    ['Di kampus', 'Di taman kota'],
  );
  assert.equal(items.length, 2);
  assert.equal(items[0].date, 'Jan 2022');
  assert.equal(items[0].title, 'Pertama ketemu');
  assert.equal(items[1].story, 'Di taman kota');
});

test('buildTimelineItems: item dengan semua field kosong dibuang', () => {
  const items = buildTimelineItems([''], [''], ['']);
  assert.equal(items.length, 0, 'Item semua-kosong harus dibuang');
});

test('buildTimelineItems: semua array kosong mengembalikan []', () => {
  assert.deepEqual(buildTimelineItems([], [], []), []);
});

// ════════════════════════════════════════════════════════════════
// 6. isCountdownEnabled + parseSafeDate
// ════════════════════════════════════════════════════════════════

test('isCountdownEnabled: false ketika countdownEnabled=false', () => {
  assert.equal(isCountdownEnabled({ countdownEnabled: false, specialDate: '2025-02-14' }), false);
});

test('isCountdownEnabled: false ketika specialDate kosong', () => {
  assert.equal(isCountdownEnabled({ countdownEnabled: true, specialDate: '' }), false);
});

test('isCountdownEnabled: true ketika keduanya valid', () => {
  assert.equal(isCountdownEnabled({ countdownEnabled: true, specialDate: '2025-02-14' }), true);
});

test('parseSafeDate: tanggal valid mengembalikan Date object', () => {
  const d = parseSafeDate('2025-02-14');
  assert.ok(d instanceof Date, 'Harus mengembalikan Date');
  assert.ok(!isNaN(d.getTime()), 'Date harus valid');
});

test('parseSafeDate: tanggal invalid mengembalikan null (tidak throw)', () => {
  assert.equal(parseSafeDate('bukan-tanggal'), null);
  assert.equal(parseSafeDate(''), null);
});

// ════════════════════════════════════════════════════════════════
// 7. buildActivityChoices
// ════════════════════════════════════════════════════════════════

test('buildActivityChoices: menyaring string kosong dan whitespace', () => {
  const result = buildActivityChoices(['Nonton', '', '  ', 'Makan']);
  assert.deepEqual(result, ['Nonton', 'Makan']);
});

test('buildActivityChoices: array kosong mengembalikan []', () => {
  assert.deepEqual(buildActivityChoices([]), []);
});

test('buildActivityChoices: null/undefined tidak throw, mengembalikan []', () => {
  assert.deepEqual(buildActivityChoices(null), []);
  assert.doesNotThrow(() => buildActivityChoices(undefined));
});

// ════════════════════════════════════════════════════════════════
// 8. sanitizeText
// ════════════════════════════════════════════════════════════════

test('sanitizeText: mengubah karakter HTML berbahaya', () => {
  const result = sanitizeText('<script>alert("xss")</script>');
  assert.ok(!result.includes('<script>'), 'Tidak boleh ada <script> mentah');
  assert.ok(result.includes('&lt;'), 'Harus ter-escape ke &lt;');
});

test('sanitizeText: ampersand di-escape', () => {
  assert.ok(sanitizeText('AT&T').includes('&amp;'));
});

// ════════════════════════════════════════════════════════════════
// 9. getMusicTrigger
// ════════════════════════════════════════════════════════════════

test('getMusicTrigger: nilai valid diteruskan', () => {
  assert.equal(getMusicTrigger({ musicTrigger: 'after-pin' }), 'after-pin');
  assert.equal(getMusicTrigger({ musicTrigger: 'manual' }),     'manual');
});

test('getMusicTrigger: nilai tidak valid fallback ke after-intro', () => {
  assert.equal(getMusicTrigger({ musicTrigger: 'invalid' }), 'after-intro');
  assert.equal(getMusicTrigger({}),                           'after-intro');
});
