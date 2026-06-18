// ============================================
// WebLove Studio — Export Engine
// ============================================
// Exports project data as ZIP (config.json + assets).

import { eventBus, Events } from '../store/event-bus.js';
import { zipManager } from './zip-manager.js';
import { assetManager } from './asset-manager.js';
import { projectManager } from './project-manager.js';

class ExportEngine {
  /**
   * Export project data as ZIP
   * @param {string} projectId - Project to export
   * @returns {Blob} ZIP blob
   */
  async exportProject(projectId) {
    eventBus.emit(Events.EXPORT_START, { projectId });

    const project = projectManager.getById(projectId);
    if (!project) throw new Error(`Project "${projectId}" not found`);

    const files = {};

    // 1. Config JSON
    const config = {
      templateId: project.templateId,
      name: project.name,
      config: project.formData,
      exportedAt: new Date().toISOString(),
      version: '1.0.0'
    };
    files['config.json'] = JSON.stringify(config, null, 2);

    // 2. Project metadata
    const projectMeta = {
      id: project.id,
      name: project.name,
      templateId: project.templateId,
      formData: project.formData,
      status: project.status,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    };
    files['project.json'] = JSON.stringify(projectMeta, null, 2);

    // 3. Assets
    const assets = await assetManager.getProjectAssets(projectId);
    for (const asset of assets) {
      const subDir = asset.type === 'audio' ? 'music' :
                     asset.type === 'video' ? 'video' : 'images';
      files[`assets/${subDir}/${asset.name}`] = asset.data;
    }

    // Create ZIP
    const zipBlob = await zipManager.createZip(files);

    // Download
    zipManager.downloadBlob(zipBlob, `${project.name.replace(/\s+/g, '-')}-ProjectData.zip`);

    projectManager.markExported(projectId);
    eventBus.emit(Events.EXPORT_COMPLETE, { projectId });

    return zipBlob;
  }

  /**
   * Export generated website as ZIP
   */
  async exportGeneratedSite(projectId, html) {
    const project = projectManager.getById(projectId);
    if (!project) throw new Error(`Project "${projectId}" not found`);

    const files = {
      'index.html': html,
    };

    // Add any local assets
    const assets = await assetManager.getProjectAssets(projectId);
    for (const asset of assets) {
      const subDir = asset.type === 'audio' ? 'music' :
                     asset.type === 'video' ? 'video' : 'images';
      files[`assets/${subDir}/${asset.name}`] = asset.data;
    }

    // Metadata
    files['_metadata.json'] = JSON.stringify({
      generatedBy: 'WebLove Studio',
      projectName: project.name,
      templateId: project.templateId,
      generatedAt: new Date().toISOString(),
    }, null, 2);

    const zipBlob = await zipManager.createZip(files);
    zipManager.downloadBlob(zipBlob, `${project.name.replace(/\s+/g, '-')}-Website.zip`);

    return zipBlob;
  }

  /**
   * Export just the config.json
   */
  exportConfig(projectId) {
    const project = projectManager.getById(projectId);
    if (!project) throw new Error(`Project "${projectId}" not found`);

    const config = {
      templateId: project.templateId,
      name: project.name,
      config: project.formData,
      exportedAt: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    zipManager.downloadBlob(blob, `${project.name.replace(/\s+/g, '-')}-config.json`);
  }
}

// Singleton
export const exportEngine = new ExportEngine();
