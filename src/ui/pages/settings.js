// ============================================
// WebLove Studio — Settings Page
// ============================================

import { store } from '../../store/store.js';
import { showToast } from '../components/toast.js';
import { confirmModal } from '../components/modal.js';

export function createSettingsPage() {
  return {
    render() {
      const settings = store.get('settings');

      return `
        <div class="page-container">
          <div class="page-header">
            <div class="breadcrumb">
              <span>WebLove Studio</span>
              <span class="breadcrumb-separator">/</span>
              <span class="breadcrumb-current">Settings</span>
            </div>
            <h1 class="page-title">⚙️ Settings</h1>
            <p class="page-subtitle">Konfigurasi WebLove Studio</p>
          </div>

          <!-- General Settings -->
          <div class="settings-section animate-slide-up">
            <div class="settings-section-title">🔧 General</div>

            <div class="settings-row">
              <div class="settings-row-info">
                <h4>Auto Save</h4>
                <p>Simpan project secara otomatis saat mengisi data</p>
              </div>
              <label class="toggle">
                <input type="checkbox" id="setting-autosave" ${settings.autoSave ? 'checked' : ''}>
                <div class="toggle-track"></div>
                <div class="toggle-thumb"></div>
              </label>
            </div>

            <div class="settings-row">
              <div class="settings-row-info">
                <h4>Preview Mode Default</h4>
                <p>Tampilan preview saat generate</p>
              </div>
              <select class="glass-select" id="setting-preview-mode" style="width:150px;">
                <option value="mobile" ${settings.previewMode === 'mobile' ? 'selected' : ''}>📱 Mobile</option>
                <option value="desktop" ${settings.previewMode === 'desktop' ? 'selected' : ''}>🖥️ Desktop</option>
              </select>
            </div>

            <div class="settings-row">
              <div class="settings-row-info">
                <h4>Project Prefix</h4>
                <p>Prefix untuk ID project baru (contoh: project-0001)</p>
              </div>
              <input type="text" class="glass-input" id="setting-prefix" value="${settings.projectPrefix}" style="width:150px;text-align:center;">
            </div>
          </div>

          <!-- Data Management -->
          <div class="settings-section animate-slide-up" style="animation-delay: 100ms;">
            <div class="settings-section-title">💾 Data Management</div>

            <div class="settings-row">
              <div class="settings-row-info">
                <h4>Export Semua Data</h4>
                <p>Download backup semua project dan settings</p>
              </div>
              <button class="btn btn-secondary btn-sm" id="btn-export-all">📦 Export All</button>
            </div>

            <div class="settings-row">
              <div class="settings-row-info">
                <h4>Reset Semua Data</h4>
                <p>Hapus semua project, settings, dan assets. Tidak dapat dikembalikan!</p>
              </div>
              <button class="btn btn-danger btn-sm" id="btn-reset-all">🗑️ Reset All</button>
            </div>
          </div>

          <!-- Storage Info -->
          <div class="settings-section animate-slide-up" style="animation-delay: 200ms;">
            <div class="settings-section-title">📊 Storage</div>

            <div class="settings-row">
              <div class="settings-row-info">
                <h4>LocalStorage</h4>
                <p>Digunakan untuk menyimpan project data dan settings</p>
              </div>
              <span class="badge badge-primary" id="storage-size">Calculating...</span>
            </div>

            <div class="settings-row">
              <div class="settings-row-info">
                <h4>IndexedDB</h4>
                <p>Digunakan untuk menyimpan file assets (foto, musik, video)</p>
              </div>
              <span class="badge badge-gold">Active</span>
            </div>
          </div>
        </div>
      `;
    },

    mount() {
      // Auto save toggle
      document.getElementById('setting-autosave')?.addEventListener('change', (e) => {
        store.update('settings', { autoSave: e.target.checked });
        showToast('success', `Auto Save ${e.target.checked ? 'diaktifkan' : 'dinonaktifkan'}`);
      });

      // Preview mode
      document.getElementById('setting-preview-mode')?.addEventListener('change', (e) => {
        store.update('settings', { previewMode: e.target.value });
        showToast('success', `Preview mode: ${e.target.value}`);
      });

      // Prefix
      document.getElementById('setting-prefix')?.addEventListener('change', (e) => {
        store.update('settings', { projectPrefix: e.target.value || 'project' });
        showToast('success', `Project prefix: ${e.target.value}`);
      });

      // Export all
      document.getElementById('btn-export-all')?.addEventListener('click', () => {
        const data = {
          projects: store.get('projects'),
          settings: store.get('settings'),
          exportedAt: new Date().toISOString(),
          version: '1.0.0'
        };
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `weblove-studio-backup-${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('success', 'Backup berhasil didownload!');
      });

      // Reset all
      document.getElementById('btn-reset-all')?.addEventListener('click', async () => {
        const confirmed = await confirmModal(
          '⚠️ Reset Semua Data?',
          'SEMUA project, settings, dan assets akan dihapus permanen. Pastikan Anda sudah backup data penting.'
        );
        if (confirmed) {
          store.reset();
          try {
            indexedDB.deleteDatabase('weblove-assets');
          } catch(e) {}
          showToast('success', 'Semua data berhasil direset');
          window.location.reload();
        }
      });

      // Calculate storage
      try {
        const storageData = localStorage.getItem('weblove-studio-store') || '';
        const sizeKB = (new Blob([storageData]).size / 1024).toFixed(1);
        const el = document.getElementById('storage-size');
        if (el) el.textContent = `${sizeKB} KB`;
      } catch(e) {}
    },

    destroy() {}
  };
}
