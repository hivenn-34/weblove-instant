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
  const { title, assetBasePath = 'assets', baseUrl, assetMap } = options;

  // 1. Create config script tag. options.preview (editor only) makes the template
  //    skip loading/PIN and jump to the edited section — never set for final output.
  const previewJs = options.preview
    ? `window.__LOVEKU_PREVIEW__ = ${safeJsonForScript(options.preview)};`
    : '';
  const configScript = `<script>window.__LOVEKU_CONFIG__ = ${safeJsonForScript(config)};${previewJs}</script>`;
  const previewStyle = options.preview?.kind === 'inline'
    ? `<style id="loveku-inline-preview-contract">html,body,*{scrollbar-width:none!important}*::-webkit-scrollbar{display:none!important;width:0!important;height:0!important}</style>`
    : '';

  // 2. Insert config before </head> or before first <script>
  let result = html;

  if (result.includes('</head>')) {
    result = result.replace('</head>', `${previewStyle}${configScript}\n</head>`);
  } else {
    // Fallback: insert before first script tag
    result = result.replace(/<script/, `${previewStyle}${configScript}\n<script`);
  }

  // 3. Remove Firebase scripts if still present
  result = result.replace(/<script\s+src="https:\/\/www\.gstatic\.com\/firebasejs\/[^"]*">\s*<\/script>\s*/g, '');
  result = result.replace(/<script\s+src="firebase-config\.js">\s*<\/script>\s*/g, '');

  // 3b. Strip external CDN scripts in preview mode. They are blocking <script>
  //     tags that can't load inside sandboxed iframe srcdoc (null origin),
  //     preventing ALL subsequent inline JS from executing — the template gets
  //     permanently stuck on its loading screen. Preview doesn't need Three.js,
  //     OrbitControls, or Tween.js. We also stub the globals so code that
  //     references them doesn't throw ReferenceError.
  if (options.preview) {
    result = result.replace(/<script\s+src="https?:\/\/[^"]*">\s*<\/script>\s*/g, '');
    const stubs = `<script>window.THREE=window.THREE||{};window.TWEEN=window.TWEEN||{update:function(){}};window.THREE.OrbitControls=function(){};</script>`;
    // Insert stubs right before the main inline <script> block
    result = result.replace(/(<script>[\s\r\n]*\/\/ ═)/, `${stubs}\n$1`);
  }

  // 4. Update title if provided
  if (title) {
    result = result.replace(/<title>.*?<\/title>/, `<title>${title}</title>`);
  }

  // 5. Rewrite relative asset paths in HTML body so they resolve inside
  //    iframe srcdoc (null origin). Only runs for preview — final output
  //    keeps paths relative because assets are packaged alongside.
  if (baseUrl || assetMap) {
    result = rewriteHtmlAssetPaths(result, baseUrl || '', assetMap || null);
  }

  return result;
}

/**
 * Build the config object from form data + asset paths for final output.
 * Converts asset IDs to relative file paths.
 * Does NOT include demo data — only real customer data.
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
 * Build the config for live preview.
 *
 * Merges demoData (baseline) with formData (customer data).
 * Customer fields that are non-empty override the demo baseline.
 * Internal __ keys are excluded from both sources.
 * Relative asset paths in the merged config are resolved to absolute URLs
 * using opts.baseUrl so they work inside iframe srcdoc (null origin).
 *
 * @param {object} formData  - Customer form data (may contain blob: URLs)
 * @param {object} demoData  - Demo fallback data from demo-data.json
 * @param {object} opts      - { baseUrl: string } — origin + template path, e.g.
 *                             "http://localhost:3000/templates/template-001"
 * @returns {object} Config ready for injectConfig()
 */
