// ============================================
// WebLove Studio — Generate Website Page
// ============================================

import { store } from '../../store/store.js';
import { eventBus, Events } from '../../store/event-bus.js';
import { templateEngine, TEMPLATE_HTML_CACHE } from '../../core/template-engine.js';
import { generatorEngine } from '../../core/generator-engine.js';
import { previewEngine } from '../../core/preview-engine.js';
import { importEngine } from '../../core/import-engine.js';
import { zipManager } from '../../core/zip-manager.js';
import { showToast } from '../components/toast.js';
import { navigateTo } from '../../router.js';

let progressUnsub = null;
let formChangeUnsub = null;

export function createGeneratePage() {
  return {
    render() {
      const templates = templateEngine.getAll();
      const selectedId = store.get('selectedTemplateId');
      const selectedTemplate = selectedId ? templateEngine.getById(selectedId) : null;
      const formData = store.get('formData') || {};
      const currentProjectId = store.get('currentProjectId');

      // Step 1: Template Selection (if none selected)
      if (!selectedTemplate) {
        return renderTemplateSelection(templates);
      }

      // Step 2: Data Entry Form + Preview
      const groupedFields = templateEngine.getGroupedFields(selectedId);

      return `
        <div class="page-container">
          <div class="page-header">
            <div class="breadcrumb">
              <span>WebLove Studio</span>
              <span class="breadcrumb-separator">/</span>
              <span class="breadcrumb-current">Generate Website</span>
            </div>
            <div class="page-header-top">
              <div>
                <h1 class="page-title">⚡ Generate Website</h1>
                <p class="page-subtitle">Template: <strong>${selectedTemplate.name}</strong> ${currentProjectId ? `· Project: <strong>${currentProjectId}</strong>` : ''}</p>
              </div>
              <div style="display:flex; gap: 8px; flex-wrap: wrap;">
                <button class="btn btn-secondary btn-sm" id="btn-change-template">🎨 Ganti Template</button>
                <button class="btn btn-secondary btn-sm" id="btn-import-data">📥 Import Data</button>
                <button class="btn btn-love btn-lg" id="btn-generate">⚡ Generate & Download</button>
              </div>
            </div>
          </div>

          <!-- Steps -->
          <div class="generate-steps">
            <div class="generate-step completed">
              <div class="generate-step-number">✓</div>
              <span class="generate-step-label">Pilih Template</span>
            </div>
            <div class="generate-step-connector completed"></div>
            <div class="generate-step active">
              <div class="generate-step-number">2</div>
              <span class="generate-step-label">Isi Data</span>
            </div>
            <div class="generate-step-connector"></div>
            <div class="generate-step">
              <div class="generate-step-number">3</div>
              <span class="generate-step-label">Generate</span>
            </div>
          </div>

          <!-- Main Layout: Form + Preview -->
          <div class="generate-layout">
            <!-- Left: Form -->
            <div>
              ${groupedFields.map(group => `
                <div class="form-section">
                  <div class="form-section-title">
                    <span>${group.label}</span>
                  </div>
                  ${group.fields.map(field => renderField(field, formData)).join('')}
                </div>
              `).join('')}
            </div>

            <!-- Right: Preview -->
            <div class="preview-panel">
              <div class="preview-frame-wrapper">
                <div class="preview-frame-header">
                  <div class="preview-frame-dots">
                    <span class="preview-frame-dot"></span>
                    <span class="preview-frame-dot"></span>
                    <span class="preview-frame-dot"></span>
                  </div>
                  <div class="preview-frame-url">preview.weblove.studio</div>
                  <div class="preview-frame-actions">
                    <button class="btn-icon" id="btn-refresh-preview" style="width:28px;height:28px;font-size:0.85rem;" title="Refresh Preview">🔄</button>
                  </div>
                </div>
                <div class="preview-iframe-container" id="preview-container">
                  <iframe id="preview-iframe" sandbox="allow-scripts allow-same-origin" title="Preview"></iframe>
                </div>
              </div>
            </div>
          </div>

          <!-- Generate Progress Overlay -->
          <div id="generate-progress-panel" style="display:none;">
            <div class="generate-progress animate-scale-in">
              <div class="generate-progress-icon">💝</div>
              <div class="generate-progress-title">Generating Website...</div>
              <div class="generate-progress-step" id="progress-step">Preparing...</div>
              <div class="progress-bar">
                <div class="progress-fill" id="progress-fill" style="width: 0%"></div>
              </div>
              <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 8px; font-family: var(--font-mono);" id="progress-percent">0%</div>
            </div>
          </div>

          <!-- Hidden file input for import -->
          <input type="file" id="import-file-input" accept=".json,.zip" style="display:none;">
        </div>
      `;
    },

    async mount() {
      const selectedId = store.get('selectedTemplateId');

      if (!selectedId) {
        // Mount template selection handlers
        mountTemplateSelection();
        return;
      }

      // Initialize preview
      const iframe = document.getElementById('preview-iframe');
      if (iframe) {
        previewEngine.bindIframe(iframe);
        const formData = store.get('formData') || {};
        previewEngine.forceUpdate(selectedId, formData);
      }

      // Form field change handlers
      document.querySelectorAll('[data-field-key]').forEach(input => {
        const eventType = input.tagName === 'TEXTAREA' ? 'input' : 'input';
        input.addEventListener(eventType, (e) => {
          const key = input.dataset.fieldKey;
          store.setFormData(key, e.target.value);
          previewEngine.updatePreview(selectedId, store.get('formData'));
        });
      });

      // Text array handlers
      document.querySelectorAll('.text-array-input').forEach(input => {
        input.addEventListener('input', (e) => {
          const key = input.dataset.arrayKey;
          const index = parseInt(input.dataset.arrayIndex);
          const current = store.get('formData')[key] || [];
          const updated = [...current];
          updated[index] = e.target.value;
          store.setFormData(key, updated);
          previewEngine.updatePreview(selectedId, store.get('formData'));
        });
      });

      // Image upload handlers
      document.querySelectorAll('.image-upload-input').forEach(input => {
        input.addEventListener('change', async (e) => {
          const file = e.target.files[0];
          if (!file) return;

          const key = input.dataset.fieldKey;
          const index = parseInt(input.dataset.imageIndex);
          const reader = new FileReader();

          reader.onload = () => {
            const current = store.get('formData')[key] || [];
            const updated = [...current];
            updated[index] = reader.result; // data URL
            store.setFormData(key, updated);

            // Update thumbnail
            const container = input.closest('.image-upload-item');
            if (container) {
              container.classList.add('has-image');
              let img = container.querySelector('img');
              if (!img) {
                img = document.createElement('img');
                container.appendChild(img);
              }
              img.src = reader.result;
            }

            previewEngine.updatePreview(selectedId, store.get('formData'));
          };
          reader.readAsDataURL(file);
        });
      });

      // Audio upload handler
      document.querySelectorAll('.audio-upload-input').forEach(input => {
        input.addEventListener('change', async (e) => {
          const file = e.target.files[0];
          if (!file) return;
          const key = input.dataset.fieldKey;
          const reader = new FileReader();
          reader.onload = () => {
            store.setFormData(key, reader.result);
            const label = input.closest('.dropzone')?.querySelector('.dropzone-text');
            if (label) label.textContent = `✅ ${file.name}`;
          };
          reader.readAsDataURL(file);
        });
      });

      // Change template button
      document.getElementById('btn-change-template')?.addEventListener('click', () => {
        store.set('selectedTemplateId', null);
        store.clearFormData();
        navigateTo('generate');
      });

      // Import button
      document.getElementById('btn-import-data')?.addEventListener('click', () => {
        document.getElementById('import-file-input')?.click();
      });

      // Import file handler
      document.getElementById('import-file-input')?.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        try {
          const schema = templateEngine.getSchema(selectedId);
          const projectId = store.get('currentProjectId') || 'temp-import';
          const result = await importEngine.importFile(file, projectId, schema);

          if (result.formData) {
            store.setFormDataBulk(result.formData);
            showToast('success', `Data berhasil diimport dari ${file.name}!`);
            // Re-render the page to update form fields
            navigateTo('generate');
          }
        } catch (err) {
          showToast('error', `Import gagal: ${err.message}`);
        }
      });

      // Refresh preview
      document.getElementById('btn-refresh-preview')?.addEventListener('click', () => {
        previewEngine.forceUpdate(selectedId, store.get('formData'));
        showToast('info', 'Preview diperbarui');
      });

      // Generate button
      document.getElementById('btn-generate')?.addEventListener('click', async () => {
        const formData = store.get('formData');
        const projectId = store.get('currentProjectId');
        const progressPanel = document.getElementById('generate-progress-panel');

        try {
          progressPanel.style.display = 'block';

          // Subscribe to progress
          progressUnsub = eventBus.on(Events.GENERATE_PROGRESS, ({ percent, step }) => {
            const fill = document.getElementById('progress-fill');
            const stepEl = document.getElementById('progress-step');
            const percentEl = document.getElementById('progress-percent');
            if (fill) fill.style.width = `${percent}%`;
            if (stepEl) stepEl.textContent = step;
            if (percentEl) percentEl.textContent = `${percent}%`;
          });

          const result = await generatorEngine.generate(selectedId, formData, projectId);

          // Download ZIP
          if (result.zipBlob) {
            const projName = formData.mainTitle || formData.nama || result.projectId;
            zipManager.downloadBlob(result.zipBlob, `${projName.replace(/\s+/g, '-')}-Website.zip`);
          }

          showToast('success', 'Website berhasil di-generate! 🎉');

          // Update current project ID
          store.set('currentProjectId', result.projectId);

          setTimeout(() => {
            progressPanel.style.display = 'none';
          }, 1500);

        } catch (err) {
          showToast('error', `Generate gagal: ${err.message}`);
          progressPanel.style.display = 'none';
        } finally {
          if (progressUnsub) progressUnsub();
        }
      });
    },

    destroy() {
      previewEngine.destroy();
      if (progressUnsub) progressUnsub();
      if (formChangeUnsub) formChangeUnsub();
    }
  };
}

