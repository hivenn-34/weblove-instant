// ============================================
// WebLove Studio — ZIP Manager
// ============================================
// Wrapper around JSZip for read/write operations.

class ZipManager {
  constructor() {
    this.JSZip = null;
  }

  async _loadJSZip() {
    if (this.JSZip) return this.JSZip;
    // Dynamic import of JSZip
    const module = await import('jszip');
    this.JSZip = module.default || module;
    return this.JSZip;
  }

  /**
   * Create a ZIP file from file entries
   * @param {object} files - { 'path/file.ext': content (string or ArrayBuffer) }
   * @returns {Blob} ZIP blob
   */
  async createZip(files) {
    const JSZip = await this._loadJSZip();
    const zip = new JSZip();

    Object.entries(files).forEach(([path, content]) => {
      if (content instanceof ArrayBuffer || content instanceof Uint8Array) {
        zip.file(path, content);
      } else {
        zip.file(path, content);
      }
    });

    return await zip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 }
    });
  }

  /**
   * Read a ZIP file
   * @param {Blob|File|ArrayBuffer} input - ZIP input
   * @returns {object} { files: Map<string, {content, isDir}> }
   */
  async readZip(input) {
    const JSZip = await this._loadJSZip();
    const zip = await JSZip.loadAsync(input);

    const files = new Map();

    for (const [path, zipEntry] of Object.entries(zip.files)) {
      if (zipEntry.dir) {
        files.set(path, { isDir: true, content: null });
      } else {
        // Determine content type based on extension
        const ext = path.split('.').pop().toLowerCase();
        const binaryExtensions = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'mp3', 'mp4', 'wav', 'ogg', 'woff', 'woff2', 'ttf', 'ico', 'svg'];

        let content;
        if (binaryExtensions.includes(ext)) {
          content = await zipEntry.async('arraybuffer');
        } else {
          content = await zipEntry.async('string');
        }

        files.set(path, { isDir: false, content });
      }
    }

    return { files };
  }

  /**
   * Extract a specific file from ZIP
   */
  async extractFile(input, filePath, asType = 'string') {
    const JSZip = await this._loadJSZip();
    const zip = await JSZip.loadAsync(input);
    const file = zip.file(filePath);

    if (!file) return null;
    return await file.async(asType);
  }

  /**
   * Download a blob as file
   */
  downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}

// Singleton
export const zipManager = new ZipManager();
