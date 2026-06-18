// ============================================
// WebLove Studio — Projects Page
// ============================================

import { projectManager } from '../../core/project-manager.js';
import { exportEngine } from '../../core/export-engine.js';
import { store } from '../../store/store.js';
import { navigateTo } from '../../router.js';
import { showToast } from '../components/toast.js';
import { confirmModal } from '../components/modal.js';

export function createProjectsPage() {
  let searchQuery = '';

  return {
    render() {
      const allProjects = projectManager.getAll();
      const projects = searchQuery
        ? projectManager.search(searchQuery)
        : allProjects;
      const sorted = projectManager.sort(projects, 'updatedAt', 'desc');

      const projectCards = sorted.map(p => `
        <div class="project-card" data-project-id="${p.id}">
          <div class="project-card-header">
            <div class="project-card-icon">💝</div>
            <span class="badge ${p.status === 'generated' ? 'badge-success' : p.status === 'exported' ? 'badge-gold' : 'badge-primary'}">${p.status === 'generated' ? '✓ Generated' : p.status === 'exported' ? '📦 Exported' : '📝 Draft'}</span>
          </div>
          <div class="project-card-name">${p.name}</div>
          <div class="project-card-template">${p.templateId}</div>
          <div class="project-card-date">🕐 ${new Date(p.updatedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
          <div class="project-card-footer">
            <button class="btn btn-secondary btn-sm" data-action="edit" data-id="${p.id}">✏️ Edit</button>
            <button class="btn btn-secondary btn-sm" data-action="export" data-id="${p.id}">📦 Export</button>
            <button class="btn btn-ghost btn-sm" data-action="delete" data-id="${p.id}" style="color:var(--accent-danger);">🗑️</button>
          </div>
        </div>
      `).join('');

      return `
        <div class="page-container">
          <div class="page-header">
            <div class="breadcrumb">
              <span>WebLove Studio</span>
              <span class="breadcrumb-separator">/</span>
              <span class="breadcrumb-current">Projects</span>
            </div>
            <div class="page-header-top">
              <div>
                <h1 class="page-title">📁 Projects</h1>
                <p class="page-subtitle">${allProjects.length} project tersimpan</p>
              </div>
              <button class="btn btn-love" id="btn-new-project">⚡ New Project</button>
            </div>
          </div>

          <!-- Search -->
          <div class="search-container" style="margin-bottom: 24px;">
            <div class="search-input-wrapper">
              <span class="search-input-icon">🔍</span>
              <input type="text" class="search-input" id="project-search" placeholder="Cari project..." value="${searchQuery}">
            </div>
          </div>

          <!-- Projects Grid -->
          <div class="projects-grid stagger-children">
            ${projectCards}
          </div>

          ${sorted.length === 0 ? `
            <div class="empty-state">
              <div class="empty-state-icon">📁</div>
              <div class="empty-state-title">${searchQuery ? 'Tidak Ditemukan' : 'Belum Ada Project'}</div>
              <div class="empty-state-text">${searchQuery ? `Tidak ada project dengan kata kunci "${searchQuery}"` : 'Mulai buat project baru dengan Generate Website.'}</div>
              ${!searchQuery ? '<button class="btn btn-primary" id="btn-empty-create">⚡ Generate Website Baru</button>' : ''}
            </div>
          ` : ''}
        </div>
      `;
    },

    mount() {
      // New project
      document.getElementById('btn-new-project')?.addEventListener('click', () => {
        store.set('selectedTemplateId', null);
        store.set('currentProjectId', null);
        store.clearFormData();
        navigateTo('generate');
      });

      document.getElementById('btn-empty-create')?.addEventListener('click', () => navigateTo('generate'));

      // Search
      document.getElementById('project-search')?.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        // Re-render
        const container = document.getElementById('page-content');
        if (container) {
          container.innerHTML = this.render();
          this.mount();
        }
      });

      // Edit buttons
      document.querySelectorAll('[data-action="edit"]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const projectId = btn.dataset.id;
          const project = projectManager.getById(projectId);
          if (project) {
            store.set('currentProjectId', projectId);
            store.set('selectedTemplateId', project.templateId);
            store.setFormDataBulk(project.formData || {});
            navigateTo('generate');
          }
        });
      });

      // Export buttons
      document.querySelectorAll('[data-action="export"]').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          try {
            await exportEngine.exportProject(btn.dataset.id);
            showToast('success', 'Project berhasil diexport!');
          } catch (err) {
            showToast('error', `Export gagal: ${err.message}`);
          }
        });
      });

      // Delete buttons
      document.querySelectorAll('[data-action="delete"]').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const confirmed = await confirmModal(
            '🗑️ Hapus Project?',
            'Project yang dihapus tidak dapat dikembalikan. Semua data dan assets akan hilang.'
          );
          if (confirmed) {
            await projectManager.deleteProject(btn.dataset.id);
            showToast('success', 'Project berhasil dihapus');
            navigateTo('projects');
          }
        });
      });

      // Card click → edit
      document.querySelectorAll('.project-card[data-project-id]').forEach(card => {
        card.addEventListener('click', () => {
          const projectId = card.dataset.projectId;
          const project = projectManager.getById(projectId);
          if (project) {
            store.set('currentProjectId', projectId);
            store.set('selectedTemplateId', project.templateId);
            store.setFormDataBulk(project.formData || {});
            navigateTo('generate');
          }
        });
      });
    },

    destroy() {
      searchQuery = '';
    }
  };
}
