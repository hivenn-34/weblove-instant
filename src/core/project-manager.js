// ============================================
// WebLove Studio — Project Manager
// ============================================
// Manages project lifecycle: create, open, edit, delete.

import { store } from '../store/store.js';
import { eventBus, Events } from '../store/event-bus.js';
import { assetManager } from './asset-manager.js';

class ProjectManager {
  /**
   * Create a new project
   */
  createProject(templateId, name, formData = {}) {
    const id = store.getNextProjectId();

    const project = {
      id,
      name: name || `Project ${id}`,
      templateId,
      formData: { ...formData },
      assetIds: [],
      status: 'draft', // draft | generated | exported
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      generatedAt: null,
      outputPath: null,
    };

    store.addProject(project);
    return project;
  }

  /**
   * Update project data
   */
  updateProject(projectId, updates) {
    store.updateProject(projectId, {
      ...updates,
      updatedAt: new Date().toISOString()
    });
  }

  /**
   * Update project form data
   */
  updateFormData(projectId, formData) {
    this.updateProject(projectId, { formData });
  }

  /**
   * Mark project as generated
   */
  markGenerated(projectId) {
    this.updateProject(projectId, {
      status: 'generated',
      generatedAt: new Date().toISOString()
    });
  }

  /**
   * Mark project as exported
   */
  markExported(projectId) {
    this.updateProject(projectId, {
      status: 'exported'
    });
  }

  /**
   * Delete a project and its assets
   */
  async deleteProject(projectId) {
    // Remove assets from IndexedDB
    await assetManager.removeProjectAssets(projectId);
    // Remove from store
    store.deleteProject(projectId);
  }

  /**
   * Duplicate a project
   */
  duplicateProject(projectId) {
    const original = store.getProject(projectId);
    if (!original) throw new Error(`Project ${projectId} not found`);

    const newProject = this.createProject(
      original.templateId,
      `${original.name} (Copy)`,
      { ...original.formData }
    );

    return newProject;
  }

  /**
   * Get all projects
   */
  getAll() {
    return store.get('projects') || [];
  }

  /**
   * Get a project by ID
   */
  getById(projectId) {
    return store.getProject(projectId);
  }

  /**
   * Search projects by name
   */
  search(query) {
    const all = this.getAll();
    if (!query) return all;

    const q = query.toLowerCase();
    return all.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.templateId.toLowerCase().includes(q)
    );
  }

  /**
   * Sort projects
   */
  sort(projects, by = 'updatedAt', order = 'desc') {
    return [...projects].sort((a, b) => {
      let aVal = a[by];
      let bVal = b[by];

      if (by.includes('At')) {
        aVal = new Date(aVal || 0).getTime();
        bVal = new Date(bVal || 0).getTime();
      }

      if (typeof aVal === 'string') {
        aVal = aVal.toLowerCase();
        bVal = bVal.toLowerCase();
      }

      if (order === 'desc') return bVal > aVal ? 1 : -1;
      return aVal > bVal ? 1 : -1;
    });
  }

  /**
   * Get project statistics
   */
  getStats() {
    const projects = this.getAll();
    return {
      total: projects.length,
      draft: projects.filter(p => p.status === 'draft').length,
      generated: projects.filter(p => p.status === 'generated').length,
      exported: projects.filter(p => p.status === 'exported').length,
    };
  }

  /**
   * Get recent projects (last N)
   */
  getRecent(count = 5) {
    const sorted = this.sort(this.getAll(), 'updatedAt', 'desc');
    return sorted.slice(0, count);
  }
}

// Singleton
export const projectManager = new ProjectManager();
