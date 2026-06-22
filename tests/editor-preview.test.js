import test from 'node:test';
import assert from 'node:assert/strict';

// Import pure helper functions — no browser globals at module init time
const {
  createPreviewDebounce,
  resolvePreviewTarget,
  showPreviewError,
  getFocusableElements,
  handleFocusTrap,
  createOverlayKeyHandler,
  renderPreviewViewport,
} = await import('../apps/editor/preview-helpers.js');

// ════════════════════════════════════════════════════════════════════════════
// Kelompok 1 — Debounce (membuktikan timer dibatalkan)
// ════════════════════════════════════════════════════════════════════════════

test('debounce: schedule berulang → hanya satu eksekusi setelah delay', async () => {
  const debounce = createPreviewDebounce(40);
  let callCount = 0;

  debounce.schedule(() => { callCount++; });
  debounce.schedule(() => { callCount++; });
  debounce.schedule(() => { callCount++; });  // hanya ini yang seharusnya jalan

  await new Promise(r => setTimeout(r, 90));
  assert.equal(callCount, 1, 'Harus ada tepat 1 eksekusi meskipun schedule dipanggil 3×');
});

test('debounce: cancel() membatalkan timer pending — callback tidak dipanggil', async () => {
  const debounce = createPreviewDebounce(40);
  let called = false;

  debounce.schedule(() => { called = true; });
  assert.equal(debounce.hasPending, true, 'hasPending harus true setelah schedule');

  debounce.cancel();
  assert.equal(debounce.hasPending, false, 'hasPending harus false setelah cancel');

  await new Promise(r => setTimeout(r, 80));
  assert.equal(called, false, 'Callback tidak boleh dipanggil setelah cancel');
});

test('debounce: schedule baru menggeser waktu eksekusi (tidak dobel-fire)', async () => {
  const debounce = createPreviewDebounce(40);
  const fired = [];

  debounce.schedule(() => { fired.push('a'); });
  await new Promise(r => setTimeout(r, 20));  // belum 40ms
  debounce.schedule(() => { fired.push('b'); });  // geser timer
  await new Promise(r => setTimeout(r, 90));

  assert.deepEqual(fired, ['b'], "Hanya callback terakhir yang dieksekusi ('b'), bukan 'a'");
});

// ════════════════════════════════════════════════════════════════════════════
// Kelompok 2 — resolvePreviewTarget (memilih iframe yang tepat)
// ════════════════════════════════════════════════════════════════════════════

test('resolvePreviewTarget: mengembalikan side iframe ketika ada (desktop)', () => {
  const sideIframe = { id: 'preview-side-iframe' };
  const mockDoc = {
    getElementById: id => id === 'preview-side-iframe' ? sideIframe : null,
  };
  assert.strictEqual(resolvePreviewTarget(mockDoc), sideIframe,
    'Side panel iframe harus diprioritaskan');
});

test('resolvePreviewTarget: mengembalikan null ketika shared iframe tidak ada', () => {
  assert.equal(resolvePreviewTarget({ getElementById: () => null }), null);
});

test('inline preview: mini-HP interaktif tanpa scrollbar (mockup, bukan scaling JS)', () => {
  // Inline preview kini mockup HP yang BISA diklik (buyer bisa tap tombol di
  // dalamnya), tetap tanpa scrollbar internal (scrolling=no), dan tidak ada
  // perhitungan layout/scaling di JS (computeInlinePreviewLayout sudah dihapus).
  const inline = renderPreviewViewport({
    id: 'preview-side-iframe', wrapperId: 'preview-side-wrap', kind: 'inline', title: 'Preview',
  });

  assert.match(inline, /data-preview-kind="inline"/);
  assert.match(inline, /scrolling="no"/, 'Inline tetap tanpa scrollbar internal');
  assert.doesNotMatch(inline, /tabindex="-1"/, 'Inline kini interaktif — tidak di-blok dari fokus');
  assert.doesNotMatch(inline, /aria-hidden="true"/, 'Inline kini interaktif — tidak disembunyikan dari a11y');
});

test('preview viewport: inline tanpa scrollbar, fullscreen scroll normal', () => {
  const inline = renderPreviewViewport({
    id: 'inline-frame', wrapperId: 'inline-wrap', kind: 'inline', title: 'Inline',
  });
  const fullscreen = renderPreviewViewport({
    id: 'fullscreen-frame', wrapperId: 'fullscreen-wrap', kind: 'fullscreen', title: 'Fullscreen',
  });

  assert.match(inline, /template-preview--inline/);
  assert.match(inline, /scrolling="no"/);
  assert.match(fullscreen, /template-preview--fullscreen/);
  assert.doesNotMatch(fullscreen, /scrolling="no"/);
});

// ════════════════════════════════════════════════════════════════════════════
// Kelompok 3 — showPreviewError (error ditangani tanpa crash)
// ════════════════════════════════════════════════════════════════════════════

test('showPreviewError: menampilkan pesan dan unhide elemen', () => {
  const el     = { hidden: true, textContent: '' };
  const mockDoc = { getElementById: id => id === 'preview-error' ? el : null };

  showPreviewError('preview-error', new Error('network timeout'), mockDoc);

  assert.equal(el.hidden, false, 'Elemen harus ditampilkan (hidden = false)');
  assert.ok(el.textContent.includes('network timeout'), 'Pesan error harus ada di textContent');
  assert.ok(el.textContent.startsWith('Preview gagal'), 'Harus ada prefiks "Preview gagal"');
});

