// ============================================
// LoveKu — Config Injector (template-runtime)
// ============================================
// Safely injects customer data into template HTML for preview and final output.
// Uses window.__LOVEKU_CONFIG__ instead of fragile regex replacement.

import { safeJsonForScript } from '../core/sanitizer.js';

/**
 * Inject config data into template HTML.
 * The template reads window.__LOVEKU_CONFIG__ at runtime.
 *
 * @param {string} html - Raw template HTML source
 * @param {object} config - Customer data to inject
 * @param {object} options - { title, assetBasePath }
 * @returns {string} Modified HTML
 */
export function injectConfig(html, config, options = {}) {
  const { title, assetBasePath = 'assets' } = options;

  // 1. Create config script tag
  const configScript = `<script>window.__LOVEKU_CONFIG__ = ${safeJsonForScript(config)};</script>`;

  // 2. Insert config before </head> or before first <script>
  let result = html;

  if (result.includes('</head>')) {
    result = result.replace('</head>', `${configScript}\n</head>`);
  } else {
    // Fallback: insert before first script tag
    result = result.replace(/<script/, `${configScript}\n<script`);
  }

  // 3. Remove Firebase scripts if still present
  result = result.replace(/<script\s+src="https:\/\/www\.gstatic\.com\/firebasejs\/[^"]*">\s*<\/script>\s*/g, '');
  result = result.replace(/<script\s+src="firebase-config\.js">\s*<\/script>\s*/g, '');

  // 4. Update title if provided
  if (title) {
    result = result.replace(/<title>.*?<\/title>/, `<title>${title}</title>`);
  }

  return result;
}

/**
 * Build the config object from form data + asset paths for final output.
 * Converts asset IDs to relative file paths.
 */
export function buildFinalConfig(formData, assetMapping = {}) {
  const config = {};

  for (const [key, value] of Object.entries(formData)) {
    // Skip internal tracking keys — asset metadata managed by LoveKu, not for template use
    if (key.startsWith('__')) continue;

    if (Array.isArray(value)) {
      // Image arrays: replace asset IDs with relative paths
      if (assetMapping[key]) {
        config[key] = assetMapping[key];
      } else {
        config[key] = stripEmbeddedMediaReferences(value);
      }
    } else if (typeof value === 'string' && isEmbeddedMediaReference(value)) {
      // Single media ref (audio/image): replace with packaged asset path.
      config[key] = assetMapping[key] || '';
    } else {
      config[key] = stripEmbeddedMediaReferences(value);
    }
  }

  return config;
}

/**
 * Build the config for live preview (uses blob URLs directly).
 */
export function buildPreviewConfig(formData) {
  // For preview, blob URLs work directly in the iframe
  return { ...formData };
}

export function hasEmbeddedMediaReferences(value) {
  if (typeof value === 'string') return isEmbeddedMediaReference(value);
  if (Array.isArray(value)) return value.some(hasEmbeddedMediaReferences);
  if (value && typeof value === 'object') return Object.values(value).some(hasEmbeddedMediaReferences);
  return false;
}

function stripEmbeddedMediaReferences(value) {
  if (typeof value === 'string') {
    return isEmbeddedMediaReference(value) ? '' : value;
  }
  if (Array.isArray(value)) {
    return value.map(stripEmbeddedMediaReferences);
  }
  if (value && typeof value === 'object') {
    const result = {};
    for (const [key, childValue] of Object.entries(value)) {
      result[key] = stripEmbeddedMediaReferences(childValue);
    }
    return result;
  }
  return value;
}

function isEmbeddedMediaReference(value) {
  const trimmed = value.trim().toLowerCase();
  return trimmed.startsWith('blob:')
    || /^data:(image|audio|video|application)\//.test(trimmed);
}
