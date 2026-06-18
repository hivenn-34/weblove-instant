// ============================================
// WebLove Studio — Preview Engine
// ============================================
// Provides live preview using iframe sandbox.

import { eventBus, Events } from '../store/event-bus.js';
import { generatorEngine } from './generator-engine.js';

class PreviewEngine {
  constructor() {
    this.iframe = null;
    this.currentTemplateId = null;
    this.debounceTimer = null;
    this.lastBlobUrl = null;
  }

  /**
   * Bind to an iframe element
   */
  bindIframe(iframeElement) {
    this.iframe = iframeElement;
  }

  /**
   * Update preview with current form data
   */
  updatePreview(templateId, formData) {
    // Debounce updates for performance
    clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      this._renderPreview(templateId, formData);
    }, 400);
  }

  /**
   * Force immediate preview update
   */
  forceUpdate(templateId, formData) {
    clearTimeout(this.debounceTimer);
    this._renderPreview(templateId, formData);
  }

  _renderPreview(templateId, formData) {
    if (!this.iframe) return;

    try {
      const html = generatorEngine.generatePreview(templateId, formData);
      if (!html) return;

      // Revoke previous blob URL
      if (this.lastBlobUrl) {
        URL.revokeObjectURL(this.lastBlobUrl);
      }

      // Create blob URL for preview
      const blob = new Blob([html], { type: 'text/html' });
      this.lastBlobUrl = URL.createObjectURL(blob);

      this.iframe.src = this.lastBlobUrl;
      this.currentTemplateId = templateId;
    } catch (err) {
      console.error('[PreviewEngine] Preview error:', err);
    }
  }

  /**
   * Set preview mode (mobile/desktop)
   */
  setMode(mode) {
    if (!this.iframe) return;
    const container = this.iframe.parentElement;
    if (!container) return;

    if (mode === 'mobile') {
      container.style.maxWidth = '375px';
      container.style.margin = '0 auto';
    } else {
      container.style.maxWidth = 'none';
      container.style.margin = '0';
    }
  }

  /**
   * Cleanup
   */
  destroy() {
    clearTimeout(this.debounceTimer);
    if (this.lastBlobUrl) {
      URL.revokeObjectURL(this.lastBlobUrl);
    }
    this.iframe = null;
  }
}

// Singleton
export const previewEngine = new PreviewEngine();
