// ============================================
// LoveKu - Template Engine (Shared)
// ============================================
// Auto-discovers templates via Vite import.meta.glob.
// No hardcoded manifests. Templates are read-only.

import { eventBus, Events } from './event-bus.js';

class TemplateEngine {
  constructor() {
    this.templates = new Map();
    this.templateHtmlCache = new Map();
    this.templateHtmlLoaders = new Map();
    this.templateAssets = new Map();
    this.loaded = false;
    this.errors = [];
  }

  /**
   * Load all templates using Vite's import.meta.glob.
   * Call this once at app startup.
   */
  async loadTemplates() {
    this.errors = [];
    this.templates.clear();
    this.templateHtmlLoaders.clear();
    this.templateAssets.clear();

    const manifests = {
      ...import.meta.glob('/templates/*/manifest.json', { eager: true }),
      ...import.meta.glob('@templates/*/manifest.json', { eager: true }),
    };

    for (const [path, module] of Object.entries(manifests)) {
      try {
        const manifest = module.default || module;
        const validation = this._validateManifest(manifest, path);

        if (!validation.valid) {
          this.errors.push({ path, errors: validation.errors });
          console.warn(`[TemplateEngine] Invalid manifest at ${path}:`, validation.errors);
          continue;
        }

        this.templates.set(manifest.id, { ...manifest });
      } catch (err) {
        this.errors.push({ path, errors: [err.message] });
        console.error(`[TemplateEngine] Failed to load ${path}:`, err);
      }
    }

    const schemas = {
      ...import.meta.glob('/templates/*/schema.json', { eager: true }),
      ...import.meta.glob('@templates/*/schema.json', { eager: true }),
    };
    for (const [path, module] of Object.entries(schemas)) {
      const templateId = extractTemplateId(path);
      if (!templateId || !this.templates.has(templateId)) continue;
      const schema = module.default || module;
      this.templates.get(templateId).schema = schema;
    }

    // Load demo-data.json for each template (used as preview baseline)
    const demoDataModules = {
      ...import.meta.glob('/templates/*/demo-data.json', { eager: true }),
      ...import.meta.glob('@templates/*/demo-data.json', { eager: true }),
    };
    for (const [path, module] of Object.entries(demoDataModules)) {
      const templateId = extractTemplateId(path);
      if (!templateId || !this.templates.has(templateId)) continue;
      this.templates.get(templateId).demoData = module.default || module;
    }

    const htmlLoaders = {
      ...import.meta.glob('/templates/*/*.html', { query: '?raw', import: 'default' }),
      ...import.meta.glob('@templates/*/*.html', { query: '?raw', import: 'default' }),
    };
    for (const [path, loader] of Object.entries(htmlLoaders)) {
      const templateId = extractTemplateId(path);
      if (!templateId) continue;
      const entryFile = path.split('/').pop();
      this.templateHtmlLoaders.set(`${templateId}/${entryFile}`, loader);
    }

    const assetModules = {
      ...import.meta.glob('/templates/**/*', { query: '?url', import: 'default', eager: true }),
      ...import.meta.glob('@templates/**/*', { query: '?url', import: 'default', eager: true }),
    };
    for (const [path, url] of Object.entries(assetModules)) {
      const templateId = extractTemplateId(path);
      if (!templateId) continue;
      const relativePath = extractTemplateRelativePath(path, templateId);
      if (!relativePath || isTemplateSourceFile(relativePath)) continue;
      if (!this.templateAssets.has(templateId)) this.templateAssets.set(templateId, []);
      this.templateAssets.get(templateId).push({ path: relativePath, url });
    }

    this.loaded = true;
    const list = this.getAll();
    eventBus.emit(Events.TEMPLATES_LOADED, list);
    return list;
  }

