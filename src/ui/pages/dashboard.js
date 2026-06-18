// ============================================
// WebLove Studio — Dashboard Page
// ============================================

import { store } from '../../store/store.js';
import { navigateTo } from '../../router.js';
import { templateEngine } from '../../core/template-engine.js';
import { projectManager } from '../../core/project-manager.js';

export function createDashboardPage() {
  return {
    render() {
      const stats = projectManager.getStats();
      const templates = templateEngine.getAll();
      const recentProjects = projectManager.getRecent(6);

      const recentProjectCards = recentProjects.length > 0
        ? recentProjects.map(p => `
          <div class="project-card" data-project-id="${p.id}">
            <div class="project-card-header">
              <div class="project-card-icon">💝</div>
              <span class="badge ${p.status === 'generated' ? 'badge-success' : p.status === 'exported' ? 'badge-gold' : 'badge-primary'}">${p.status === 'generated' ? '✓ Generated' : p.status === 'exported' ? '📦 Exported' : '📝 Draft'}</span>
            </div>
            <div class="project-card-name">${p.name}</div>
            <div class="project-card-template">${p.templateId}</div>
            <div class="project-card-date">🕐 ${new Date(p.updatedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
          </div>
        `).join('')
        : `
          <div class="empty-state" style="grid-column: 1 / -1;">
            <div class="empty-state-icon">📁</div>
            <div class="empty-state-title">Belum Ada Project</div>
            <div class="empty-state-text">Mulai buat project pertamamu dengan klik Generate Website.</div>
          </div>
        `;

      return `
        <div class="page-container">
          <!-- Welcome Banner -->
          <div class="dashboard-welcome animate-fade-in">
            <div class="dashboard-welcome-content">
              <h2>Selamat Datang di <span class="text-gradient-love">WebLove Studio</span> 💝</h2>
              <p>Mesin pembuat website cinta. Pilih template, isi data, generate, dan website siap upload ke Netlify!</p>
              <button class="btn btn-love btn-lg" id="btn-quick-generate" style="margin-top: 20px;">
                ⚡ Generate Website Baru
              </button>
            </div>
          </div>

          <!-- Stats -->
          <div class="stats-row stagger-children">
            <div class="stat-card">
              <div class="stat-card-icon purple">🎨</div>
              <div class="stat-card-value">${templates.length}</div>
              <div class="stat-card-label">Templates</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-icon pink">📁</div>
              <div class="stat-card-value">${stats.total}</div>
              <div class="stat-card-label">Total Projects</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-icon green">✅</div>
              <div class="stat-card-value">${stats.generated}</div>
              <div class="stat-card-label">Generated</div>
            </div>
            <div class="stat-card">
              <div class="stat-card-icon gold">📦</div>
              <div class="stat-card-value">${stats.exported}</div>
              <div class="stat-card-label">Exported</div>
            </div>
          </div>

          <!-- Recent Projects -->
          <div class="dashboard-section">
            <div class="dashboard-section-header">
              <h3>📋 Recent Projects</h3>
              ${recentProjects.length > 0 ? '<button class="btn btn-ghost btn-sm" id="btn-view-all-projects">View All →</button>' : ''}
            </div>
            <div class="projects-grid stagger-children">
              ${recentProjectCards}
            </div>
          </div>

          <!-- Quick Actions -->
          <div class="dashboard-section">
            <div class="dashboard-section-header">
              <h3>⚡ Quick Actions</h3>
            </div>
            <div class="grid grid-3 stagger-children" style="gap: 16px;">
              <div class="glass-card" style="cursor:pointer; text-align:center; padding: 24px;" id="qa-generate">
                <div style="font-size: 2.5rem; margin-bottom: 12px;">⚡</div>
                <div style="font-weight: 700; margin-bottom: 4px;">Generate Website</div>
                <div style="font-size: 0.8rem; color: var(--text-secondary);">Buat website baru dari template</div>
              </div>
              <div class="glass-card" style="cursor:pointer; text-align:center; padding: 24px;" id="qa-templates">
                <div style="font-size: 2.5rem; margin-bottom: 12px;">🎨</div>
                <div style="font-weight: 700; margin-bottom: 4px;">Browse Templates</div>
                <div style="font-size: 0.8rem; color: var(--text-secondary);">Lihat semua template tersedia</div>
              </div>
              <div class="glass-card" style="cursor:pointer; text-align:center; padding: 24px;" id="qa-export">
                <div style="font-size: 2.5rem; margin-bottom: 12px;">📦</div>
                <div style="font-weight: 700; margin-bottom: 4px;">Export Project</div>
                <div style="font-size: 0.8rem; color: var(--text-secondary);">Export project sebagai ZIP</div>
              </div>
            </div>
          </div>
        </div>
      `;
    },

    mount() {
      // Quick generate button
      document.getElementById('btn-quick-generate')?.addEventListener('click', () => navigateTo('generate'));

      // View all projects
      document.getElementById('btn-view-all-projects')?.addEventListener('click', () => navigateTo('projects'));

      // Quick actions
      document.getElementById('qa-generate')?.addEventListener('click', () => navigateTo('generate'));
      document.getElementById('qa-templates')?.addEventListener('click', () => navigateTo('templates'));
      document.getElementById('qa-export')?.addEventListener('click', () => navigateTo('export'));

      // Project card clicks
      document.querySelectorAll('.project-card[data-project-id]').forEach(card => {
        card.addEventListener('click', () => {
          const projectId = card.dataset.projectId;
          const project = projectManager.getById(projectId);
          if (project) {
            store.set('currentProjectId', projectId);
            store.set('selectedTemplateId', project.templateId);
            store.setFormDataBulk(project.formData);
            navigateTo('generate');
          }
        });
      });
    },

    destroy() {}
  };
}
