// ============================================
// WebLove Studio — Main Entry Point
// ============================================

// Styles
import './styles/base.css';
import './styles/layout.css';
import './styles/glassmorphism.css';
import './styles/components.css';
import './styles/animations.css';
import './styles/pages.css';

// Core
import { templateEngine, TEMPLATE_HTML_CACHE } from './core/template-engine.js';
import { assetManager } from './core/asset-manager.js';

// Store
import { store } from './store/store.js';
import { eventBus, Events } from './store/event-bus.js';

// Router
import { registerRoute, initRouter } from './router.js';

// UI Components
import { renderSidebar, mountSidebar, toggleSidebar } from './ui/components/sidebar.js';
import { initToast, showToast } from './ui/components/toast.js';
import { initModal } from './ui/components/modal.js';

// Pages
import { createDashboardPage } from './ui/pages/dashboard.js';
import { createTemplatesPage } from './ui/pages/templates.js';
import { createGeneratePage } from './ui/pages/generate.js';
import { createProjectsPage } from './ui/pages/projects.js';
import { createExportPage } from './ui/pages/export.js';
import { createSettingsPage } from './ui/pages/settings.js';
import { createAboutPage } from './ui/pages/about.js';

// ============================================
// App Initialization
// ============================================
async function initApp() {
  console.log('💝 WebLove Studio — Initializing...');

  // 1. Render app shell
  const app = document.getElementById('app');
  app.innerHTML = `
    ${renderSidebar()}
    <button class="mobile-menu-toggle" id="mobile-menu-btn">☰</button>
    <main class="main-content">
      <div id="page-content">
        <div class="page-container">
          <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:60vh;">
            <div class="spinner-lg spinner" style="margin-bottom:16px;"></div>
            <div style="color:var(--text-secondary);font-size:0.9rem;">Loading WebLove Studio...</div>
          </div>
        </div>
      </div>
    </main>
  `;

  // 2. Init UI components
  initToast();
  initModal();
  mountSidebar();

  // Mobile menu toggle
  document.getElementById('mobile-menu-btn')?.addEventListener('click', toggleSidebar);

  // 3. Init asset manager (IndexedDB)
  try {
    await assetManager.init();
    console.log('✅ Asset Manager initialized');
  } catch (e) {
    console.warn('⚠️ Asset Manager failed to init:', e);
  }

  // 4. Load template HTML into cache
  await loadTemplateHTML();

  // 5. Load templates
  await templateEngine.loadTemplates();
  console.log(`✅ ${templateEngine.getAll().length} templates loaded`);

  // 6. Register routes
  registerRoute('dashboard', createDashboardPage);
  registerRoute('templates', createTemplatesPage);
  registerRoute('generate', createGeneratePage);
  registerRoute('projects', createProjectsPage);
  registerRoute('export', createExportPage);
  registerRoute('settings', createSettingsPage);
  registerRoute('about', createAboutPage);

  // 7. Init router (triggers first page render)
  initRouter();

  console.log('✅ WebLove Studio ready!');
  showToast('success', 'WebLove Studio siap digunakan! 💝');
}

// ============================================
// Load Template HTML
// ============================================
async function loadTemplateHTML() {
  // Load template-001 HTML
  try {
    const response = await fetch('/templates/template-001/index.html');
    if (response.ok) {
      TEMPLATE_HTML_CACHE['template-001'] = await response.text();
      console.log('✅ Template-001 HTML loaded');
    } else {
      console.warn('⚠️ Template-001 HTML not found, using embedded fallback');
      // Fallback: use a minimal template
      TEMPLATE_HTML_CACHE['template-001'] = getEmbeddedTemplate001();
    }
  } catch (e) {
    console.warn('⚠️ Failed to load template HTML:', e);
    TEMPLATE_HTML_CACHE['template-001'] = getEmbeddedTemplate001();
  }
}

// Minimal embedded fallback (in case file fetch fails in dev)
function getEmbeddedTemplate001() {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no">
  <title>💝 {{mainTitle}}</title>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    body { font-family: 'Segoe UI', sans-serif; background: linear-gradient(135deg, #1a0505, #2a0a12); color: #fff; min-height: 100vh; display: flex; align-items: center; justify-content: center; text-align: center; }
    .container { padding: 40px; max-width: 500px; }
    h1 { font-size: 2.5rem; margin-bottom: 16px; background: linear-gradient(135deg, #fff, #d4af37); -webkit-background-clip: text; background-clip: text; color: transparent; }
    p { color: #ff80ab; font-size: 1.2rem; margin-bottom: 12px; }
    .msg { background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 16px; padding: 24px; margin: 24px 0; }
    .photos { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; margin: 24px 0; }
    .photos img { width: 120px; height: 160px; object-fit: cover; border-radius: 8px; border: 2px solid rgba(212,175,55,0.3); }
  </style>
</head>
<body>
  <div class="container">
    <h1 id="mainTitle">CINTA KITA</h1>
    <p id="subTitle">Spesial buat kamu</p>
    <div class="msg" id="page1Msg">Setiap detik sama kamu tuh berharga banget buat aku. 💖</div>
    <div class="photos" id="grid1"></div>
    <div class="msg" id="customMsg">Kamu itu semesta kecilku yang paling indah. 💕</div>
  </div>
  <script>
    const DEFAULTS = {
      mainTitle: 'CINTA KITA',
      subTitle: 'Spesial buat kamu',
      page1Message: 'Setiap detik sama kamu tuh berharga banget buat aku. 💖',
      loveMessage: 'Kamu itu semesta kecilku yang paling indah. 💕',
      page1Photos: [],
      page2Photos: [],
      musicUrl: ''
    };
    let DATA = { ...DEFAULTS };
    function applyConfig() {
      document.getElementById('mainTitle').textContent = DATA.mainTitle;
      document.getElementById('subTitle').textContent = DATA.subTitle;
      document.getElementById('page1Msg').textContent = DATA.page1Message;
      document.getElementById('customMsg').textContent = DATA.loveMessage;
      const p1 = DATA.page1Photos.length > 0 ? DATA.page1Photos : [];
      document.getElementById('grid1').innerHTML = p1.map(u => '<img src="'+u+'">').join('');
    }
    function hideLoadingScreen() {}
    applyConfig();
  </script>
</body>
</html>`;
}

// ============================================
// Boot
// ============================================
document.addEventListener('DOMContentLoaded', initApp);