  /**
   * Load HTML source for a template. Called on demand.
   */
  async loadTemplateHtml(templateId) {
    // In dev mode always bypass the in-memory cache so edits to template HTML
    // are reflected immediately without a full page reload.
    const isDev = typeof import.meta !== 'undefined' && import.meta.env?.DEV === true;
    if (!isDev && this.templateHtmlCache.has(templateId)) {
      return this.templateHtmlCache.get(templateId);
    }

    const template = this.getById(templateId);
    if (!template) return null;

    const entryFile = template.entryFile || 'index.html';

    // In dev mode, fetch directly from the Vite dev server with a cache-buster
    // so we always get the file as it currently exists on disk.
    if (isDev) {
      try {
        const response = await fetch(`/templates/${templateId}/${entryFile}?t=${Date.now()}`, { cache: 'no-store' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const html = await response.text();
        this.templateHtmlCache.set(templateId, html);
        return html;
      } catch (err) {
        console.error(`[TemplateEngine] Failed to fetch fresh HTML for ${templateId}:`, err);
      }
    }

    const loader = this.templateHtmlLoaders.get(`${templateId}/${entryFile}`);

    if (loader) {
      try {
        const html = await loader();
        this.templateHtmlCache.set(templateId, html);
        return html;
      } catch (err) {
        console.error(`[TemplateEngine] Failed to import HTML for ${templateId}:`, err);
      }
    }

    try {
      const response = await fetch(`/templates/${templateId}/${entryFile}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const html = await response.text();
      this.templateHtmlCache.set(templateId, html);
      return html;
    } catch (err) {
      console.error(`[TemplateEngine] Failed to load HTML for ${templateId}:`, err);
      return null;
    }
  }

  async getTemplateAssetFiles(templateId) {
    const assets = this.templateAssets.get(templateId) || [];
    const files = [];
    const failed = [];

    for (const asset of assets) {
      try {
        const response = await fetch(asset.url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        files.push({
          path: asset.path,
          data: await response.arrayBuffer(),
          mimeType: response.headers.get('content-type') || '',
        });
      } catch (_err) {
        failed.push(asset.path);
      }
    }

    if (failed.length > 0) {
      throw new Error(
        `Asset template gagal dimuat, generate dibatalkan. File yang hilang: ${failed.join(', ')}`
      );
    }

    return files;
  }

  getTemplateHtml(templateId) {
    return this.templateHtmlCache.get(templateId) || null;
  }

  getAll() {
    return Array.from(this.templates.values());
  }

  getById(id) {
    return this.templates.get(id) || null;
  }

  getByCategory(category) {
    if (!category) return this.getAll();
    return this.getAll().filter(t => (t.category || 'Love').toLowerCase() === category.toLowerCase());
  }

  getSchema(templateId) {
    const tpl = this.getById(templateId);
    return tpl?.schema || null;
  }

  getDemoData(templateId) {
    return this.getById(templateId)?.demoData || null;
  }

  /**
   * Map of template-relative asset path → bundler-resolved URL.
   * Used by the editor preview to load demo assets correctly in both dev and
   * build (instead of a hand-built /templates/<id>/ URL that the editor server
   * does not serve).
   */
  getAssetUrlMap(templateId) {
    const assets = this.templateAssets.get(templateId) || [];
    const map = {};
    for (const a of assets) map[a.path] = a.url;
    return map;
  }

  getDefaultData(templateId) {
    const schema = this.getSchema(templateId);
    if (!schema) return {};

    const defaults = {};
    for (const field of schema.fields) {
      if (field.default !== undefined) {
        defaults[field.key] = Array.isArray(field.default)
          ? [...field.default]
          : field.default;
      } else if (field.type === 'image_array' || field.type === 'text_array') {
        defaults[field.key] = [];
      } else if (field.type === 'repeater') {
        // Repeater starts as N empty objects so isEmptyPreviewValue() correctly
        // identifies it as unfilled and falls back to demo-data for preview.
        const count = field.count || 1;
        defaults[field.key] = Array.from({ length: count }, () => ({}));
      } else {
        defaults[field.key] = '';
      }
    }
    return defaults;
  }

  getGroupedFields(templateId) {
    const schema = this.getSchema(templateId);
    if (!schema) return [];

    const groups = (schema.groups || [])
      .slice()
      .sort((a, b) => a.order - b.order);

    return groups.map(group => ({
      ...group,
      fields: schema.fields.filter(f => f.group === group.key),
    }));
  }

  getErrors() {
    return this.errors;
  }

  _validateManifest(manifest, path) {
    const errors = [];
    const required = ['id', 'name', 'version', 'entryFile'];

    for (const key of required) {
      if (!manifest[key]) {
        errors.push(`Missing required field: ${key}`);
      }
    }

    if (manifest.id && !/^[a-z0-9-]+$/.test(manifest.id)) {
      errors.push(`Invalid id format: ${manifest.id} (use lowercase alphanumeric and hyphens)`);
    }

    if (manifest.schema) {
      if (!manifest.schema.fields || !Array.isArray(manifest.schema.fields)) {
        errors.push('schema.fields must be an array');
      }
    }

    return { valid: errors.length === 0, errors };
  }
}

function extractTemplateId(path) {
  const normalized = String(path).replace(/\\/g, '/');
  return normalized.match(/(?:^|\/)templates\/([^/]+)\//)?.[1]
    || normalized.match(/^@templates\/([^/]+)\//)?.[1]
    || null;
}

function extractTemplateRelativePath(path, templateId) {
  const normalized = String(path).replace(/\\/g, '/');
  const marker = `/${templateId}/`;
  const markerIndex = normalized.indexOf(marker);
  if (markerIndex >= 0) return normalized.slice(markerIndex + marker.length);
  return normalized.replace(/^@templates\/[^/]+\//, '');
}

function isTemplateSourceFile(path) {
  const lower = path.toLowerCase();
  return lower === 'index.html'
    || lower === 'manifest.json'
    || lower === 'schema.json'
    || lower === 'demo-data.json'; // loaded separately, not bundled as a static asset
}

export const templateEngine = new TemplateEngine();
