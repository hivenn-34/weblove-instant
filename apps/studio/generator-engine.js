// ============================================
// LoveKu Studio - Generator Engine
// ============================================
// Generates final website ZIP from template + customer data + assets.
// Template source is never modified; generation works on copies only.

import { eventBus, Events } from '@core/event-bus.js';
import { templateEngine } from '@core/template-engine.js';
import { assetManager } from '@core/asset-manager.js';
import { schemaValidator } from '@core/schema-validator.js';
import { injectConfig } from '@template-runtime/config-injector.js';
import { createFinalWebsiteZip } from '@template-runtime/site-generator.js';

class GeneratorEngine {
  constructor() {
    this.isGenerating = false;
  }

  /**
   * Generate a complete website ZIP.
   * @param {string} templateId
   * @param {object} formData - Customer form data
   * @param {string} projectId - For fetching assets from IndexedDB
   * @returns {{ zipBlob: Blob, projectId: string, html: string }}
   */
  async generate(templateId, formData, projectId) {
    if (this.isGenerating) throw new Error('Proses generate sedang berjalan');

    this.isGenerating = true;
    eventBus.emit(Events.GENERATE_START, { templateId, projectId });

    try {
      this._progress(5, 'Memeriksa template...');
      const template = templateEngine.getById(templateId);
      if (!template) throw new Error(`Template "${templateId}" tidak ditemukan`);

      this._progress(10, 'Validasi data...');
      const schema = templateEngine.getSchema(templateId);
      if (schema) {
        const validation = schemaValidator.validate(formData, schema);
        if (!validation.valid) {
          const fieldErrors = validation.errors.map(e => e.message).join(', ');
          throw new Error(`Data tidak valid: ${fieldErrors}`);
        }
      }

      this._progress(20, 'Memuat template...');
      let html = templateEngine.getTemplateHtml(templateId);
      if (!html) html = await templateEngine.loadTemplateHtml(templateId);
      if (!html) throw new Error('Template HTML tidak ditemukan');

      this._progress(30, 'Mengumpulkan asset...');
      const assets = await assetManager.getProjectAssets(projectId);

      // Validate actual binary data before building — blob URL strings are not reliable
      if (schema) {
        const assetValidation = schemaValidator.validateAssets(formData, schema, assets);
        if (!assetValidation.valid) {
          const msg = assetValidation.errors.map(e => e.message).join(', ');
          throw new Error(`Asset hilang: ${msg}`);
        }
      }

      const templateFiles = await templateEngine.getTemplateAssetFiles(templateId);

      this._progress(70, 'Membangun website...');
      const result = await createFinalWebsiteZip({
        templateHtml: html,
        template,
        templateId,
        formData,
        projectId,
        assets,
        templateFiles,
      });

      this._progress(100, 'Selesai!');
      eventBus.emit(Events.GENERATE_COMPLETE, { zipBlob: result.zipBlob, projectId, templateId });

      return { zipBlob: result.zipBlob, projectId, html: result.html };
    } catch (error) {
      eventBus.emit(Events.GENERATE_ERROR, error);
      throw error;
    } finally {
      this.isGenerating = false;
    }
  }

  /**
   * Generate preview HTML string (no ZIP, for live preview).
   */
  async generatePreviewHtml(templateId, formData) {
    const template = templateEngine.getById(templateId);
    if (!template) return null;

    let html = templateEngine.getTemplateHtml(templateId);
    if (!html) html = await templateEngine.loadTemplateHtml(templateId);
    if (!html) return null;

    return injectConfig(html, formData, {
      title: `Preview: ${formData.mainTitle || ''}`,
    });
  }

  _progress(percent, step) {
    eventBus.emit(Events.GENERATE_PROGRESS, { percent, step });
  }
}

export const generatorEngine = new GeneratorEngine();
