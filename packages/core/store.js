// ============================================
// LoveKu — Store (Shared)
// ============================================
// Reactive key-value store with localStorage persistence.
// Each app uses a different storageKey to avoid collisions.

import { eventBus, Events } from './event-bus.js';

/**
 * Recursively replace blob: strings with '' so they are never persisted.
 * Exported for testing.
 */
export function sanitizeForStorage(value) {
  if (typeof value === 'string') {
    return value.startsWith('blob:') ? '' : value;
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeForStorage);
  }
  if (value !== null && typeof value === 'object') {
    const result = {};
    for (const [k, v] of Object.entries(value)) {
      result[k] = sanitizeForStorage(v);
    }
    return result;
  }
  return value;
}

export function createStore(storageKey = 'loveku-store') {
  const state = {};
  let loaded = false;

  function loadFromStorage() {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const data = JSON.parse(saved);
        Object.assign(state, data);
      }
      loaded = true;
    } catch (e) {
      console.warn(`[Store:${storageKey}] Load failed:`, e);
    }
  }

  function saveToStorage() {
    try {
      // Only persist serializable, non-transient keys; strip blob URLs so
      // stale object URLs are never written to localStorage
      const toSave = {};
      for (const [k, v] of Object.entries(state)) {
        if (!k.startsWith('_') && typeof v !== 'function') {
          toSave[k] = sanitizeForStorage(v);
        }
      }
      localStorage.setItem(storageKey, JSON.stringify(toSave));
    } catch (e) {
      console.warn(`[Store:${storageKey}] Save failed:`, e);
    }
  }

  // Init
  loadFromStorage();

  return {
    get(key) {
      return key ? state[key] : { ...state };
    },

    set(key, value) {
      const oldValue = state[key];
      state[key] = value;
      eventBus.emit(`store:${key}`, { key, value, oldValue });
      return value;
    },

    update(key, updater) {
      const current = state[key];
      const newValue = typeof updater === 'function'
        ? updater(current)
        : { ...current, ...updater };
      return this.set(key, newValue);
    },

    save() {
      saveToStorage();
    },

    reset() {
      Object.keys(state).forEach(k => delete state[k]);
      localStorage.removeItem(storageKey);
    },

    get state() { return state; }
  };
}
