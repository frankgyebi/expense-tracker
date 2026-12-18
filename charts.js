/**
 * Dependency-free SVG charts. Everything is rendered as a plain string so the
 * app has no third-party chart library to keep up to date.
 */
import { money, monthLabel, escapeHtml } from './format.js';

export const PALETTE = ['#0f9d78', '#2563eb', '#d64545', '#b7791f', '#7c3aed', '#0891b2', '#db2777', '#4d7c0f', '#64748b'];

/** Donut chart + legend for category breakdowns. */
export function donutChart(rows, { emptyMessage = 'No spending recorded yet.' } = {}) {
  const data = rows.filter((r) => r.total > 0);
  if (!data.length) return `<p class="hint" style="text-align:center;padding:1.5rem 0">${emptyMessage}</p>`;

  const total = data.reduce((sum, r) => sum + r.total, 0);
  const top = data.slice(0, 8);
  const rest = data.slice(8);
  if (rest.length) top.push({ category: `Other (${rest.length})`, total: rest.reduce((s, r) => s + r.total, 0) });

  const R = 68, C = 2 * Math.PI * R;
  let offset = 0;
  const arcs = top.map((row, i) => {
    const fraction = row.total / total;
    const len = fraction * C;
    const seg = `<circle class="arc" cx="100" cy="100" r="${R}" fill="none"
      stroke="${PALETTE[i % PALETTE.length]}" stroke-width="26"
      stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}"
      stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 100 100)">
      <title>${escapeHtml(row.category)}: ${money(row.total)} (${Math.round(fraction * 100)}%)</title></circle>`;
    offset += len;
    return seg;
  }).join('');

  const legend = top.map((row, i) => `
    <li class="legend__row">
      <span class="legend__dot" style="background:${PALETTE[i % PALETTE.length]}" aria-hidden="true"></span>
      <span class="legend__name">${escapeHtml(row.category)}</span>
      <span class="legend__val num">${money(row.total)}</span>
      <span class="legend__pct num">${Math.round((row.total / total) * 100)}%</span>
    </li>`).join('');

  return `
    <svg class="chart" viewBox="0 0 200 200" height="186" role="img"
         aria-label="Spending by category. Total ${money(total)}.">
      ${arcs}
      <text x="100" y="95" text-anchor="middle" font-size="11" fill="#7b8fa3" font-family="inherit">Total spent</text>
      <text x="100" y="114" text-anchor="middle" font-size="16" font-weight="700" fill="#0b1b2b" font-family="inherit">${money(total, { compact: true })}</text>
    </svg>
    <ul class="legend" style="list-style:none;padding:0;margin:.6rem 0 0">${legend}</ul>`;
}

/** Grouped income/expense bars over time. */
export function trendChart(series) {
  if (!series.length) return '<p class="hint" style="text-align:center;padding:2rem 0">Not enough data yet.</p>';

  const W = 580, H = 230, padL = 52, padR = 10, padT = 14, padB = 34;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const max = Math.max(1, ...series.flatMap((d) => [d.income, d.expense]));
  const step = plotW / series.length;
  const barW = Math.min(18, step / 3.2);
  const y = (v) => padT + plotH - (v / max) * plotH;

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => {
    const value = max * f;
    const yy = y(value);
    return `<line x1="${padL}" x2="${W - padR}" y1="${yy}" y2="${yy}" stroke="#eef1f5" stroke-width="1"/>
      <text x="${padL - 8}" y="${yy + 3.5}" text-anchor="end" font-size="9.5" fill="#7b8fa3" font-family="inherit">${money(value, { compact: true })}</text>`;
  }).join('');

  const bars = series.map((d, i) => {
    const cx = padL + step * i + step / 2;
    const gap = 3;
    const incH = Math.max(d.income ? 2 : 0, plotH - (y(d.income) - padT));
    const expH = Math.max(d.expense ? 2 : 0, plotH - (y(d.expense) - padT));
    return `
      <rect x="${cx - barW - gap / 2}" y="${padT + plotH - incH}" width="${barW}" height="${incH}" rx="3" fill="#0f9d78">
        <title>${monthLabel(d.month)} income: ${money(d.income)}</title></rect>
      <rect x="${cx + gap / 2}" y="${padT + plotH - expH}" width="${barW}" height="${expH}" rx="3" fill="#d64545">
        <title>${monthLabel(d.month)} expenses: ${money(d.expense)}</title></rect>
      <text x="${cx}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#425b73" font-family="inherit">${monthLabel(d.month)}</text>`;
  }).join('');

  const totalIncome = series.reduce((s, d) => s + d.income, 0);
  const totalExpense = series.reduce((s, d) => s + d.expense, 0);

  return `
    <svg class="chart" viewBox="0 0 ${W} ${H}" height="230" preserveAspectRatio="xMidYMid meet" role="img"
         aria-label="Income versus expenses per month. Income total ${money(totalIncome)}, expenses total ${money(totalExpense)}.">
      ${ticks}
      <line x1="${padL}" x2="${W - padR}" y1="${padT + plotH}" y2="${padT + plotH}" stroke="#cbd6e2"/>
      ${bars}
    </svg>
    <div style="display:flex;gap:1.1rem;justify-content:center;font-size:.82rem;color:#425b73;margin-top:.3rem">
      <span><span class="legend__dot" style="background:#0f9d78;display:inline-block;margin-right:.35rem"></span>Income ${money(totalIncome, { compact: true })}</span>
      <span><span class="legend__dot" style="background:#d64545;display:inline-block;margin-right:.35rem"></span>Expenses ${money(totalExpense, { compact: true })}</span>
    </div>`;
}

/** Tiny inline area chart used for the weekly view. */
export function sparkline(values, color = '#0f9d78') {
  if (!values.length) return '';
  const W = 120, H = 32, max = Math.max(1, ...values);
  const pts = values.map((v, i) => [(i / Math.max(1, values.length - 1)) * W, H - (v / max) * (H - 4) - 2]);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" height="32" width="120" aria-hidden="true">
    <path d="${line} L${W},${H} L0,${H} Z" fill="${color}" opacity=".12"/>
    <path d="${line}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}
