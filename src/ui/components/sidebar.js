// ============================================
// WebLove Studio — Sidebar Component
// ============================================

import { eventBus, Events } from '../../store/event-bus.js';
import { store } from '../../store/store.js';
import { navigateTo, getCurrentRoute } from '../../router.js';

const menuItems = [
  { section: 'MAIN', items: [
    { id: 'dashboard', icon: '🏠', label: 'Dashboard' },
    { id: 'projects', icon: '📁', label: 'Projects' },
    { id: 'templates', icon: '🎨', label: 'Templates' },
  ]},
  { section: 'TOOLS', items: [
    { id: 'generate', icon: '⚡', label: 'Generate Website' },
    { id: 'export', icon: '📦', label: 'Export' },
  ]},
  { section: 'SYSTEM', items: [
    { id: 'settings', icon: '⚙️', label: 'Settings' },
    { id: 'about', icon: '💝', label: 'About' },
  ]},
];

export function renderSidebar() {
  const currentRoute = getCurrentRoute();

  const navSections = menuItems.map(section => {
    const items = section.items.map(item => {
      const isActive = currentRoute === item.id;
      return `
        <div class="nav-item ${isActive ? 'active' : ''}" data-route="${item.id}" id="nav-${item.id}">
          <span class="nav-item-icon">${item.icon}</span>
          <span>${item.label}</span>
        </div>
      `;
    }).join('');

    return `
      <div class="nav-section">
        <div class="nav-section-title">${section.section}</div>
        ${items}
      </div>
    `;
  }).join('');

  return `
    <aside class="sidebar" id="sidebar">
      <div class="sidebar-header">
        <div class="sidebar-logo">
          <div class="sidebar-logo-icon">💝</div>
          <div class="sidebar-logo-text">
            <h1>WebLove Studio</h1>
            <span>Website Generator</span>
          </div>
        </div>
      </div>

      <nav class="sidebar-nav">
        ${navSections}
      </nav>

      <div class="sidebar-footer">
        <div class="sidebar-version">v1.0.0 · Made with 💖</div>
      </div>
    </aside>
    <div class="sidebar-overlay" id="sidebar-overlay"></div>
  `;
}

export function mountSidebar() {
  // Click handlers for nav items
  document.querySelectorAll('.nav-item[data-route]').forEach(item => {
    item.addEventListener('click', () => {
      const route = item.dataset.route;
      navigateTo(route);
      closeSidebar();
    });
  });

  // Mobile overlay close
  const overlay = document.getElementById('sidebar-overlay');
  if (overlay) {
    overlay.addEventListener('click', closeSidebar);
  }

  // Listen for route changes to update active state
  eventBus.on(Events.ROUTE_CHANGED, updateActiveNav);
}

function updateActiveNav(route) {
  document.querySelectorAll('.nav-item[data-route]').forEach(item => {
    item.classList.toggle('active', item.dataset.route === route);
  });
}

export function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  if (sidebar) {
    sidebar.classList.toggle('open');
  }
}

function closeSidebar() {
  const sidebar = document.getElementById('sidebar');
  if (sidebar) {
    sidebar.classList.remove('open');
  }
}
