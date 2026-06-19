import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATE = path.join(__dirname, '..', 'templates', 'template-001');
const ASSETS   = path.join(TEMPLATE, 'assets');

const ICONS = [
  'lock','mail','music','music-off','replay','calendar-heart',
  'coffee','ticket','gift','sparkles','map-pin','heart','camera'
];

const DECORATIONS = [
  'cherry-pair','daisy','butterfly','bow','paper-clip',
  'doodle-arrow','confetti','heart-divider','small-heart'
];

const PLACEHOLDERS = [1,2,3,4,5,6,7,8].map(n => `placeholder-${n}`);

// ── 1. manifest.json exists and is valid JSON ─────────────────────────────
test('manifest.json exists and parses as valid JSON', () => {
  const p = path.join(TEMPLATE, 'manifest.json');
  assert.ok(fs.existsSync(p), 'manifest.json missing');
  const raw = fs.readFileSync(p, 'utf8');
  assert.doesNotThrow(() => JSON.parse(raw), 'manifest.json invalid JSON');
});

// ── 2. Template name updated ──────────────────────────────────────────────
test('manifest.json name is "Sweet Love Scrapbook"', () => {
  const m = JSON.parse(fs.readFileSync(path.join(TEMPLATE, 'manifest.json'), 'utf8'));
  assert.equal(m.name, 'Sweet Love Scrapbook');
});

// ── 3. Template version updated ───────────────────────────────────────────
test('manifest.json version is "1.4.0"', () => {
  const m = JSON.parse(fs.readFileSync(path.join(TEMPLATE, 'manifest.json'), 'utf8'));
  assert.equal(m.version, '1.4.0');
});

// ── 4. All icon files exist ───────────────────────────────────────────────
test('all 13 Lucide icon SVGs exist in assets/icons/', () => {
  for (const name of ICONS) {
    const p = path.join(ASSETS, 'icons', `${name}.svg`);
    assert.ok(fs.existsSync(p), `Missing icon: ${name}.svg`);
  }
});

// ── 5. All decoration files exist ─────────────────────────────────────────
test('all 9 handmade decoration SVGs exist in assets/decorations/', () => {
  for (const name of DECORATIONS) {
    const p = path.join(ASSETS, 'decorations', `${name}.svg`);
    assert.ok(fs.existsSync(p), `Missing decoration: ${name}.svg`);
  }
});

// ── 6. All placeholder files exist ────────────────────────────────────────
test('all 8 placeholder SVGs exist in assets/fallbacks/', () => {
  for (const name of PLACEHOLDERS) {
    const p = path.join(ASSETS, 'fallbacks', `${name}.svg`);
    assert.ok(fs.existsSync(p), `Missing placeholder: ${name}.svg`);
  }
});

// ── 7. asset-manifest.json valid ─────────────────────────────────────────
test('asset-manifest.json exists and parses as valid JSON', () => {
  const p = path.join(ASSETS, 'licenses', 'asset-manifest.json');
  assert.ok(fs.existsSync(p), 'asset-manifest.json missing');
  const raw = fs.readFileSync(p, 'utf8');
  assert.doesNotThrow(() => JSON.parse(raw), 'asset-manifest.json invalid JSON');
});

// ── 8. ASSET-LICENSES.md exists ──────────────────────────────────────────
test('ASSET-LICENSES.md exists', () => {
  assert.ok(fs.existsSync(path.join(ASSETS, 'ASSET-LICENSES.md')), 'ASSET-LICENSES.md missing');
});

// ── 9. LUCIDE-LICENSE exists ─────────────────────────────────────────────
test('LUCIDE-LICENSE file exists', () => {
  assert.ok(fs.existsSync(path.join(ASSETS, 'licenses', 'LUCIDE-LICENSE')), 'LUCIDE-LICENSE missing');
});

// ── 10. No SVG has <script> tags ─────────────────────────────────────────
test('no SVG asset contains <script> tags', () => {
  const dirs = ['icons', 'decorations', 'fallbacks'];
  for (const dir of dirs) {
    const dirPath = path.join(ASSETS, dir);
    if (!fs.existsSync(dirPath)) continue;
    for (const f of fs.readdirSync(dirPath).filter(n => n.endsWith('.svg'))) {
      const src = fs.readFileSync(path.join(dirPath, f), 'utf8');
      assert.ok(!/<script/i.test(src), `XSS risk: <script> in ${dir}/${f}`);
    }
  }
});

// ── 11. No SVG loads remote resources (href/src/url(), not xmlns) ────────
test('no SVG asset references remote http(s) URLs', () => {
  const dirs = ['icons', 'decorations', 'fallbacks'];
  // Match remote URLs only in resource-loading attributes, not xmlns declarations
  const riskPattern = /(?:href|src|xlink:href|url\s*\()\s*["']?\s*https?:\/\//i;
  for (const dir of dirs) {
    const dirPath = path.join(ASSETS, dir);
    if (!fs.existsSync(dirPath)) continue;
    for (const f of fs.readdirSync(dirPath).filter(n => n.endsWith('.svg'))) {
      const src = fs.readFileSync(path.join(dirPath, f), 'utf8');
      assert.ok(!riskPattern.test(src), `Remote resource URL in ${dir}/${f}`);
    }
  }
});

// ── 12. All files in asset-manifest.json actually exist ──────────────────
test('every file listed in asset-manifest.json exists on disk', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ASSETS, 'licenses', 'asset-manifest.json'), 'utf8'));
  for (const entry of manifest.assets) {
    const p = path.join(ASSETS, entry.file);
    assert.ok(fs.existsSync(p), `Manifest references missing file: ${entry.file}`);
  }
});

// ── 13. Total SVG asset bundle size < 256 KB ─────────────────────────────
test('total SVG asset bundle size is under 256 KB', () => {
  const dirs = ['icons', 'decorations', 'fallbacks'];
  let totalBytes = 0;
  for (const dir of dirs) {
    const dirPath = path.join(ASSETS, dir);
    if (!fs.existsSync(dirPath)) continue;
    for (const f of fs.readdirSync(dirPath).filter(n => n.endsWith('.svg'))) {
      totalBytes += fs.statSync(path.join(dirPath, f)).size;
    }
  }
  const KB = totalBytes / 1024;
  assert.ok(KB < 256, `SVG bundle too large: ${KB.toFixed(1)} KB (limit: 256 KB)`);
});
