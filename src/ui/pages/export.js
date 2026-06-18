// ============================================
// WebLove Studio — Export Page
// ============================================

import { projectManager } from '../../core/project-manager.js';
import { exportEngine } from '../../core/export-engine.js';
import { showToast } from '../components/toast.js';

export function createExportPage() {
  return {
    render() {
      const projects = projectManager.sort(projectManager.getAll(), 'updatedAt', 'desc');

      const projectRows = projects.map(p => `
        <tr>
          <td style="padding:12px 16px;font-weight:600;">${p.name}</td>
          <td style="padding:12px 16px;color:var(--text-secondary);font-size:0.8rem;">${p.templateId}</td>
          <td style="padding:12px 16px;">
            <span class="badge ${p.status === 'generated' ? 'badge-success' : p.status === 'exported' ? 'badge-gold' : 'badge-primary'}">${p.status}</span>
          </td>
          <td style="padding:12px 16px;color:var(--text-muted);font-size:0.78rem;">${new Date(p.updatedAt).toLocaleDateString('id-ID')}</td>
          <td style="padding:12px 16px;">
            <div style="display:flex;gap:6px;">
              <button class="btn btn-secondary btn-sm" data-export-project="${p.id}">📦 ZIP</button>
              <button class="btn btn-ghost btn-sm" data-export-config="${p.id}">📄 JSON</button>
            </div>
          </td>
        </tr>
      `).join('');

      return `
        <div class="page-container">
          <div class="page-header">
            <div class="breadcrumb">
              <span>WebLove Studio</span>
              <span class="breadcrumb-separator">/</span>
              <span class="breadcrumb-current">Export</span>
            </div>
            <h1 class="page-title">📦 Export</h1>
            <p class="page-subtitle">Export project data atau website yang sudah di-generate</p>
          </div>

          <!-- Export Options -->
          <div class="export-options" style="margin-bottom: 32px;">
            <div class="export-option-card" id="export-type-project">
              <div class="export-option-icon">📦</div>
              <div class="export-option-title">Project Data (ZIP)</div>
              <div class="export-option-desc">Export config.json + semua assets dalam satu file ZIP. Bisa diimport kembali.</div>
            </div>
            <div class="export-option-card" id="export-type-config">
              <div class="export-option-icon">📄</div>
              <div class="export-option-title">Config Only (JSON)</div>
              <div class="export-option-desc">Export hanya data konfigurasi tanpa assets. File lebih kecil.</div>
            </div>
            <div class="export-option-card" id="export-type-website">
              <div class="export-option-icon">🌐</div>
              <div class="export-option-title">Generated Website</div>
              <div class="export-option-desc">Website final siap upload ke Netlify. Generate terlebih dahulu.</div>
            </div>
          </div>

          <!-- Project List -->
          <div class="glass-panel">
            <div class="glass-panel-header">
              <h3>📋 Pilih Project untuk Export</h3>
              <span class="badge badge-primary">${projects.length} projects</span>
            </div>
            <div class="glass-panel-body" style="padding:0;">
              ${projects.length > 0 ? `
                <table style="width:100%;border-collapse:collapse;">
                  <thead>
                    <tr style="border-bottom:1px solid var(--glass-border);">
                      <th style="padding:12px 16px;text-align:left;font-size:0.75rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.05em;">Nama</th>
                      <th style="padding:12px 16px;text-align:left;font-size:0.75rem;color:var(--text-muted);text-transform:uppercase;">Template</th>
                      <th style="padding:12px 16px;text-align:left;font-size:0.75rem;color:var(--text-muted);text-transform:uppercase;">Status</th>
                      <th style="padding:12px 16px;text-align:left;font-size:0.75rem;color:var(--text-muted);text-transform:uppercase;">Updated</th>
                      <th style="padding:12px 16px;text-align:left;font-size:0.75rem;color:var(--text-muted);text-transform:uppercase;">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${projectRows}
                  </tbody>
                </table>
              ` : `
                <div class="empty-state">
                  <div class="empty-state-icon">📦</div>
                  <div class="empty-state-title">Belum Ada Project</div>
                  <div class="empty-state-text">Buat project terlebih dahulu di halaman Generate.</div>
                </div>
              `}
            </div>
          </div>
        </div>
      `;
    },

    mount() {
      // Export as ZIP
      document.querySelectorAll('[data-export-project]').forEach(btn => {
        btn.addEventListener('click', async () => {
          try {
            btn.disabled = true;
            btn.textContent = '⏳...';
            await exportEngine.exportProject(btn.dataset.exportProject);
            showToast('success', 'Project berhasil diexport sebagai ZIP!');
          } catch (err) {
            showToast('error', `Export gagal: ${err.message}`);
          } finally {
            btn.disabled = false;
            btn.textContent = '📦 ZIP';
          }
        });
      });

      // Export config only
      document.querySelectorAll('[data-export-config]').forEach(btn => {
        btn.addEventListener('click', () => {
          try {
            exportEngine.exportConfig(btn.dataset.exportConfig);
            showToast('success', 'Config berhasil diexport!');
          } catch (err) {
            showToast('error', `Export gagal: ${err.message}`);
          }
        });
      });
    },

    destroy() {}
  };
}
