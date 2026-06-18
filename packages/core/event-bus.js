// ============================================
// LoveKu — Event Bus (Shared)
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
        try { cb(data); } catch (err) {
          console.error(`[EventBus] Error in "${event}":`, err);
        }
      });
    }
  }

  once(event, callback) {
    const wrapper = (data) => { callback(data); this.off(event, wrapper); };
    this.on(event, wrapper);
  }
}

export const eventBus = new EventBus();

export const Events = {
  // Templates
  TEMPLATES_LOADED: 'templates:loaded',
  TEMPLATE_SELECTED: 'template:selected',

  // Projects
  PROJECT_CREATED: 'project:created',
  PROJECT_UPDATED: 'project:updated',
  PROJECT_DELETED: 'project:deleted',

  // Generate
  GENERATE_START: 'generate:start',
  GENERATE_PROGRESS: 'generate:progress',
  GENERATE_COMPLETE: 'generate:complete',
  GENERATE_ERROR: 'generate:error',

  // Assets
  ASSET_UPLOADED: 'asset:uploaded',
  ASSET_REMOVED: 'asset:removed',
  ASSET_PROCESSING: 'asset:processing',
  ASSET_PROCESSED: 'asset:processed',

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

  // Editor-specific
  WIZARD_STEP_CHANGED: 'wizard:step',
  FORM_DATA_CHANGED: 'formData:changed',
  AUTOSAVE_COMPLETE: 'autosave:complete',

  // Music
  MUSIC_LOADED: 'music:loaded',
  MUSIC_TRIMMED: 'music:trimmed',
  MUSIC_PROCESSING: 'music:processing',
  MUSIC_PROCESSED: 'music:processed',
};