export function buildPreviewConfig(formData, demoData = {}, opts = {}) {
  const { baseUrl = '', assetMap = null } = opts;
  const config = {};

  // 1. Baseline: demo data (non-internal keys, shallow copy)
  for (const [k, v] of Object.entries(demoData)) {
    if (k.startsWith('__')) continue;
    config[k] = Array.isArray(v) ? [...v] : v;
  }

  // 2. Override with non-empty customer fields
  for (const [k, v] of Object.entries(formData)) {
    if (k.startsWith('__')) continue;
    
    if (Array.isArray(v) && Array.isArray(config[k])) {
      // Merge array element by element to preserve demo data for unmodified slots
      for (let i = 0; i < Math.max(v.length, config[k].length); i++) {
        const userItem = v[i];
        if (!isEmptyPreviewValue(userItem)) {
          if (typeof userItem === 'object' && userItem !== null && typeof config[k][i] === 'object' && config[k][i] !== null) {
            const mergedItem = { ...config[k][i] };
            for (const [subK, subV] of Object.entries(userItem)) {
              if (subV !== undefined && subV !== null && subV !== '') {
                mergedItem[subK] = subV;
              }
            }
            config[k][i] = mergedItem;
          } else {
            config[k][i] = userItem;
          }
        }
      }
    } else {
      if (!isEmptyPreviewValue(v)) config[k] = v;
    }
  }

  // 3. Resolve relative paths to absolute URLs so they load inside srcdoc.
  //    assetMap (bundler-resolved URLs) wins; baseUrl is the fallback.
  if (baseUrl || assetMap) {
    for (const k of Object.keys(config)) {
      config[k] = resolveAssetPaths(config[k], baseUrl, assetMap);
    }
  }

  return config;
}

/**
 * Returns true when a value should be treated as "not yet filled" by the customer,
 * triggering a demo-data fallback in the preview config.
 *
 * Exported so tests can import from the production module (not a copy).
 */
export function isEmptyPreviewValue(v) {
  if (v === undefined || v === null) return true;
  if (typeof v === 'string') return v.trim() === '';
  if (Array.isArray(v)) {
    if (v.length === 0) return true;
    // All elements must be empty to consider the array empty
    return v.every(isEmptyPreviewValue);
  }
  if (typeof v === 'object') {
    // Repeater sub-item: empty when all string values are blank
    return Object.values(v).every(sv =>
      sv === undefined || sv === null || String(sv || '').trim() === ''
    );
  }
  return false;
}

// ── Path resolution helpers ────────────────────────────────────────────────

function resolveAssetPaths(value, baseUrl, assetMap) {
  if (Array.isArray(value)) {
    return value.map(item =>
      typeof item === 'string' ? resolveRelativePath(item, baseUrl, assetMap) : item
      // Don't recurse into repeater objects — they have no image paths
    );
  }
  if (typeof value === 'string') return resolveRelativePath(value, baseUrl, assetMap);
  return value;
}

function resolveRelativePath(str, baseUrl, assetMap) {
  if (!str || !str.trim()) return str;
  const t = str.trim();
  // Already absolute: blob:, data:, http(s):// — leave as-is
  if (t.startsWith('blob:') || t.startsWith('data:') || /^https?:\/\//.test(t)) return str;
  // Prefer bundler-resolved URL (works in dev + build inside srcdoc)
  if (assetMap && assetMap[t]) return assetMap[t];
  // Only rewrite strings that are genuinely relative asset paths — never plain
  // text fields like names or titles (otherwise "Kak Reza" → baseUrl + "Kak Reza").
  const looksLikeAsset = /^(\.?\/)?assets\//i.test(t)
    || /\.(svg|png|jpe?g|webp|gif|avif|mp3|wav|ogg|m4a|aac)$/i.test(t);
  if (looksLikeAsset && baseUrl) return baseUrl.replace(/\/$/, '') + '/' + t;
  return str;
}

/**
 * Rewrite relative asset paths hardcoded in template HTML so they load
 * inside an iframe srcdoc (which has a null origin).
 *
 * Covers:
 *   - src="./assets/..." and src="assets/..."
 *   - href="./assets/..."
 *   - url(./assets/...) and url("./assets/...") in inline CSS
 */
function rewriteHtmlAssetPaths(html, baseUrl, assetMap) {
  function resolve(relPath) {
    if (assetMap && assetMap[relPath]) return assetMap[relPath];
    if (baseUrl) return baseUrl.replace(/\/$/, '') + '/' + relPath;
    return null;
  }

  // 1. src="./assets/..." or href="./assets/..."
  let result = html.replace(
    /((?:src|href)\s*=\s*["'])(\.\/)?(assets\/[^"']+)(["'])/gi,
    (match, before, _dotSlash, assetPath, endQuote) => {
      const url = resolve(assetPath);
      return url ? `${before}${url}${endQuote}` : match;
    }
  );

  // 2. url(./assets/...) or url("./assets/...") in inline/embedded CSS
  result = result.replace(
    /(url\(\s*["']?)(\.\/)?(assets\/[^"')]+)(["']?\s*\))/gi,
    (match, before, _dotSlash, assetPath, after) => {
      const url = resolve(assetPath);
      return url ? `${before}${url}${after}` : match;
    }
  );

  return result;
}

// ── Utilities used by buildFinalConfig ────────────────────────────────────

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
