// ============================================
// LoveKu Editor — Main Entry Point
// ============================================
// Buyer-facing wizard for filling template data.

import './styles/editor.css';
import { createStore } from '@core/store.js';
import { eventBus, Events } from '@core/event-bus.js';
import { templateEngine } from '@core/template-engine.js';
import { assetManager } from '@core/asset-manager.js';
import { processImage, formatFileSize } from '@media/image-pipeline.js';
import { createPackage, getPackageFileName, downloadBlob } from '@package-format/index.js';
import { previewEngine } from '@template-runtime/preview-engine.js';
import { schemaValidator } from '@core/schema-validator.js';
import { escapeHtml } from '@core/sanitizer.js';
import {
  createPreviewDebounce,
  resolvePreviewTarget,
  showPreviewError,
  createOverlayKeyHandler,
} from './preview-helpers.js';

// Store is created lazily in init() — key is isolated per orderId+templateId
let store = null;

// ============================================
// State
// ============================================
let currentStep = 1;
let totalSteps = 10;
let orderId = '';
let templateId = '';
let selectedTemplate = null;
let formData = {};
let projectId = '';
let autosaveTimer = null;
let hasUnsavedChanges = false;

// Single debounce controller — cancel() is called in goToStep to discard stale updates
const _previewDebounce = createPreviewDebounce(300);

// Inline line icons (currentColor) — replaces emoji for a clean, premium look.
const ICONS = {
  eye: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
  phone: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="2.5"/><path d="M11 18h2"/></svg>',
  monitor: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
  expand: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V5a1 1 0 0 1 1-1h4M20 9V5a1 1 0 0 0-1-1h-4M4 15v4a1 1 0 0 0 1 1h4M20 15v4a1 1 0 0 1-1 1h-4"/></svg>',
  back: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  next: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  download: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v10m0 0l-4-4m4 4l4-4M5 19h14"/></svg>',
  camera: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="3.2"/></svg>',
  music: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l10-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/></svg>',
  heart: '<svg class="ic-heart" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21S4 14.5 4 8.8C4 5.6 6.4 4 8.6 4c1.5 0 2.7.8 3.4 2 .7-1.2 1.9-2 3.4-2C17.6 4 20 5.6 20 8.8 20 14.5 12 21 12 21Z"/></svg>',
};

// Owner order links shown at the final step (edit these for production).
const LOVEKU_LYNK_URL = 'https://lynk.id/loveku';
const LOVEKU_ADMIN_WA = '6281234567890';

/**
 * Create (or re-create) the draft store isolated to the given orderId+templateId.
 * Uses a session anchor in localStorage so the same draft survives page reloads
 * without re-specifying URL params.
 */
function initProjectStore(oid, tid) {
  const key = (oid && tid)
    ? `loveku-editor-${oid}-${tid}`
    : `loveku-editor-${oid || 'draft'}`;
  store = createStore(key);
  // Update session anchor so next load can restore without URL params
  try {
    localStorage.setItem('loveku-editor-session', JSON.stringify({ orderId: oid, templateId: tid }));
  } catch (_) { /* best-effort */ }
  return store;
}

// ============================================
// Init
// ============================================
async function init() {
  // 1. Resolve orderId + templateId from URL params first, then session anchor
  const params = new URLSearchParams(window.location.search);
  const urlOrderId = params.get('order');
  const urlTemplateId = params.get('template');

  let resolvedOrderId = urlOrderId;
  let resolvedTemplateId = urlTemplateId;

  if (!resolvedOrderId || !resolvedTemplateId) {
    try {
      const session = JSON.parse(localStorage.getItem('loveku-editor-session') || 'null');
      if (session) {
        resolvedOrderId = resolvedOrderId || session.orderId || '';
        resolvedTemplateId = resolvedTemplateId || session.templateId || '';
      }
    } catch (_) { /* malformed session */ }
  }

  orderId = resolvedOrderId || `WL-${Date.now().toString(36).toUpperCase()}`;
  templateId = resolvedTemplateId || '';

  // 2. Create isolated store — different orderId or templateId → different store key
  initProjectStore(orderId, templateId);

  // 3. projectId includes templateId so IndexedDB assets are also isolated
  projectId = templateId ? `editor-${orderId}-${templateId}` : `editor-${orderId}`;

  // Init IndexedDB
  try {
    await assetManager.init('loveku-editor-assets');
  } catch (e) {
    console.warn('AssetManager init failed:', e);
  }

  // Load templates
  await templateEngine.loadTemplates();

  // Restore state from isolated store
  const savedStep = store.get('currentStep');
  const savedFormData = store.get('formData');

  if (savedFormData && templateId) {
    formData = savedFormData;
    currentStep = savedStep || 1;
  }

  if (templateId) {
    selectedTemplate = templateEngine.getById(templateId);
    if (selectedTemplate && !savedFormData) {
      formData = templateEngine.getDefaultData(templateId);
    }
  }

  if (selectedTemplate) {
    await rebuildAssetBlobUrlsFromIndexedDB();
  }

  // Beforeunload warning
  window.addEventListener('beforeunload', (e) => {
    if (hasUnsavedChanges) {
      e.preventDefault();
      e.returnValue = 'Ada perubahan yang belum disimpan.';
    }
  });

  render();
}

// ============================================
// Autosave
// ============================================
function triggerAutosave() {
  hasUnsavedChanges = true;
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => {
    store.set('formData', formData);
    store.set('currentStep', currentStep);
    store.save();
    hasUnsavedChanges = false;
    updateSaveStatus('Tersimpan');
  }, 1000);
}

function updateSaveStatus(text) {
  const el = document.getElementById('save-status');
  if (el) el.textContent = `✓ ${text}`;
}

async function rebuildAssetBlobUrlsFromIndexedDB() {
  const schema = templateEngine.getSchema(templateId);
  if (!schema || !projectId || !assetManager.db) return;

  const projectAssets = await assetManager.getProjectAssets(projectId);

  for (const field of schema.fields || []) {
    if (field.type === 'image_array') {
      const fieldAssets = projectAssets
        .filter(asset => asset.fieldKey === field.key && asset.type === 'image')
        .sort((a, b) => (a.index || 0) - (b.index || 0));

      if (fieldAssets.length === 0) {
        formData[field.key] = [];
        formData[`__assets_${field.key}`] = [];
        continue;
      }

      const refs = [];
      const meta = [];
      for (const asset of fieldAssets) {
        const blobUrl = await assetManager.getBlobUrl(asset.id);
        if (!blobUrl) continue;
        const index = asset.index || 0;
        refs[index] = blobUrl;
        meta[index] = {
          assetId: asset.id,
          blobUrl,
          fileName: asset.fileName,
          size: asset.size,
          processedSize: asset.size,
        };
      }
      formData[field.key] = refs;
      formData[`__assets_${field.key}`] = meta;
    }

    if (field.type === 'audio') {
      const audioAsset = projectAssets
        .filter(asset => asset.fieldKey === field.key && asset.type === 'audio')
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0];

      if (!audioAsset) {
        formData[field.key] = '';
        delete formData[`__asset_${field.key}`];
        continue;
      }

      const blobUrl = await assetManager.getBlobUrl(audioAsset.id);
      formData[field.key] = blobUrl || '';
      formData[`__asset_${field.key}`] = {
        assetId: audioAsset.id,
        blobUrl,
        fileName: audioAsset.fileName,
        originalName: audioAsset.originalName,
        size: audioAsset.size,
        mimeType: audioAsset.mimeType,
      };
    }
  }

  store.set('formData', formData);
  store.save();
}

