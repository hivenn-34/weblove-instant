import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

// Load JSON
const schema    = JSON.parse(readFileSync(resolve(root, 'templates/template-001/schema.json'),    'utf8'));
const demoData  = JSON.parse(readFileSync(resolve(root, 'templates/template-001/demo-data.json'), 'utf8'));
const manifest  = JSON.parse(readFileSync(resolve(root, 'templates/template-001/manifest.json'),  'utf8'));

// Modules
const { schemaValidator }           = await import('../packages/core/schema-validator.js');
const {
  normalizeWhatsApp,
  buildWaUrl,
  rotatePinMessage,
  parseSafeDate,
  buildActivityChoices,
  sanitizeText,
  buildTimelineFromRepeater,
  validatePhotoCount,
  findForbiddenToggleFields,
  validateTimelineRepeater,
  getMusicTrigger,
} = await import('./template-001-helpers.js');

// ════════════════════════════════════════════════════════════════
// 1. Field required kosong → validasi gagal
// ════════════════════════════════════════════════════════════════
test('T01: validate() gagal ketika field required kosong', () => {
  const emptyData = {};
  const result = schemaValidator.validate(emptyData, schema);
  assert.equal(result.valid, false, 'Harus invalid ketika data kosong');
  assert.ok(result.errors.length > 0, 'Harus ada errors');
  const errKeys = result.errors.map(e => e.field);
  assert.ok(errKeys.includes('senderName'),   'senderName wajib dilaporkan');
  assert.ok(errKeys.includes('receiverName'), 'receiverName wajib dilaporkan');
  assert.ok(errKeys.includes('pin'),          'pin wajib dilaporkan');
});

// ════════════════════════════════════════════════════════════════
// 2. PIN selalu ada & required di schema
// ════════════════════════════════════════════════════════════════
test('T02: schema selalu memiliki field pin yang required', () => {
  const pinField = schema.fields.find(f => f.key === 'pin');
  assert.ok(pinField, 'Field pin harus ada di schema');
  assert.equal(pinField.required, true, 'pin harus required');
  assert.equal(pinField.type, 'text', 'pin harus type text');
});

// ════════════════════════════════════════════════════════════════
// 3. Countdown (specialDate) selalu ada & required
// ════════════════════════════════════════════════════════════════
test('T03: schema selalu memiliki field specialDate yang required', () => {
  const field = schema.fields.find(f => f.key === 'specialDate');
  assert.ok(field, 'Field specialDate harus ada di schema');
  assert.equal(field.required, true, 'specialDate harus required');
});

// ════════════════════════════════════════════════════════════════
// 4. Jumlah foto: page1=4, page2=4, universe=6
// ════════════════════════════════════════════════════════════════
test('T04: jumlah foto tepat page1=4, page2=4, universe=6', () => {
  const p1 = schema.fields.find(f => f.key === 'page1Photos');
  const p2 = schema.fields.find(f => f.key === 'page2Photos');
  const uv = schema.fields.find(f => f.key === 'universePhotos');
  assert.ok(p1, 'field page1Photos harus ada');
  assert.ok(p2, 'field page2Photos harus ada');
  assert.ok(uv, 'field universePhotos harus ada');
  assert.equal(p1.count, 4, 'page1Photos count harus 4');
  assert.equal(p2.count, 4, 'page2Photos count harus 4');
  assert.equal(uv.count, 6, 'universePhotos count harus 6');
  assert.equal(p1.required, true, 'page1Photos harus required');
  assert.equal(p2.required, true, 'page2Photos harus required');
  assert.equal(uv.required, true, 'universePhotos harus required');
});

// ════════════════════════════════════════════════════════════════
// 5. Timeline: repeater dengan tepat 3 item
// ════════════════════════════════════════════════════════════════
test('T05: timeline adalah repeater dengan count tepat 3', () => {
  const field = schema.fields.find(f => f.key === 'timeline');
  assert.ok(field, 'field timeline harus ada');
  assert.equal(field.type, 'repeater', 'timeline harus type repeater');
  assert.equal(field.count, 3, 'timeline count harus 3');
  assert.equal(field.required, true, 'timeline harus required');
  assert.ok(Array.isArray(field.fields), 'timeline.fields harus array subfields');
  const subKeys = field.fields.map(f => f.key);
  assert.ok(subKeys.includes('date'),  'subfield date harus ada');
  assert.ok(subKeys.includes('title'), 'subfield title harus ada');
  assert.ok(subKeys.includes('story'), 'subfield story harus ada');
});

