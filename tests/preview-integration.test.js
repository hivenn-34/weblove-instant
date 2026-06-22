/**
 * Preview integration tests — Template #1 × LoveKu Editor
 *
 * Tests P01–P18 verify:
 * - Demo data merging and override logic
 * - Export isolation (demo data never enters .loveku)
 * - formData immutability
 * - Internal key filtering (__assets_*, __asset_*)
 * - Timeline repeater integrity
 * - Blob URL handling in preview vs. final output
 * - Debounce behavior
 * - Build/config file existence
 * - Helpers sourced from production modules (not duplicated copies)
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

// ── Static JSON fixtures ─────────────────────────────────────────────────────
const demoData = JSON.parse(
  readFileSync(resolve(root, 'templates/template-001/demo-data.json'), 'utf8')
);
const schema = JSON.parse(
  readFileSync(resolve(root, 'templates/template-001/schema.json'), 'utf8')
);

// ── Production module imports ────────────────────────────────────────────────
const {
  buildPreviewConfig,
  buildFinalConfig,
  isEmptyPreviewValue,
  injectConfig,
} = await import('../packages/template-runtime/config-injector.js');

const { createPreviewDebounce } = await import('../apps/editor/preview-helpers.js');

// ════════════════════════════════════════════════════════════════════════════
// P01: demo data digunakan saat preview awal (formData kosong)
// ════════════════════════════════════════════════════════════════════════════
test('P01: buildPreviewConfig menggunakan demo data ketika formData kosong', () => {
  const config = buildPreviewConfig({}, demoData);
  assert.equal(config.senderName,   demoData.senderName,   'senderName harus dari demo');
  assert.equal(config.receiverName, demoData.receiverName, 'receiverName harus dari demo');
  assert.equal(config.mainTitle,    demoData.mainTitle,    'mainTitle harus dari demo');
  assert.ok(Array.isArray(config.page1Photos) && config.page1Photos.length > 0,
    'page1Photos harus dari demo');
  assert.ok(Array.isArray(config.timeline) && config.timeline.length === 3,
    'timeline harus dari demo (3 item)');
});

// ════════════════════════════════════════════════════════════════════════════
// P02: formData pelanggan menimpa demo
// ════════════════════════════════════════════════════════════════════════════
test('P02: formData pelanggan menimpa demo data', () => {
  const customerData = { senderName: 'Budi', receiverName: 'Siti' };
  const config = buildPreviewConfig(customerData, demoData);
  assert.equal(config.senderName,   'Budi', 'senderName harus dari pelanggan');
  assert.equal(config.receiverName, 'Siti', 'receiverName harus dari pelanggan');
  // Field yang kosong tetap dari demo
  assert.equal(config.pin, demoData.pin, 'pin tetap dari demo karena tidak diisi pelanggan');
});

// ════════════════════════════════════════════════════════════════════════════
// P03: demo fallback tidak masuk export
// ════════════════════════════════════════════════════════════════════════════
test('P03: buildFinalConfig tidak menyertakan demo data', () => {
  const emptyFormData = { senderName: '', receiverName: '', pin: '' };
  const config = buildFinalConfig(emptyFormData);
  assert.equal(config.senderName, '', 'export harus menyimpan string kosong, bukan demo');
  assert.notEqual(config.senderName, demoData.senderName,
    'nama demo tidak boleh masuk export pelanggan');
});

// ════════════════════════════════════════════════════════════════════════════
// P04: config preview tidak mengubah formData
// ════════════════════════════════════════════════════════════════════════════
test('P04: buildPreviewConfig tidak memutasi formData asli', () => {
  const original = { senderName: '', page1Photos: [] };
  const before = JSON.stringify(original);
  buildPreviewConfig(original, demoData);
  assert.equal(JSON.stringify(original), before, 'formData tidak boleh berubah');
});

// ════════════════════════════════════════════════════════════════════════════
// P05: key internal tidak masuk config preview
// ════════════════════════════════════════════════════════════════════════════
test('P05: buildPreviewConfig tidak menyertakan key internal (__)', () => {
  const formDataWithInternal = {
    senderName: 'Andi',
    __assets_page1Photos: [{ assetId: 'abc', blobUrl: 'blob:xxx' }],
    __asset_musicFile: { assetId: 'def', blobUrl: 'blob:yyy' },
    __internal_flag: true,
  };
  const config = buildPreviewConfig(formDataWithInternal, demoData);
  const internalKeys = Object.keys(config).filter(k => k.startsWith('__'));
  assert.deepEqual(internalKeys, [],
    `Key internal tidak boleh masuk config: [${internalKeys.join(', ')}]`);
});

// ════════════════════════════════════════════════════════════════════════════
// P06: timeline repeater tetap 3 item dan urut
// ════════════════════════════════════════════════════════════════════════════
test('P06: config preview mempertahankan urutan timeline repeater', () => {
  const config = buildPreviewConfig({}, demoData);
  assert.ok(Array.isArray(config.timeline), 'timeline harus array');
  assert.equal(config.timeline.length, 3, 'timeline harus tepat 3 item');
  assert.equal(config.timeline[0].title, demoData.timeline[0].title, 'item ke-1 urut');
  assert.equal(config.timeline[1].title, demoData.timeline[1].title, 'item ke-2 urut');
  assert.equal(config.timeline[2].title, demoData.timeline[2].title, 'item ke-3 urut');
});

// ════════════════════════════════════════════════════════════════════════════
// P07: foto preview menggunakan Blob URL dari formData pelanggan
// ════════════════════════════════════════════════════════════════════════════
test('P07: config preview menggunakan Blob URL dari formData untuk foto', () => {
  const blobUrls = [
    'blob:http://localhost/a',
    'blob:http://localhost/b',
    'blob:http://localhost/c',
    'blob:http://localhost/d',
  ];
  const config = buildPreviewConfig({ page1Photos: blobUrls }, demoData);
  assert.deepEqual(config.page1Photos, blobUrls,
    'page1Photos harus menggunakan Blob URL dari formData, bukan demo');
});

// ════════════════════════════════════════════════════════════════════════════
// P08: output final tidak menggunakan Blob URL
// ════════════════════════════════════════════════════════════════════════════
test('P08: buildFinalConfig mengganti Blob URL dengan string kosong', () => {
  const formDataWithBlobs = {
    senderName: 'Andi',
    page1Photos: ['blob:http://localhost/img1', 'blob:http://localhost/img2', '', ''],
    musicFile: 'blob:http://localhost/music.mp3',
  };
  const config = buildFinalConfig(formDataWithBlobs);
  for (const photo of (config.page1Photos || [])) {
    assert.ok(!String(photo || '').startsWith('blob:'),
      `Foto di export tidak boleh Blob URL: ${photo}`);
  }
  assert.ok(!String(config.musicFile || '').startsWith('blob:'),
    'musicFile di export tidak boleh Blob URL');
});

// ════════════════════════════════════════════════════════════════════════════
// P09: debounce membatalkan update lama
// ════════════════════════════════════════════════════════════════════════════
test('P09: debounce membatalkan update lama ketika update baru dijadwalkan', async () => {
  let callCount = 0;
  const deb = createPreviewDebounce(40);
  deb.schedule(() => callCount++);
  deb.schedule(() => callCount++);
  deb.schedule(() => callCount++);
  await new Promise(r => setTimeout(r, 100));
  assert.equal(callCount, 1, 'Hanya 1 eksekusi setelah 3 schedule berturut-turut');
});

// ════════════════════════════════════════════════════════════════════════════
// P10: formData dengan string whitespace tetap menggunakan demo fallback
// ════════════════════════════════════════════════════════════════════════════
test('P10: formData dengan whitespace-only tetap fallback ke demo', () => {
  const config = buildPreviewConfig({ senderName: '   ', receiverName: '\t' }, demoData);
  assert.equal(config.senderName, demoData.senderName,
    'whitespace dianggap kosong → fallback ke demo');
  assert.equal(config.receiverName, demoData.receiverName,
    'tab dianggap kosong → fallback ke demo');
});

// ════════════════════════════════════════════════════════════════════════════
// P11: timeline pelanggan menimpa demo timeline
// ════════════════════════════════════════════════════════════════════════════
test('P11: timeline pelanggan menimpa demo timeline', () => {
  const customerTimeline = [
    { date: '2023-01', title: 'Pertama Ketemu Custom', story: 'Custom story 1' },
    { date: '2023-02', title: 'Jadian Custom',         story: 'Custom story 2' },
    { date: '2023-03', title: 'Anniversary Custom',    story: 'Custom story 3' },
  ];
  const config = buildPreviewConfig({ timeline: customerTimeline }, demoData);
  assert.deepEqual(config.timeline, customerTimeline,
    'timeline pelanggan harus menimpa demo sepenuhnya');
});

// ════════════════════════════════════════════════════════════════════════════
// P12: activityChoices dari pelanggan menimpa demo
// ════════════════════════════════════════════════════════════════════════════
test('P12: activityChoices pelanggan menimpa demo', () => {
  const custom = ['Masak bareng 🍳', 'Ke pantai 🏖', 'Nonton konser 🎵', 'Piknik 🧺'];
  const config = buildPreviewConfig({ activityChoices: custom }, demoData);
  assert.deepEqual(config.activityChoices, custom,
    'activityChoices pelanggan harus menimpa demo');
});

// ════════════════════════════════════════════════════════════════════════════
// P13: baseUrl menyelesaikan relative path di demo data
// ════════════════════════════════════════════════════════════════════════════
test('P13: buildPreviewConfig menyelesaikan relative path dengan baseUrl', () => {
  const demoWithRelative = {
    page1Photos: [
      'assets/fallbacks/placeholder-1.svg',
      'assets/fallbacks/placeholder-2.svg',
    ],
    receiverName: 'Test',
  };
  const config = buildPreviewConfig(
    {},
    demoWithRelative,
    { baseUrl: 'http://localhost:3000/templates/template-001' }
  );
  assert.ok(config.page1Photos[0].startsWith('http://localhost:3000'),
    'Relative path harus diselesaikan ke absolute URL');
  assert.ok(config.page1Photos[0].includes('placeholder-1.svg'),
    'Nama file harus tetap ada setelah resolve');
  // Blob URL tidak boleh terpengaruh
  const demoWithBlob = { page1Photos: ['blob:http://localhost/img'] };
  const config2 = buildPreviewConfig({}, demoWithBlob, { baseUrl: 'http://localhost:3000/t' });
  assert.ok(config2.page1Photos[0].startsWith('blob:'), 'Blob URL tidak boleh diubah');
});

// ════════════════════════════════════════════════════════════════════════════
// P14: isEmptyPreviewValue — semua tipe data
// ════════════════════════════════════════════════════════════════════════════
test('P14: isEmptyPreviewValue mengenali semua nilai kosong dengan benar', () => {
  // Kosong
  assert.equal(isEmptyPreviewValue(''), true, 'string kosong → empty');
  assert.equal(isEmptyPreviewValue('   '), true, 'whitespace → empty');
  assert.equal(isEmptyPreviewValue(null), true, 'null → empty');
  assert.equal(isEmptyPreviewValue(undefined), true, 'undefined → empty');
  assert.equal(isEmptyPreviewValue([]), true, 'array kosong → empty');
  assert.equal(isEmptyPreviewValue(['', '', '']), true, 'array string kosong → empty');
  assert.equal(isEmptyPreviewValue([{}, {}]), true, 'array object kosong → empty');
  assert.equal(
    isEmptyPreviewValue([{ date: '', title: '', story: '' }]),
    true, 'repeater item semua kosong → empty'
  );
  // Tidak kosong
  assert.equal(isEmptyPreviewValue('Andi'), false, 'string berisi → tidak empty');
  assert.equal(isEmptyPreviewValue(['blob:xxx']), false, 'array dengan blob → tidak empty');
  assert.equal(
    isEmptyPreviewValue([{ date: '', title: 'Pertama Ketemu', story: '' }]),
    false, 'repeater item dengan title terisi → tidak empty'
  );
});

// ════════════════════════════════════════════════════════════════════════════
// P15: helper diimpor dari module produksi (bukan salinan)
// ════════════════════════════════════════════════════════════════════════════
test('P15: buildPreviewConfig dan isEmptyPreviewValue berasal dari config-injector.js produksi', async () => {
  const mod = await import('../packages/template-runtime/config-injector.js');
  assert.equal(typeof mod.buildPreviewConfig, 'function',
    'buildPreviewConfig harus diekspor dari config-injector.js');
  assert.equal(typeof mod.buildFinalConfig, 'function',
    'buildFinalConfig harus diekspor dari config-injector.js');
  assert.equal(typeof mod.isEmptyPreviewValue, 'function',
    'isEmptyPreviewValue harus diekspor dari config-injector.js');
  // Verifikasi bahwa ini FUNGSI YANG SAMA yang diimpor di awal (tidak ada duplikasi)
  assert.strictEqual(mod.buildPreviewConfig, buildPreviewConfig,
    'buildPreviewConfig yang diimpor harus referensi yang sama');
});

// ════════════════════════════════════════════════════════════════════════════
// P16: demo-data hanya memiliki field yang dikenali schema
// ════════════════════════════════════════════════════════════════════════════
test('P16: demo-data.json tidak memiliki field di luar schema (konsistensi runtime)', () => {
  const validKeys = new Set(schema.fields.map(f => f.key));
  const extraKeys = Object.keys(demoData).filter(k => !validKeys.has(k));
  assert.deepEqual(extraKeys, [],
    `Field di demo-data tidak dikenali schema: [${extraKeys.join(', ')}]`);
});

// ════════════════════════════════════════════════════════════════════════════
// P17: apps/editor/vite.config.js ada
// ════════════════════════════════════════════════════════════════════════════
test('P17: apps/editor/vite.config.js ada', () => {
  assert.ok(
    existsSync(resolve(root, 'apps/editor/vite.config.js')),
    'apps/editor/vite.config.js tidak ditemukan'
  );
});

// ════════════════════════════════════════════════════════════════════════════
// P18: apps/studio/vite.config.js ada
// ════════════════════════════════════════════════════════════════════════════
test('P18: apps/studio/vite.config.js ada', () => {
  assert.ok(
    existsSync(resolve(root, 'apps/studio/vite.config.js')),
    'apps/studio/vite.config.js tidak ditemukan'
  );
});

test('P19: kontrak scrollbar hanya diinjeksi untuk inline preview', () => {
  const html = '<!doctype html><html><head><title>Test</title></head><body></body></html>';
  const inline = injectConfig(html, {}, {
    preview: { mode: true, section: 'intro', kind: 'inline' },
  });
  const fullscreen = injectConfig(html, {}, {
    preview: { mode: true, section: 'intro', kind: 'fullscreen' },
  });
  const finalOutput = injectConfig(html, {});

  assert.match(inline, /loveku-inline-preview-contract/);
  assert.doesNotMatch(fullscreen, /loveku-inline-preview-contract/);
  assert.doesNotMatch(finalOutput, /loveku-inline-preview-contract/);
});