// ============================================
// Render
// ============================================
function render() {
  const app = document.getElementById('app');

  // No template selected → show template picker
  if (!selectedTemplate) {
    renderTemplatePicker(app);
    return;
  }

  const schema = templateEngine.getSchema(templateId);
  const progress = calculateProgress(schema);

  app.innerHTML = `
    <div class="editor-app">
      ${renderHeader()}
      <div class="editor-body">
        <div class="editor-form-col">
          <div class="progress-bar-container">
            <div class="progress-bar-fill" style="width: ${progress}%"></div>
          </div>
          ${renderStepIndicator()}
          <div class="editor-content" id="step-content">
            ${renderCurrentStep(schema)}
          </div>
          <div class="mini-preview-container" id="mini-preview-container">
            <button class="mini-preview-toggle" id="mini-preview-toggle"
              aria-expanded="false" aria-controls="mini-preview-body">
              <span>${ICONS.eye} Lihat Preview</span>
              <span class="mini-preview-chevron" aria-hidden="true">▼</span>
            </button>
            <div id="mini-preview-body" hidden>
              <div class="preview-error" id="preview-error-mini" hidden></div>
              <iframe id="mini-preview-iframe" sandbox="allow-scripts"
                title="Mini preview website" class="mini-preview-iframe"></iframe>
            </div>
          </div>
          ${renderFooter(schema)}
        </div>
        <div class="editor-preview-col" id="editor-preview-col">
          <div class="preview-side-panel">
            <div class="preview-side-toolbar">
              <span class="preview-side-title">Preview Langsung</span>
              ${hasDemoFallback() ? '<span class="preview-demo-badge" title="Preview menggunakan contoh demo untuk field yang belum diisi. Data contoh tidak masuk export.">demo</span>' : ''}
              <div class="preview-side-controls">
                <div class="preview-mode-toggle">
                  <button class="preview-mode-btn active" data-mode="mobile" aria-label="Mode HP">${ICONS.phone} HP</button>
                  <button class="preview-mode-btn" data-mode="desktop" aria-label="Mode Desktop">${ICONS.monitor}</button>
                </div>
                <button class="preview-side-fullscreen" id="btn-side-fullscreen" aria-label="Buka layar penuh">${ICONS.expand}</button>
              </div>
            </div>
            <div class="preview-error" id="preview-error" hidden></div>
            <div class="preview-side-iframe-wrap mode-mobile" id="preview-side-wrap">
              <iframe id="preview-side-iframe" sandbox="allow-scripts"
                title="Preview website"></iframe>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="toast-container" id="toast-container"></div>
  `;

  mountCurrentStep(schema);
  initPreviewPanel();
}

// ============================================
// Live Preview
// ============================================

/**
 * Build options for forceUpdate:
 * - demoData: baseline content from demo-data.json (fills empty customer fields in preview)
 * - baseUrl:  resolves relative asset paths (e.g. fallback SVGs) to absolute URLs
 *             so they load correctly inside iframe srcdoc (null origin)
 *
 * Demo data is ONLY used in preview — never stored in formData, never exported.
 */
function getPreviewOptions() {
  const origin = window.location.origin;
  // Bundler-resolved asset URLs (absolute) so demo photos load inside the
  // preview srcdoc in both dev and build — the editor server does not serve /templates.
  const rawMap = templateEngine.getAssetUrlMap(templateId) || {};
  const assetMap = {};
  for (const [path, url] of Object.entries(rawMap)) {
    assetMap[path] = /^(https?:|blob:|data:)/.test(url) ? url : new URL(url, origin).href;
  }
  return {
    demoData: templateEngine.getDemoData(templateId) || {},
    baseUrl: `${origin}/templates/${templateId}`,
    assetMap,
    previewSection: STEP_PREVIEW_SECTION[currentStep] || 'intro',
  };
}

// Wizard step → template section, so the preview jumps to what's being edited
// (and skips loading/PIN) instead of restarting from the beginning each time.
const STEP_PREVIEW_SECTION = {
  1: 'intro',          // names, title, opening
  2: 'pin',            // PIN + special date — show the PIN screen (testable)
  3: 'scrapbook-1',    // gallery 1
  4: 'scrapbook-2',    // gallery 2
  5: 'timeline',       // timeline
  6: 'love-letter',    // love letter
  7: 'activity',       // activity
  8: 'universe',       // universe photos (near the end, like the website)
  9: 'ending',         // music + whatsapp → ending (WA button lives here)
  10: 'ending',        // review
};

/**
 * Returns true when at least one required field has no customer-provided value,
 * meaning the preview is showing demo data for that field.
 */
function hasDemoFallback() {
  if (!templateId) return false;
  if (!templateEngine.getDemoData(templateId)) return false;
  const schema = templateEngine.getSchema(templateId);
  if (!schema) return false;
  return schema.fields.some(f => {
    if (!f.required) return false;
    const v = formData[f.key];
    if (v === undefined || v === null || v === '') return true;
    if (Array.isArray(v) && v.length === 0) return true;
    if (Array.isArray(v) && v.every(item =>
      item === undefined || item === null || String(item || '').trim() === '' ||
      (item && typeof item === 'object' && Object.values(item).every(sv => String(sv || '').trim() === ''))
    )) return true;
    return false;
  });
}

function schedulePreviewUpdate() {
  if (!selectedTemplate || !templateId) return;
  _previewDebounce.schedule(() => {
    // Re-resolve inside callback — DOM may have changed during the 300 ms delay
    const target = resolvePreviewTarget();
    if (!target) return;
    // Skip hidden iframes (e.g. mobile side panel, or mini-preview collapsed) so
    // we never run the template (incl. 3D) off-screen — important on phones.
    if (target.offsetParent === null) return;
    previewEngine.bindIframe(target);
    previewEngine.forceUpdate(templateId, formData, getPreviewOptions())
      .catch(err => showPreviewError('preview-error', err));
  });
}