// ════════════════════════════════════════════════════════════════
// 6. activityChoices: text_array dengan tepat 4 item
// ════════════════════════════════════════════════════════════════
test('T06: activityChoices adalah text_array dengan count tepat 4', () => {
  const field = schema.fields.find(f => f.key === 'activityChoices');
  assert.ok(field, 'field activityChoices harus ada');
  assert.equal(field.type, 'text_array', 'activityChoices harus type text_array');
  assert.equal(field.count, 4, 'activityChoices count harus 4');
  assert.equal(field.required, true, 'activityChoices harus required');
});

// ════════════════════════════════════════════════════════════════
// 7. musicFile wajib diisi
// ════════════════════════════════════════════════════════════════
test('T07: musicFile wajib diisi (required)', () => {
  const field = schema.fields.find(f => f.key === 'musicFile');
  assert.ok(field, 'field musicFile harus ada');
  assert.equal(field.required, true, 'musicFile harus required');
  assert.equal(field.type, 'audio', 'musicFile harus type audio');
});

// ════════════════════════════════════════════════════════════════
// 8. whatsappNumber wajib diisi & harus valid
// ════════════════════════════════════════════════════════════════
test('T08: whatsappNumber wajib diisi dan buildWaUrl menghasilkan URL valid', () => {
  const field = schema.fields.find(f => f.key === 'whatsappNumber');
  assert.ok(field, 'field whatsappNumber harus ada');
  assert.equal(field.required, true, 'whatsappNumber harus required');

  // Nomor valid menghasilkan URL yang benar
  const url = buildWaUrl('08123456789', 'Haii! 💕');
  assert.ok(url.startsWith('https://wa.me/628'), 'URL harus dimulai dengan https://wa.me/628...');

  // Nomor terlalu pendek → '#'
  assert.equal(buildWaUrl('123', 'test'), '#', 'nomor pendek harus mengembalikan #');
});

// ════════════════════════════════════════════════════════════════
// 9. Schema tidak memiliki field toggle/opsional yang dilarang
// ════════════════════════════════════════════════════════════════
test('T09: schema tidak memiliki field toggle atau section opsional', () => {
  const forbidden = findForbiddenToggleFields(schema.fields);
  assert.deepEqual(forbidden, [],
    `Field terlarang ditemukan di schema: [${forbidden.join(', ')}]`);
});

// ════════════════════════════════════════════════════════════════
// 10. demo-data.json lolos validasi schema
// ════════════════════════════════════════════════════════════════
test('T10: demo-data.json lolos validasi schema', () => {
  const result = schemaValidator.validate(demoData, schema);
  const errMessages = result.errors.map(e => `${e.field}: ${e.message}`).join('\n');
  assert.equal(result.valid, true,
    `demo-data.json tidak lolos validasi:\n${errMessages}`);
});

// ════════════════════════════════════════════════════════════════
// 11. demo-data dan data pelanggan pakai schema yang sama
// ════════════════════════════════════════════════════════════════
test('T11: demo-data memiliki semua field required dari schema', () => {
  const requiredFields = schema.fields.filter(f => f.required);
  for (const field of requiredFields) {
    const val = demoData[field.key];
    const missing = val === undefined || val === null || val === '';
    assert.equal(missing, false,
      `Field required '${field.key}' tidak ada di demo-data.json`);
  }
});

