import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';

// ── Pure function imports (no browser APIs required) ────────────────────────
const { sanitizeForStorage } = await import('../packages/core/store.js');
const { buildFinalConfig } = await import('../packages/template-runtime/config-injector.js');
const { schemaValidator } = await import('../packages/core/schema-validator.js');
const { createFinalWebsiteZip } = await import('../packages/template-runtime/site-generator.js');

const encoder = new TextEncoder();
function buf(text) { return encoder.encode(text).buffer; }

// ── Shared test schema ───────────────────────────────────────────────────────
const schema = {
  fields: [
    { key: 'senderName',   label: 'Pengirim',  type: 'text',        required: true },
    { key: 'receiverName', label: 'Penerima',  type: 'text',        required: true },
    { key: 'page1Photos',  label: 'Foto Hal 1', type: 'image_array', count: 2, required: true },
    { key: 'musicFile',    label: 'Musik',     type: 'audio',       required: false },
  ],
};

// ── Test 1: sanitizeForStorage strips blob URLs recursively ──────────────────
test('sanitizeForStorage: strip blob URL dari formData yang bersarang', () => {
  const formData = {
    senderName: 'Alya',
    page1Photos: ['blob:http://localhost/abc', 'blob:http://localhost/def'],
    musicFile: 'blob:http://localhost/music',
    __assets_page1Photos: [
      { assetId: 'id-1', blobUrl: 'blob:http://localhost/abc', fileName: 'photo-01.webp', size: 1000 },
      { assetId: 'id-2', blobUrl: 'blob:http://localhost/def', fileName: 'photo-02.webp', size: 2000 },
    ],
    __asset_musicFile: { assetId: 'id-3', blobUrl: 'blob:http://localhost/music', fileName: 'music.mp3', size: 5000 },
    pin: '1234',
  };

  const sanitized = sanitizeForStorage(formData);

  // Blob URLs replaced with empty string
  assert.deepEqual(sanitized.page1Photos, ['', '']);
  assert.equal(sanitized.musicFile, '');

  // Nested blob URLs also stripped
  assert.equal(sanitized.__assets_page1Photos[0].blobUrl, '');
  assert.equal(sanitized.__assets_page1Photos[1].blobUrl, '');
  assert.equal(sanitized.__asset_musicFile.blobUrl, '');

  // Non-blob fields untouched
  assert.equal(sanitized.senderName, 'Alya');
  assert.equal(sanitized.pin, '1234');

  // Asset IDs and metadata preserved (they are stable references)
  assert.equal(sanitized.__assets_page1Photos[0].assetId, 'id-1');
  assert.equal(sanitized.__assets_page1Photos[0].fileName, 'photo-01.webp');
  assert.equal(sanitized.__assets_page1Photos[0].size, 1000);
});

// ── Test 2: sanitizeForStorage keeps non-blob strings intact ─────────────────
test('sanitizeForStorage: string biasa dan path relatif tidak diubah', () => {
  const input = {
    text: 'halo',
    path: 'assets/images/photo.webp',
    dataUrl: 'data:text/plain;base64,SGVsbG8=',  // data: non-blob
    num: 42,
    flag: true,
    nullVal: null,
  };
  const out = sanitizeForStorage(input);
  assert.equal(out.text, 'halo');
  assert.equal(out.path, 'assets/images/photo.webp');
  assert.equal(out.dataUrl, 'data:text/plain;base64,SGVsbG8=');
  assert.equal(out.num, 42);
  assert.equal(out.flag, true);
  assert.equal(out.nullVal, null);
});

// ── Test 3: buildFinalConfig omits __ keys ────────────────────────────────────
test('buildFinalConfig: key __assets_* dan __asset_* tidak masuk config final', () => {
  const formData = {
    senderName: 'Alya',
    page1Photos: ['blob:x', 'blob:y'],
    musicFile: 'blob:z',
    __assets_page1Photos: [
      { assetId: 'id-1', blobUrl: 'blob:x', fileName: 'p1.webp', size: 1000 },
    ],
    __asset_musicFile: { assetId: 'id-3', blobUrl: 'blob:z', fileName: 'm.mp3', size: 5000 },
    __internalFlag: true,
  };

  const assetMapping = {
    page1Photos: ['assets/images/p1.webp', 'assets/images/p2.webp'],
    musicFile: 'assets/audio/m.mp3',
  };

  const config = buildFinalConfig(formData, assetMapping);

  // Public keys present
  assert.equal(config.senderName, 'Alya');
  assert.deepEqual(config.page1Photos, ['assets/images/p1.webp', 'assets/images/p2.webp']);
  assert.equal(config.musicFile, 'assets/audio/m.mp3');

  // Internal keys absent
  assert.equal('__assets_page1Photos' in config, false, '__assets_page1Photos tidak boleh ada');
  assert.equal('__asset_musicFile' in config, false, '__asset_musicFile tidak boleh ada');
  assert.equal('__internalFlag' in config, false, '__internalFlag tidak boleh ada');
});

