// ============================================
// WebLove Studio — Templates Page
// ============================================

import { templateEngine } from '../../core/template-engine.js';
import { store } from '../../store/store.js';
import { navigateTo } from '../../router.js';

export function createTemplatesPage() {
  return {
    render() {
      const templates = templateEngine.getAll();

      const templateCards = templates.map(tpl => `
        <div class="template-card" data-template-id="${tpl.id}">
          <div class="template-card-preview">
            <div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg, #1a0a1e 0%, #2a1535 50%, #0e0818 100%);">
              <span style="font-size:4rem;">💝</span>
            </div>
            <div class="template-card-preview-overlay">
              <button class="btn btn-primary btn-sm" data-action="generate" data-id="${tpl.id}">⚡ Generate</button>
            </div>
          </div>
          <div class="template-card-body">
            <div class="template-card-name">${tpl.name}</div>
            <div class="template-card-version">v${tpl.version} · ${tpl.category || 'General'}</div>
            <div class="template-card-meta">
              <span class="template-card-meta-item"><span>📄</span> ${tpl.features.sections} sections</span>
              <span class="template-card-meta-item"><span>📸</span> ${tpl.features.photos} foto</span>
              <span class="template-card-meta-item"><span>🎵</span> ${tpl.features.music} musik</span>
              <span class="template-card-meta-item"><span>📱</span> ${tpl.features.pages} halaman</span>
            </div>
            <p style="font-size: 0.78rem; color: var(--text-muted); margin-bottom: 12px; line-height: 1.5;">${tpl.description}</p>
            <div style="font-size: 0.7rem; color: var(--text-muted);">🕐 Updated: ${tpl.updatedAt}</div>
            <div class="template-card-footer">
              <button class="btn btn-secondary btn-sm" data-action="preview" data-id="${tpl.id}">👁 Preview</button>
              <button class="btn btn-love btn-sm" data-action="generate" data-id="${tpl.id}">⚡ Generate</button>
            </div>
          </div>
        </div>
      `).join('');

      return `
        <div class="page-container">
          <div class="page-header">
            <div class="breadcrumb">
              <span>WebLove Studio</span>
              <span class="breadcrumb-separator">/</span>
              <span class="breadcrumb-current">Templates</span>
            </div>
            <div class="page-header-top">
              <div>
                <h1 class="page-title">🎨 Templates</h1>
                <p class="page-subtitle">Pilih template untuk membuat website baru. ${templates.length} template tersedia.</p>
              </div>
            </div>
          </div>

          <div class="templates-grid stagger-children">
            ${templateCards}
          </div>

          ${templates.length === 0 ? `
            <div class="empty-state">
              <div class="empty-state-icon">🎨</div>
              <div class="empty-state-title">Belum Ada Template</div>
              <div class="empty-state-text">Template akan otomatis terdeteksi dari folder templates/</div>
            </div>
          ` : ''}
        </div>
      `;
    },

    mount() {
      // Generate buttons
      document.querySelectorAll('[data-action="generate"]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const templateId = btn.dataset.id;
          store.set('selectedTemplateId', templateId);
          store.set('currentProjectId', null);
          const defaults = templateEngine.getDefaultData(templateId);
          store.setFormDataBulk(defaults);
          navigateTo('generate');
        });
      });

      // Preview buttons
      document.querySelectorAll('[data-action="preview"]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const templateId = btn.dataset.id;
          store.set('selectedTemplateId', templateId);
          const defaults = templateEngine.getDefaultData(templateId);
          store.setFormDataBulk(defaults);
          navigateTo('generate');
        });
      });
    },

    destroy() {}
  };
}