test('showPreviewError: tidak throw ketika elemen tidak ditemukan di DOM', () => {
  const mockDoc = { getElementById: () => null };
  assert.doesNotThrow(
    () => showPreviewError('non-existent-id', new Error('oops'), mockDoc),
    'Tidak boleh throw ketika elemen tidak ada'
  );
});

test('showPreviewError: formData tidak diubah ketika error preview terjadi', () => {
  const formData = { senderName: 'Alya', receiverName: 'Budi' };
  const snapshot = JSON.stringify(formData);
  const mockDoc  = { getElementById: () => null };  // elemen tidak ada, no-op

  showPreviewError('preview-error', new Error('test'), mockDoc);

  assert.equal(JSON.stringify(formData), snapshot, 'formData tidak boleh diubah oleh showPreviewError');
});

// ════════════════════════════════════════════════════════════════════════════
// Kelompok 4 — handleFocusTrap (focus trap keyboard)
// ════════════════════════════════════════════════════════════════════════════

test('handleFocusTrap: Tab pada elemen terakhir memindahkan fokus ke elemen pertama', () => {
  let focusedId = null;
  const buttons = [
    { id: 'btn-a', focus() { focusedId = 'btn-a'; } },
    { id: 'btn-b', focus() { focusedId = 'btn-b'; } },
    { id: 'btn-c', focus() { focusedId = 'btn-c'; } },
  ];
  const container = { querySelectorAll: () => buttons };
  let prevented   = false;
  const event     = { key: 'Tab', shiftKey: false, preventDefault() { prevented = true; } };

  const trapped = handleFocusTrap(event, container, buttons[2]);  // aktif = terakhir

  assert.equal(trapped, true,       'Trap harus diaktifkan');
  assert.equal(prevented, true,     'preventDefault harus dipanggil');
  assert.equal(focusedId, 'btn-a',  'Fokus harus berpindah ke elemen pertama');
});

test('handleFocusTrap: Shift+Tab pada elemen pertama memindahkan fokus ke elemen terakhir', () => {
  let focusedId = null;
  const buttons = [
    { id: 'btn-a', focus() { focusedId = 'btn-a'; } },
    { id: 'btn-b', focus() { focusedId = 'btn-b'; } },
    { id: 'btn-c', focus() { focusedId = 'btn-c'; } },
  ];
  const container = { querySelectorAll: () => buttons };
  let prevented   = false;
  const event     = { key: 'Tab', shiftKey: true, preventDefault() { prevented = true; } };

  const trapped = handleFocusTrap(event, container, buttons[0]);  // aktif = pertama

  assert.equal(trapped, true,       'Trap harus diaktifkan');
  assert.equal(prevented, true,     'preventDefault harus dipanggil');
  assert.equal(focusedId, 'btn-c',  'Fokus harus berpindah ke elemen terakhir');
});

test('handleFocusTrap: Tab pada elemen tengah tidak mencegah default', () => {
  const buttons = [
    { id: 'a', focus() {} },
    { id: 'b', focus() {} },
    { id: 'c', focus() {} },
  ];
  const container = { querySelectorAll: () => buttons };
  let prevented   = false;
  const event     = { key: 'Tab', shiftKey: false, preventDefault() { prevented = true; } };

  const trapped = handleFocusTrap(event, container, buttons[1]);  // aktif = tengah

  assert.equal(trapped, false,   'Trap tidak boleh aktif untuk elemen tengah');
  assert.equal(prevented, false, 'preventDefault tidak boleh dipanggil untuk elemen tengah');
});

// ════════════════════════════════════════════════════════════════════════════
// Kelompok 5 — createOverlayKeyHandler (fullscreen event listener behavior)
// ════════════════════════════════════════════════════════════════════════════

test('createOverlayKeyHandler: Escape memanggil closeOverlay dan tidak memanggil trap', () => {
  let closeCalled  = false;
  let trapAttempted = false;
  const container = {
    querySelectorAll: () => { trapAttempted = true; return []; },
  };
  const handler = createOverlayKeyHandler(() => { closeCalled = true; }, container);

  handler({ key: 'Escape', shiftKey: false, preventDefault: () => {} });

  assert.equal(closeCalled, true,    'closeOverlay harus dipanggil saat Escape');
  assert.equal(trapAttempted, false, 'Focus trap tidak boleh dijalankan untuk Escape');
});

test('createOverlayKeyHandler: tombol selain Escape tidak memanggil closeOverlay', () => {
  let closeCalled = false;
  const container = { querySelectorAll: () => [] };
  const handler   = createOverlayKeyHandler(() => { closeCalled = true; }, container);

  handler({ key: 'Enter',     shiftKey: false, preventDefault: () => {} });
  handler({ key: 'ArrowDown', shiftKey: false, preventDefault: () => {} });
  handler({ key: 'Space',     shiftKey: false, preventDefault: () => {} });

  assert.equal(closeCalled, false, 'closeOverlay tidak boleh dipanggil untuk tombol selain Escape');
});

test('createOverlayKeyHandler: handler yang dikembalikan adalah fungsi (dapat di-removeEventListener)', () => {
  const container = { querySelectorAll: () => [] };
  const handler   = createOverlayKeyHandler(() => {}, container);
  assert.equal(typeof handler, 'function', 'Handler harus berupa fungsi agar bisa dicabut');
});
