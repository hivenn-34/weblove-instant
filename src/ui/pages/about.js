// ============================================
// WebLove Studio — About Page
// ============================================

export function createAboutPage() {
  return {
    render() {
      return `
        <div class="page-container">
          <div class="page-header">
            <div class="breadcrumb">
              <span>WebLove Studio</span>
              <span class="breadcrumb-separator">/</span>
              <span class="breadcrumb-current">About</span>
            </div>
          </div>

          <!-- Hero -->
          <div class="about-hero animate-fade-in">
            <div class="about-logo">💝</div>
            <h1 class="about-title">
              <span class="text-gradient-love">WebLove Studio</span>
            </h1>
            <div class="about-version">v1.0.0</div>
            <p class="about-desc">
              Internal production tool untuk menghasilkan website pelanggan dengan cepat dan mudah.
              Pilih template, isi data, generate — website siap upload ke Netlify dalam hitungan detik.
            </p>
          </div>

          <!-- Features -->
          <div class="about-features stagger-children">
            <div class="about-feature">
              <div class="about-feature-icon">🎨</div>
              <div class="about-feature-title">Multi Template</div>
              <div class="about-feature-desc">Sistem template modular. Tambah template baru tanpa mengubah source code.</div>
            </div>
            <div class="about-feature">
              <div class="about-feature-icon">⚡</div>
              <div class="about-feature-title">Instant Generate</div>
              <div class="about-feature-desc">Generate website dalam hitungan detik. Template + Data = Website siap deploy.</div>
            </div>
            <div class="about-feature">
              <div class="about-feature-icon">👁</div>
              <div class="about-feature-title">Live Preview</div>
              <div class="about-feature-desc">Preview real-time setiap perubahan data. Lihat hasilnya sebelum generate.</div>
            </div>
            <div class="about-feature">
              <div class="about-feature-icon">📦</div>
              <div class="about-feature-title">Import & Export</div>
              <div class="about-feature-desc">Import/export data pelanggan sebagai ZIP atau JSON. Backup & restore mudah.</div>
            </div>
            <div class="about-feature">
              <div class="about-feature-icon">📁</div>
              <div class="about-feature-title">Project Manager</div>
              <div class="about-feature-desc">Kelola semua project. Buka kembali, edit, generate ulang kapan saja.</div>
            </div>
            <div class="about-feature">
              <div class="about-feature-icon">🔒</div>
              <div class="about-feature-title">Template Safe</div>
              <div class="about-feature-desc">Template asli tidak pernah diubah. Setiap generate membuat salinan baru.</div>
            </div>
          </div>

          <!-- Tech Stack -->
          <div class="settings-section" style="margin-top: 32px;">
            <div class="settings-section-title">🛠️ Tech Stack</div>
            <div class="settings-row">
              <div class="settings-row-info">
                <h4>Frontend</h4>
                <p>Vanilla JS + Vite + CSS Custom Properties</p>
              </div>
              <span class="badge badge-primary">ES Modules</span>
            </div>
            <div class="settings-row">
              <div class="settings-row-info">
                <h4>Storage</h4>
                <p>LocalStorage + IndexedDB</p>
              </div>
              <span class="badge badge-gold">Client-side</span>
            </div>
            <div class="settings-row">
              <div class="settings-row-info">
                <h4>ZIP</h4>
                <p>JSZip untuk import/export</p>
              </div>
              <span class="badge badge-success">v3.10</span>
            </div>
            <div class="settings-row">
              <div class="settings-row-info">
                <h4>Architecture</h4>
                <p>10 Modular Engines + Event Bus + Reactive Store</p>
              </div>
              <span class="badge badge-pink">Modular</span>
            </div>
          </div>

          <!-- Footer -->
          <div style="text-align:center; padding: 48px 0 24px; color: var(--text-muted); font-size: 0.8rem;">
            <p>Made with 💖 for producing love websites</p>
            <p style="margin-top: 4px;">WebLove Studio © ${new Date().getFullYear()}</p>
          </div>
        </div>
      `;
    },

    mount() {},
    destroy() {}
  };
}