// ════════════════════════════════════════════════════════════════
// 12. manifest.json valid & versi benar
// ════════════════════════════════════════════════════════════════
test('T12: manifest.json valid dengan versi dan struktur yang benar', () => {
  assert.equal(manifest.id, 'template-001', 'manifest id harus template-001');
  assert.equal(manifest.version, '1.4.0', 'manifest version harus 1.4.0');
  assert.equal(manifest.features.sections, 13, 'manifest harus 13 sections');
  assert.equal(manifest.features.photosTotal, 14, 'total foto harus 14');
  assert.equal(manifest.features.pinRequired, true, 'pinRequired harus true');
  assert.equal(manifest.features.countdownAlwaysShown, true, 'countdownAlwaysShown harus true');
  assert.equal(manifest.features.musicTrigger, 'after-pin', 'musicTrigger harus after-pin');
  assert.ok(Array.isArray(manifest.fixedSections), 'fixedSections harus array');
  assert.equal(manifest.fixedSections.length, 13, 'fixedSections harus berisi 13 nama section');
});

// ════════════════════════════════════════════════════════════════
// 13. demo-data tidak punya field di luar schema
// ════════════════════════════════════════════════════════════════
test('T13: demo-data tidak memiliki field yang tidak dikenali schema', () => {
  const validKeys = new Set(schema.fields.map(f => f.key));
  const extraKeys = Object.keys(demoData).filter(k => !validKeys.has(k));
  assert.deepEqual(extraKeys, [],
    `Field tidak dikenali di demo-data: [${extraKeys.join(', ')}]`);
});

// ════════════════════════════════════════════════════════════════
// 14. apps/editor/vite.config.js ada
// ════════════════════════════════════════════════════════════════
test('T14: apps/editor/vite.config.js ada', () => {
  const p = resolve(root, 'apps/editor/vite.config.js');
  assert.ok(existsSync(p), `apps/editor/vite.config.js tidak ditemukan di ${p}`);
});

// ════════════════════════════════════════════════════════════════
// 15. apps/studio/vite.config.js ada
// ════════════════════════════════════════════════════════════════
test('T15: apps/studio/vite.config.js ada', () => {
  const p = resolve(root, 'apps/studio/vite.config.js');
  assert.ok(existsSync(p), `apps/studio/vite.config.js tidak ditemukan di ${p}`);
});

// ════════════════════════════════════════════════════════════════
// 16. Timeline di demo-data lolos validasi repeater (3 item terisi)
// ════════════════════════════════════════════════════════════════
test('T16: timeline di demo-data memiliki tepat 3 momen yang terisi', () => {
  const result = validateTimelineRepeater(demoData.timeline, 3);
  assert.equal(result.valid, true,
    `Timeline repeater tidak valid: ${result.errors.join(', ')}`);

  const items = buildTimelineFromRepeater(demoData.timeline);
  assert.equal(items.length, 3, 'buildTimelineFromRepeater harus mengembalikan 3 item');
  for (const item of items) {
    assert.ok(item.title, `Setiap item timeline harus punya title (got: ${JSON.stringify(item)})`);
  }
});

// ════════════════════════════════════════════════════════════════
// Bonus: helper unit tests (normalizeWhatsApp, rotatePinMessage, dll)
// ════════════════════════════════════════════════════════════════
test('normalizeWhatsApp: 08xxx → 628xxx', () => {
  assert.equal(normalizeWhatsApp('08123456789'), '628123456789');
});

test('normalizeWhatsApp: strip non-digits dan tambah 62', () => {
  assert.equal(normalizeWhatsApp('+62 812-3456-789'), '628123456789');
});

test('normalizeWhatsApp: 628xxx tetap tidak berubah', () => {
  assert.equal(normalizeWhatsApp('628123456789'), '628123456789');
});

test('rotatePinMessage: rotasi melewati akhir array', () => {
  const msgs = ['X', 'Y'];
  assert.equal(rotatePinMessage(msgs, 2), 'X');
  assert.equal(rotatePinMessage(msgs, 3), 'Y');
});

test('rotatePinMessage: array kosong mengembalikan fallback', () => {
  assert.equal(rotatePinMessage([], 0), 'PIN salah.');
});

test('parseSafeDate: tanggal valid mengembalikan Date', () => {
  const d = parseSafeDate('2022-02-14');
  assert.ok(d instanceof Date);
  assert.ok(!isNaN(d.getTime()));
});

