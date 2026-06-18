// ============================================
// WebLove Studio — Modal Component
// ============================================

import { eventBus, Events } from '../../store/event-bus.js';

let activeModal = null;

export function initModal() {
  eventBus.on(Events.MODAL_OPEN, ({ title, content, actions }) => {
    openModal(title, content, actions);
  });

  eventBus.on(Events.MODAL_CLOSE, () => {
    closeModal();
  });
}

/**
 * Open a modal dialog
 * @param {string} title
 * @param {string} content - HTML content
 * @param {Array<{label, class, onClick}>} actions - Button configs
 */
export function openModal(title, content, actions = []) {
  closeModal(); // Close any existing

  const actionButtons = actions.map(a =>
    `<button class="btn ${a.class || 'btn-secondary'}" data-action="${a.label}">${a.label}</button>`
  ).join('');

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal" id="modal">
      <div class="modal-header">
        <h3>${title}</h3>
        <button class="btn-icon" id="modal-close-btn" style="width:32px;height:32px;font-size:0.9rem;">✕</button>
      </div>
      <div class="modal-body">
        ${content}
      </div>
      ${actions.length > 0 ? `
      <div class="modal-footer">
        ${actionButtons}
      </div>
      ` : ''}
    </div>
  `;

  document.body.appendChild(overlay);
  activeModal = overlay;

  // Event handlers
  overlay.querySelector('#modal-close-btn').addEventListener('click', closeModal);

  // Close on backdrop click
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });

  // Close on Escape
  const escHandler = (e) => {
    if (e.key === 'Escape') {
      closeModal();
      document.removeEventListener('keydown', escHandler);
    }
  };
  document.addEventListener('keydown', escHandler);

  // Action button handlers
  actions.forEach(action => {
    const btn = overlay.querySelector(`[data-action="${action.label}"]`);
    if (btn && action.onClick) {
      btn.addEventListener('click', () => {
        action.onClick();
        if (action.closeOnClick !== false) closeModal();
      });
    }
  });
}

export function closeModal() {
  if (activeModal) {
    activeModal.remove();
    activeModal = null;
  }
}

/**
 * Confirm dialog helper
 */
export function confirmModal(title, message) {
  return new Promise((resolve) => {
    openModal(title, `<p style="color: var(--text-secondary); font-size: 0.9rem; line-height: 1.6;">${message}</p>`, [
      { label: 'Batal', class: 'btn-secondary', onClick: () => resolve(false) },
      { label: 'Ya, Lanjutkan', class: 'btn-danger', onClick: () => resolve(true) },
    ]);
  });
}