// ---- Helper: Render template selection ----
function renderTemplateSelection(templates) {
  const cards = templates.map(tpl => `
    <div class="template-select-card" data-select-template="${tpl.id}">
      <div class="template-select-preview">
        <div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg, #1a0a1e, #2a1535);">
          <span style="font-size:3rem;">💝</span>
        </div>
      </div>
      <div class="template-select-name">${tpl.name}</div>
      <div style="font-size:0.7rem;color:var(--text-muted);margin-top:4px;">${tpl.features.photos} foto · ${tpl.features.music} musik · ${tpl.features.sections} section</div>
    </div>
  `).join('');

  return `
    <div class="page-container">
      <div class="page-header">
        <div class="breadcrumb">
          <span>WebLove Studio</span>
          <span class="breadcrumb-separator">/</span>
          <span class="breadcrumb-current">Generate Website</span>
        </div>
        <h1 class="page-title">⚡ Generate Website</h1>
        <p class="page-subtitle">Langkah 1: Pilih template yang ingin digunakan</p>
      </div>

      <div class="generate-steps" style="margin-bottom:32px;">
        <div class="generate-step active">
          <div class="generate-step-number">1</div>
          <span class="generate-step-label">Pilih Template</span>
        </div>
        <div class="generate-step-connector"></div>
        <div class="generate-step">
          <div class="generate-step-number">2</div>
          <span class="generate-step-label">Isi Data</span>
        </div>
        <div class="generate-step-connector"></div>
        <div class="generate-step">
          <div class="generate-step-number">3</div>
          <span class="generate-step-label">Generate</span>
        </div>
      </div>

      <div class="template-selector stagger-children">
        ${cards}
      </div>

      ${templates.length === 0 ? `
        <div class="empty-state">
          <div class="empty-state-icon">🎨</div>
          <div class="empty-state-title">Belum Ada Template</div>
          <div class="empty-state-text">Tambahkan template di folder templates/</div>
        </div>
      ` : ''}
    </div>
  `;
}