function initPreviewPanel() {
  if (!selectedTemplate || !templateId) return;

  // Side panel mode toggle (desktop)
  document.querySelectorAll('.preview-side-panel .preview-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.preview-side-panel .preview-mode-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const wrap = document.getElementById('preview-side-wrap');
      if (wrap) wrap.className = `preview-side-iframe-wrap mode-${btn.dataset.mode}`;
    });
  });

  // Fullscreen button from side panel
  document.getElementById('btn-side-fullscreen')?.addEventListener('click', (e) => openPreview(e.currentTarget));

  // Mobile mini preview toggle
  const toggleBtn = document.getElementById('mini-preview-toggle');
  const miniBody = document.getElementById('mini-preview-body');
  if (toggleBtn && miniBody) {
    toggleBtn.addEventListener('click', () => {
      const expanded = toggleBtn.getAttribute('aria-expanded') === 'true';
      const nowOpen = !expanded;
      toggleBtn.setAttribute('aria-expanded', String(nowOpen));
      miniBody.hidden = !nowOpen;
      if (nowOpen) schedulePreviewUpdate();
    });
  }

  // Render the live preview panel — top on mobile, side on desktop (both visible).
  const sideIframe = document.getElementById('preview-side-iframe');
  if (sideIframe) {
    previewEngine.setVisible(true);
    previewEngine.bindIframe(sideIframe);
    previewEngine.forceUpdate(templateId, formData, getPreviewOptions())
      .catch(err => showPreviewError('preview-error', err));
  }

  // Mobile: shrink the preview to fit (no internal scroll, no black gutter).
  initMobilePreviewScale();
}

// Inline mini preview: a clean phone-screen WINDOW. The template's first viewport
// (intro section) is rendered at logical 390 wide and shown at ~92% container
// width (readable, near 1:1), then the visible band is CLIPPED to ~300–360px
// (capped at 55dvh) — a tidy crop, never a full-page shrink. The crop is centered
// on the viewport middle (where the intro card sits) so there is no empty gutter.
const PREVIEW_VW = 390;           // logical phone width (ratio base)
const PREVIEW_VH = 844;           // logical phone height (one viewport)
const PREVIEW_WIDTH_RATIO = 0.92; // box width ≈ 92% of container, centered
const PREVIEW_IDEAL_H = 340;      // box height target (300–360 band)
const PREVIEW_MAX_DVH = 0.55;     // …never taller than 55dvh on short screens

// Bound once: viewport listener (height/rotation) + ResizeObserver (container width).
let previewScaleListenerBound = false;
let previewResizeObserver = null;
let _lastPreviewBox = '';

/**
 * Mobile only: render the first template viewport (390 wide) at ~92% container
 * width — readable, not 1:1-tiny — then clip a centered band to ~300–360px tall
 * (≤55dvh). Only the first screen shows; the page is never measured (no
 * scrollHeight) nor shrunk whole. The iframe is non-interactive
 * (pointer-events:none) + scrolling="no", so there is no inner scrollbar and no
 * nested scroll; the wrapper overflow:hidden clips the crop.
 *
 * Desktop is untouched: off mobile widths the inline styles + scrolling attr are
 * cleared so the existing desktop CSS (scrollable side panel) governs.
 */
function applyMobilePreviewScale() {
  const iframe = document.getElementById('preview-side-iframe');
  const wrap = document.getElementById('preview-side-wrap');
  if (!iframe || !wrap) return;

  const isMobile = window.matchMedia('(max-width: 899px)').matches;
  if (!isMobile) {
    iframe.style.cssText = '';
    wrap.style.cssText = '';
    iframe.removeAttribute('scrolling'); // restore scrollable desktop preview
    _lastPreviewBox = '';
    return;
  }

  const col = document.getElementById('editor-preview-col');
  const containerW = (col ? col.clientWidth : window.innerWidth);
  const innerH = window.innerHeight || PREVIEW_VH;

  // Width-driven scale → phone rendered at ~92% container (readable, near 1:1).
  const scale = Math.min((PREVIEW_WIDTH_RATIO * containerW) / PREVIEW_VW, 1);
  const boxW = Math.round(PREVIEW_VW * scale);

  // Clip height to the 300–360 band, ≤55dvh, and never beyond the scaled page.
  const scaledH = PREVIEW_VH * scale;
  const boxH = Math.round(Math.min(PREVIEW_IDEAL_H, innerH * PREVIEW_MAX_DVH, scaledH));

  // Center the crop on the viewport middle (the intro card) → no empty gutter.
  const offset = Math.max(0, Math.round((scaledH - boxH) / 2));

  // Skip redundant writes so the ResizeObserver can't churn (guards re-entrancy).
  const key = `${boxW}x${boxH}x${offset}`;
  if (key === _lastPreviewBox) return;
  _lastPreviewBox = key;

  // Wrapper = the visible crop window: centered, clipped.
  wrap.style.position = 'relative';
  wrap.style.width = boxW + 'px';
  wrap.style.height = boxH + 'px';
  wrap.style.margin = '0 auto';
  wrap.style.overflow = 'hidden';
  wrap.style.borderRadius = '14px';

  // Iframe = full phone viewport, shifted up so its middle shows, then scaled.
  iframe.style.position = 'absolute';
  iframe.style.top = (-offset) + 'px';
  iframe.style.left = '0';
  iframe.style.width = PREVIEW_VW + 'px';
  iframe.style.height = PREVIEW_VH + 'px';
  iframe.style.border = 'none';
  iframe.style.transformOrigin = 'top left';
  iframe.style.transform = `scale(${scale})`;
  iframe.style.pointerEvents = 'none';    // non-interactive → no nested scroll
  iframe.setAttribute('scrolling', 'no'); // no internal scrollbar
}

/**
 * Applies the fit now and binds a single ResizeObserver on the preview container
 * so it auto-refits when the container width changes (rotation, layout shifts) —
 * lighter and more reliable than rAF/timeout guesses. A viewport listener still
 * covers height-only changes (mobile URL bar show/hide) the observer can't see.
 */
function initMobilePreviewScale() {
  applyMobilePreviewScale();

  const col = document.getElementById('editor-preview-col');
  if (col && typeof ResizeObserver !== 'undefined') {
    if (!previewResizeObserver) {
      previewResizeObserver = new ResizeObserver(() => applyMobilePreviewScale());
    } else {
      previewResizeObserver.disconnect();
    }
    previewResizeObserver.observe(col);
  } else {
    // No ResizeObserver: a single late pass in case the column width wasn't final.
    setTimeout(applyMobilePreviewScale, 60);
  }

  if (!previewScaleListenerBound) {
    previewScaleListenerBound = true;
    const reapply = () => applyMobilePreviewScale();
    window.addEventListener('resize', reapply, { passive: true });
    window.addEventListener('orientationchange', reapply, { passive: true });
  }
}

function renderHeader() {
  const templateName = selectedTemplate ? escapeHtml(selectedTemplate.name) : '';
  return `
    <header class="editor-header">
      <div class="editor-logo"><span class="editor-logo-heart">${ICONS.heart}</span> LoveKu</div>
      <div class="editor-meta">
        <div class="editor-meta-template">${templateName}</div>
        <div class="editor-meta-order">${escapeHtml(orderId)}</div>
      </div>
    </header>
  `;
}

function renderStepIndicator() {
  const steps = [];
  for (let i = 1; i <= totalSteps; i++) {
    const cls = i === currentStep ? 'active' : (i < currentStep ? 'completed' : '');
    steps.push(`<div class="step-dot ${cls}">${i < currentStep ? '✓' : i}</div>`);
    if (i < totalSteps) {
      steps.push(`<div class="step-connector ${i < currentStep ? 'completed' : ''}"></div>`);
    }
  }
  return `<div class="step-indicator">${steps.join('')}</div>`;
}

