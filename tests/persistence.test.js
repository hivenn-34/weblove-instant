import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';

// ── localStorage mock (Node.js tidak punya window/localStorage) ─────────────
const _ls = Object.create(null);
globalThis.localStorage = {
  getItem:    (k)    => Object.prototype.hasOwnProperty.call(_ls, k) ? _ls[k] : null,
  setItem:    (k, v) => { _ls[k] = String(v); },
  removeItem: (k)    => { delete _ls[k]; },
  clear:      ()     => { for (const k of Object.keys(_ls)) delete _ls[k]; },
};

// ── Import modul (setelah mock tersedia) ─────────────────────────────────────
const { sanitizeForStorage, createStore } = await import('../packages/core/store.js');
const { schemaValidator }                 = await import('../packages/core/schema-validator.js');
const { readPackage, compareTemplateVersions } = await import('../packages/package-format/index.js');

// ── Helpers ──────────────────────────────────────────────────────────────────
function makeBuf(size = 128) { return new Uint8Array(size).fill(1).buffer; }

/** Build a minimal .weblove ZIP (ArrayBuffer) with overrideable project fields. */
async function buildPackageBuffer(projectOverrides = {}, extraFiles = {}) {
  const zip    = new JSZip();
  const project = {
    packageVersion: '1.0.0',
    templateId:     'template-001',
    contentData:    {},
    mediaReferences: { images: [], audio: [] },
    ...projectOverrides,
  };
  zip.file('project.json', JSON.stringify(project));
  for (const [path, data] of Object.entries(extraFiles)) zip.file(path, data);
  return zip.generateAsync({ type: 'arraybuffer' });
}

// ════════════════════════════════════════════════════════════════════════════
// Blok 1 — Isolasi Store (Draft Editor)
// ════════════════════════════════════════════════════════════════════════════

// Test 1: createStore menggunakan key berbeda per orderId+templateId
test('isolasi store: key berbeda per orderId+templateId', () => {
  const key1 = 'loveku-editor-WL-001-template-001';
  const key2 = 'loveku-editor-WL-001-template-002';
  const store1 = createStore(key1);
  const store2 = createStore(key2);
  store1.set('name', 'Alya');
  store1.save();
  // store2 tidak membaca data store1
  assert.equal(store2.get('name'), undefined);
});

// Test 2: createStore key berisi orderId saja ketika templateId kosong
test('isolasi store: fallback key tanpa templateId', () => {
  const key = 'loveku-editor-WL-FALLBACK';
  const store = createStore(key);
  store.set('x', 42);
  store.save();
  const reloaded = createStore(key);
  assert.equal(reloaded.get('x'), 42);
});

// Test 3: store berbeda tidak berbagi data — tulis di store A, baca di store B kosong
test('isolasi store: dua store key berbeda tidak berbagi state', () => {
  const storeA = createStore('loveku-editor-ORDER-A-tpl-001');
  const storeB = createStore('loveku-editor-ORDER-B-tpl-001');
  storeA.set('senderName', 'Budi');
  storeA.save();
  assert.equal(storeB.get('senderName'), undefined);
});

// Test 4: reload ke store yang sama (key sama) memulihkan data draft
test('isolasi store: reload store dengan key sama memulihkan draft', () => {
  const key = 'loveku-editor-WL-RESTORE-tpl-001';
  const store = createStore(key);
  store.set('currentStep', 3);
  store.save();
  const reloaded = createStore(key);
  assert.equal(reloaded.get('currentStep'), 3);
});

// ════════════════════════════════════════════════════════════════════════════
// Blok 2 — Sanitasi Blob (Persistence Bebas Blob)
// ════════════════════════════════════════════════════════════════════════════

// Test 5: sanitizeForStorage tidak memutasi objek asli
test('sanitizeForStorage: tidak memutasi objek asli', () => {
  const original = {
    name: 'Alya',
    photo: 'blob:http://localhost/abc123',
    nested: { music: 'blob:http://localhost/music' },
  };
  const before = JSON.stringify(original);
  sanitizeForStorage(original);
  assert.equal(JSON.stringify(original), before, 'Objek asli berubah setelah sanitize');
});

// Test 6: sanitizeForStorage menghapus blob: URL secara rekursif
test('sanitizeForStorage: hapus blob URL secara rekursif', () => {
  const input = {
    senderName: 'Citra',
    photos: ['blob:http://localhost/1', 'blob:http://localhost/2'],
    music:  'blob:http://localhost/music',
    nested: { cover: 'blob:http://localhost/cover' },
    date:   '2026-02-14',
  };
  const result = sanitizeForStorage(input);
  assert.equal(result.senderName, 'Citra');
  assert.equal(result.date, '2026-02-14');
  assert.deepEqual(result.photos, ['', '']);
  assert.equal(result.music, '');
  assert.equal(result.nested.cover, '');
});

// Test 7: store.save() tidak menyimpan blob URL ke localStorage
test('store.save: blob URL tidak tersimpan di localStorage', () => {
  const key = 'loveku-editor-BLOB-TEST-tpl-001';
  const store = createStore(key);
  store.set('photo', 'blob:http://localhost/photo123');
  store.save();
  const raw = localStorage.getItem(key);
  assert.ok(raw !== null, 'localStorage harus terisi');
  assert.ok(!raw.includes('blob:'), `blob URL bocor ke localStorage: ${raw}`);
});

// ════════════════════════════════════════════════════════════════════════════
// Blok 3 — Validasi Index Asset (validateAssets)
// ════════════════════════════════════════════════════════════════════════════