function mountTemplateSelection() {
  document.querySelectorAll('[data-select-template]').forEach(card => {
    card.addEventListener('click', () => {
      const templateId = card.dataset.selectTemplate;
      store.set('selectedTemplateId', templateId);
      store.set('currentProjectId', null);
      const defaults = templateEngine.getDefaultData(templateId);
      store.setFormDataBulk(defaults);
      navigateTo('generate');
    });
  });
}

// ---- Helper: Render form field ----
function renderField(field, formData) {
  const value = formData[field.key] ?? field.default ?? '';

  switch (field.type) {
    case 'text':
      return `
        <div class="glass-input-group">
          <label class="glass-input-label">${field.label} ${field.required ? '<span style="color:var(--accent-danger)">*</span>' : ''}</label>
          <input type="text" class="glass-input" data-field-key="${field.key}" value="${typeof value === 'string' ? value.replace(/"/g, '&quot;') : ''}" placeholder="${field.label}...">
        </div>
      `;

    case 'textarea':
      return `
        <div class="glass-input-group">
          <label class="glass-input-label">${field.label}</label>
          <textarea class="glass-textarea" data-field-key="${field.key}" placeholder="${field.label}..." rows="3">${typeof value === 'string' ? value : ''}</textarea>
        </div>
      `;

    case 'image_array':
      const images = Array.isArray(value) ? value : [];
      const slots = [];
      for (let i = 0; i < (field.count || 1); i++) {
        const hasImg = images[i];
        slots.push(`
          <div class="image-upload-item ${hasImg ? 'has-image' : ''}">
            ${hasImg ? `<img src="${hasImg}" alt="Foto ${i+1}">` : ''}
            <input type="file" class="image-upload-input" data-field-key="${field.key}" data-image-index="${i}" accept="${field.accept || 'image/*'}" style="position:absolute;inset:0;opacity:0;cursor:pointer;">
            <div class="image-upload-placeholder">${hasImg ? '' : '📸'}</div>
            <div class="image-upload-label">${hasImg ? '' : `Foto ${i+1}`}</div>
          </div>
        `);
      }
      return `
        <div class="glass-input-group">
          <label class="glass-input-label">${field.label} (${field.count} foto)</label>
          <div class="image-upload-grid">${slots.join('')}</div>
        </div>
      `;

    case 'audio':
      return `
        <div class="glass-input-group">
          <label class="glass-input-label">${field.label}</label>
          <div class="dropzone" style="padding: 20px;">
            <input type="file" class="audio-upload-input" data-field-key="${field.key}" accept="${field.accept || 'audio/*'}">
            <div class="dropzone-icon" style="font-size:2rem;">🎵</div>
            <div class="dropzone-text">${value ? '✅ Audio loaded' : 'Klik atau drag file musik ke sini'}</div>
            <div class="dropzone-hint">MP3, WAV, OGG</div>
          </div>
          <div class="glass-input-group" style="margin-top:8px;">
            <input type="text" class="glass-input" data-field-key="${field.key}" value="${typeof value === 'string' && !value.startsWith('data:') ? value : ''}" placeholder="Atau masukkan URL musik...">
          </div>
        </div>
      `;

    case 'text_array':
      const items = Array.isArray(value) ? value : [];
      const itemInputs = [];
      for (let i = 0; i < (field.count || items.length || 3); i++) {
        itemInputs.push(`
          <input type="text" class="glass-input text-array-input" data-array-key="${field.key}" data-array-index="${i}" value="${(items[i] || '').replace(/"/g, '&quot;')}" placeholder="Item ${i+1}..." style="margin-bottom:6px;">
        `);
      }
      return `
        <div class="glass-input-group">
          <label class="glass-input-label">${field.label} (${field.count || items.length} items)</label>
          ${itemInputs.join('')}
        </div>
      `;

    default:
      return `
        <div class="glass-input-group">
          <label class="glass-input-label">${field.label}</label>
          <input type="text" class="glass-input" data-field-key="${field.key}" value="${typeof value === 'string' ? value.replace(/"/g, '&quot;') : ''}" placeholder="${field.label}...">
        </div>
      `;
  }
}
