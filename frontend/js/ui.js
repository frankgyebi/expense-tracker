/** Small DOM utilities: toasts, dialogs, inline form errors, skeletons. */
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const ICONS = {
  success: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m4 12 5 5L20 6"/></svg>',
  error: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 7v7M12 17.5v.5"/><circle cx="12" cy="12" r="9"/></svg>',
  info: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/></svg>',
};

export function toast(message, type = 'info', timeout = 4000) {
  const host = $('#toasts');
  if (!host) return;
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  el.innerHTML = `<span aria-hidden="true">${ICONS[type] || ICONS.info}</span><span>${message}</span>
    <button type="button" aria-label="Dismiss">&#10005;</button>`;
  el.querySelector('button').onclick = () => el.remove();
  host.append(el);
  if (timeout) setTimeout(() => el.remove(), timeout);
}

/** Native <dialog> + Esc-to-close + focus the first field. */
export function openDialog(dialog) {
  dialog.showModal();
  const first = dialog.querySelector('input:not([type=hidden]), select, textarea');
  if (first) setTimeout(() => first.focus(), 30);
}
export const closeDialog = (dialog) => dialog.close();

export function wireDialog(dialog) {
  dialog.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => dialog.close()));
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
}

export function clearErrors(form) {
  $$('[data-error-for]', form).forEach((el) => { el.textContent = ''; });
  $$('[aria-invalid]', form).forEach((el) => el.removeAttribute('aria-invalid'));
}

export function showErrors(form, fieldErrors) {
  clearErrors(form);
  Object.entries(fieldErrors || {}).forEach(([field, message]) => {
    const slot = $(`[data-error-for="${field}"]`, form);
    if (slot) slot.textContent = message;
    const input = form.elements[field];
    if (input && input.setAttribute) input.setAttribute('aria-invalid', 'true');
  });
}

/** Disables a button and shows a spinner while an async action runs. */
export async function withBusy(button, label, fn) {
  const original = button.innerHTML;
  button.disabled = true;
  button.innerHTML = `<span class="spinner" aria-hidden="true"></span> ${label}`;
  try { return await fn(); } finally { button.disabled = false; button.innerHTML = original; }
}

export const skeletonRows = (count, cols = 6) =>
  Array.from({ length: count }, () =>
    `<tr>${Array.from({ length: cols }, () => '<td><div class="skeleton skel-row"></div></td>').join('')}</tr>`).join('');

export const emptyState = (title, body, action = '') => `
  <div class="empty">
    <div class="empty__icon" aria-hidden="true">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
        <rect x="3" y="5" width="18" height="15" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>
      </svg>
    </div>
    <h3>${title}</h3><p>${body}</p>${action}
  </div>`;

export function showBanner(el, message) {
  el.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true" style="flex:none;margin-top:1px">
      <path d="M12 8v5M12 16.5v.5"/><circle cx="12" cy="12" r="9"/></svg><span>${message}</span>`;
  el.hidden = false;
}
export const hideBanner = (el) => { el.hidden = true; };
