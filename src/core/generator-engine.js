// ============================================
// WebLove Studio — Generator Engine
// ============================================
// Generates final HTML website from template + user data.
// Template files are NEVER modified — always copies.

import { eventBus, Events } from '../store/event-bus.js';
import { store } from '../store/store.js';
import { templateEngine, TEMPLATE_HTML_CACHE } from './template-engine.js';
import { placeholderParser } from './placeholder-parser.js';
import { assetManager } from './asset-manager.js';
import { projectManager } from './project-manager.js';
import { zipManager } from './zip-manager.js';

class GeneratorEngine {
  constructor() {
    this.isGenerating = false;
  }

  /**
   * Generate a complete website
   * @param {string} templateId - Template to use
   * @param {object} formData - User-filled form data
   * @param {string} projectId - Project ID (optional, creates new if not provided)
   * @returns {object} { projectId, zipBlob, html }
   */
  async generate(templateId, formData, projectId = null) {
    if (this.isGenerating) {
      throw new Error('Generation already in progress');
    }

    this.isGenerating = true;
    store.set('generating', true);

    try {
      // Step 1: Validate
      this._emitProgress(10, 'Validating data...');
      await this._delay(300);

      const template = templateEngine.getById(templateId);
      if (!template) throw new Error(`Template "${templateId}" not found`);

      // Step 2: Create or update project
      this._emitProgress(20, 'Preparing project...');
      await this._delay(200);

      let project;
      if (projectId) {
        project = projectManager.getById(projectId);
        projectManager.updateFormData(projectId, formData);
      } else {
        project = projectManager.createProject(templateId, formData.mainTitle || formData.nama || 'Untitled', formData);
        projectId = project.id;
      }

      // Step 3: Get template HTML
      this._emitProgress(30, 'Loading template...');
      await this._delay(300);

      let html = TEMPLATE_HTML_CACHE[templateId];
      if (!html) {
        throw new Error('Template HTML not found in cache. Please reload the app.');
      }

      // Step 4: Process assets — build asset path mapping
      this._emitProgress(45, 'Processing assets...');
      await this._delay(300);

      const assetMapping = {};
      const assetFiles = {};

      // Process image arrays
      for (const field of template.schema.fields) {
        if (field.type === 'image_array' && formData[field.key]) {
          const images = formData[field.key];
          const processedUrls = [];

          for (let i = 0; i < images.length; i++) {
            const img = images[i];
            if (img && img.startsWith('blob:')) {
              // It's a blob URL from asset manager — need to include in ZIP
              const fileName = `${field.key}_${i + 1}.jpg`;
              processedUrls.push(`assets/images/${fileName}`);
            } else if (img) {
              // External URL — keep as-is
              processedUrls.push(img);
            }
          }
          formData[field.key] = processedUrls;
        }

        if (field.type === 'audio' && formData[field.key]) {
          const audio = formData[field.key];
          if (audio && audio.startsWith('blob:')) {
            formData[field.key] = 'assets/music/bgm.mp3';
          }
        }
      }

      // Step 5: Replace placeholders
      this._emitProgress(60, 'Replacing placeholders...');
      await this._delay(300);

      html = this._injectDataIntoTemplate(html, formData, template);

      // Step 6: Build output package
      this._emitProgress(75, 'Building website package...');
      await this._delay(300);

      const outputFiles = {
        'index.html': html,
      };

      // Step 7: Create ZIP
      this._emitProgress(88, 'Creating ZIP file...');
      await this._delay(400);

      const zipBlob = await zipManager.createZip(outputFiles);

      // Step 8: Mark project as generated
      this._emitProgress(95, 'Finalizing...');
      await this._delay(200);

      projectManager.markGenerated(projectId);

      this._emitProgress(100, 'Selesai! 🎉');

      const result = { projectId, zipBlob, html };
      eventBus.emit(Events.GENERATE_COMPLETE, result);

      return result;

    } catch (error) {
      eventBus.emit(Events.GENERATE_ERROR, error);
      throw error;

    } finally {
      this.isGenerating = false;
      store.set('generating', false);
    }
  }

