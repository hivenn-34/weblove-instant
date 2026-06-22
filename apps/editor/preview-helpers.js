// ============================================
// LoveKu Editor — Preview Helper Utilities
// ============================================
// Pure functions extracted from main.js for testability.
// No browser globals at module level — safe to import in Node.js tests.

/**
 * Debounce controller with explicit cancel support.
 *
 * schedule(fn)  — clears any pending timer and sets a fresh one.
 * cancel()      — cancels any pending timer (no-op if none).
 * hasPending    — true when a timer is queued but hasn't fired yet.
 */
export function createPreviewDebounce(delay = 300) {
  let timer = null;
  return {
    schedule(fn) {
      clearTimeout(timer);
      timer = setTimeout(() => { timer = null; fn(); }, delay);
    },
    cancel() {
      clearTimeout(timer);
      timer = null;
    },
    get hasPending() { return timer !== null; },
  };
}

/**
 * Shared iframe viewport used by both inline and fullscreen preview surfaces.
 */
export function renderPreviewViewport({ id, wrapperId, kind, title, className = '' }) {
  const isInline = kind === 'inline';
  // Inline is now an interactive mini-phone: no internal scrollbar (scrolling=no)
  // but clickable, so buyers can tap "Buka Kejutannya", the PIN pad, etc.
  const iframeAttrs = isInline
    ? ' scrolling="no"'
    : '';
  return `
    <div class="template-preview template-preview--${kind} ${className}" id="${wrapperId}" data-preview-kind="${kind}">
      <iframe id="${id}" sandbox="allow-scripts" title="${title}"${iframeAttrs}></iframe>
    </div>
  `;
}

/**
 * Resolves which iframe should receive the next live-preview update.
 * The same side iframe appears above the form on mobile and beside it on
 * desktop, so there is only one live preview target to synchronize.
 *
 * Accepts an optional `doc` parameter so tests can pass a mock document.
 */
export function resolvePreviewTarget(doc = document) {
  return doc.getElementById('preview-side-iframe') || null;
}

/**
 * Displays a preview error message inside a named DOM element.
 * Silent no-op when the element does not exist — never throws.
 *
 * Accepts an optional `doc` parameter so tests can pass a mock document.
 */
export function showPreviewError(containerId, err, doc = document) {
  const el = doc.getElementById(containerId);
  if (!el) return;
  el.textContent = 'Preview gagal dimuat. ' + (err?.message || '');
  el.hidden = false;
}

/**
 * Returns all keyboard-focusable elements inside a container as an Array.
 */
export function getFocusableElements(container) {
  return Array.from(container.querySelectorAll(
    'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
  ));
}

/**
 * Handles Tab/Shift+Tab focus-trap logic within a container.
 *
 * @param {KeyboardEvent} event
 * @param {Element}       container  — the element whose children are trapped
 * @param {Element|null}  activeElement — pass document.activeElement (or a mock in tests)
 * @returns {boolean} true if the trap was triggered and focus was cycled
 */
export function handleFocusTrap(event, container, activeElement = (typeof document !== 'undefined' ? document.activeElement : null)) {
  if (event.key !== 'Tab') return false;
  const focusable = getFocusableElements(container);
  if (focusable.length === 0) return false;
  const first = focusable[0];
  const last  = focusable[focusable.length - 1];
  if (event.shiftKey) {
    if (activeElement === first) { event.preventDefault(); last.focus();  return true; }
  } else {
    if (activeElement === last)  { event.preventDefault(); first.focus(); return true; }
  }
  return false;
}

/**
 * Creates the keydown handler for a fullscreen preview overlay.
 * Escape → calls closeOverlay(); Tab → focus trap within overlayEl.
 */
export function createOverlayKeyHandler(closeOverlay, overlayEl) {
  return function handleOverlayKey(event) {
    if (event.key === 'Escape') { closeOverlay(); return; }
    handleFocusTrap(event, overlayEl);
  };
}
