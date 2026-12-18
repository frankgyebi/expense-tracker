/** Amounts travel as integer minor units (pesewas/cents). Format them here, once. */
let currency = 'GHS';
export const setCurrency = (code) => { currency = code || 'GHS'; };
export const getCurrency = () => currency;

const nf = (opts) => new Intl.NumberFormat(undefined, { style: 'currency', currency, ...opts });

export function money(minor, { sign = false, compact = false } = {}) {
  const value = (minor || 0) / 100;
  let text;
  try {
    text = nf(compact ? { notation: 'compact', maximumFractionDigits: 1 } : { minimumFractionDigits: 2 }).format(Math.abs(value));
  } catch {
    text = `${currency} ${Math.abs(value).toFixed(2)}`;
  }
  if (sign && value !== 0) return `${value > 0 ? '+' : '−'}${text}`;
  return value < 0 ? `−${text}` : text;
}

export const toMinor = (input) => Math.round(Number(input) * 100);

export const formatDate = (iso, opts = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(iso).toLocaleDateString(undefined, opts);

export const monthLabel = (key) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
};

export const monthTitle = (key) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
};

export const todayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const monthKeyOf = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
