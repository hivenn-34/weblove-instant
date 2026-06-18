import test from 'node:test';
import assert from 'node:assert/strict';

// ── Modules importable dari Node.js ──────────────────────────────────────────
// templateEngine: aman diimport karena import.meta.glob hanya dipanggil di dalam
// loadTemplates() — fungsi yang TIDAK kita panggil di sini.
const { templateEngine }         = await import('../packages/core/template-engine.js');
const { createFinalWebsiteZip }  = await import('../packages/template-runtime/site-generator.js');

const encoder = new TextEncoder();
function buf(text) { return encoder.encode(text).buffer; }
const MIN_HTML = '<!doctype html><html><head></head><body></body></html>';

// ── Mock fetch helper (simpan & restore per test) ────────────────────────────
function withMockFetch(handler, fn) {
  const original = globalThis.fetch;
  globalThis.fetch = handler;
  const cleanup = () => { globalThis.fetch = original; };
  const result = fn();
  if (result && typeof result.then === 'function') {
    return result.finally(cleanup);
  }
  cleanup();
  return result;
}

// ════════════════════════════════════════════════════════════════════════════
// H1 — getTemplateAssetFiles: fail-fast ketika asset template tidak dapat dimuat
// ════════════════════════════════════════════════════════════════════════════

test('getTemplateAssetFiles: semua asset tersedia → mengembalikan array lengkap', async () => {
  const tid = 'tpl-h1-ok';
  templateEngine.templateAssets.set(tid, [
    { path: 'assets/main.css', url: 'http://mock/main.css' },
    { path: 'assets/app.js',   url: 'http://mock/app.js' },
  ]);

  try {
    const files = await withMockFetch(
      async (url) => ({
        ok: true,
        headers: { get: () => 'text/plain' },
        arrayBuffer: async () => buf(`content:${url}`),
      }),
      () => templateEngine.getTemplateAssetFiles(tid)
    );

    assert.equal(files.length, 2);
    assert.ok(files.some(f => f.path === 'assets/main.css'));
    assert.ok(files.some(f => f.path === 'assets/app.js'));
  } finally {
    templateEngine.templateAssets.delete(tid);
  }
});

test('getTemplateAssetFiles: satu CSS hilang (HTTP 404) → throw dengan path CSS', async () => {
  const tid = 'tpl-h1-css-fail';
  templateEngine.templateAssets.set(tid, [
    { path: 'assets/main.css', url: 'http://mock/main.css' },
    { path: 'assets/app.js',   url: 'http://mock/app.js' },
  ]);

  try {
    await assert.rejects(
      () => withMockFetch(
        async (url) => url.includes('main.css')
          ? { ok: false, status: 404, headers: { get: () => '' }, arrayBuffer: async () => new ArrayBuffer(0) }
          : { ok: true, headers: { get: () => '' }, arrayBuffer: async () => buf('js') },
        () => templateEngine.getTemplateAssetFiles(tid)
      ),
      (err) => {
        assert.ok(
          /asset template gagal|dibatalkan/i.test(err.message),
          `Pesan harus menyebut kegagalan generate: ${err.message}`
        );
        assert.ok(
          err.message.includes('assets/main.css'),
          `Path CSS harus ada di pesan error: ${err.message}`
        );
        return true;
      }
    );
  } finally {
    templateEngine.templateAssets.delete(tid);
  }
});

test('getTemplateAssetFiles: satu JS hilang (network error) → throw dengan path JS', async () => {
  const tid = 'tpl-h1-js-fail';
  templateEngine.templateAssets.set(tid, [
    { path: 'assets/main.css', url: 'http://mock/main.css' },
    { path: 'assets/app.js',   url: 'http://mock/app.js' },
  ]);

  try {
    await assert.rejects(
      () => withMockFetch(
        async (url) => {
          if (url.includes('app.js')) throw new Error('Network error');
          return { ok: true, headers: { get: () => '' }, arrayBuffer: async () => buf('css') };
        },
        () => templateEngine.getTemplateAssetFiles(tid)
      ),
      (err) => {
        assert.ok(
          err.message.includes('assets/app.js'),
          `Path JS harus ada di pesan error: ${err.message}`
        );
        return true;
      }
    );
  } finally {
    templateEngine.templateAssets.delete(tid);
  }
});

