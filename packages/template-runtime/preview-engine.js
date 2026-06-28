// ============================================
// LoveKu — Preview Engine (template-runtime)
// ============================================
// Manages iframe-based live preview with mobile/desktop toggle.

import { injectConfig, buildPreviewConfig } from './config-injector.js';
// Note: demoData and baseUrl are passed in per-call opts — no singleton state needed.
import { templateEngine } from '@core/template-engine.js';

class PreviewEngine {
  constructor() {
    this.iframe = null;
    this.currentTemplateId = null;
    this.debounceTimer = null;
    this.isVisible = true;
    this.mode = 'mobile'; // 'mobile' | 'desktop'
    this.desiredSection = null; // last section requested by the editor (step sync)
    this._boundIframe = null;   // iframe we attached the load listener to
  }

  bindIframe(iframe) {
    // Attach the load listener once per iframe element. After every srcdoc
    // reload we re-post the desired section so the preview never falls back to
    // the intro when a data-triggered reload races with a step change.
    if (this._boundIframe !== iframe) {
      this._boundIframe = iframe;
      iframe.addEventListener('load', () => {
        if (this.desiredSection) this._postSection(this.desiredSection);
      });
    }
    this.iframe = iframe;
    // Sandbox: allow scripts but NOT same-origin (security)
    iframe.setAttribute('sandbox', 'allow-scripts');
  }

  /**
   * Switch the preview to a template section without rewriting srcdoc.
   * Lightweight: posts a message the template handles in preview mode.
   * Used on every wizard step change (Lanjut/Kembali).
   */
  setPreviewSection(section) {
    if (!section) return;
    this.desiredSection = section;
    this._postSection(section);
  }

  _postSection(section) {
    const w = this.iframe && this.iframe.contentWindow;
    if (!w) return;
    try {
      w.postMessage({ type: 'loveku:preview-section', section }, '*');
    } catch (_) { /* sandboxed iframe not ready yet — load listener will retry */ }
  }

  /**
   * Update preview with debounce.
   */
  updatePreview(templateId, formData, delay = 500) {
    if (!this.isVisible) return; // Don't update when hidden

    clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      this.forceUpdate(templateId, formData);
    }, delay);
  }

  /**
   * Force immediate preview update.
   *
   * @param {string} templateId
   * @param {object} formData   — Customer form data (may have blob: URLs)
   * @param {object} opts       — { demoData?: object, baseUrl?: string }
   *   demoData: fallback data from demo-data.json; used for fields the customer hasn't filled
   *   baseUrl:  e.g. "http://localhost:3000/templates/template-001" — resolves relative
   *             demo asset paths so they load correctly inside srcdoc (null origin)
   *
   * Lifecycle note: each srcdoc write destroys the previous iframe context, which
   * naturally cleans up Three.js renderers, countdown setIntervals, audio elements,
   * and cursor-trail listeners — no manual teardown needed.
   */
  async forceUpdate(templateId, formData, opts = {}) {
    if (!this.iframe) return;

    const {
      demoData = {},
      baseUrl = '',
      assetMap = null,
      previewSection = null,
      previewKind = 'inline',
    } = opts;

    // Keep the post-load target in sync with what we inject, so a data-triggered
    // reload re-lands on the active step's section.
    if (previewSection) this.desiredSection = previewSection;

    // Load template HTML if not cached
    let html = templateEngine.getTemplateHtml(templateId);
    if (!html) {
      html = await templateEngine.loadTemplateHtml(templateId);
    }
    if (!html) {
      this.iframe.srcdoc = '<html><body style="display:flex;align-items:center;justify-content:center;min-height:100vh;font-family:sans-serif;color:#999"><p>Template tidak ditemukan</p></body></html>';
      return;
    }

    // Build preview config — merges demo baseline with non-empty customer data,
    // strips __ internal keys, resolves relative asset paths to absolute URLs.
    const config = buildPreviewConfig(formData || {}, demoData, { baseUrl, assetMap });

    // Inject config into template — pass baseUrl + assetMap so hardcoded
    // relative asset paths in the HTML body (src="./assets/...") get
    // rewritten to absolute URLs that work inside srcdoc (null origin).
    const injectedHtml = injectConfig(html, config, {
      title: config.mainTitle || formData?.mainTitle || 'Preview',
      preview: previewSection
        ? { mode: true, section: previewSection, kind: previewKind }
        : null,
      baseUrl,
      assetMap,
    });

    // Write to iframe — this is an intentional full reload of the template context.
    this.iframe.srcdoc = injectedHtml;
    this.currentTemplateId = templateId;
  }

  /**
   * Set preview mode (mobile/desktop dimensions).
   */
  setMode(mode) {
    this.mode = mode;
    if (this.iframe) {
      const container = this.iframe.parentElement;
      if (container) {
        container.classList.toggle('preview-desktop', mode === 'desktop');
        container.classList.toggle('preview-mobile', mode === 'mobile');
      }
    }
  }

  /**
   * Pause preview rendering when not visible.
   */
  setVisible(visible) {
    this.isVisible = visible;
    if (!visible && this.iframe) {
      // Clear iframe to stop CPU/GPU usage
      this.iframe.srcdoc = '';
    }
  }

  destroy() {
    clearTimeout(this.debounceTimer);
    if (this.iframe) {
      this.iframe.srcdoc = '';
      this.iframe = null;
    }
    this.currentTemplateId = null;
  }
}

export const previewEngine = new PreviewEngine();