function renderFooter(schema) {
  const isFirst = currentStep === 1;
  const isLast = currentStep === totalSteps; // step 9
  const isPreview = currentStep === (totalSteps - 1); // step 8 triggers preview mode
  const canExport = !isLast || isExportReady(schema);

  return `
    <footer class="editor-footer">
      <div class="footer-left">
        ${!isFirst ? `<button class="btn btn-secondary btn-sm" id="btn-prev">${ICONS.back} Kembali</button>` : '<div></div>'}
      </div>
      <div class="footer-center">
        <div class="footer-step-text">Langkah ${currentStep} dari ${totalSteps}</div>
      </div>
      <div class="footer-right">
        ${isPreview ? `<button class="btn btn-primary btn-sm" id="btn-next">Lanjut ${ICONS.next}</button>` :
          isLast ? `<button class="btn btn-primary btn-sm" id="btn-export">${ICONS.download} Unduh Data</button>` :
          `<button class="btn btn-primary btn-sm" id="btn-next">Lanjut ${ICONS.next}</button>`}
        ${currentStep < totalSteps ? `<button class="btn-icon" id="btn-preview-quick" title="Lihat preview layar penuh" aria-label="Lihat preview layar penuh">${ICONS.eye}</button>` : ''}
      </div>
    </footer>
  `;
}

// ============================================
// Step Rendering
// ============================================
function renderCurrentStep(schema) {
  const wizardSteps = schema?.wizardSteps || [];
  const stepInfo = wizardSteps.find(s => s.step === currentStep);
  const title = stepInfo?.title || `Langkah ${currentStep}`;
  const desc = stepInfo?.description || '';

  switch (currentStep) {
    case 1: return renderStep1(schema, title, desc);
    case 2: return renderStep2(schema, title, desc);
    case 3: return renderStep3(schema, title, desc);
    case 4: return renderStep4(schema, title, desc);
    case 5: return renderStep5(schema, title, desc);
    case 6: return renderStep6(schema, title, desc);
    case 7: return renderStep7(schema, title, desc);
    case 8: return renderStep8(schema, title, desc);
    case 9: return renderStep9(schema, title, desc);
    case 10: return renderStep10(schema, title, desc);
    default: return '<p>Langkah tidak ditemukan</p>';
  }
}

// Step 1: Nama & Pembuka
function renderStep1(schema, title, desc) {
  return renderFieldGroups(schema, ['identity'], title, desc);
}

// Step 2: PIN & Tanggal Spesial
function renderStep2(schema, title, desc) {
  return renderFieldGroups(schema, ['secret'], title, desc);
}

// Step 3: Foto Kenangan Pertama
function renderStep3(schema, title, desc) {
  return renderFieldGroups(schema, ['page1'], title, desc);
}

// Step 4: Foto Kenangan Kedua
function renderStep4(schema, title, desc) {
  return renderFieldGroups(schema, ['page2'], title, desc);
}

// Step 5: Timeline (matches website order: universe is near the end)
function renderStep5(schema, title, desc) {
  return renderFieldGroups(schema, ['timeline'], title, desc);
}

// Step 6: Surat Cinta
function renderStep6(schema, title, desc) {
  return renderFieldGroups(schema, ['loveletter'], title, desc);
}

// Step 7: Pilihan Kegiatan
function renderStep7(schema, title, desc) {
  return renderFieldGroups(schema, ['activity'], title, desc);
}

// Step 8: Foto Universe (second-to-last section in the website flow)
function renderStep8(schema, title, desc) {
  return renderFieldGroups(schema, ['universe-photos'], title, desc);
}

// Step 9: Musik + WhatsApp
function renderStep9(schema, title, desc) {
  return renderFieldGroups(schema, ['music', 'whatsapp'], title, desc);
}

// Step 10: Preview & Export
function renderStep10(schema, title, desc) {
  const validation = schema ? schemaValidator.validate(formData, schema) : { valid: true, errors: [] };

  const checks = [];
  // Check required fields
  const requiredFields = schema?.fields?.filter(f => f.required) || [];
  for (const field of requiredFields) {
    const value = formData[field.key];
    const filled = isFieldFilled(field, value);
    checks.push({
      label: field.label,
      status: filled ? 'ok' : 'error',
      icon: filled ? '✓' : '✕'
    });
  }

  return `
    <h2 class="step-title">${escapeHtml(title)}</h2>
    <p class="step-description">Pastikan semua data sudah benar sebelum mengunduh.</p>
    <div class="export-summary">
      <div class="export-icon">${ICONS.download}</div>
      <div class="export-title">Data Website Siap Diunduh</div>
      <div class="export-desc">
        Setelah diunduh, kirim file <strong>.loveku</strong> ke admin LoveKu melalui WhatsApp.
      </div>
      <div class="export-checklist">
        ${checks.map(c => `
          <div class="export-check-item">
            <div class="export-check-icon ${c.status}">${c.icon}</div>
            <span>${escapeHtml(c.label)}</span>
          </div>
        `).join('')}
      </div>
      ${!validation.valid ? `
        <p class="text-sm" style="color: var(--color-error); margin-bottom: var(--space-md);">
          Masih ada ${validation.errors.length} data yang belum lengkap.
        </p>
      ` : '<p class="text-sm" style="color:var(--color-success);margin-bottom:var(--space-md);">✓ Semua data lengkap — siap diunduh!</p>'}
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-bottom:12px;">
        <button class="btn btn-secondary" id="btn-open-preview">${ICONS.eye} Preview Dulu</button>
        <button class="btn btn-primary" id="btn-export" ${validation.valid ? '' : 'disabled'}>
          ${ICONS.download} Unduh Data Website
        </button>
      </div>
      <p class="text-xs text-muted">Sudah diunduh? Lanjut 2 langkah di bawah biar website-nya online 👇</p>
    </div>

    <div class="order-cta">
      <div class="order-cta-head">
        <span class="order-cta-heart">${ICONS.heart}</span>
        <div>
          <div class="order-cta-title">Tinggal selangkah bikin dia baper 💝</div>
          <div class="order-cta-sub">Desainmu sudah jadi & gratis. Aktifkan biar berubah jadi <strong>link rahasia ber-PIN</strong> yang bisa langsung kamu kirim ke dia.</div>
        </div>
      </div>
      <ol class="order-steps">
        <li><strong>Bayar paket di Lynk.id</strong> — sekali bayar, website online selamanya.</li>
        <li><strong>Konfirmasi + kirim file</strong> — chat admin di WhatsApp, kirim bukti bayar Lynk &amp; file <strong>.loveku</strong> ini.</li>
        <li><strong>Duduk manis</strong> — website kamu online maks. 1×24 jam, tinggal kasih linknya 🎁</li>
      </ol>
      <div class="order-cta-actions">
        <a href="${LOVEKU_LYNK_URL}" target="_blank" rel="noopener" class="btn btn-primary">1. Bayar di Lynk.id</a>
        <a href="https://wa.me/${LOVEKU_ADMIN_WA}?text=${encodeURIComponent('Halo admin LoveKu! Aku sudah bayar di Lynk.id dan sudah buat desain website-nya. Ini bukti bayar + file .loveku-ku ya 💕')}" target="_blank" rel="noopener" class="btn btn-whatsapp">2. Konfirmasi & Kirim ke Admin</a>
      </div>
      <p class="order-cta-note">Bayar dulu di Lynk.id, lalu konfirmasi ke admin sambil kirim file-nya. Dijamin aman 💖</p>
    </div>
  `;
}