const imageSchema = {
  fields: [{ key: 'photos', label: 'Foto', type: 'image_array', count: 2, required: true }],
};
const audioSchema = {
  fields: [{ key: 'music', label: 'Musik', type: 'audio', required: true }],
};

// Test 8: index >= count ditolak (dianggap hilang)
test('validateAssets: index >= count ditolak sebagai missing', () => {
  const assets = [
    { fieldKey: 'photos', type: 'image', index: 2, data: makeBuf(), mimeType: 'image/webp' },
    { fieldKey: 'photos', type: 'image', index: 3, data: makeBuf(), mimeType: 'image/webp' },
  ];
  const { valid, errors } = schemaValidator.validateAssets({}, imageSchema, assets);
  assert.equal(valid, false);
  assert.ok(errors.some(e => e.field === 'photos' && e.message.includes('hilang')));
});

// Test 9: index negatif ditolak (dianggap hilang)
test('validateAssets: index negatif ditolak sebagai missing', () => {
  const assets = [
    { fieldKey: 'photos', type: 'image', index: -1, data: makeBuf(), mimeType: 'image/webp' },
    { fieldKey: 'photos', type: 'image', index: -2, data: makeBuf(), mimeType: 'image/webp' },
  ];
  const { valid, errors } = schemaValidator.validateAssets({}, imageSchema, assets);
  assert.equal(valid, false);
  assert.ok(errors.some(e => e.field === 'photos'));
});

// Test 10: index duplikat → error duplikasi
test('validateAssets: duplicate index menghasilkan error', () => {
  const assets = [
    { fieldKey: 'photos', type: 'image', index: 0, data: makeBuf(), mimeType: 'image/webp' },
    { fieldKey: 'photos', type: 'image', index: 0, data: makeBuf(), mimeType: 'image/webp' },
    { fieldKey: 'photos', type: 'image', index: 1, data: makeBuf(), mimeType: 'image/webp' },
  ];
  const { valid, errors } = schemaValidator.validateAssets({}, imageSchema, assets);
  assert.equal(valid, false);
  assert.ok(errors.some(e => e.field === 'photos' && e.message.includes('index 0')));
});

// Test 11: buffer berukuran nol dianggap hilang
test('validateAssets: zero-size binary dianggap missing', () => {
  const assets = [
    { fieldKey: 'photos', type: 'image', index: 0, data: new ArrayBuffer(0), mimeType: 'image/webp' },
    { fieldKey: 'photos', type: 'image', index: 1, data: makeBuf(), mimeType: 'image/webp' },
  ];
  const { valid, errors } = schemaValidator.validateAssets({}, imageSchema, assets);
  assert.equal(valid, false);
  assert.ok(errors.some(e => e.field === 'photos' && e.message.includes('hilang')));
});

// Test 12: MIME bukan image/ untuk field image_array → dianggap tidak ada
test('validateAssets: MIME bukan image/ untuk field foto ditolak', () => {
  const assets = [
    { fieldKey: 'photos', type: 'image', index: 0, data: makeBuf(), mimeType: 'application/octet-stream' },
    { fieldKey: 'photos', type: 'image', index: 1, data: makeBuf(), mimeType: 'image/webp' },
  ];
  const { valid, errors } = schemaValidator.validateAssets({}, imageSchema, assets);
  assert.equal(valid, false);
  assert.ok(errors.some(e => e.field === 'photos' && e.message.includes('hilang')));
});

// Test 13: MIME bukan audio/ untuk field audio → ditolak
test('validateAssets: MIME bukan audio/ untuk field musik ditolak', () => {
  const assets = [
    { fieldKey: 'music', type: 'audio', index: 0, data: makeBuf(), mimeType: 'video/mp4' },
  ];
  const { valid, errors } = schemaValidator.validateAssets({}, audioSchema, assets);
  assert.equal(valid, false);
  assert.ok(errors.some(e => e.field === 'music'));
});

// ════════════════════════════════════════════════════════════════════════════
// Blok 4 — Validasi Package Format
// ════════════════════════════════════════════════════════════════════════════

// Test 14: readPackage menolak package tanpa packageVersion
test('readPackage: tanpa packageVersion → valid: false', async () => {
  const buf = await buildPackageBuffer({ packageVersion: undefined });
  const result = await readPackage(buf);
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some(e => /packageVersion/i.test(e)),
    `Expected packageVersion error, got: ${JSON.stringify(result.errors)}`
  );
});

// Test 15: readPackage menolak major version yang tidak kompatibel
test('readPackage: major version tidak kompatibel → valid: false', async () => {
  const buf = await buildPackageBuffer({ packageVersion: '99.0.0' });
  const result = await readPackage(buf);
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some(e => /versi package/i.test(e) || /tidak kompatibel/i.test(e)),
    `Expected version incompatibility error, got: ${JSON.stringify(result.errors)}`
  );
});

// ── Bonus: compareTemplateVersions (pure function, 3 kasus) ─────────────────
test('compareTemplateVersions: sama → compatible; major berbeda → not compatible; minor berbeda → warning', () => {
  // Versi identik
  const same = compareTemplateVersions('1.2.0', '1.2.0');
  assert.equal(same.compatible, true);
  assert.ok(!same.error && !same.warning);

  // Major berbeda
  const major = compareTemplateVersions('2.0.0', '1.0.0');
  assert.equal(major.compatible, false);
  assert.ok(major.error);

  // Minor berbeda (major sama)
  const minor = compareTemplateVersions('1.1.0', '1.0.0');
  assert.equal(minor.compatible, true);
  assert.ok(minor.warning);
});