// ── Test 4: validateAssets passes when binaries are sufficient ───────────────
test('validateAssets: lulus ketika jumlah asset biner mencukupi', () => {
  const assets = [
    { fieldKey: 'page1Photos', index: 0, type: 'image', data: buf('img1') },
    { fieldKey: 'page1Photos', index: 1, type: 'image', data: buf('img2') },
  ];
  const result = schemaValidator.validateAssets({}, schema, assets);
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

// ── Test 5: validateAssets fails when binaries are insufficient ──────────────
test('validateAssets: gagal ketika asset biner kurang dari jumlah required', () => {
  const assets = [
    { fieldKey: 'page1Photos', index: 0, type: 'image', data: buf('img1') },
    // index 1 missing
  ];
  const result = schemaValidator.validateAssets({}, schema, assets);
  assert.equal(result.valid, false);
  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0].field, 'page1Photos');
  assert.match(result.errors[0].message, /index yang hilang|dibutuhkan 2 foto/);
});

// ── Test 6: validateAssets uses binary count, not blob URL string count ───────
test('validateAssets: menghitung file biner aktual, bukan string Blob URL di formData', () => {
  // formData has 2 non-empty blob URL strings (stale after restart)
  const formData = {
    page1Photos: ['blob:http://localhost/old1', 'blob:http://localhost/old2'],
  };
  // But IndexedDB returned NO assets (cleared or init failed)
  const assets = [];

  const result = schemaValidator.validateAssets(formData, schema, assets);
  assert.equal(result.valid, false, 'Harus gagal meski blob URL string ada');
  assert.equal(result.errors[0].field, 'page1Photos');
});

// ── Test 7: validateAssets assets with wrong fieldKey don't count ─────────────
test('validateAssets: asset dengan fieldKey salah tidak dihitung untuk field yang benar', () => {
  const assets = [
    // fieldKey salah — tidak ada di 'page1Photos'
    { fieldKey: 'page2Photos', index: 0, type: 'image', data: buf('img1') },
    { fieldKey: 'page2Photos', index: 1, type: 'image', data: buf('img2') },
  ];
  const result = schemaValidator.validateAssets({}, schema, assets);
  assert.equal(result.valid, false);
  assert.equal(result.errors[0].field, 'page1Photos');
});

// ── Test 8: HTML final tidak mengandung key __ ────────────────────────────────
test('HTML final tidak mengandung __assets_ atau __asset_ setelah createFinalWebsiteZip', async () => {
  const templateHtml = '<!doctype html><html><head><title>T</title></head><body></body></html>';

  const result = await createFinalWebsiteZip({
    templateHtml,
    templateId: 'template-001',
    template: { version: '1.0.0' },
    projectId: 'test-project',
    formData: {
      senderName: 'Alya',
      page1Photos: ['blob:a', 'blob:b'],
      __assets_page1Photos: [
        { assetId: 'id-1', blobUrl: 'blob:a', fileName: 'p1.webp', size: 100 },
        { assetId: 'id-2', blobUrl: 'blob:b', fileName: 'p2.webp', size: 200 },
      ],
      __asset_musicFile: { assetId: 'id-3', blobUrl: 'blob:m', fileName: 'm.mp3', size: 500 },
    },
    assets: [
      { fieldKey: 'page1Photos', index: 0, fileName: 'p1.webp', data: buf('i1'), mimeType: 'image/webp', type: 'image' },
      { fieldKey: 'page1Photos', index: 1, fileName: 'p2.webp', data: buf('i2'), mimeType: 'image/webp', type: 'image' },
    ],
    templateFiles: [],
  });

  const zip = await JSZip.loadAsync(await result.zipBlob.arrayBuffer());
  const html = await zip.file('index.html').async('string');

  assert.equal(html.includes('__assets_'), false, 'HTML tidak boleh mengandung __assets_');
  assert.equal(html.includes('__asset_'), false, 'HTML tidak boleh mengandung __asset_');
  assert.equal(html.includes('assetId'), false, 'HTML tidak boleh mengandung assetId');

  // Tapi path relatif harus ada
  assert.match(html, /assets\/images\/p1\.webp/);
});

// ── Test 9: validateAssets dengan assets yang ada datanya vs null/undefined ───
test('validateAssets: asset tanpa data (null) tidak dihitung', () => {
  const assets = [
    { fieldKey: 'page1Photos', index: 0, type: 'image', data: buf('img1') },
    { fieldKey: 'page1Photos', index: 1, type: 'image', data: null },  // no binary data
  ];
  const result = schemaValidator.validateAssets({}, schema, assets);
  assert.equal(result.valid, false, 'Asset dengan data null tidak boleh dihitung');
});

// ── Test 10: Required audio field with no asset fails ────────────────────────
test('validateAssets: required audio field tanpa asset binary gagal', () => {
  const schemaWithRequiredAudio = {
    fields: [
      { key: 'musicFile', label: 'Musik', type: 'audio', required: true },
    ],
  };
  const result = schemaValidator.validateAssets({}, schemaWithRequiredAudio, []);
  assert.equal(result.valid, false);
  assert.equal(result.errors[0].field, 'musicFile');
  assert.match(result.errors[0].message, /tidak tersedia/);
});
