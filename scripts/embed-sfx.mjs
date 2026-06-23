// Embeds the generated SFX WAVs into templates/template-001/index.html as a
// base64 map (window.__SFX_DATA__). This lets the sounds play everywhere —
// file://, the editor srcdoc preview, and hosted — without any fetch/hotlink.
// Re-run after regenerating SFX: `node scripts/gen-template001-sfx.mjs && node scripts/embed-sfx.mjs`
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'templates', 'template-001', 'assets', 'audio-ui');
const htmlPath = join(root, 'templates', 'template-001', 'index.html');

// keys must match the FILES map in index.html's SoundFX engine
const MAP = {
  tap: 'ui-tap.wav', notif: 'notif.wav', success: 'pin-success.wav',
  error: 'pin-error.wav', flip: 'page-flip.wav', envelope: 'envelope-open.wav',
  pop: 'activity-select.wav', sparkle: 'ending-sparkle.wav'
};

const data = {};
for (const [k, f] of Object.entries(MAP)) data[k] = readFileSync(join(dir, f)).toString('base64');
const json = JSON.stringify(data);

let src = readFileSync(htmlPath, 'utf8');
const re = /\/\* SFX_DATA_START \*\/[\s\S]*?\/\* SFX_DATA_END \*\//;
if (!re.test(src)) throw new Error('SFX_DATA markers not found in index.html');
src = src.replace(re, `/* SFX_DATA_START */window.__SFX_DATA__=${json};/* SFX_DATA_END */`);
writeFileSync(htmlPath, src);

console.log(`Embedded ${Object.keys(data).length} SFX (~${(json.length / 1024) | 0} KB base64) into index.html`);