// ============================================
// Field Rendering Helpers
// ============================================
function renderFieldGroups(schema, groupKeys, title, desc) {
  if (!schema) return '<p>Schema tidak ditemukan</p>';

  const groups = (schema.groups || [])
    .filter(g => groupKeys.includes(g.key))
    .sort((a, b) => a.order - b.order);

  let html = `<h2 class="step-title">${escapeHtml(title)}</h2>`;
  html += `<p class="step-description">${escapeHtml(desc)}</p>`;

  for (const group of groups) {
    const fields = schema.fields.filter(f => f.group === group.key);
    for (const field of fields) {
      html += renderField(field);
    }
  }
  return html;
}

function renderField(field) {
  const value = formData[field.key] ?? field.default ?? '';
  const required = field.required ? '<span class="required">*</span>' : '';

  switch (field.type) {
    case 'text':
      return `
        <div class="form-group">
          <label class="form-label" for="field-${field.key}">${escapeHtml(field.label)}${required}</label>
          <input type="text" class="form-input" id="field-${field.key}" data-key="${field.key}"
            value="${escapeHtml(String(value || ''))}"
            placeholder="${escapeHtml(field.placeholder || field.label + '...')}">
          ${field.hint ? `<div class="form-hint">${escapeHtml(field.hint)}</div>` : ''}
        </div>`;

    case 'textarea':
      return `
        <div class="form-group">
          <label class="form-label" for="field-${field.key}">${escapeHtml(field.label)}${required}</label>
          <textarea class="form-textarea" id="field-${field.key}" data-key="${field.key}"
            placeholder="${escapeHtml(field.placeholder || field.label + '...')}">${escapeHtml(String(value || ''))}</textarea>
        </div>`;

    case 'number':
      return `
        <div class="form-group">
          <label class="form-label" for="field-${field.key}">${escapeHtml(field.label)}</label>
          <input type="number" class="form-input" id="field-${field.key}" data-key="${field.key}"
            value="${value}" min="${field.min || 0}" max="${field.max || 99}">
        </div>`;

    case 'boolean':
      return `
        <div class="form-group">
          <label class="form-label" style="display:flex;align-items:center;gap:8px;cursor:pointer;">
            <input type="checkbox" id="field-${field.key}" data-key="${field.key}" data-type="boolean"
              ${value ? 'checked' : ''} style="width:18px;height:18px;">
            ${escapeHtml(field.label)}
          </label>
        </div>`;

    case 'select':
      const options = (field.options || []).map(opt =>
        `<option value="${escapeHtml(opt)}" ${value === opt ? 'selected' : ''}>${escapeHtml(opt)}</option>`
      ).join('');
      return `
        <div class="form-group">
          <label class="form-label" for="field-${field.key}">${escapeHtml(field.label)}</label>
          <select class="form-select" id="field-${field.key}" data-key="${field.key}">${options}</select>
        </div>`;

    case 'date':
      return `
        <div class="form-group">
          <label class="form-label" for="field-${field.key}">${escapeHtml(field.label)}</label>
          <input type="date" class="form-input" id="field-${field.key}" data-key="${field.key}" value="${value || ''}">
        </div>`;

    case 'image_array':
      return renderImageArray(field);

    case 'audio':
      return renderAudioField(field);

    case 'text_array':
      return renderTextArray(field);

    case 'repeater':
      return renderRepeater(field);

    default:
      return `
        <div class="form-group">
          <label class="form-label">${escapeHtml(field.label)}</label>
          <input type="text" class="form-input" data-key="${field.key}" value="${escapeHtml(String(value || ''))}">
        </div>`;
  }
}

function renderImageArray(field) {
  const count = field.count || 2;
  const currentAssets = formData[`__assets_${field.key}`] || [];
  const hints = Array.isArray(field.hints) ? field.hints : [];
  let slots = '';

  for (let i = 0; i < count; i++) {
    const asset = currentAssets[i];
    const hasImg = !!asset;
    const slotLabel = hints[i] || `Foto ${i + 1}`;
    slots += `
      <div class="image-slot ${hasImg ? 'has-image' : ''}" data-field="${field.key}" data-index="${i}">
        ${hasImg ? `<img src="${asset.blobUrl}" alt="${escapeHtml(slotLabel)}">` : ''}
        ${hasImg ? `<div class="image-slot-size">${formatFileSize(asset.processedSize || asset.size || 0)}</div>` : ''}
        <button class="image-slot-remove" data-field="${field.key}" data-index="${i}" aria-label="Hapus ${escapeHtml(slotLabel)}">✕</button>
        ${!hasImg ? `<div class="image-slot-icon">${ICONS.camera}</div><div class="image-slot-label" style="font-size:0.7rem;text-align:center;padding:0 4px;">${escapeHtml(slotLabel)}</div>` : ''}
        <input type="file" accept="${field.accept || 'image/*'}" style="position:absolute;inset:0;opacity:0;cursor:pointer;"
          data-field="${field.key}" data-index="${i}" class="image-file-input" aria-label="Upload ${escapeHtml(slotLabel)}">
      </div>`;
  }

  return `
    <div class="form-group">
      <label class="form-label">${escapeHtml(field.label)}${field.required ? '<span class="required">*</span>' : ''}</label>
      ${field.hint ? `<div class="form-hint">${escapeHtml(field.hint)}</div>` : ''}
      <div class="image-grid">${slots}</div>
      <div class="form-hint">Foto akan otomatis diperkecil dan dikonversi ke WebP.</div>
    </div>`;
}

function renderAudioField(field) {
  const audioAsset = formData[`__asset_${field.key}`];
  const hasFile = !!audioAsset;

  return `
    <div class="form-group">
      <label class="form-label">${escapeHtml(field.label)}</label>
      <div class="audio-upload ${hasFile ? 'has-file' : ''}" id="audio-zone-${field.key}">
        ${hasFile ? `
          <div class="audio-info">
            <div class="audio-info-icon">${ICONS.music}</div>
            <div class="audio-info-name">${escapeHtml(audioAsset.originalName || 'Audio')}</div>
            <div class="audio-info-duration">${formatFileSize(audioAsset.size || 0)}</div>
            <button class="btn btn-sm btn-secondary" id="audio-remove-${field.key}">Ganti</button>
          </div>
        ` : `
          <div class="audio-upload-icon">${ICONS.music}</div>
          <div class="audio-upload-text">Ketuk untuk memilih file musik</div>
          <div class="audio-upload-hint">MP3, M4A, WAV, OGG</div>
        `}
        <input type="file" accept="${field.accept || 'audio/*'}" style="position:absolute;inset:0;opacity:0;cursor:pointer;${hasFile ? 'display:none' : ''}"
          data-field="${field.key}" class="audio-file-input" aria-label="Upload musik">
      </div>
    </div>`;
}

