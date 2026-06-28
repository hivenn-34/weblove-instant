// ============================================
// LoveKu — Asset Manager (Shared)
// ============================================
// IndexedDB-based asset storage with blob URL management.
// Used by BOTH Editor (buyer uploads) and Studio (imports).

import { eventBus, Events } from './event-bus.js';

const DB_VERSION = 2;

class AssetManager {
  constructor() {
    this.db = null;
    this.blobCache = new Map(); // assetId → objectURL
    this.dbName = 'loveku-assets';
  }

  async init(dbName = 'loveku-assets') {
    this.dbName = dbName;
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, DB_VERSION);

      request.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('assets')) {
          const store = db.createObjectStore('assets', { keyPath: 'id' });
          store.createIndex('projectId', 'projectId', { unique: false });
          store.createIndex('fieldKey', 'fieldKey', { unique: false });
          store.createIndex('type', 'type', { unique: false });
        }
      };

      request.onsuccess = (e) => {
        this.db = e.target.result;
        resolve();
      };

      request.onerror = (e) => {
        console.error('[AssetManager] IndexedDB error:', e);
        reject(e);
      };

      // Tanpa handler ini, jika ada koneksi/tab lain memegang versi DB lama,
      // open() memicu "blocked" dan Promise menggantung selamanya (tidak pernah
      // resolve/reject) → editor stuck di "Memuat editor...".
      request.onblocked = () => {
        console.warn('[AssetManager] IndexedDB open blocked (kemungkinan tab lain membuka versi lama)');
        reject(new Error('IndexedDB blocked'));
      };
    });
  }

  /**
   * Store a file and return metadata with blob URL.
   * @param {File|Blob} file
   * @param {string} projectId
   * @param {string} fieldKey - Schema field this belongs to
   * @param {object} [opts] - { fileName, index }
   */
  async storeFile(file, projectId, fieldKey, opts = {}) {
    const index = opts.index ?? 0;
    const ext = (file.name || 'file').split('.').pop().toLowerCase();
    const fileName = opts.fileName || `${fieldKey}-${String(index + 1).padStart(2, '0')}.${ext}`;
    const id = `${projectId}__${fieldKey}__${index}__${Date.now()}`;

    const arrayBuffer = await file.arrayBuffer();
    const mimeType = file.type || this._guessMime(ext);

    const asset = {
      id,
      projectId,
      fieldKey,
      index,
      fileName,
      originalName: file.name || fileName,
      type: this._getAssetType(mimeType),
      mimeType,
      size: arrayBuffer.byteLength,
      data: arrayBuffer,
      createdAt: new Date().toISOString(),
      processed: false,
    };

    await this._put(asset);

    const blobUrl = this._createBlobUrl(id, arrayBuffer, mimeType);

    eventBus.emit(Events.ASSET_UPLOADED, {
      id, projectId, fieldKey, index, blobUrl, fileName,
      size: asset.size, type: asset.type
    });

    return {
      id, blobUrl, fileName, size: asset.size,
      type: asset.type, mimeType, originalName: asset.originalName
    };
  }

  /**
   * Store from raw ArrayBuffer (for import)
   */
  async storeFromBuffer(arrayBuffer, meta) {
    const id = meta.id || `${meta.projectId}__${meta.fieldKey}__${meta.index || 0}__${Date.now()}`;

    const asset = {
      id,
      projectId: meta.projectId,
      fieldKey: meta.fieldKey,
      index: meta.index || 0,
      fileName: meta.fileName || meta.name || 'file',
      originalName: meta.originalName || meta.name || 'file',
      type: meta.type || 'image',
      mimeType: meta.mimeType || 'application/octet-stream',
      size: arrayBuffer.byteLength,
      data: arrayBuffer,
      createdAt: new Date().toISOString(),
      processed: meta.processed || false,
    };

    await this._put(asset);
    const blobUrl = this._createBlobUrl(id, arrayBuffer, asset.mimeType);

    return { id, blobUrl, fileName: asset.fileName, size: asset.size, type: asset.type };
  }

  /**
   * Get blob URL for an asset (creates if not cached)
   */
  async getBlobUrl(assetId) {
    if (this.blobCache.has(assetId)) {
      return this.blobCache.get(assetId);
    }
    const asset = await this._get(assetId);
    if (!asset) return null;
    return this._createBlobUrl(assetId, asset.data, asset.mimeType);
  }

  /**
   * Get raw asset data
   */
  async getAsset(assetId) {
    return this._get(assetId);
  }

  /**
   * Get all assets for a project
   */
  async getProjectAssets(projectId) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('assets', 'readonly');
      const store = tx.objectStore('assets');
      const index = store.index('projectId');
      const request = index.getAll(projectId);
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Get assets for a specific field
   */
  async getFieldAssets(projectId, fieldKey) {
    const all = await this.getProjectAssets(projectId);
    return all
      .filter(a => a.fieldKey === fieldKey)
      .sort((a, b) => (a.index || 0) - (b.index || 0));
  }

  /**
   * Remove an asset
   */
  async removeAsset(assetId) {
    this._revokeBlobUrl(assetId);
    await this._delete(assetId);
    eventBus.emit(Events.ASSET_REMOVED, assetId);
  }

  /**
   * Remove all assets for a project
   */
  async removeProjectAssets(projectId) {
    const assets = await this.getProjectAssets(projectId);
    for (const asset of assets) {
      await this.removeAsset(asset.id);
    }
  }

  /**
   * Replace an asset at a specific field+index
   */
  async replaceAsset(projectId, fieldKey, index, file, opts = {}) {
    // Remove old asset at this position
    const existing = await this.getFieldAssets(projectId, fieldKey);
    const oldAssets = existing.filter(a => a.index === index);
    for (const old of oldAssets) {
      await this.removeAsset(old.id);
    }

    // Store new
    return this.storeFile(file, projectId, fieldKey, { ...opts, index });
  }

  /**
   * Get total storage size for a project (bytes)
   */
  async getProjectSize(projectId) {
    const assets = await this.getProjectAssets(projectId);
    return assets.reduce((sum, a) => sum + (a.size || 0), 0);
  }

  // ---- Blob URL management ----

  _createBlobUrl(id, arrayBuffer, mimeType) {
    this._revokeBlobUrl(id); // revoke old if exists
    const blob = new Blob([arrayBuffer], { type: mimeType });
    const url = URL.createObjectURL(blob);
    this.blobCache.set(id, url);
    return url;
  }

  _revokeBlobUrl(id) {
    if (this.blobCache.has(id)) {
      URL.revokeObjectURL(this.blobCache.get(id));
      this.blobCache.delete(id);
    }
  }

  cleanup() {
    this.blobCache.forEach(url => URL.revokeObjectURL(url));
    this.blobCache.clear();
  }

  // ---- IndexedDB helpers ----

  _put(asset) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('assets', 'readwrite');
      const store = tx.objectStore('assets');
      const request = store.put(asset);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  _get(id) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('assets', 'readonly');
      const store = tx.objectStore('assets');
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  _delete(id) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction('assets', 'readwrite');
      const store = tx.objectStore('assets');
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  _getAssetType(mimeType) {
    if (!mimeType) return 'other';
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('audio/')) return 'audio';
    if (mimeType.startsWith('video/')) return 'video';
    return 'other';
  }

  _guessMime(ext) {
    const map = {
      jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
      gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml',
      mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg',
      m4a: 'audio/mp4', mp4: 'video/mp4', webm: 'video/webm',
    };
    return map[ext] || 'application/octet-stream';
  }
}

export const assetManager = new AssetManager();
