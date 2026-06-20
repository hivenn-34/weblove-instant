// ============================================
// LoveKu Studio — Main Entry Point
// ============================================
// Internal owner tool: Import .loveku → Preview → Generate → Deploy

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
const pages = ['dashboard', 'import', 'projects', 'orders', 'templates', 'settings'];

// Inline line icons (currentColor) — clean look, no emoji.
const I = {
  dashboard: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
  import: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
  projects: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg>',
  orders: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h11l3 3v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z"/><path d="M8 9h7M8 13h7M8 17h4"/></svg>',
  templates: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>',
  settings: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>',
  heart: '<svg class="ic-heart" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21S4 14.5 4 8.8C4 5.6 6.4 4 8.6 4c1.5 0 2.7.8 3.4 2 .7-1.2 1.9-2 3.4-2C17.6 4 20 5.6 20 8.8 20 14.5 12 21 12 21Z"/></svg>',
  bolt: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 3 4 14h7l-1 7 9-11h-7l1-7Z"/></svg>',
  trash: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m2 0v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V7"/></svg>',
};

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
    { key: 'dashboard', icon: I.dashboard, label: 'Dashboard' },
    { key: 'import', icon: I.import, label: 'Import Pesanan' },
    { key: 'projects', icon: I.projects, label: 'Projects' },
    { key: 'orders', icon: I.orders, label: 'Catat Order' },
    { key: 'templates', icon: I.templates, label: 'Templates' },
    { key: 'settings', icon: I.settings, label: 'Settings' },
  ];
  return `
    <aside class="studio-sidebar">
      <div class="sidebar-logo"><span class="sidebar-logo-heart">${I.heart}</span> LoveKu Studio</div>
      <nav class="sidebar-nav">
        ${items.map(i => `
          <button class="sidebar-item ${currentPage === i.key ? 'active' : ''}" data-page="${i.key}">
            <span class="sidebar-item-icon">${i.icon}</span> <span>${i.label}</span>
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
    case 'orders': return renderOrders();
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
      <button class="btn btn-primary" data-page="import">${I.import} Import Pesanan Baru</button>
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
                <td><button class="btn btn-sm btn-primary btn-generate-quick" data-project="${p.id}">${I.bolt} Generate</button></td>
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
    <p class="page-subtitle">Import file .loveku dari pelanggan</p>
    <div class="card">
      <div class="import-zone" id="import-zone">
        <div class="import-zone-icon">${I.import}</div>
        <div class="import-zone-text">Drag & drop file .loveku ke sini</div>
        <div class="import-zone-hint">atau klik untuk memilih file</div>
        <input type="file" accept=".loveku,.zip" id="import-input" style="position:absolute;inset:0;opacity:0;cursor:pointer;">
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
        <p style="color:var(--text-muted)">Belum ada project. Import file .loveku untuk memulai.</p>
        <button class="btn btn-primary" style="margin-top:16px;" data-page="import">${I.import} Import</button>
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
                      <button class="btn btn-sm btn-primary btn-generate-quick" data-project="${p.id}">${I.bolt} Generate</button>
                      <button class="btn btn-sm btn-secondary btn-delete-project" data-project="${p.id}" aria-label="Hapus">${I.trash}</button>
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

// ---- Orders (Catat Order) ----
const ORDER_STATUSES = ['Baru', 'Proses', 'Selesai', 'Diupload'];