function renderTextArray(field) {
  const items = Array.isArray(formData[field.key]) ? formData[field.key] : (field.default || []);
  const count = field.count || items.length || 3;
  const hints = Array.isArray(field.hints) ? field.hints : [];
  let inputs = '';

  for (let i = 0; i < count; i++) {
    const hintText = hints[i] ? ` placeholder="${escapeHtml(hints[i])}"` : ` placeholder="Item ${i + 1}..."`;
    inputs += `
      <input type="text" class="form-input text-array-item" data-key="${field.key}" data-index="${i}"
        value="${escapeHtml(String(items[i] || ''))}"${hintText} style="margin-bottom: 6px;">`;
  }

  return `
    <div class="form-group">
      <label class="form-label">${escapeHtml(field.label)}${field.required ? '<span class="required">*</span>' : ''}</label>
      ${field.hint ? `<div class="form-hint">${escapeHtml(field.hint)}</div>` : ''}
      ${inputs}
    </div>`;
}

function renderRepeater(field) {
  const count = field.count || 1;
  const items = Array.isArray(formData[field.key]) ? formData[field.key] : [];
  const subFields = field.fields || [];
  const itemLabel = field.itemLabel || 'Item';
  const required = field.required ? '<span class="required">*</span>' : '';

  let html = `
    <div class="form-group repeater-group">
      <label class="form-label">${escapeHtml(field.label)}${required}</label>
      ${field.hint ? `<div class="form-hint">${escapeHtml(field.hint)}</div>` : ''}`;

  for (let i = 0; i < count; i++) {
    const item = items[i] || {};
    html += `
      <div class="repeater-item" style="border:1px solid var(--color-border);border-radius:8px;padding:12px;margin-bottom:12px;">
        <div style="font-size:0.75rem;font-weight:600;color:var(--color-primary);margin-bottom:8px;text-transform:uppercase;letter-spacing:0.5px;">
          ${escapeHtml(itemLabel)} ${i + 1}
        </div>`;

    for (const sf of subFields) {
      const sfValue = item[sf.key] || '';
      const sfRequired = sf.required ? '<span class="required">*</span>' : '';
      const sfPlaceholder = sf.placeholder || sf.label + '...';

      if (sf.type === 'textarea') {
        html += `
          <div style="margin-bottom:8px;">
            <label class="form-label" style="font-size:0.8rem;">${escapeHtml(sf.label)}${sfRequired}</label>
            <textarea class="form-textarea repeater-input" rows="2" style="min-height:60px;"
              data-key="${field.key}" data-idx="${i}" data-subkey="${sf.key}"
              placeholder="${escapeHtml(sfPlaceholder)}">${escapeHtml(sfValue)}</textarea>
            ${sf.maxLength ? `<div class="form-hint" style="text-align:right;font-size:0.7rem;">${sfValue.length}/${sf.maxLength}</div>` : ''}
          </div>`;
      } else {
        html += `
          <div style="margin-bottom:8px;">
            <label class="form-label" style="font-size:0.8rem;">${escapeHtml(sf.label)}${sfRequired}</label>
            <input type="text" class="form-input repeater-input"
              data-key="${field.key}" data-idx="${i}" data-subkey="${sf.key}"
              value="${escapeHtml(sfValue)}" placeholder="${escapeHtml(sfPlaceholder)}">
          </div>`;
      }
    }

    html += `</div>`;
  }

  html += `</div>`;
  return html;
}

// ============================================
// Mount (Event Handlers)
// ============================================
function mountCurrentStep(schema) {
  // Text/textarea inputs
  document.querySelectorAll('.form-input[data-key], .form-textarea[data-key], .form-select[data-key]').forEach(el => {
    el.addEventListener('input', (e) => {
      const key = el.dataset.key;
      const type = el.dataset.type;
      if (type === 'boolean') {
        formData[key] = el.checked;
      } else if (el.type === 'number') {
        formData[key] = Number(el.value);
      } else {
        formData[key] = el.value;
      }
      triggerAutosave();
      schedulePreviewUpdate();
    });
  });

  // Checkboxes
  document.querySelectorAll('input[type="checkbox"][data-key]').forEach(el => {
    el.addEventListener('change', () => {
      formData[el.dataset.key] = el.checked;
      triggerAutosave();
      schedulePreviewUpdate();
    });
  });

  // Text array inputs
  document.querySelectorAll('.text-array-item').forEach(el => {
    el.addEventListener('input', () => {
      const key = el.dataset.key;
      const idx = parseInt(el.dataset.index);
      if (!Array.isArray(formData[key])) formData[key] = [];
      formData[key][idx] = el.value;
      triggerAutosave();
      schedulePreviewUpdate();
    });
  });

  // Repeater inputs
  document.querySelectorAll('.repeater-input').forEach(el => {
    el.addEventListener('input', () => {
      const key    = el.dataset.key;
      const idx    = parseInt(el.dataset.idx);
      const subkey = el.dataset.subkey;
      if (!Array.isArray(formData[key])) formData[key] = [];
      if (!formData[key][idx] || typeof formData[key][idx] !== 'object') formData[key][idx] = {};
      formData[key][idx][subkey] = el.value;
      triggerAutosave();
      schedulePreviewUpdate();
    });
  });

  // Image uploads
  document.querySelectorAll('.image-file-input').forEach(input => {
    input.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const fieldKey = input.dataset.field;
      const index = parseInt(input.dataset.index);
      await handleImageUpload(file, fieldKey, index);
    });
  });

  // Image remove buttons
  document.querySelectorAll('.image-slot-remove').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const fieldKey = btn.dataset.field;
      const index = parseInt(btn.dataset.index);
      await handleImageRemove(fieldKey, index);
    });
  });

  // Audio uploads
  document.querySelectorAll('.audio-file-input').forEach(input => {
    input.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const fieldKey = input.dataset.field;
      await handleAudioUpload(file, fieldKey);
    });
  });

  document.querySelectorAll('[id^="audio-remove-"]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const fieldKey = btn.id.replace('audio-remove-', '');
      await handleAudioRemove(fieldKey);
    });
  });

  // Navigation buttons
  document.getElementById('btn-prev')?.addEventListener('click', () => goToStep(currentStep - 1));
  document.getElementById('btn-next')?.addEventListener('click', () => goToStep(currentStep + 1));
  document.querySelectorAll('#btn-export, [data-action="export"]').forEach(btn => {
    btn.disabled = !isExportReady(schema);
    btn.addEventListener('click', handleExport);
  });
  document.getElementById('btn-open-preview')?.addEventListener('click', (e) => openPreview(e.currentTarget));
  document.getElementById('btn-preview-quick')?.addEventListener('click', (e) => openPreview(e.currentTarget));
}

