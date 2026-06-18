// ============================================
// WebLove Studio — Reactive Store
// ============================================

import { eventBus, Events } from './event-bus.js';

const STORAGE_KEY = 'weblove-studio-store';

const defaultState = {
  // Current session
  currentRoute: 'dashboard',
  selectedTemplateId: null,
  currentProjectId: null,

  // Form data for generate page
  formData: {},

  // Projects list (saved in IndexedDB, summary here)
  projects: [],

  // Templates metadata (loaded from manifests)
  templates: [],

  // Settings
  settings: {
    autoSave: true,
    previewMode: 'mobile', // 'mobile' | 'desktop'
    outputFormat: 'folder', // 'folder' | 'zip'
    projectPrefix: 'project',
  },

  // UI state
  sidebarOpen: false,
  generating: false,
  generateProgress: 0,
  generateStep: '',
};

class Store {
  constructor() {
    this.state = { ...defaultState };
    this._loadFromStorage();
  }

  get(key) {
    return key ? this.state[key] : { ...this.state };
  }

  set(key, value) {
    const oldValue = this.state[key];
    this.state[key] = value;

    // Emit change event
    eventBus.emit(`store:${key}`, { key, value, oldValue });

    // Auto-save certain keys
    if (['projects', 'settings'].includes(key)) {
      this._saveToStorage();
    }
  }

  update(key, updater) {
    const current = this.state[key];
    const newValue = typeof updater === 'function' ? updater(current) : { ...current, ...updater };
    this.set(key, newValue);
  }

  // Update form data and emit preview update
  setFormData(fieldKey, value) {
    this.state.formData = {
      ...this.state.formData,
      [fieldKey]: value
    };
    eventBus.emit(Events.FORM_DATA_CHANGED, { key: fieldKey, value, formData: this.state.formData });
    eventBus.emit(Events.PREVIEW_UPDATE, this.state.formData);
  }

  setFormDataBulk(data) {
    this.state.formData = { ...this.state.formData, ...data };
    eventBus.emit(Events.FORM_DATA_CHANGED, { formData: this.state.formData });
    eventBus.emit(Events.PREVIEW_UPDATE, this.state.formData);
  }

  clearFormData() {
    this.state.formData = {};
  }

  // Project helpers
  addProject(project) {
    this.state.projects = [project, ...this.state.projects];
    this._saveToStorage();
    eventBus.emit(Events.PROJECT_CREATED, project);
  }

  updateProject(id, updates) {
    this.state.projects = this.state.projects.map(p =>
      p.id === id ? { ...p, ...updates } : p
    );
    this._saveToStorage();
    eventBus.emit(Events.PROJECT_UPDATED, { id, updates });
  }

  deleteProject(id) {
    this.state.projects = this.state.projects.filter(p => p.id !== id);
    this._saveToStorage();
    eventBus.emit(Events.PROJECT_DELETED, id);
  }

  getProject(id) {
    return this.state.projects.find(p => p.id === id);
  }

  getNextProjectId() {
    const prefix = this.state.settings.projectPrefix || 'project';
    const maxNum = this.state.projects.reduce((max, p) => {
      const match = p.id.match(/(\d+)$/);
      return match ? Math.max(max, parseInt(match[1])) : max;
    }, 0);
    return `${prefix}-${String(maxNum + 1).padStart(4, '0')}`;
  }

  // Persistence
  _saveToStorage() {
    try {
      const toSave = {
        projects: this.state.projects,
        settings: this.state.settings,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
    } catch (e) {
      console.warn('[Store] Failed to save to localStorage:', e);
    }
  }

  _loadFromStorage() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const data = JSON.parse(saved);
        if (data.projects) this.state.projects = data.projects;
        if (data.settings) this.state.settings = { ...defaultState.settings, ...data.settings };
      }
    } catch (e) {
      console.warn('[Store] Failed to load from localStorage:', e);
    }
  }

  reset() {
    this.state = { ...defaultState };
    localStorage.removeItem(STORAGE_KEY);
  }
}

// Singleton
export const store = new Store();
