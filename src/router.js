// ============================================
// WebLove Studio — Client-Side Router
// ============================================

import { eventBus, Events } from './store/event-bus.js';
import { store } from './store/store.js';

const routes = new Map();
let currentPage = null;

export function registerRoute(path, pageFactory) {
  routes.set(path, pageFactory);
}

export function navigateTo(path) {
  window.location.hash = `#/${path}`;
}

export function getCurrentRoute() {
  const hash = window.location.hash.slice(2) || 'dashboard';
  return hash.split('?')[0];
}

export function getRouteParams() {
  const hash = window.location.hash.slice(2) || '';
  const queryIndex = hash.indexOf('?');
  if (queryIndex === -1) return {};

  const params = {};
  const searchParams = new URLSearchParams(hash.slice(queryIndex));
  for (const [key, value] of searchParams) {
    params[key] = value;
  }
  return params;
}

async function handleRouteChange() {
  const route = getCurrentRoute();
  const container = document.getElementById('page-content');

  if (!container) return;

  const pageFactory = routes.get(route);

  if (!pageFactory) {
    container.innerHTML = `
      <div class="page-container">
        <div class="empty-state">
          <div class="empty-state-icon">🔍</div>
          <div class="empty-state-title">Halaman Tidak Ditemukan</div>
          <div class="empty-state-text">Halaman "${route}" tidak tersedia.</div>
          <button class="btn btn-primary" onclick="window.location.hash='#/dashboard'">
            Kembali ke Dashboard
          </button>
        </div>
      </div>
    `;
    return;
  }

  // Page transition
  container.classList.add('page-transition-exit');

  await new Promise(r => setTimeout(r, 150));

  // Cleanup previous page
  if (currentPage && typeof currentPage.destroy === 'function') {
    currentPage.destroy();
  }

  // Render new page
  try {
    currentPage = pageFactory();
    const html = currentPage.render();
    container.innerHTML = html;
    container.classList.remove('page-transition-exit');
    container.classList.add('page-transition-enter');

    // Initialize page logic
    if (typeof currentPage.mount === 'function') {
      await currentPage.mount();
    }

    // Remove animation class after it completes
    setTimeout(() => {
      container.classList.remove('page-transition-enter');
    }, 300);

  } catch (err) {
    console.error(`[Router] Error rendering page "${route}":`, err);
    container.innerHTML = `
      <div class="page-container">
        <div class="empty-state">
          <div class="empty-state-icon">⚠️</div>
          <div class="empty-state-title">Error Loading Page</div>
          <div class="empty-state-text">${err.message}</div>
        </div>
      </div>
    `;
  }

  // Update store & emit
  store.set('currentRoute', route);
  eventBus.emit(Events.ROUTE_CHANGED, route);
}

export function initRouter() {
  window.addEventListener('hashchange', handleRouteChange);

  // Set default route if none
  if (!window.location.hash || window.location.hash === '#/') {
    window.location.hash = '#/dashboard';
  } else {
    handleRouteChange();
  }
}
