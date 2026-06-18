// ============================================
// WebLove Studio — Import Engine
// ============================================
// Handles importing project data from ZIP or JSON.

import { eventBus, Events } from '../store/event-bus.js';
import { zipManager } from './zip-manager.js';
import { assetManager } from './asset-manager.js';
import { schemaValidator } from './schema-validator.js';
import { store } from '../store/store.js';

class ImportEngine {
  /**
   * Import from a file (ZIP or JSON)
   * @param {File} file - Uploaded file
   * @param {string} projectId - Target project ID
   * @param {object} schema - Template schema for validation
   * @returns {object} Imported form data
   */
  async importFile(file, projectId, schema) {
    eventBus.emit(Events.IMPORT_START, { filename: file.name });

    try {
      let result;

      if (file.name.endsWith('.json')) {
        result = await this._importJSON(file, schema);
      } else if (file.name.endsWith('.zip')) {
        result = await this._importZIP(file, projectId, schema);
      } else {
        throw new Error('Format file tidak didukung. Gunakan .json atau .zip');
      }

      eventBus.emit(Events.IMPORT_COMPLETE, result);
      return result;

    } catch (error) {
      eventBus.emit(Events.GENERATE_ERROR, error);
      throw error;
    }
  }

  /**
   * Import from JSON file
   */
  async _importJSON(file, schema) {
    const text = await file.text();
    let data;

    try {
      data = JSON.parse(text);
    } catch (e) {
      throw new Error('File JSON tidak valid');
    }

    // If data has a 'config' wrapper, unwrap it
    if (data.config && typeof data.config === 'object') {
      data = data.config;
    }

    // Fill defaults for missing fields
    if (schema) {
      data = schemaValidator.fillDefaults(data, schema);
    }

    return { formData: data, assets: [] };
  }

  /**
   * Import from ZIP file
   */
  async _importZIP(file, projectId, schema) {
    const { files } = await zipManager.readZip(file);

    let formData = {};
    const importedAssets = [];

    // Look for config.json in ZIP
    for (const [path, entry] of files) {
      if (!entry.isDir && (path === 'config.json' || path.endsWith('/config.json'))) {
        try {
          const configData = JSON.parse(entry.content);
          formData = configData.config || configData;
        } catch (e) {
          console.warn('[ImportEngine] Failed to parse config.json:', e);
        }
        break;
      }
    }

    // Look for project.json as alternative
    if (Object.keys(formData).length === 0) {
      for (const [path, entry] of files) {
        if (!entry.isDir && (path === 'project.json' || path.endsWith('/project.json'))) {
          try {
            const projData = JSON.parse(entry.content);
            formData = projData.formData || projData;
          } catch (e) {
            console.warn('[ImportEngine] Failed to parse project.json:', e);
          }
          break;
        }
      }
    }

    // Import asset files
    for (const [path, entry] of files) {
      if (entry.isDir) continue;

      const ext = path.split('.').pop().toLowerCase();
      const isImage = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(ext);
      const isAudio = ['mp3', 'wav', 'ogg', 'm4a'].includes(ext);
      const isVideo = ['mp4', 'webm', 'mov'].includes(ext);

      if (isImage || isAudio || isVideo) {
        const fileName = path.split('/').pop();
        const mimeMap = {
          jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
          gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml',
          mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4',
          mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime'
        };

        const assetResult = await assetManager.storeFromBuffer(entry.content, {
          projectId,
          fieldKey: fileName.replace(/\.[^.]+$/, ''),
          name: fileName,
          type: isImage ? 'image' : isAudio ? 'audio' : 'video',
          mimeType: mimeMap[ext] || 'application/octet-stream'
        });

        importedAssets.push(assetResult);
      }
    }

    // Fill defaults
    if (schema) {
      formData = schemaValidator.fillDefaults(formData, schema);
    }

    return { formData, assets: importedAssets };
  }
}

// Singleton
export const importEngine = new ImportEngine();