// ============================================
// Image Upload Handler
// ============================================
async function handleImageUpload(file, fieldKey, index) {
  const slot = document.querySelector(`.image-slot[data-field="${fieldKey}"][data-index="${index}"]`);
  if (slot) {
    slot.innerHTML = '<div class="image-slot-processing">Memproses…</div>';
  }

  try {
    // Get template asset rules
    const assetRules = selectedTemplate?.assetRules || {};
    const field = templateEngine.getSchema(templateId)?.fields?.find(f => f.key === fieldKey);

    // Process image (resize, WebP, EXIF fix)
    const result = await processImage(file, {
      maxDimension: assetRules.imageMaxDimension || 1600,
      quality: assetRules.imageQuality || 0.82,
    });

    const processedFile = new File(
      [result.blob],
      `${fieldKey}-${String(index + 1).padStart(2, '0')}.webp`,
      { type: 'image/webp' }
    );

    // Store in IndexedDB and remove any old asset at the same field/index.
    const stored = await assetManager.replaceAsset(projectId, fieldKey, index, processedFile);

    // Update formData
    if (!formData[`__assets_${fieldKey}`]) formData[`__assets_${fieldKey}`] = [];
    formData[`__assets_${fieldKey}`][index] = {
      assetId: stored.id,
      blobUrl: stored.blobUrl,
      fileName: stored.fileName,
      size: stored.size,
      originalSize: result.originalSize,
      processedSize: result.processedSize,
    };

    // Update the visible path array
    if (!Array.isArray(formData[fieldKey])) formData[fieldKey] = [];
    formData[fieldKey][index] = stored.blobUrl;

    showToast('success', `Foto diperkecil dari ${formatFileSize(result.originalSize)} → ${formatFileSize(result.processedSize)}`);
    triggerAutosave();
    render();

  } catch (err) {
    showToast('error', err.message);
    render();
  }
}

async function handleImageRemove(fieldKey, index) {
  const assets = formData[`__assets_${fieldKey}`] || [];
  const asset = assets[index];
  if (asset?.assetId) {
    await assetManager.removeAsset(asset.assetId);
  }
  const fieldAssets = await assetManager.getFieldAssets(projectId, fieldKey);
  for (const oldAsset of fieldAssets.filter(a => a.index === index)) {
    if (oldAsset.id !== asset?.assetId) await assetManager.removeAsset(oldAsset.id);
  }
  assets[index] = null;
  formData[`__assets_${fieldKey}`] = assets;
  if (Array.isArray(formData[fieldKey])) formData[fieldKey][index] = '';
  triggerAutosave();
  render();
}

// ============================================
// Audio Upload Handler
// ============================================
async function handleAudioUpload(file, fieldKey) {
  const maxSize = 20 * 1024 * 1024; // 20MB
  if (file.size > maxSize) {
    showToast('error', 'Ukuran musik terlalu besar. Maksimal 20 MB.');
    return;
  }

  const allowedTypes = ['audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/ogg', 'audio/x-m4a'];
  if (!allowedTypes.includes(file.type) && !file.name.match(/\.(mp3|m4a|wav|ogg)$/i)) {
    showToast('error', 'Format musik tidak didukung. Gunakan MP3, M4A, WAV, atau OGG.');
    return;
  }

  try {
    const stored = await assetManager.replaceAsset(projectId, fieldKey, 0, file);

    formData[`__asset_${fieldKey}`] = {
      assetId: stored.id,
      blobUrl: stored.blobUrl,
      fileName: stored.fileName,
      originalName: file.name,
      size: stored.size,
      mimeType: file.type,
    };
    formData[fieldKey] = stored.blobUrl;

    // Store music settings (trigger: always after-pin for Template #1)
    formData.musicSettings = {
      startTime: 0,
      endTime: 0,
      fadeIn: 0,
      fadeOut: 2,
      loop: true,
      trigger: 'after-pin',
    };

    showToast('success', `Musik berhasil dimuat (${formatFileSize(file.size)})`);
    triggerAutosave();
    render();
  } catch (err) {
    showToast('error', `Gagal memuat musik: ${err.message}`);
  }
}

async function handleAudioRemove(fieldKey) {
  const current = formData[`__asset_${fieldKey}`];
  if (current?.assetId) {
    await assetManager.removeAsset(current.assetId);
  }
  const fieldAssets = await assetManager.getFieldAssets(projectId, fieldKey);
  for (const oldAsset of fieldAssets) {
    if (oldAsset.id !== current?.assetId) await assetManager.removeAsset(oldAsset.id);
  }
  delete formData[`__asset_${fieldKey}`];
  formData[fieldKey] = '';
  triggerAutosave();
  render();
}

// ============================================
// Navigation
// ============================================
function goToStep(step) {
  if (step < 1 || step > totalSteps) return;
  _previewDebounce.cancel();   // discard any pending preview update for the old step
  currentStep = step;
  store.set('currentStep', currentStep);
  store.save();
  render();
  // Scroll form column (desktop) or page (mobile) to top
  const formCol = document.querySelector('.editor-form-col');
  if (formCol && formCol.scrollTo) formCol.scrollTo({ top: 0, behavior: 'smooth' });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ============================================
// Preview (fullscreen overlay)
// ============================================
function openPreview(triggerEl) {
  const app = document.getElementById('app');
  const returnFocusEl = (triggerEl instanceof Element) ? triggerEl : document.activeElement;

  const overlay = document.createElement('div');
  overlay.className = 'preview-overlay';
  overlay.id = 'preview-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Preview website');
  overlay.innerHTML = `
    <div class="preview-toolbar">
      <button class="btn btn-sm btn-secondary" id="preview-close" aria-label="Kembali ke editor">${ICONS.back} Kembali ke editor</button>
      <div class="preview-toolbar-title">Preview</div>
      <div class="preview-mode-toggle">
        <button class="preview-mode-btn active" data-mode="mobile" aria-label="Mode HP">${ICONS.phone}</button>
        <button class="preview-mode-btn" data-mode="desktop" aria-label="Mode Desktop">${ICONS.monitor}</button>
      </div>
    </div>
    <div class="preview-iframe-wrap mode-mobile" id="preview-wrap">
      <iframe id="preview-iframe" sandbox="allow-scripts" title="Preview website"></iframe>
    </div>
  `;

  app.appendChild(overlay);

  const iframe = document.getElementById('preview-iframe');
  previewEngine.setVisible(true);
  previewEngine.bindIframe(iframe);
  previewEngine.forceUpdate(templateId, formData, getPreviewOptions()).catch(() => {});

  // closeOverlay must be declared before createOverlayKeyHandler captures it
  let keyHandler;
  function closeOverlay() {
    document.removeEventListener('keydown', keyHandler);
    overlay.remove();
    returnFocusEl?.focus();
    // Restore side panel preview after closing fullscreen
    const sideIframe = document.getElementById('preview-side-iframe');
    if (sideIframe) {
      previewEngine.setVisible(true);
      previewEngine.bindIframe(sideIframe);
      previewEngine.forceUpdate(templateId, formData, getPreviewOptions()).catch(() => {});
    }
  }

  keyHandler = createOverlayKeyHandler(closeOverlay, overlay);
  document.addEventListener('keydown', keyHandler);

  document.getElementById('preview-close').addEventListener('click', closeOverlay);

  overlay.querySelectorAll('.preview-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      overlay.querySelectorAll('.preview-mode-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const wrap = document.getElementById('preview-wrap');
      if (wrap) wrap.className = `preview-iframe-wrap mode-${btn.dataset.mode}`;
    });
  });

  // Focus first interactive element
  document.getElementById('preview-close')?.focus();
}

