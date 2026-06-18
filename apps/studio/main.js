// ============================================
// LoveKu Studio — Main Entry Point
// ============================================
// Internal owner tool: Import .weblove → Preview → Generate → Deploy

import './styles/studio.css';
import { createStore, sanitizeForStorage } from '@core/store.js';
import { eventBus, Events } from '@core/event-bus.js';
import { templateEngine } from '@core/template-engine.js';
import { assetManager } from '@core/asset-manager.js';
import { schemaValidator } from '@core/schema-validator.js';
import { escapeHtml } from '@core/sanitizer.js';
import { readPackage, downloadBlob, compareTemplateVersions } from '@package-format/index.js';
import { previewEngine } from '@template-runtime/preview-engine.js';
import { generatorEngine } from './generator-engine.js';
import { formatFileSize } from '@media/image-pipeline.js';

const store = createStore('loveku-studio');

// ============================================
// State
// ============================================
let currentPage = 'dashboard';
const pages = ['dashboard', 'import', 'projects', 'templates', 'settings'];

// ============================================
// Init
// ============================================
async function init() {
  try { await assetManager.init('loveku-studio-assets'); } catch(e) { console.warn('AssetManager:', e); }
  await templateEngine.loadTemplates();

  // Restore page from hash
  const hash = window.location.hash.slice(1);
  if (pages.includes(hash)) currentPage = hash;

  window.addEventListener('hashchange', () => {
    const h = window.location.hash.slice(1);
    if (pages.includes(h)) { currentPage = h; render(); }
  });

  render();
}

function navigate(page) {
  currentPage = page;
  window.location.hash = page;
  render();
}

// ============================================
// Render Shell
// ============================================
function render() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="studio-layout">
      ${renderSidebar()}
      <main class="studio-main" id="page-content">
        ${renderPage()}
      </main>
    </div>
    <div class="toast-container" id="toast-container"></div>
  `;
  mountPage();
}

function renderSidebar() {
  const items = [
    { key: 'dashboard', icon: '📊', label: 'Dashboard' },
    { key: 'import', icon: '📥', label: 'Import Pesanan' },
    { key: 'projects', icon: '📁', label: 'Projects' },
    { key: 'templates', icon: '🎨', label: 'Templates' },
    { key: 'settings', icon: '⚙', label: 'Settings' },
  ];
  return `
    <aside class="studio-sidebar">
      <div class="sidebar-logo"><span>♥</span> LoveKu Studio</div>
      <nav class="sidebar-nav">
        ${items.map(i => `
          <button class="sidebar-item ${currentPage === i.key ? 'active' : ''}" data-page="${i.key}">
            <span class="sidebar-item-icon">${i.icon}</span> ${i.label}
          </button>
        `).join('')}
      </nav>
    </aside>
  `;
}

// ============================================
// Pages
// ============================================
function renderPage() {
  switch (currentPage) {
    case 'dashboard': return renderDashboard();
    case 'import': return renderImport();
    case 'projects': return renderProjects();
    case 'templates': return renderTemplates();
    case 'settings': return renderSettings();
    default: return renderDashboard();
  }
}

// ---- Dashboard ----
function renderDashboard() {
  const projects = getProjects();
  const templates = templateEngine.getAll();
  const pending = projects.filter(p => p.status !== 'generated');
  const done = projects.filter(p => p.status === 'generated');

  return `
    <h1 class="page-title">Dashboard</h1>
    <p class="page-subtitle">Selamat datang di LoveKu Studio</p>

    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-value">${projects.length}</div>
        <div class="stat-label">Total Pesanan</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${pending.length}</div>
        <div class="stat-label">Belum Generate</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${done.length}</div>
        <div class="stat-label">Selesai</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${templates.length}</div>
        <div class="stat-label">Template</div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div class="card-title">Aksi Cepat</div>
      </div>
      <button class="btn btn-primary" data-page="import">📥 Import Pesanan Baru</button>
    </div>

    ${projects.length > 0 ? `
    <div class="card" style="margin-top:16px;">
      <div class="card-header">
        <div class="card-title">Pesanan Terakhir</div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Order</th><th>Template</th><th>Status</th><th>Tanggal</th><th></th></tr></thead>
          <tbody>
            ${projects.slice(0, 5).map(p => `
              <tr>
                <td><strong>${escapeHtml(p.orderId || p.id)}</strong></td>
                <td>${escapeHtml(p.templateId)}</td>
                <td>${p.status === 'generated' ? '<span class="badge badge-success">Selesai</span>' : '<span class="badge badge-warning">Pending</span>'}</td>
                <td style="font-size:0.75rem;color:var(--text-muted)">${new Date(p.createdAt).toLocaleDateString('id')}</td>
                <td><button class="btn btn-sm btn-primary btn-generate-quick" data-project="${p.id}">⚡ Generate</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>` : ''}
  `;
}

