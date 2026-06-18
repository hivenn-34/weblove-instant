// ============================================
// WebLove Studio — Event Bus
// ============================================

class EventBus {
  constructor() {
    this.listeners = new Map();
  }

  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);
    // Return unsubscribe function
    return () => this.off(event, callback);
  }

  off(event, callback) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).delete(callback);
    }
  }

  emit(event, data) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach(cb => {
        try {
          cb(data);
        } catch (err) {
          console.error(`[EventBus] Error in listener for "${event}":`, err);
        }
      });
    }
  }

  once(event, callback) {
    const wrapper = (data) => {
      callback(data);
      this.off(event, wrapper);
    };
    this.on(event, wrapper);
  }
}

// Singleton
export const eventBus = new EventBus();

// Event constants
export const Events = {
  // Navigation
  ROUTE_CHANGED: 'route:changed',

  // Templates
  TEMPLATES_LOADED: 'templates:loaded',
  TEMPLATE_SELECTED: 'template:selected',

  // Projects
  PROJECT_CREATED: 'project:created',
  PROJECT_UPDATED: 'project:updated',
  PROJECT_DELETED: 'project:deleted',
  PROJECTS_LOADED: 'projects:loaded',

  // Generate
  GENERATE_START: 'generate:start',
  GENERATE_PROGRESS: 'generate:progress',
  GENERATE_COMPLETE: 'generate:complete',
  GENERATE_ERROR: 'generate:error',

  // Assets
  ASSET_UPLOADED: 'asset:uploaded',
  ASSET_REMOVED: 'asset:removed',

  // Preview
  PREVIEW_UPDATE: 'preview:update',

  // Import/Export
  IMPORT_START: 'import:start',
  IMPORT_COMPLETE: 'import:complete',
  EXPORT_START: 'export:start',
  EXPORT_COMPLETE: 'export:complete',

  // UI
  TOAST_SHOW: 'toast:show',
  MODAL_OPEN: 'modal:open',
  MODAL_CLOSE: 'modal:close',
  SIDEBAR_TOGGLE: 'sidebar:toggle',

  // Data
  FORM_DATA_CHANGED: 'formData:changed',
};
