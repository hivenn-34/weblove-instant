// ============================================
// WebLove Studio — Asset Manager
// ============================================
// Handles file uploads, blob storage, and asset organization.
// Uses IndexedDB for persistent asset storage.

import { eventBus, Events } from '../store/event-bus.js';

const DB_NAME = 'weblove-assets';
const DB_VERSION = 1;
const STORE_NAME = 'assets';

class AssetManager {
  constructor() {
    this.db = null;
    this.blobCache = new Map(); // key -> blobUrl
  }

  async init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('projectId', 'projectId', { unique: false });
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
    });
  }

  /**
   * Upload a file and store it
   * @param {File} file - The file to upload
   * @param {string} projectId - Project this asset belongs to
   * @param {string} fieldKey - Schema field key this asset is for
   * @returns {object} Asset metadata with blobUrl
   */
  async uploadFile(file, projectId, fieldKey) {
    const id = `${projectId}_${fieldKey}_${Date.now()}`;
    const arrayBuffer = await file.arrayBuffer();

    const asset = {
      id,
      projectId,
      fieldKey,
      name: file.name,
      type: this._getAssetType(file.type),
      mimeType: file.type,
      size: file.size,
      data: arrayBuffer,
      createdAt: new Date().toISOString()
    };

    await this._put(asset);

    // Create blob URL for display
    const blob = new Blob([arrayBuffer], { type: file.type });
    const blobUrl = URL.createObjectURL(blob);
    this.blobCache.set(id, blobUrl);

    eventBus.emit(Events.ASSET_UPLOADED, { id, projectId, fieldKey, blobUrl, name: file.name });

    return { id, blobUrl, name: file.name, type: asset.type, size: file.size };
  }

  /**
   * Get blob URL for an asset
   */
  async getBlobUrl(assetId) {
    if (this.blobCache.has(assetId)) {
      return this.blobCache.get(assetId);
    }

    const asset = await this._get(assetId);
    if (!asset) return null;

    const blob = new Blob([asset.data], { type: asset.mimeType });
    const blobUrl = URL.createObjectURL(blob);
    this.blobCache.set(assetId, blobUrl);
    return blobUrl;
  }

  /**
   * Get all assets for a project
   */
  async getProjectAssets(projectId) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const index = store.index('projectId');
      const request = index.getAll(projectId);

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Get asset data as ArrayBuffer
   */
  async getAssetData(assetId) {
    const asset = await this._get(assetId);
    return asset ? asset.data : null;
  }

  /**
   * Get asset metadata (without data)
   */
  async getAssetMeta(assetId) {
    const asset = await this._get(assetId);
    if (!asset) return null;
    const { data, ...meta } = asset;
    return meta;
  }

  /**
   * Remove an asset
   */
  async removeAsset(assetId) {
    // Revoke blob URL
    if (this.blobCache.has(assetId)) {
      URL.revokeObjectURL(this.blobCache.get(assetId));
      this.blobCache.delete(assetId);
    }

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
   * Get asset as File object (for export)
   */
  async getAssetAsFile(assetId) {
    const asset = await this._get(assetId);
    if (!asset) return null;
    return new File([asset.data], asset.name, { type: asset.mimeType });
  }

  /**
   * Store asset from ArrayBuffer (for import)
   */
  async storeFromBuffer(arrayBuffer, meta) {
    const asset = {
      id: meta.id || `${meta.projectId}_${meta.fieldKey}_${Date.now()}`,
      projectId: meta.projectId,
      fieldKey: meta.fieldKey,
      name: meta.name,
      type: meta.type || 'image',
      mimeType: meta.mimeType || 'application/octet-stream',
      size: arrayBuffer.byteLength,
      data: arrayBuffer,
      createdAt: new Date().toISOString()
    };

    await this._put(asset);

    const blob = new Blob([arrayBuffer], { type: asset.mimeType });
    const blobUrl = URL.createObjectURL(blob);
    this.blobCache.set(asset.id, blobUrl);

    return { id: asset.id, blobUrl, name: asset.name, type: asset.type };
  }

  // ---- Private IndexedDB helpers ----

  _put(asset) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const request = store.put(asset);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  _get(id) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  _delete(id) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  _getAssetType(mimeType) {
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('audio/')) return 'audio';
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.includes('json')) return 'json';
    return 'other';
  }

  /**
   * Cleanup: revoke all blob URLs
   */
  cleanup() {
    this.blobCache.forEach(url => URL.revokeObjectURL(url));
    this.blobCache.clear();
  }
}

// Singleton
export const assetManager = new AssetManager();