// ---- Import ----
function renderImport() {
  return `
    <h1 class="page-title">Import Pesanan</h1>
    <p class="page-subtitle">Import file .weblove dari pelanggan</p>
    <div class="card">
      <div class="import-zone" id="import-zone">
        <div class="import-zone-icon">📦</div>
        <div class="import-zone-text">Drag & drop file .weblove ke sini</div>
        <div class="import-zone-hint">atau klik untuk memilih file</div>
        <input type="file" accept=".weblove,.zip" id="import-input" style="position:absolute;inset:0;opacity:0;cursor:pointer;">
      </div>
    </div>
    <div id="import-result" style="margin-top:16px;"></div>
  `;
}

// ---- Projects ----
function renderProjects() {
  const projects = getProjects();
  return `
    <h1 class="page-title">Projects</h1>
    <p class="page-subtitle">${projects.length} pesanan</p>
    ${projects.length === 0 ? `
      <div class="card" style="text-align:center;padding:40px;">
        <p style="color:var(--text-muted)">Belum ada project. Import file .weblove untuk memulai.</p>
        <button class="btn btn-primary" style="margin-top:16px;" data-page="import">📥 Import</button>
      </div>
    ` : `
      <div class="card">
        <div class="table-wrap">
          <table>
            <thead><tr><th>Order</th><th>Template</th><th>Status</th><th>Tanggal</th><th>Aksi</th></tr></thead>
            <tbody>
              ${projects.map(p => `
                <tr>
                  <td><strong>${escapeHtml(p.orderId || p.id)}</strong></td>
                  <td>${escapeHtml(p.templateId)}</td>
                  <td>${p.status === 'generated' ? '<span class="badge badge-success">Selesai</span>' : '<span class="badge badge-warning">Pending</span>'}</td>
                  <td style="font-size:0.75rem">${new Date(p.createdAt).toLocaleDateString('id')}</td>
                  <td>
                    <div style="display:flex;gap:6px;">
                      <button class="btn btn-sm btn-secondary btn-preview-project" data-project="${p.id}">Preview</button>
                      <button class="btn btn-sm btn-primary btn-generate-quick" data-project="${p.id}">⚡ Generate</button>
                      <button class="btn btn-sm btn-secondary btn-delete-project" data-project="${p.id}">🗑</button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `}
  `;
}

// ---- Templates ----
function renderTemplates() {
  const templates = templateEngine.getAll();
  const errors = templateEngine.getErrors();
  return `
    <h1 class="page-title">Templates</h1>
    <p class="page-subtitle">${templates.length} template tersedia</p>
    ${templates.map(t => `
      <div class="card">
        <div class="card-header">
          <div class="card-title">${escapeHtml(t.name)}</div>
          <span class="badge badge-success">v${t.version}</span>
        </div>
        <p style="font-size:0.8125rem;color:var(--text-secondary)">${escapeHtml(t.description || '')}</p>
        <div style="font-size:0.75rem;color:var(--text-muted);margin-top:8px;">
          ID: ${t.id} · ${t.features?.photos || 0} foto · ${t.features?.music || 0} musik
        </div>
      </div>
    `).join('')}
    ${errors.length > 0 ? `
      <div class="card" style="margin-top:16px;">
        <div class="card-title" style="color:var(--color-error)">⚠ Template Bermasalah</div>
        ${errors.map(e => `<p style="font-size:0.8125rem;margin-top:8px">${escapeHtml(e.path)}: ${e.errors.join(', ')}</p>`).join('')}
      </div>
    ` : ''}
  `;
}

// ---- Settings ----
function renderSettings() {
  return `
    <h1 class="page-title">Settings</h1>
    <p class="page-subtitle">Konfigurasi LoveKu Studio</p>
    <div class="card">
      <div class="card-title">Versi</div>
      <p style="font-size:0.8125rem;color:var(--text-secondary);margin-top:8px">LoveKu Studio v1.0.0</p>
    </div>
    <div class="card">
      <div class="card-title">Data</div>
      <p style="font-size:0.8125rem;color:var(--text-secondary);margin-top:8px;margin-bottom:12px">
        Hapus semua project dan asset dari browser ini.
      </p>
      <button class="btn btn-danger" id="btn-clear-all">🗑 Hapus Semua Data</button>
    </div>
  `;
}

// ============================================
// Mount (Event Handlers)
// ============================================
function mountPage() {
  // Nav buttons
  document.querySelectorAll('[data-page]').forEach(el => {
    el.addEventListener('click', () => navigate(el.dataset.page));
  });

  // Import
  if (currentPage === 'import') mountImport();

  // Generate quick
  document.querySelectorAll('.btn-generate-quick').forEach(btn => {
    btn.addEventListener('click', () => handleQuickGenerate(btn.dataset.project));
  });

  // Preview project
  document.querySelectorAll('.btn-preview-project').forEach(btn => {
    btn.addEventListener('click', () => handlePreviewProject(btn.dataset.project));
  });

  // Delete project
  document.querySelectorAll('.btn-delete-project').forEach(btn => {
    btn.addEventListener('click', () => handleDeleteProject(btn.dataset.project));
  });

  // Clear all
  document.getElementById('btn-clear-all')?.addEventListener('click', handleClearAll);
}

// ============================================
// Import Flow
// ============================================
function mountImport() {
  const zone = document.getElementById('import-zone');
  const input = document.getElementById('import-input');
  if (!zone || !input) return;

  // Drag & drop
  zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('dragover'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file) handleImport(file);
  });

  // Click upload
  input.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) handleImport(file);
  });
}

async function handleImport(file) {
  const resultEl = document.getElementById('import-result');
  resultEl.innerHTML = '<div class="card"><p>⏳ Membaca package...</p></div>';

  // stagingId stays set until saveProject() commits — catch block uses it to rollback
  let stagingId = null;

  try {
    const pkg = await readPackage(file);

    if (!pkg.valid) {
      resultEl.innerHTML = `<div class="card"><p style="color:var(--color-error)">❌ ${pkg.errors.join(', ')}</p></div>`;
      return;
    }

    // Validate template exists
    const template = templateEngine.getById(pkg.project.templateId);
    if (!template) {
      resultEl.innerHTML = `<div class="card"><p style="color:var(--color-error)">⚠ Template "${escapeHtml(pkg.project.templateId)}" tidak ditemukan di Studio ini.</p></div>`;
      return;
    }

    // Template version comparison
    const versionCheck = compareTemplateVersions(pkg.project.templateVersion, template.version);
    if (!versionCheck.compatible) {
      resultEl.innerHTML = `<div class="card"><p style="color:var(--color-error)">❌ ${escapeHtml(versionCheck.error)}</p></div>`;
      return;
    }

    // Unique staging ID — old project assets are NEVER touched until all new assets are stored
    stagingId = `studio-staging-${Date.now()}`;
    const orderId = pkg.project.orderId || '';

    // Phase 1: Store all assets to staging (old project completely unaffected)
    const stagedImages = {};  // fieldKey → { [index]: { assetId, blobUrl, fileName, size, mimeType } }
    const stagedAudio  = {};  // fieldKey → { assetId, blobUrl, fileName, size, mimeType }
    const skippedAssets = [];

    for (const asset of pkg.assets) {
      const fieldKey = asset.fieldKey || '';
      const index = Number.isFinite(Number(asset.index)) ? Number(asset.index) : 0;

      if (!fieldKey) {
        console.warn(`[Studio] Asset "${asset.fileName}" dilewati: fieldKey tidak ada.`);
        skippedAssets.push(asset.fileName);
        continue;
      }

      // Any throw here propagates to the catch block → rollback staging
      const stored = await assetManager.storeFromBuffer(asset.data, {
        projectId: stagingId, fieldKey, index,
        fileName: asset.fileName, type: asset.type, mimeType: asset.mimeType, processed: true,
      });

      if (asset.type === 'image') {
        if (!stagedImages[fieldKey]) stagedImages[fieldKey] = {};
        stagedImages[fieldKey][index] = {
          assetId: stored.id, blobUrl: stored.blobUrl,
          fileName: stored.fileName, size: stored.size, mimeType: asset.mimeType,
        };
      } else if (asset.type === 'audio') {
        stagedAudio[fieldKey] = {
          assetId: stored.id, blobUrl: stored.blobUrl,
          fileName: stored.fileName, size: stored.size, mimeType: asset.mimeType,
        };
      }
    }

    // Phase 2: Build project record (id = stagingId)
    const musicSettings = pkg.project.musicSettings || {};
    const project = {
      id: stagingId,
      orderId,
      templateId: pkg.project.templateId,
      templateVersion: pkg.project.templateVersion,
      formData: {
        ...pkg.project.contentData,
        ...pkg.project.interactiveSettings,
        musicSettings,
      },
      musicSettings,
      status: 'imported',
      createdAt: pkg.project.createdAt || new Date().toISOString(),
      importedAt: new Date().toISOString(),
    };
    if (project.formData.musicSettings?.trigger && !project.formData.musicTrigger) {
      project.formData.musicTrigger = project.formData.musicSettings.trigger;
    }

    // Reconnect blob URLs into in-memory formData (sanitizeForStorage strips them before persist)
    for (const [fieldKey, byIndex] of Object.entries(stagedImages)) {
      if (!Array.isArray(project.formData[fieldKey])) project.formData[fieldKey] = [];
      if (!Array.isArray(project.formData[`__assets_${fieldKey}`])) project.formData[`__assets_${fieldKey}`] = [];
      for (const [idx, meta] of Object.entries(byIndex)) {
        const i = Number(idx);
        project.formData[fieldKey][i] = meta.blobUrl;
        project.formData[`__assets_${fieldKey}`][i] = {
          assetId: meta.assetId, blobUrl: meta.blobUrl,
          fileName: meta.fileName, size: meta.size, mimeType: meta.mimeType,
        };
      }
    }
    for (const [fieldKey, meta] of Object.entries(stagedAudio)) {
      project.formData[fieldKey] = meta.blobUrl;
      project.formData[`__asset_${fieldKey}`] = {
        assetId: meta.assetId, blobUrl: meta.blobUrl,
        fileName: meta.fileName, size: meta.size, mimeType: meta.mimeType,
      };
    }

    // Phase 3: Find old projects for same orderId before committing new one
    const oldProjects = orderId
      ? getProjects().filter(p => p.orderId === orderId && p.id !== stagingId)
      : [];

    // Phase 4: Save new project to localStorage — assets are now "committed"
    saveProject(project);
    stagingId = null; // clear so catch block won't delete new project's assets

    // Phase 5: Best-effort removal of old project assets and records
    for (const old of oldProjects) {
      await assetManager.removeProjectAssets(old.id).catch(() => {});
      deleteProject(old.id);
    }

    // Phase 6: Show result UI
    const allWarnings = [
      ...(versionCheck.warning ? [versionCheck.warning] : []),
      ...pkg.warnings,
      ...skippedAssets.map(f => `Asset "${f}" dilewati: fieldKey tidak diketahui`),
    ];
    const warnings = allWarnings.length > 0
      ? `<div style="margin-top:8px;"><strong>Peringatan:</strong><ul>${allWarnings.map(w => `<li style="font-size:0.8125rem;color:var(--color-warning)">${escapeHtml(w)}</li>`).join('')}</ul></div>`
      : '';
    const committedId = project.id;

    resultEl.innerHTML = `
      <div class="card">
        <p style="color:var(--color-success)">✅ Import berhasil!</p>
        <p style="font-size:0.8125rem;margin-top:8px">Order: <strong>${escapeHtml(orderId)}</strong> · Template: <strong>${escapeHtml(project.templateId)}</strong> · ${pkg.assets.length - skippedAssets.length} asset</p>
        ${warnings}
        <div style="margin-top:16px;display:flex;gap:8px;">
          <button class="btn btn-secondary btn-preview-project" data-project="${committedId}">Preview</button>
          <button class="btn btn-primary btn-generate-quick" data-project="${committedId}">⚡ Generate Website</button>
          <button class="btn btn-secondary" data-page="projects">📁 Lihat Projects</button>
        </div>
      </div>
    `;

    // Re-mount buttons
    resultEl.querySelectorAll('[data-page]').forEach(el => {
      el.addEventListener('click', () => navigate(el.dataset.page));
    });
    resultEl.querySelectorAll('.btn-generate-quick').forEach(btn => {
      btn.addEventListener('click', () => handleQuickGenerate(btn.dataset.project));
    });
    resultEl.querySelectorAll('.btn-preview-project').forEach(btn => {
      btn.addEventListener('click', () => handlePreviewProject(btn.dataset.project));
    });

    showToast('success', 'Import berhasil!');

  } catch (err) {
    // Rollback partial staging — only fires if saveProject() hasn't committed yet
    if (stagingId) {
      await assetManager.removeProjectAssets(stagingId).catch(() => {});
    }
    resultEl.innerHTML = `<div class="card"><p style="color:var(--color-error)">❌ ${escapeHtml(err.message)}</p></div>`;
    showToast('error', err.message);
  }
}

// ============================================
// Project Media Hydration + Preview
// ============================================
async function hydrateProjectMedia(project) {
  const assets = await assetManager.getProjectAssets(project.id);
  project.formData = project.formData || {};

  for (const asset of assets) {
    const blobUrl = await assetManager.getBlobUrl(asset.id);
    if (!blobUrl) continue;

    if (asset.type === 'image') {
      const index = asset.index || 0;
      if (!Array.isArray(project.formData[asset.fieldKey])) project.formData[asset.fieldKey] = [];
      project.formData[asset.fieldKey][index] = blobUrl;
      if (!Array.isArray(project.formData[`__assets_${asset.fieldKey}`])) {
        project.formData[`__assets_${asset.fieldKey}`] = [];
      }
      project.formData[`__assets_${asset.fieldKey}`][index] = {
        assetId: asset.id,
        blobUrl,
        fileName: asset.fileName,
        size: asset.size,
        mimeType: asset.mimeType,
      };
    }

    if (asset.type === 'audio') {
      project.formData[asset.fieldKey] = blobUrl;
      project.formData[`__asset_${asset.fieldKey}`] = {
        assetId: asset.id,
        blobUrl,
        fileName: asset.fileName,
        size: asset.size,
        mimeType: asset.mimeType,
      };
    }
  }

  if (project.musicSettings) {
    project.formData.musicSettings = project.musicSettings;
    if (project.musicSettings.trigger && !project.formData.musicTrigger) {
      project.formData.musicTrigger = project.musicSettings.trigger;
    }
  }

  return project;
}

async function handlePreviewProject(projectId) {
  const project = getProject(projectId);
  if (!project) { showToast('error', 'Project tidak ditemukan'); return; }

  try {
    await hydrateProjectMedia(project);
    saveProject(project);

    const overlay = document.createElement('div');
    overlay.className = 'studio-preview-overlay';
    overlay.innerHTML = `
      <div class="studio-preview-toolbar">
        <button class="btn btn-sm btn-secondary" id="studio-preview-close">Kembali</button>
        <div style="font-weight:700;">Preview ${escapeHtml(project.orderId || project.id)}</div>
        <button class="btn btn-sm btn-primary btn-generate-quick" data-project="${project.id}">Generate</button>
      </div>
      <iframe id="studio-preview-frame" sandbox="allow-scripts" title="Preview website"></iframe>
    `;
    document.body.appendChild(overlay);

    const iframe = overlay.querySelector('#studio-preview-frame');
    previewEngine.bindIframe(iframe);
    await previewEngine.forceUpdate(project.templateId, project.formData);

    overlay.querySelector('#studio-preview-close').addEventListener('click', () => {
      previewEngine.setVisible(false);
      overlay.remove();
    });
    overlay.querySelector('.btn-generate-quick').addEventListener('click', () => handleQuickGenerate(project.id));
  } catch (err) {
    showToast('error', `Preview gagal: ${err.message}`);
  }
}

// ============================================
// Generate
// ============================================
async function handleQuickGenerate(projectId) {
  const project = getProject(projectId);
  if (!project) { showToast('error', 'Project tidak ditemukan'); return; }

  const btn = document.querySelector(`.btn-generate-quick[data-project="${projectId}"]`);
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Generating...'; }

  try {
    await hydrateProjectMedia(project);
    saveProject(project);

    // Load template HTML
    await templateEngine.loadTemplateHtml(project.templateId);

    const result = await generatorEngine.generate(
      project.templateId,
      project.formData,
      projectId
    );

    // Download ZIP
    const name = project.orderId || project.id;
    downloadBlob(result.zipBlob, `${name}-website.zip`);

    // Update project status
    project.status = 'generated';
    project.generatedAt = new Date().toISOString();
    saveProject(project);

    showToast('success', 'Website berhasil di-generate! 🎉');
    render(); // refresh UI

  } catch (err) {
    showToast('error', `Generate gagal: ${err.message}`);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '⚡ Generate'; }
  }
}

// ============================================
// Project Management (localStorage)
// ============================================
function getProjects() {
  try {
    return JSON.parse(localStorage.getItem('loveku-studio-projects') || '[]');
  } catch { return []; }
}

function getProject(id) {
  return getProjects().find(p => p.id === id);
}

function saveProject(project) {
  const projects = getProjects();
  // Strip blob URLs before persisting — they become invalid after page reload
  const sanitized = sanitizeForStorage(project);
  const idx = projects.findIndex(p => p.id === sanitized.id);
  if (idx >= 0) projects[idx] = sanitized;
  else projects.unshift(sanitized);
  localStorage.setItem('loveku-studio-projects', JSON.stringify(projects));
}

function deleteProject(id) {
  const projects = getProjects().filter(p => p.id !== id);
  localStorage.setItem('loveku-studio-projects', JSON.stringify(projects));
}

async function handleDeleteProject(projectId) {
  if (!confirm('Hapus project ini beserta semua asset-nya?')) return;
  await assetManager.removeProjectAssets(projectId);
  deleteProject(projectId);
  showToast('success', 'Project dihapus');
  render();
}

async function handleClearAll() {
  if (!confirm('Hapus SEMUA project dan asset? Tindakan ini tidak dapat dibatalkan.')) return;
  const projects = getProjects();
  for (const p of projects) {
    await assetManager.removeProjectAssets(p.id);
  }
  localStorage.removeItem('loveku-studio-projects');
  store.reset();
  showToast('success', 'Semua data dihapus');
  render();
}

// ============================================
// Toast
// ============================================
function showToast(type, msg) {
  const c = document.getElementById('toast-container');
  if (!c) return;
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  c.appendChild(t);
  setTimeout(() => t.remove(), 4000);
}

// ============================================
// Boot
// ============================================
document.addEventListener('DOMContentLoaded', init);