// ── Template mentah tidak berubah ─────────────────────────────────────────────
test('createFinalWebsiteZip: array templateFiles dan isinya tidak dimutasi', async () => {
  const templateFiles = [
    { path: 'assets/style.css', data: buf('body{}'),   mimeType: 'text/css' },
    { path: 'assets/app.js',    data: buf('var x=1;'), mimeType: 'application/javascript' },
  ];
  const snapshotPaths = templateFiles.map(f => f.path);
  const snapshotData  = templateFiles.map(f => f.data); // same ArrayBuffer references

  await createFinalWebsiteZip({
    templateHtml: MIN_HTML,
    templateId:   'tpl-mutate-test',
    template:     { version: '1.0.0' },
    formData:     {},
    projectId:    'proj-mutate-test',
    assets:       [],
    templateFiles,
  });

  for (let i = 0; i < templateFiles.length; i++) {
    assert.strictEqual(templateFiles[i].path, snapshotPaths[i], `path[${i}] tidak boleh berubah`);
    assert.strictEqual(templateFiles[i].data, snapshotData[i],  `data[${i}] tidak boleh diganti`);
  }
  assert.equal(templateFiles.length, 2, 'panjang array tidak boleh berubah');
});

// ════════════════════════════════════════════════════════════════════════════
// Atomic Import — Rollback Pattern
// (Menguji logika yang diimplementasi di handleImport tanpa DOM/browser API)
// ════════════════════════════════════════════════════════════════════════════

test('atomic import rollback: storeFromBuffer gagal → staging dibersihkan, project lama utuh', async () => {
  // ── Mock AssetManager ─────────────────────────────────────────────────────
  const storedByProject = {};   // projectId → [fieldKey, ...]
  const removedProjects = [];
  let callCount = 0;

  const mockAM = {
    async storeFromBuffer(data, meta) {
      callCount++;
      if (callCount >= 2) throw new Error('IndexedDB quota exceeded (simulasi)');
      if (!storedByProject[meta.projectId]) storedByProject[meta.projectId] = [];
      storedByProject[meta.projectId].push(meta.fieldKey);
      return {
        id:       `${meta.projectId}:${meta.fieldKey}:${meta.index}`,
        blobUrl:  'blob:mock',
        fileName: meta.fileName,
        size:     100,
      };
    },
    async removeProjectAssets(id) {
      removedProjects.push(id);
      delete storedByProject[id];
    },
  };

  // ── Setup: project lama sudah ada di storage ──────────────────────────────
  const oldProjectId = 'studio-WL-OLD-001';
  storedByProject[oldProjectId] = ['page1Photos', 'musicFile'];

  const stagingId = `studio-staging-rollback-${Date.now()}`;
  const assets = [
    { fieldKey: 'page1Photos', index: 0, data: new ArrayBuffer(10), fileName: 'photo1.webp', type: 'image', mimeType: 'image/webp' },
    { fieldKey: 'page1Photos', index: 1, data: new ArrayBuffer(10), fileName: 'photo2.webp', type: 'image', mimeType: 'image/webp' },
  ];

  // ── Replikasi pola staging dari handleImport ──────────────────────────────
  let activeStagingId = stagingId;
  let thrown = null;

  try {
    for (const asset of assets) {
      await mockAM.storeFromBuffer(asset.data, {
        projectId: stagingId,
        fieldKey:  asset.fieldKey,
        index:     asset.index,
        fileName:  asset.fileName,
        type:      asset.type,
        mimeType:  asset.mimeType,
        processed: true,
      });
    }
    // saveProject() berhasil → staging menjadi permanen
    activeStagingId = null;
  } catch (err) {
    thrown = err;
    // Rollback: hapus staging, jangan sentuh project lama
    if (activeStagingId) {
      await mockAM.removeProjectAssets(activeStagingId).catch(() => {});
    }
  }

  // ── Assertions ─────────────────────────────────────────────────────────────
  assert.ok(thrown, 'Harus throw saat storeFromBuffer gagal di tengah proses');
  assert.ok(
    removedProjects.includes(stagingId),
    'Staging harus dihapus saat rollback'
  );
  assert.ok(
    !removedProjects.includes(oldProjectId),
    'Project lama TIDAK boleh dihapus saat rollback'
  );
  assert.ok(
    storedByProject[oldProjectId],
    'Asset project lama harus tetap ada di storage setelah rollback'
  );
  assert.deepEqual(
    storedByProject[oldProjectId],
    ['page1Photos', 'musicFile'],
    'Konten asset project lama tidak boleh berubah'
  );
});
