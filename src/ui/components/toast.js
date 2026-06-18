// ============================================
// WebLove Studio — Toast Notification Component
// ============================================

import { eventBus, Events } from '../../store/event-bus.js';

let toastContainer = null;

const icons = {
  success: '✅',
  error: '❌',
  warning: '⚠️',
  info: 'ℹ️',
};

export function initToast() {
  if (toastContainer) return;

  toastContainer = document.createElement('div');
  toastContainer.className = 'toast-container';
  toastContainer.id = 'toast-container';
  document.body.appendChild(toastContainer);

  // Listen for toast events
  eventBus.on(Events.TOAST_SHOW, ({ type, message, duration }) => {
    showToast(type, message, duration);
  });
}

/**
 * Show a toast notification
 * @param {'success'|'error'|'warning'|'info'} type
 * @param {string} message
 * @param {number} duration - Duration in ms (default 3000)
 */
export function showToast(type = 'info', message = '', duration = 3000) {
  if (!toastContainer) initToast();

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.style.setProperty('--toast-duration', `${duration}ms`);

  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || icons.info}</span>
    <span class="toast-message">${message}</span>
    <button class="toast-close" onclick="this.closest('.toast').remove()">✕</button>
    <div class="toast-progress"></div>
  `;

  toastContainer.appendChild(toast);

  // Auto remove
  const timer = setTimeout(() => {
    toast.classList.add('removing');
    setTimeout(() => toast.remove(), 300);
  }, duration);

  // Click close cancels timer
  toast.querySelector('.toast-close').addEventListener('click', () => {
    clearTimeout(timer);
    toast.classList.add('removing');
    setTimeout(() => toast.remove(), 300);
  });

  // Limit max visible toasts
  const toasts = toastContainer.querySelectorAll('.toast');
  if (toasts.length > 5) {
    toasts[0].remove();
  }
}
