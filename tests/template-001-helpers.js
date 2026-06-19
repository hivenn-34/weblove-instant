/**
 * Pure helper functions extracted from templates/template-001/index.html
 * for Node.js unit testing (no browser globals).
 */

export function normalizeWhatsApp(num) {
  let clean = String(num).replace(/[^0-9]/g, '');
  if (clean.startsWith('0'))   return '62' + clean.slice(1);
  if (!clean.startsWith('62')) return '62' + clean;
  return clean;
}

export function buildWaUrl(number, message) {
  const num = normalizeWhatsApp(number);
  if (!num || num.length < 8) return '#';
  return 'https://wa.me/' + num + '?text=' + encodeURIComponent(message || '');
}

export function rotatePinMessage(messages, attemptIndex) {
  if (!Array.isArray(messages) || messages.length === 0) return 'PIN salah.';
  return messages[attemptIndex % messages.length];
}

export function shouldShowSkipIntro(config) {
  return !!config.skipIntro;
}

export function buildTimelineItems(dates, titles, stories) {
  const d = Array.isArray(dates)   ? dates   : [];
  const t = Array.isArray(titles)  ? titles  : [];
  const s = Array.isArray(stories) ? stories : [];
  const maxLen = Math.max(d.length, t.length, s.length);
  const items = [];
  for (let i = 0; i < maxLen; i++) {
    const date  = String(d[i] || '').trim();
    const title = String(t[i] || '').trim();
    const story = String(s[i] || '').trim();
    if (date || title || story) items.push({ date, title, story });
  }
  return items;
}

export function isCountdownEnabled(config) {
  return !!(config.countdownEnabled && config.specialDate);
}

export function parseSafeDate(dateStr) {
  try {
    const d = new Date(String(dateStr).trim());
    return isNaN(d.getTime()) ? null : d;
  } catch (_) { return null; }
}

export function buildActivityChoices(choices) {
  return (Array.isArray(choices) ? choices : []).filter(c => String(c || '').trim());
}

export function sanitizeText(str) {
  return String(str)
    .replace(/&/g,  '&amp;')
    .replace(/</g,  '&lt;')
    .replace(/>/g,  '&gt;')
    .replace(/"/g,  '&quot;');
}

export function getMusicTrigger(config) {
  const valid = ['after-intro', 'after-pin', 'manual'];
  const t = config.musicTrigger;
  return valid.includes(t) ? t : 'after-intro';
}