function renderOrders() {
  const orders = getOrders();
  const sheetUrl = getSheetUrl();

  return `
    <h1 class="page-title">Catat Order</h1>
    <p class="page-subtitle">${orders.length} order tercatat</p>

    ${!sheetUrl ? `
      <div class="card" style="border-left:3px solid var(--color-warning);">
        <p style="font-size:0.8125rem;color:var(--text-secondary)">
          ⚠ URL Google Sheet belum diatur. Order tetap tersimpan lokal di HP/laptop ini.
          Atur di <button class="btn btn-sm btn-secondary" data-page="settings">${I.settings} Settings</button> biar bisa kirim ke Google Sheet online.
        </p>
      </div>
    ` : ''}

    <div style="margin:12px 0;">
      <button class="btn btn-primary" id="btn-add-order">+ Tambah Order</button>
    </div>

    ${orders.length === 0 ? `
      <div class="card" style="text-align:center;padding:32px;">
        <p style="color:var(--text-muted)">Belum ada order. Klik "Tambah Order" atau generate website (otomatis tercatat).</p>
      </div>
    ` : orders.map(o => `
      <div class="card s-order">
        <div class="s-order-head">
          <span class="s-order-title">${escapeHtml(o.buyerName || '(tanpa nama)')}</span>
          <span class="badge ${o.synced ? 'badge-success' : 'badge-warning'}">${o.synced ? '✓ Tersinkron' : 'Lokal'}</span>
        </div>
        <div class="s-form-grid">
          <label>Tanggal<input type="date" data-order="${o.id}" data-field="date" value="${escapeHtml(o.date || '')}"></label>
          <label>Order ID<input type="text" data-order="${o.id}" data-field="orderId" value="${escapeHtml(o.orderId || '')}" placeholder="WL-XXXX"></label>
          <label>Nama Pembeli<input type="text" data-order="${o.id}" data-field="buyerName" value="${escapeHtml(o.buyerName || '')}" placeholder="Nama pembeli"></label>
          <label>Template<input type="text" data-order="${o.id}" data-field="templateId" value="${escapeHtml(o.templateId || '')}" placeholder="template-001"></label>
          <label>URL / Nama Netlify<input type="text" data-order="${o.id}" data-field="netlifyUrl" value="${escapeHtml(o.netlifyUrl || '')}" placeholder="namasite.netlify.app"></label>
          <label>Akun (Google/Netlify)<input type="text" data-order="${o.id}" data-field="account" value="${escapeHtml(o.account || '')}" placeholder="akun mana"></label>
          <label>Status<select data-order="${o.id}" data-field="status">
            ${ORDER_STATUSES.map(s => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select></label>
          <label>Catatan<input type="text" data-order="${o.id}" data-field="notes" value="${escapeHtml(o.notes || '')}" placeholder="catatan"></label>
        </div>
        <div class="s-order-actions">
          <button class="btn btn-sm btn-primary btn-sync-order" data-order="${o.id}">☁ Kirim ke Sheet</button>
          <button class="btn btn-sm btn-secondary btn-del-order" data-order="${o.id}">${I.trash} Hapus</button>
        </div>
      </div>
    `).join('')}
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
  const sheetUrl = getSheetUrl();
  return `
    <h1 class="page-title">Settings</h1>
    <p class="page-subtitle">Konfigurasi LoveKu Studio</p>
    <div class="card">
      <div class="card-title">Versi</div>
      <p style="font-size:0.8125rem;color:var(--text-secondary);margin-top:8px">LoveKu Studio v1.0.0</p>
    </div>
    <div class="card">
      <div class="card-title">Google Sheet — Catat Order</div>
      <p style="font-size:0.8125rem;color:var(--text-secondary);margin:8px 0 12px">
        Tempel URL Google Apps Script Web App di sini. Aman — URL disimpan hanya di perangkat ini, tidak ikut ke repo/website.
      </p>
      <div class="s-field" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <input type="url" id="sheet-url-input" value="${escapeHtml(sheetUrl)}" placeholder="https://script.google.com/macros/s/.../exec" style="flex:1;min-width:220px;">
        <button class="btn btn-primary" id="btn-save-sheet-url">Simpan</button>
      </div>
      <details style="margin-top:12px;">
        <summary style="cursor:pointer;font-size:0.8125rem;font-weight:600;color:var(--color-primary)">📖 Cara setup (sekali aja)</summary>
        <ol style="font-size:0.8125rem;color:var(--text-secondary);line-height:1.7;margin:8px 0 8px 18px;">
          <li>Buat Google Sheet baru di akunmu.</li>
          <li>Menu <strong>Extensions → Apps Script</strong>.</li>
          <li>Hapus isinya, tempel kode di bawah, lalu <strong>Save</strong>.</li>
          <li><strong>Deploy → New deployment → Web app</strong>. Execute as: <em>Me</em>. Who has access: <em>Anyone</em>.</li>
          <li>Copy <strong>Web app URL</strong>, tempel ke kolom di atas, klik Simpan.</li>
        </ol>
        <pre class="s-code">function doPost(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Orders') || ss.insertSheet('Orders');
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['Tanggal','Order ID','Nama Pembeli','Template','URL Netlify','Akun','Status','Catatan']);
  }
  var d = JSON.parse(e.postData.contents);
  sheet.appendRow([d.date||'', d.orderId||'', d.buyerName||'', d.templateId||'',
                   d.netlifyUrl||'', d.account||'', d.status||'', d.notes||'']);
  return ContentService.createTextOutput('ok');
}</pre>
      </details>
    </div>
    <div class="card">
      <div class="card-title">Data</div>
      <p style="font-size:0.8125rem;color:var(--text-secondary);margin-top:8px;margin-bottom:12px">
        Hapus semua project dan asset dari browser ini.
      </p>
      <button class="btn btn-danger" id="btn-clear-all">${I.trash} Hapus Semua Data</button>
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

  // Orders page
  if (currentPage === 'orders') mountOrders();

  // Settings: save Google Sheet URL
  document.getElementById('btn-save-sheet-url')?.addEventListener('click', () => {
    const v = document.getElementById('sheet-url-input')?.value.trim() || '';
    if (v && !/^https:\/\/script\.google\.com\//.test(v)) {
      showToast('error', 'URL harus dari script.google.com (Apps Script Web app)');
      return;
    }
    setSheetUrl(v);
    showToast('success', v ? 'URL Google Sheet tersimpan ✓' : 'URL Google Sheet dikosongkan');
  });
}

