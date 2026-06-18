// ============================================
// LoveKu — HTML Sanitizer (Shared)
// ============================================
// Prevents XSS when injecting user data into templates.

const ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#x27;',
  '`': '&#x60;',
};

const ESCAPE_REGEX = /[&<>"'`]/g;

/**
 * Escape HTML special characters in a string.
 * @param {string} str
 * @returns {string}
 */
export function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str.replace(ESCAPE_REGEX, c => ESCAPE_MAP[c]);
}

/**
 * Escape a value for safe insertion into a JS string literal.
 * @param {string} str
 * @returns {string}
 */
export function escapeJsString(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/<\//g, '<\\/');
}

/**
 * Sanitize an object's string values for HTML injection.
 * Arrays and nested objects are handled recursively.
 */
export function sanitizeForHtml(data) {
  if (typeof data === 'string') return escapeHtml(data);
  if (Array.isArray(data)) return data.map(sanitizeForHtml);
  if (data && typeof data === 'object') {
    const result = {};
    for (const [key, value] of Object.entries(data)) {
      result[key] = sanitizeForHtml(value);
    }
    return result;
  }
  return data;
}

/**
 * Create a safe JSON string for embedding in a <script> tag.
 * Escapes </script> sequences to prevent injection.
 */
export function safeJsonForScript(data) {
  return JSON.stringify(data)
    .replace(/<\//g, '<\\/')
    .replace(/<!--/g, '<\\!--');
}

/**
 * Validate that a URL is safe (http/https/relative, not javascript:)
 */
export function isSafeUrl(url) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim().toLowerCase();
  if (trimmed.startsWith('javascript:')) return false;
  if (trimmed.startsWith('data:') && !trimmed.startsWith('data:image/')) return false;
  if (trimmed.startsWith('vbscript:')) return false;
  return true;
}
