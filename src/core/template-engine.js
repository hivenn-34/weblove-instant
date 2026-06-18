// ============================================
// WebLove Studio — Template Engine
// ============================================
// Scans, loads, and manages template manifests.
// Templates are READONLY — never modified.

import { eventBus, Events } from '../store/event-bus.js';
import { store } from '../store/store.js';

// Built-in template manifests (embedded for browser-only operation)
const BUILT_IN_TEMPLATES = [
  {
    id: 'template-001',
    name: 'Royal Valentine Love',
    version: '1.0.0',
    description: 'Premium valentine scrapbook dengan 3D universe, photo gallery, dan particle effects. Dilengkapi fitur interaktif Three.js.',
    author: 'WebLove Studio',
    updatedAt: '2026-06-18',
    preview: null,
    entryFile: 'index.html',
    category: 'Valentine',
    features: {
      sections: 3,
      photos: 7,
      music: 1,
      video: 0,
      pages: 3,
      animations: ['scrapbook-flip', 'universe-3d', 'particle-explosion', 'floating-hearts']
    },
    schema: {
      fields: [
        { key: 'mainTitle', label: 'Judul Utama', type: 'text', default: 'CINTA KITA', placeholder: '{{mainTitle}}', required: true, group: 'intro' },
        { key: 'subTitle', label: 'Sub Judul', type: 'text', default: 'Spesial buat kamu', placeholder: '{{subTitle}}', group: 'intro' },
        { key: 'btnText', label: 'Teks Tombol', type: 'text', default: 'BUKA HADIAHNYA 🎁', placeholder: '{{btnText}}', group: 'intro' },
        { key: 'loadingText', label: 'Teks Loading Universe', type: 'text', default: 'MENUJU SEMESTA...', placeholder: '{{loadingText}}', group: 'intro' },
        { key: 'firebaseLoadingText', label: 'Teks Loading Awal', type: 'text', default: 'Menyiapkan cinta...', placeholder: '{{firebaseLoadingText}}', group: 'intro' },
        { key: 'page1Header', label: 'Header Halaman 1', type: 'text', default: 'Kenangan Kita', placeholder: '{{page1Header}}', group: 'scrapbook' },
        { key: 'page1Message', label: 'Pesan Halaman 1', type: 'textarea', default: 'Setiap detik sama kamu tuh berharga banget buat aku. 💖', placeholder: '{{page1Message}}', group: 'scrapbook' },
        { key: 'page2Header', label: 'Header Halaman 2', type: 'text', default: 'Selamanya Kita', placeholder: '{{page2Header}}', group: 'scrapbook' },
        { key: 'loveMessage', label: 'Pesan Cinta', type: 'textarea', default: 'Kamu itu semesta kecilku yang paling indah. 💕', placeholder: '{{loveMessage}}', group: 'scrapbook' },
        { key: 'page1Photos', label: 'Foto Halaman 1', type: 'image_array', count: 2, placeholder: '{{page1Photos}}', accept: 'image/*', group: 'photos' },
        { key: 'page2Photos', label: 'Foto Halaman 2', type: 'image_array', count: 3, placeholder: '{{page2Photos}}', accept: 'image/*', group: 'photos' },
        { key: 'universePhotos', label: 'Foto Universe (opsional)', type: 'image_array', count: 5, placeholder: '{{universePhotos}}', accept: 'image/*', required: false, group: 'photos' },
        { key: 'musicUrl', label: 'Musik Latar', type: 'audio', count: 1, placeholder: '{{musicUrl}}', accept: 'audio/*', group: 'audio' },
        { key: 'floatingWords', label: 'Kata-kata Melayang di Universe', type: 'text_array', count: 7, default: ['I Love You', 'Sayangku', 'Cintaku', 'My Angel', 'Love You', 'Gemes', 'Forever'], placeholder: '{{floatingWords}}', group: 'messages' },
      ],
      groups: [
        { key: 'intro', label: '🏠 Intro & Cover', order: 1 },
        { key: 'scrapbook', label: '📖 Scrapbook', order: 2 },
        { key: 'photos', label: '📸 Foto', order: 3 },
        { key: 'audio', label: '🎵 Musik', order: 4 },
        { key: 'messages', label: '💌 Pesan & Teks', order: 5 },
      ]
    }
  }
];

class TemplateEngine {
  constructor() {
    this.templates = new Map();
    this.loaded = false;
  }

  async loadTemplates() {
    // Load built-in templates
    BUILT_IN_TEMPLATES.forEach(tpl => {
      this.templates.set(tpl.id, tpl);
    });

    // Load custom templates from localStorage
    try {
      const custom = localStorage.getItem('weblove-custom-templates');
      if (custom) {
        const customTemplates = JSON.parse(custom);
        customTemplates.forEach(tpl => {
          this.templates.set(tpl.id, tpl);
        });
      }
    } catch (e) {
      console.warn('[TemplateEngine] Failed to load custom templates:', e);
    }

    this.loaded = true;
    const templatesList = this.getAll();
    store.set('templates', templatesList);
    eventBus.emit(Events.TEMPLATES_LOADED, templatesList);

    return templatesList;
  }

  getAll() {
    return Array.from(this.templates.values());
  }

  getById(id) {
    return this.templates.get(id);
  }

  getSchema(templateId) {
    const template = this.getById(templateId);
    return template ? template.schema : null;
  }

  getDefaultData(templateId) {
    const schema = this.getSchema(templateId);
    if (!schema) return {};

    const defaults = {};
    schema.fields.forEach(field => {
      if (field.default !== undefined) {
        defaults[field.key] = field.default;
      } else if (field.type === 'image_array') {
        defaults[field.key] = [];
      } else if (field.type === 'text_array') {
        defaults[field.key] = [];
      } else {
        defaults[field.key] = '';
      }
    });
    return defaults;
  }

  getGroupedFields(templateId) {
    const schema = this.getSchema(templateId);
    if (!schema) return [];

    const groups = schema.groups
      .slice()
      .sort((a, b) => a.order - b.order);

    return groups.map(group => ({
      ...group,
      fields: schema.fields.filter(f => f.group === group.key)
    }));
  }

  // Add a custom template (for future template import feature)
  addCustomTemplate(manifest) {
    this.templates.set(manifest.id, manifest);
    this._saveCustomTemplates();
    store.set('templates', this.getAll());
  }

  removeCustomTemplate(id) {
    if (BUILT_IN_TEMPLATES.find(t => t.id === id)) {
      throw new Error('Cannot remove built-in templates');
    }
    this.templates.delete(id);
    this._saveCustomTemplates();
    store.set('templates', this.getAll());
  }

  _saveCustomTemplates() {
    const custom = this.getAll().filter(
      t => !BUILT_IN_TEMPLATES.find(bt => bt.id === t.id)
    );
    localStorage.setItem('weblove-custom-templates', JSON.stringify(custom));
  }

  // Get the HTML source for a template
  getTemplateHTML(templateId) {
    // For template-001, we return the embedded template
    // In production, this would fetch from the templates folder
    return TEMPLATE_HTML_CACHE[templateId] || null;
  }
}

// Template HTML cache — stores the actual template HTML
// This gets populated when the app loads
export const TEMPLATE_HTML_CACHE = {};

// Singleton
export const templateEngine = new TemplateEngine();
