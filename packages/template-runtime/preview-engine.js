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
  }

  bindIframe(iframe) {
    this.iframe = iframe;
    // Sandbox: allow scripts but NOT same-origin (security)
    iframe.setAttribute('sandbox', 'allow-scripts');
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

    const { demoData = {}, baseUrl = '', assetMap = null, previewSection = null } = opts;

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

    // Inject config into template
    const injectedHtml = injectConfig(html, config, {
      title: config.mainTitle || formData?.mainTitle || 'Preview',
      preview: previewSection ? { mode: true, section: previewSection } : null,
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
