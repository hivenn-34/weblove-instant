/**
 * Pure helper functions for Template #1 — Royal Valentine Journey.
 * Node.js compatible (no browser globals).
 * Schema model: fixed 13 sections, all always rendered.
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

export function parseSafeDate(dateStr) {
  try {
    const d = new Date(String(dateStr).trim());
    return isNaN(d.getTime()) ? null : d;
  } catch (_) { return null; }
}

export function buildActivityChoices(choices) {
  return (Array.isArray(choices) ? choices : []).filter(c => String(c || '').trim() !== '');
}

export function sanitizeText(str) {
  return String(str)
    .replace(/&/g,  '&amp;')
    .replace(/</g,  '&lt;')
    .replace(/>/g,  '&gt;')
    .replace(/"/g,  '&quot;');
}

/**
 * Build timeline items from the repeater array format.
 * Each item is { date, title, story }. Returns only non-empty items.
 */
export function buildTimelineFromRepeater(timeline) {
  if (!Array.isArray(timeline)) return [];
  return timeline.filter(item => {
    if (!item || typeof item !== 'object') return false;
    const d = String(item.date  || '').trim();
    const t = String(item.title || '').trim();
    const s = String(item.story || '').trim();
    return d || t || s;
  }).map(item => ({
    date:  String(item.date  || '').trim(),
    title: String(item.title || '').trim(),
    story: String(item.story || '').trim(),
  }));
}

/**
 * Validate that a photo array has exactly `required` non-empty entries.
 */
export function validatePhotoCount(photos, required) {
  if (!Array.isArray(photos)) return false;
  const filled = photos.filter(p => typeof p === 'string' && p.trim() !== '').length;
  return filled >= required;
}

/**
 * Check that schema fields contain no toggle/optional-section fields.
 * Returns array of forbidden keys found (empty = clean).
 */
export function findForbiddenToggleFields(schemaFields) {
  const FORBIDDEN = [
    'skipIntro', 'countdownEnabled', 'musicTrigger', 'pinMaxAttempts',
    'loadingText', 'floatingWords', 'timelineDates', 'timelineTitles', 'timelineStories',
  ];
  const keys = (Array.isArray(schemaFields) ? schemaFields : []).map(f => f.key);
  return FORBIDDEN.filter(k => keys.includes(k));
}

/**
 * Validate a timeline repeater array against the required count.
 * Returns { valid, errors }.
 */
export function validateTimelineRepeater(timeline, count = 3) {
  const errors = [];
  if (!Array.isArray(timeline)) {
    errors.push('timeline harus berupa array');
    return { valid: false, errors };
  }
  const filled = timeline.filter(item => {
    if (!item || typeof item !== 'object') return false;
    return String(item.title || '').trim() !== '';
  });
  if (filled.length < count) {
    errors.push(`timeline wajib berisi ${count} momen (terisi: ${filled.length})`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Music trigger is always 'after-pin' — no configurable option.
 */
export function getMusicTrigger() {
  return 'after-pin';
}