// ============================================
// Export
// ============================================
async function handleExport() {
  const schema = templateEngine.getSchema(templateId);
  const validation = schema ? schemaValidator.validate(formData, schema) : { valid: true, errors: [] };
  if (!validation.valid) {
    showToast('error', `Masih ada ${validation.errors.length} data wajib yang belum lengkap.`);
    render();
    return;
  }

  const exportButtons = document.querySelectorAll('#btn-export, [data-action="export"]');
  const btn = exportButtons[0];
  exportButtons.forEach(exportButton => { exportButton.disabled = true; });
  if (btn) { btn.disabled = true; btn.textContent = 'Memproses…'; }

  try {
    // Gather assets from IndexedDB
    const allAssets = await assetManager.getProjectAssets(projectId);

    // Validate actual binary data — blob URL strings in formData are not reliable
    if (schema) {
      const assetValidation = schemaValidator.validateAssets(formData, schema, allAssets);
      if (!assetValidation.valid) {
        throw new Error(
          `Asset hilang dari penyimpanan: ${assetValidation.errors.map(e => e.message).join('; ')}`
        );
      }
    }

    const assetsForPackage = allAssets
      .map(a => ({
        fieldKey: a.fieldKey,
        index: a.index,
        fileName: a.fileName,
        data: a.data,
        mimeType: a.mimeType,
        type: a.type,
      }))
      .sort((a, b) => String(a.fieldKey).localeCompare(String(b.fieldKey)) || (a.index || 0) - (b.index || 0));

    // Build project data
    const projectData = {
      orderId,
      templateId,
      senderName: formData.senderName || '',
      receiverName: formData.receiverName || '',
      formData: { ...formData },
      musicSettings: {
        loop: true,
        trigger: 'after-pin',
        ...(formData.musicSettings || {}),
      },
    };

    // Remove internal asset tracking keys from export
    const exportFormData = {};
    for (const [k, v] of Object.entries(formData)) {
      if (!k.startsWith('__')) exportFormData[k] = v;
    }
    projectData.formData = exportFormData;

    // Create .loveku package
    const blob = await createPackage(projectData, assetsForPackage, selectedTemplate);
    const fileName = getPackageFileName(orderId, templateId);
    downloadBlob(blob, fileName);

    showToast('success', 'Data website berhasil diunduh! Kirim file tersebut kepada admin LoveKu.');

  } catch (err) {
    showToast('error', `Gagal mengunduh: ${err.message}`);
  } finally {
    exportButtons.forEach(exportButton => { exportButton.disabled = false; });
    if (btn) { btn.disabled = false; btn.innerHTML = `${ICONS.download} Unduh Data Website`; }
  }
}

// ============================================
// Template Picker
// ============================================
function renderTemplatePicker(app) {
  const templates = templateEngine.getAll();

  app.innerHTML = `
    <div class="editor-app">
      <header class="editor-header">
        <div class="editor-logo"><span class="editor-logo-heart">${ICONS.heart}</span> LoveKu</div>
      </header>
      <div class="editor-content" style="padding-bottom: var(--space-2xl);">
        <h2 class="step-title">Pilih Template</h2>
        <p class="step-description">Pilih desain website yang kamu inginkan.</p>
        <div class="template-grid">
          ${templates.map(tpl => `
            <div class="template-card" data-template="${tpl.id}">
              <div class="template-card-preview">
                <span class="template-card-heart">${ICONS.heart}</span>
              </div>
              <div class="template-card-info">
                ${tpl.category ? `<div class="template-card-cat">${escapeHtml(tpl.categoryLabel || tpl.category)}</div>` : ''}
                <div class="template-card-name">${escapeHtml(tpl.name)}</div>
                <div class="template-card-desc">${escapeHtml(tpl.description || '')}</div>
              </div>
            </div>
          `).join('')}
        </div>
        ${templates.length === 0 ? '<p class="text-center text-muted mt-lg">Belum ada template tersedia.</p>' : ''}
      </div>
    </div>
  `;

  // Mount handlers
  document.querySelectorAll('.template-card').forEach(card => {
    card.addEventListener('click', () => {
      templateId = card.dataset.template;
      selectedTemplate = templateEngine.getById(templateId);
      formData = templateEngine.getDefaultData(templateId);
      currentStep = 1;

      // Re-initialize isolated store for the new templateId
      initProjectStore(orderId, templateId);
      projectId = `editor-${orderId}-${templateId}`;

      store.set('formData', formData);
      store.set('currentStep', 1);
      store.save();
      render();
    });
  });
}

// ============================================
// Progress Calculation
// ============================================
function calculateProgress(schema) {
  if (!schema) return 0;
  const required = schema.fields.filter(f => f.required);
  if (required.length === 0) return Math.round((currentStep / totalSteps) * 100);

  let filled = 0;
  for (const field of required) {
    const v = formData[field.key];
    if (isFieldFilled(field, v)) {
      filled++;
    }
  }
  return Math.round((filled / required.length) * 100);
}

function isExportReady(schema) {
  if (!schema) return true;
  return schemaValidator.validate(formData, schema).valid;
}

function isFieldFilled(field, value) {
  if (field.type === 'image_array') {
    if (!Array.isArray(value)) return false;
    const filledCount = value.filter(item => typeof item === 'string' && item.trim() !== '').length;
    return filledCount >= (field.count || 1);
  }
  if (field.type === 'repeater') {
    if (!Array.isArray(value)) return false;
    const requiredCount = field.count || 1;
    const subFields = field.fields || [];
    const filledItems = value.filter(item =>
      item && typeof item === 'object' &&
      subFields.some(sf => String(item[sf.key] || '').trim() !== '')
    );
    return filledItems.length >= requiredCount;
  }
  if (field.type === 'text_array' && field.count) {
    if (!Array.isArray(value)) return false;
    const filled = value.filter(item => String(item || '').trim() !== '').length;
    return filled >= field.count;
  }
  if (Array.isArray(value)) return value.some(item => item !== undefined && item !== null && String(item).trim() !== '');
  return value !== undefined && value !== null && String(value).trim() !== '';
}

// ============================================
// Toast
// ============================================
function showToast(type, message) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const icons = { success: '✓', error: '✕', warning: '⚠', info: 'ℹ' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type] || ''}</span> ${escapeHtml(message)}`;
  container.appendChild(toast);

  setTimeout(() => toast.remove(), 4000);
}

// ============================================
// Boot
// ============================================
document.addEventListener('DOMContentLoaded', init);
