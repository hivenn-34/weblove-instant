import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execSync } from 'node:child_process';

const rootDir = resolve(import.meta.dirname, '..');
const cssPath  = resolve(rootDir, 'apps/editor/styles/editor.css');
const mainPath = resolve(rootDir, 'apps/editor/main.js');

// ════════════════════════════════════════════════════════════════════════════
// 1. CSS — layout dua kolom di desktop (≥900px)
// ════════════════════════════════════════════════════════════════════════════
test('CSS: breakpoint 900px memiliki layout dua kolom', async () => {
  const css = await readFile(cssPath, 'utf-8');
  assert.ok(css.includes('min-width: 900px'), 'Harus ada breakpoint 900px');
  const after900 = css.slice(css.indexOf('min-width: 900px'));
  assert.ok(after900.includes('editor-form-col'), 'Harus ada .editor-form-col di 900px');
  assert.ok(after900.includes('editor-preview-col'), 'Harus ada .editor-preview-col di 900px');
  assert.ok(after900.includes('display: flex'), '.editor-body harus display: flex di 900px');
});

// ════════════════════════════════════════════════════════════════════════════
// 2. CSS — footer tidak fixed di desktop
// ════════════════════════════════════════════════════════════════════════════
test('CSS: editor-footer di-override menjadi position static di 900px', async () => {
  const css = await readFile(cssPath, 'utf-8');
  const after900 = css.slice(css.indexOf('min-width: 900px'));
  assert.ok(
    after900.includes('position: static'),
    'editor-footer harus position: static di dalam breakpoint 900px'
  );
});

// ════════════════════════════════════════════════════════════════════════════
// 3. CSS — mini preview ada untuk mobile
// ════════════════════════════════════════════════════════════════════════════
test('CSS: komponen mini preview ada untuk mobile', async () => {
  const css = await readFile(cssPath, 'utf-8');
  assert.ok(css.includes('mini-preview-toggle'), 'Harus ada .mini-preview-toggle');
  assert.ok(css.includes('mini-preview-iframe'), 'Harus ada .mini-preview-iframe');
  assert.ok(css.includes('mini-preview-chevron'), 'Harus ada .mini-preview-chevron untuk animasi');
});

// ════════════════════════════════════════════════════════════════════════════
// 4. CSS — mini preview disembunyikan di desktop
// ════════════════════════════════════════════════════════════════════════════
test('CSS: mini preview display:none di breakpoint 900px', async () => {
  const css = await readFile(cssPath, 'utf-8');
  const after900 = css.slice(css.indexOf('min-width: 900px'));
  // Find the block that hides mini-preview-container
  assert.ok(
    after900.includes('mini-preview-container') && after900.includes('display: none'),
    '.mini-preview-container harus display: none di breakpoint 900px'
  );
});

// ════════════════════════════════════════════════════════════════════════════
// 5. CSS — preview side panel ada
// ════════════════════════════════════════════════════════════════════════════
test('CSS: preview side panel dan iframe wrap ada', async () => {
  const css = await readFile(cssPath, 'utf-8');
  assert.ok(css.includes('preview-side-panel'), 'Harus ada .preview-side-panel');
  assert.ok(css.includes('preview-side-iframe-wrap'), 'Harus ada .preview-side-iframe-wrap');
  assert.ok(css.includes('preview-side-toolbar'), 'Harus ada .preview-side-toolbar');
});

// ════════════════════════════════════════════════════════════════════════════
// 6. CSS — prefers-reduced-motion mencakup elemen baru
// ════════════════════════════════════════════════════════════════════════════
test('CSS: prefers-reduced-motion ada dan mencakup semua elemen', async () => {
  const css = await readFile(cssPath, 'utf-8');
  assert.ok(css.includes('prefers-reduced-motion'), 'Harus ada media query prefers-reduced-motion');
  // The existing wildcard rule covers all elements including new ones
  const reducedBlock = css.slice(css.indexOf('prefers-reduced-motion'));
  assert.ok(
    reducedBlock.includes('transition-duration: 0.01ms'),
    'Harus ada override transition-duration untuk reduced-motion'
  );
});

// ════════════════════════════════════════════════════════════════════════════
// 7. JS — schedulePreviewUpdate menggunakan debounce 300ms via updatePreview
// ════════════════════════════════════════════════════════════════════════════
test('JS: schedulePreviewUpdate ada dengan delay 300ms', async () => {
  const js = await readFile(mainPath, 'utf-8');
  assert.ok(js.includes('schedulePreviewUpdate'), 'Harus ada fungsi schedulePreviewUpdate');
  // The function calls updatePreview with 300ms delay
  const fnStart = js.indexOf('function schedulePreviewUpdate');
  const fnEnd   = js.indexOf('\n}', fnStart) + 2;
  const fnBody  = js.slice(fnStart, fnEnd);
  assert.ok(fnBody.includes('300'), 'schedulePreviewUpdate harus meneruskan 300ms ke updatePreview');
  assert.ok(fnBody.includes('updatePreview'), 'Harus memanggil previewEngine.updatePreview');
});

// ════════════════════════════════════════════════════════════════════════════
// 8. JS — Escape key menutup fullscreen, focus dikembalikan
// ════════════════════════════════════════════════════════════════════════════
test('JS: openPreview memiliki Escape handler dan mengembalikan focus', async () => {
  const js = await readFile(mainPath, 'utf-8');
  const fnStart = js.indexOf('function openPreview');
  const fnEnd   = js.indexOf('\n}', js.indexOf('document.getElementById(\'preview-close\')?.focus', fnStart)) + 2;
  const fnBody  = js.slice(fnStart, fnEnd);
  assert.ok(fnBody.includes("'Escape'"), "Harus ada handler untuk key 'Escape'");
  assert.ok(fnBody.includes('closeOverlay'), 'Harus ada fungsi closeOverlay');
  assert.ok(fnBody.includes('returnFocusEl'), 'Harus ada returnFocusEl untuk kembalikan fokus');
  assert.ok(fnBody.includes('returnFocusEl?.focus()'), 'Harus memanggil focus() pada elemen sebelumnya');
});

// ════════════════════════════════════════════════════════════════════════════
// 9. JS — focus trap ada di fullscreen overlay
// ════════════════════════════════════════════════════════════════════════════
test('JS: focus trap tersedia di fullscreen overlay', async () => {
  const js = await readFile(mainPath, 'utf-8');
  const fnStart = js.indexOf('function openPreview');
  const fnEnd   = js.indexOf('\n}', js.indexOf('document.getElementById(\'preview-close\')?.focus', fnStart)) + 2;
  const fnBody  = js.slice(fnStart, fnEnd);
  assert.ok(fnBody.includes("'Tab'"), "Harus ada handler Tab untuk focus trap");
  assert.ok(fnBody.includes('first.focus()') || fnBody.includes('last.focus()'),
    'Harus ada pengalihan focus ke elemen pertama/terakhir saat Tab di ujung');
});

// ════════════════════════════════════════════════════════════════════════════
// 10. Build editor berhasil setelah perubahan
// ════════════════════════════════════════════════════════════════════════════
test('Build editor berhasil', { timeout: 120_000 }, async () => {
  let output = '';
  try {
    output = execSync('npm run build', { cwd: rootDir, stdio: 'pipe', timeout: 115_000 }).toString();
  } catch (err) {
    const errOut = (err.stdout?.toString() || '') + '\n' + (err.stderr?.toString() || '');
    assert.fail(`Build gagal:\n${errOut.slice(0, 3000)}`);
  }
  // Build should not error — if execSync didn't throw, it succeeded
  assert.ok(true, 'Build berhasil');
});
