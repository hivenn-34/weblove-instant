// Generates the 8 soft UI sound effects for template-001 as small mono 16-bit
// WAV files. 100% original (additive synthesis) — no third-party samples, no
// hotlink. Reproducible: re-run `node scripts/gen-template001-sfx.mjs`.
//
// Output: templates/template-001/assets/audio-ui/*.wav
// License: LoveKu Original (CC0-equivalent for our own use).
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'templates', 'template-001', 'assets', 'audio-ui');
mkdirSync(OUT, { recursive: true });

const SR = 22050; // low rate keeps files tiny; plenty for soft UI blips

function encodeWav(samples, sampleRate = SR) {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);          // PCM, mono
  buf.writeUInt32LE(sampleRate, 24); buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);         // block align, bits
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE((s * 32767) | 0, 44 + i * 2);
  }
  return buf;
}

const mk = (sec) => new Float32Array(Math.floor(SR * sec));

function tone(s, freq, start, dur, amp, decay = 6, type = 'sine') {
  const i0 = Math.floor(start * SR), i1 = Math.min(s.length, Math.floor((start + dur) * SR));
  for (let i = i0; i < i1; i++) {
    const t = (i - i0) / SR, env = Math.exp(-decay * t), ph = 2 * Math.PI * freq * t;
    const v = type === 'tri' ? (2 / Math.PI) * Math.asin(Math.sin(ph)) : Math.sin(ph);
    s[i] += amp * env * v;
  }
}
function noise(s, start, dur, amp, decay = 20) {
  const i0 = Math.floor(start * SR), i1 = Math.min(s.length, Math.floor((start + dur) * SR));
  let last = 0;
  for (let i = i0; i < i1; i++) {
    const t = (i - i0) / SR, env = Math.exp(-decay * t);
    last = last * 0.6 + (Math.random() * 2 - 1) * 0.4; // one-pole LP → soft "paper"
    s[i] += amp * env * last;
  }
}
function normalize(s, peak = 0.6) {
  let m = 0; for (const v of s) m = Math.max(m, Math.abs(v));
  if (m > 0) { const g = peak / m; for (let i = 0; i < s.length; i++) s[i] *= g; }
  return s;
}
function fadeEnds(s, ms = 4) {
  const f = Math.floor(SR * ms / 1000);
  for (let i = 0; i < f && i < s.length; i++) { const g = i / f; s[i] *= g; s[s.length - 1 - i] *= g; }
  return s;
}
function save(name, s) {
  writeFileSync(join(OUT, name), encodeWav(fadeEnds(normalize(s))));
}

// 1. Soft UI tap
{ const s = mk(0.09); tone(s, 660, 0, 0.08, 0.25, 36); tone(s, 1320, 0, 0.04, 0.08, 50); save('ui-tap.wav', s); }

// 2. Notification "ting" (generic two-tone bell — not any brand sound)
{ const s = mk(0.55); tone(s, 1318.51, 0, 0.3, 0.22, 7); tone(s, 1760, 0.09, 0.42, 0.24, 6); tone(s, 3520, 0.09, 0.18, 0.05, 10); save('notif.wav', s); }

// 3. PIN success — gentle ascending arpeggio (C major)
{ const s = mk(0.75); tone(s, 523.25, 0, 0.4, 0.2, 5); tone(s, 659.25, 0.08, 0.4, 0.2, 5); tone(s, 783.99, 0.16, 0.4, 0.2, 5); tone(s, 1046.5, 0.26, 0.45, 0.22, 4.5); save('pin-success.wav', s); }

// 4. PIN error — soft descending tone (not harsh)
{ const s = mk(0.3); tone(s, 311.13, 0, 0.22, 0.22, 9, 'tri'); tone(s, 246.94, 0.08, 0.22, 0.2, 9, 'tri'); save('pin-error.wav', s); }

// 5. Page flip / paper
{ const s = mk(0.2); noise(s, 0, 0.18, 0.28, 26); tone(s, 200, 0, 0.05, 0.04, 30); save('page-flip.wav', s); }

// 6. Envelope open — softer, slightly longer rustle
{ const s = mk(0.42); noise(s, 0, 0.34, 0.24, 11); noise(s, 0.12, 0.22, 0.18, 14); save('envelope-open.wav', s); }

// 7. Activity selection — soft pop
{ const s = mk(0.16); tone(s, 420, 0, 0.05, 0.22, 18); tone(s, 720, 0.035, 0.1, 0.22, 13); noise(s, 0, 0.02, 0.1, 60); save('activity-select.wav', s); }

// 8. Ending sparkle — gentle shimmer
{ const s = mk(0.8); tone(s, 1568, 0, 0.4, 0.12, 5); tone(s, 2093, 0.12, 0.4, 0.11, 5); tone(s, 2637, 0.24, 0.4, 0.1, 5); tone(s, 3136, 0.36, 0.42, 0.09, 4.5); save('ending-sparkle.wav', s); }

// Demo-only background music — a gentle seamless pad loop (DEMO/EDITOR ONLY,
// NOT shipped in the customer package; the customer uploads their own track).
{
  const DSR = 16000, DUR = 8; // seamless: amplitude LFO completes whole cycles
  const n = Math.floor(DSR * DUR);
  const s = new Float32Array(n);
  // soft major-9 pad: C3 E3 G3 B3 D4
  const pad = [130.81, 164.81, 196.0, 246.94, 293.66];
  const padAmp = [0.16, 0.13, 0.12, 0.09, 0.08];
  for (let i = 0; i < n; i++) {
    const t = i / DSR;
    // 2 full breathing cycles across the loop → identical level at both ends
    const breath = 0.6 + 0.4 * (0.5 - 0.5 * Math.cos(2 * Math.PI * 2 * t / DUR));
    let v = 0;
    for (let k = 0; k < pad.length; k++) {
      v += padAmp[k] * Math.sin(2 * Math.PI * pad[k] * t) * (1 + 0.012 * Math.sin(2 * Math.PI * 0.5 * t));
    }
    // sparse high twinkle (whole number of cycles to stay loop-safe)
    v += 0.04 * Math.sin(2 * Math.PI * 1046.5 * t) * Math.max(0, Math.sin(2 * Math.PI * 1 * t / DUR));
    s[i] = v * breath * 0.5;
  }
  let m = 0; for (const v of s) m = Math.max(m, Math.abs(v));
  if (m > 0) { const g = 0.5 / m; for (let i = 0; i < n; i++) s[i] *= g; }
  writeFileSync(join(OUT, 'demo-music.wav'), encodeWav(s, DSR));
}

console.log('SFX + demo music written to', OUT);