  /**
   * Inject data into template HTML
   * Uses the DATA injection approach for JS-heavy templates
   */
  _injectDataIntoTemplate(html, formData, template) {
    // For template-001 specifically, we inject data into the DEFAULTS object
    // This is safer than replacing placeholders in JavaScript code

    // Build the config object that the template expects
    const configData = {
      firebaseLoadingText: formData.firebaseLoadingText || 'Menyiapkan cinta...',
      mainTitle: formData.mainTitle || 'CINTA KITA',
      subTitle: formData.subTitle || 'Spesial buat kamu',
      btnText: formData.btnText || 'BUKA HADIAHNYA 🎁',
      loadingText: formData.loadingText || 'MENUJU SEMESTA...',
      page1Header: formData.page1Header || 'Kenangan Kita',
      page1Message: formData.page1Message || 'Setiap detik sama kamu tuh berharga banget buat aku. 💖',
      page2Header: formData.page2Header || 'Selamanya Kita',
      loveMessage: formData.loveMessage || 'Kamu itu semesta kecilku yang paling indah. 💕',
      page1Photos: formData.page1Photos || [],
      page2Photos: formData.page2Photos || [],
      universePhotos: formData.universePhotos || [],
      musicUrl: formData.musicUrl || '',
      floatingWords: formData.floatingWords || ['I Love You', 'Sayangku', 'Cintaku', 'My Angel', 'Love You', 'Gemes', 'Forever']
    };

    // Strategy: Replace the DEFAULTS object in the script
    // Find the DEFAULTS declaration and replace it with our data
    const defaultsRegex = /const\s+DEFAULTS\s*=\s*\{[\s\S]*?\}\s*;/;
    const newDefaults = `const DEFAULTS = ${JSON.stringify(configData, null, 2)};`;

    let result = html.replace(defaultsRegex, newDefaults);

    // Remove the Firebase config loading since we're injecting data directly
    // Replace loadConfigFromFirebase call with direct applyConfig
    result = result.replace(
      /\/\/ Start loading config from Firebase\s*\n\s*loadConfigFromFirebase\(\);/,
      `// Data injected by WebLove Studio Generator\n        hideLoadingScreen();\n        setTimeout(() => { applyConfig(); }, 100);`
    );

    // Remove firebase script tags
    result = result.replace(/<script src="https:\/\/www\.gstatic\.com\/firebasejs\/.*?<\/script>\s*/g, '');
    result = result.replace(/<script src="firebase-config\.js"><\/script>\s*/g, '');

    // Remove the Firebase loading function internals (keep the function but simplify)
    result = result.replace(
      /async function loadConfigFromFirebase\(\)[\s\S]*?hideLoadingScreen\(\);\s*\n\s*\}, 800\);\s*\}/,
      `async function loadConfigFromFirebase() { applyConfig(); hideLoadingScreen(); }`
    );

    // Update the title
    if (formData.mainTitle) {
      result = result.replace(/<title>.*?<\/title>/, `<title>💝 ${formData.mainTitle}</title>`);
    }

    return result;
  }

  /**
   * Generate preview HTML (for live preview, without creating files)
   */
  generatePreview(templateId, formData) {
    const template = templateEngine.getById(templateId);
    if (!template) return null;

    let html = TEMPLATE_HTML_CACHE[templateId];
    if (!html) return null;

    return this._injectDataIntoTemplate(html, formData, template);
  }

  _emitProgress(percent, step) {
    store.set('generateProgress', percent);
    store.set('generateStep', step);
    eventBus.emit(Events.GENERATE_PROGRESS, { percent, step });
  }

  _delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Singleton
export const generatorEngine = new GeneratorEngine();