test('parseSafeDate: string invalid mengembalikan null', () => {
  assert.equal(parseSafeDate('bukan-tanggal'), null);
  assert.equal(parseSafeDate(''), null);
});

test('buildActivityChoices: filter string kosong', () => {
  assert.deepEqual(buildActivityChoices(['Nonton', '', '  ', 'Makan']), ['Nonton', 'Makan']);
});

test('buildActivityChoices: null tidak throw', () => {
  assert.deepEqual(buildActivityChoices(null), []);
});

test('sanitizeText: HTML di-escape', () => {
  const r = sanitizeText('<script>alert("xss")</script>');
  assert.ok(!r.includes('<script>'));
  assert.ok(r.includes('&lt;'));
  assert.ok(r.includes('&quot;'));
});

test('getMusicTrigger: selalu after-pin, tidak ada pilihan lain', () => {
  assert.equal(getMusicTrigger(), 'after-pin');
});

test('validatePhotoCount: 4 foto valid', () => {
  const photos = ['a.webp', 'b.webp', 'c.webp', 'd.webp'];
  assert.equal(validatePhotoCount(photos, 4), true);
});

test('validatePhotoCount: kurang dari 4 foto tidak valid', () => {
  assert.equal(validatePhotoCount(['a.webp', 'b.webp'], 4), false);
});

// ════════════════════════════════════════════════════════════════
// 17. Universe 3D Implementation Static Analysis
// ════════════════════════════════════════════════════════════════
test('T17: Universe Implementation Checks', () => {
  const htmlPath = resolve(root, 'templates/template-001/index.html');
  const htmlContent = readFileSync(htmlPath, 'utf8');

  // We check the presence of the required logic pieces instead of the old .slice(0, 6) text directly.
  assert.ok(htmlContent.includes('.slice(0, 6)'), 'Universe harus menggunakan tepat 6 foto (di enterUniverse)');
  assert.ok(htmlContent.includes('i < 6'), 'Loop foto universe harus iterasi tepat 6 kali');

  assert.ok(htmlContent.includes('Math.cos(angle) * orbitRadius') || htmlContent.includes('Math.cos(inst.angle) * inst.radius'), 'Posisi foto harus deterministik');
  
  assert.ok(htmlContent.includes('function cleanupUniverse()'), 'Fungsi cleanupUniverse harus ada');
  assert.ok(htmlContent.includes('cleanupUniverse(); // ensure fresh state'), 'cleanup mencegah duplikasi');
  assert.ok(htmlContent.includes('renderer.dispose()'), 'Renderer harus di-dispose');
  assert.ok(htmlContent.includes('removeEventListener'), 'Listener harus dibersihkan');

  assert.ok(htmlContent.includes('(prefers-reduced-motion: reduce)'), 'Mendeteksi reduced-motion');
  
  assert.ok(htmlContent.includes('universe-fallback'), 'Fallback 2D harus ada');
  assert.ok(htmlContent.includes('<img class='), 'Fallback 2D harus menampilkan foto');
});

// 18. New Photo Expansion Tests
test('T18: Universe Photo Expansion', () => {
  const htmlPath = resolve(root, 'templates/template-001/index.html');
  const htmlContent = readFileSync(htmlPath, 'utf8');
  
  assert.ok(htmlContent.includes('createUniversePhotoInstances(sourcePhotos, tier)'), 'Fungsi createUniversePhotoInstances ada');
  assert.ok(htmlContent.includes('PRNG'), 'Ada seeded random generator');
  assert.ok(htmlContent.includes("tier === 'low' ? 12 : tier === 'medium' ? 18 : 24"), 'Memiliki 12, 18, 24 tier');
  assert.ok(htmlContent.includes('sharedTextures'), 'Menggunakan shared texture');
  assert.ok(htmlContent.includes('Raycaster'), 'Menggunakan raycaster untuk interaksi fokus');
  assert.ok(htmlContent.includes('finaleActive = true'), 'Ada finale sequence (isUnique)');
  assert.ok(htmlContent.includes('fisher'), false, 'Tdk wajib keyword fisher, tapi ada shuffle array iteratif');
});