function mountOrders() {
  // Add a blank order
  document.getElementById('btn-add-order')?.addEventListener('click', () => {
    saveOrder(blankOrder());
    render();
  });

  // Inline edit: autosave on change without re-render (keeps focus)
  document.querySelectorAll('.s-order [data-order][data-field]').forEach(el => {
    el.addEventListener('change', () => {
      const order = getOrderById(el.dataset.order);
      if (!order) return;
      order[el.dataset.field] = el.value;
      order.synced = false; // data berubah → perlu kirim ulang
      saveOrder(order);
    });
  });

  // Sync one order to Google Sheet
  document.querySelectorAll('.btn-sync-order').forEach(btn => {
    btn.addEventListener('click', async () => {
      const order = getOrderById(btn.dataset.order);
      if (!order) return;
      btn.disabled = true; btn.textContent = 'Mengirim…';
      await syncOrderToSheet(order);
      render();
    });
  });

  // Delete order
  document.querySelectorAll('.btn-del-order').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!confirm('Hapus catatan order ini?')) return;
      deleteOrder(btn.dataset.order);
      showToast('success', 'Order dihapus');
      render();
    });
  });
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
  resultEl.innerHTML = '<div class="card"><p>Membaca package…</p></div>';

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

    // Auto-record an order on import (template auto-detected from the package).
    recordOrderFromProject(project, { status: 'Baru', notes: 'Otomatis dari import .loveku' });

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
          <button class="btn btn-primary btn-generate-quick" data-project="${committedId}">${I.bolt} Generate Website</button>
          <button class="btn btn-secondary" data-page="projects">${I.projects} Lihat Projects</button>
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
  if (btn) { btn.disabled = true; btn.textContent = 'Generating…'; }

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

    // Auto-record order so owner tinggal lengkapi URL Netlify di tab Catat Order
    recordOrderFromProject(project);

    showToast('success', 'Website di-generate & order tercatat! Lengkapi URL Netlify di "Catat Order" 🎉');
    render(); // refresh UI

  } catch (err) {
    showToast('error', `Generate gagal: ${err.message}`);
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = `${I.bolt} Generate`; }
  }
}

// ============================================
// Order Tracking (localStorage + Google Sheet)
// ============================================
function getOrders() {
  try { return JSON.parse(localStorage.getItem('loveku-studio-orders') || '[]'); }
  catch { return []; }
}

function getOrderById(id) {
  return getOrders().find(o => o.id === id);
}

function saveOrder(order) {
  const orders = getOrders();
  const idx = orders.findIndex(o => o.id === order.id);
  if (idx >= 0) orders[idx] = order;
  else orders.unshift(order);
  localStorage.setItem('loveku-studio-orders', JSON.stringify(orders));
}

function deleteOrder(id) {
  localStorage.setItem('loveku-studio-orders',
    JSON.stringify(getOrders().filter(o => o.id !== id)));
}

function blankOrder() {
  return {
    id: 'ord-' + Date.now().toString(36),
    date: new Date().toISOString().slice(0, 10),
    orderId: '',
    buyerName: '',
    templateId: '',
    netlifyUrl: '',
    account: '',
    status: 'Baru',
    notes: '',
    synced: false,
    createdAt: new Date().toISOString(),
  };
}

// Auto-record an order after a successful generate (no duplicate per orderId).
function recordOrderFromProject(project, { status = 'Selesai', notes = 'Otomatis dari generate' } = {}) {
  const oid = project.orderId || project.id;
  if (getOrders().some(o => o.orderId === oid)) return;
  const fd = project.formData || {};
  saveOrder({
    ...blankOrder(),
    orderId: oid,
    buyerName: fd.senderName || '',
    templateId: project.templateId || '',
    status,
    notes,
  });
}

function getSheetUrl() {
  return localStorage.getItem('loveku-studio-sheet-url') || '';
}

function setSheetUrl(url) {
  if (url) localStorage.setItem('loveku-studio-sheet-url', url);
  else localStorage.removeItem('loveku-studio-sheet-url');
}

// POST to Apps Script Web App. Uses no-cors + text/plain so it works without
// CORS headers; response is opaque so success is optimistic (local copy is source of truth).
async function syncOrderToSheet(order) {
  const url = getSheetUrl();
  if (!url) {
    showToast('error', 'Atur dulu URL Google Sheet di Settings');
    return false;
  }
  try {
    await fetch(url, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        date: order.date, orderId: order.orderId, buyerName: order.buyerName,
        templateId: order.templateId, netlifyUrl: order.netlifyUrl,
        account: order.account, status: order.status, notes: order.notes,
      }),
    });
    order.synced = true;
    saveOrder(order);
    showToast('success', 'Order terkirim ke Google Sheet ✓');
    return true;
  } catch (err) {
    showToast('error', `Gagal kirim ke Sheet: ${err.message}`);
    return false;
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
