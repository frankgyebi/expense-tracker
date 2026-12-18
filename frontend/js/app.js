/** Expense Tracker — application controller. */
import { api, ApiError } from './api.js';
import {
  money, setCurrency, formatDate, monthTitle, todayKey, monthKeyOf, escapeHtml,
} from './format.js';
import {
  $, $$, toast, openDialog, wireDialog, clearErrors, showErrors, withBusy,
  skeletonRows, emptyState, showBanner, hideBanner,
} from './ui.js';
import { donutChart, trendChart, sparkline } from './charts.js';

const state = {
  user: null,
  month: monthKeyOf(),
  filters: { q: '', type: '', category: '', from: '', to: '', sort: '-date', page: 1, limit: 15 },
  categories: [],
  editingId: null,
};

/* ------------------------------------------------------------------ auth */

const authView = $('#auth-view');
const appView = $('#app-view');
const authForm = $('#auth-form');
let authMode = 'login';

function renderAuthMode() {
  const isLogin = authMode === 'login';
  $('#auth-heading').textContent = isLogin ? 'Sign in to your account' : 'Create your account';
  $('#auth-subheading').textContent = isLogin
    ? 'Your transactions stay private to your account.'
    : 'Takes a few seconds. No card, no email confirmation.';
  $('#auth-submit').textContent = isLogin ? 'Sign in' : 'Create account';
  $('#guest-login').hidden = !isLogin;
  $('#guest-note').hidden = !isLogin;
  $('#name-field').hidden = isLogin;
  $('#currency-field').hidden = isLogin;
  $('#auth-switch-text').textContent = isLogin ? 'New here?' : 'Already have an account?';
  $('#auth-switch').textContent = isLogin ? 'Create an account' : 'Sign in instead';
  $('#auth-password').autocomplete = isLogin ? 'current-password' : 'new-password';
  clearErrors(authForm);
  hideBanner($('#auth-error'));
}

$('#auth-switch').addEventListener('click', () => {
  authMode = authMode === 'login' ? 'register' : 'login';
  renderAuthMode();
});

$('#guest-login').addEventListener('click', () => {
  $('#auth-email').value = 'demo@ledger.test';
  $('#auth-password').value = 'demo12345';
  authForm.requestSubmit();
});

authForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearErrors(authForm);
  hideBanner($('#auth-error'));
  const data = Object.fromEntries(new FormData(authForm));
  if (authMode === 'login') { delete data.name; delete data.currency; }

  try {
    await withBusy($('#auth-submit'), 'Please wait…', async () => {
      const result = authMode === 'login' ? await api.login(data) : await api.register(data);
      state.user = result.user;
    });
    await startApp();
    toast(`Welcome${authMode === 'register' ? '' : ' back'}, ${escapeHtml(state.user.name.split(' ')[0])}!`, 'success');
  } catch (err) {
    if (err instanceof ApiError && err.details?.length) showErrors(authForm, err.fieldErrors);
    showBanner($('#auth-error'), escapeHtml(err.message));
  }
});

$('#logout').addEventListener('click', async () => {
  await api.logout().catch(() => {});
  state.user = null;
  appView.hidden = true;
  authView.hidden = false;
  authMode = 'login';
  authForm.reset();
  renderAuthMode();
  toast('Signed out.', 'info');
});

/* ------------------------------------------------------------- app boot */

async function startApp() {
  setCurrency(state.user.currency);
  authView.hidden = true;
  appView.hidden = false;
  $('#user-avatar').textContent = state.user.name.slice(0, 2).toUpperCase();
  $('#user-avatar').title = `${state.user.name} (${state.user.email})`;
  $('#month-picker').value = state.month;
  $('#tx-date').value = todayKey();
  await Promise.all([loadCategories(), refreshAll()]);
}

async function refreshAll() {
  await Promise.all([loadReports(), loadTransactions(), loadBudgets()]);
}

/* ------------------------------------------------------------- reports */

async function loadReports() {
  const trendEl = $('#trend-chart');
  const catEl = $('#category-chart');
  trendEl.innerHTML = '<div class="skeleton" style="height:230px"></div>';
  catEl.innerHTML = '<div class="skeleton" style="height:186px"></div>';

  try {
    const [monthly, weekly, trend] = await Promise.all([
      api.monthly(state.month),
      api.weekly(),
      api.trend($('#trend-range').value),
    ]);

    $('#stat-income').textContent = money(monthly.totals.income);
    $('#stat-expense').textContent = money(monthly.totals.expense);
    $('#stat-balance').textContent = money(monthly.totals.balance);
    $('#stat-balance').style.color = monthly.totals.balance < 0 ? 'var(--coral)' : 'var(--ink)';
    $('#stat-week').textContent = money(weekly.totals.expense);

    const label = monthTitle(state.month);
    $('#stat-income-meta').textContent = label;
    $('#stat-expense-meta').textContent = `${monthly.totals.count} transaction${monthly.totals.count === 1 ? '' : 's'}`;
    const rate = monthly.totals.income > 0
      ? Math.round(((monthly.totals.income - monthly.totals.expense) / monthly.totals.income) * 100) : null;
    $('#stat-balance-meta').textContent = rate === null ? 'income − expenses' : `${rate}% of income kept`;
    $('#stat-week-meta').innerHTML = `since Monday ${sparkline(weekly.days.map((d) => d.expense), '#b7791f')}`;

    trendEl.innerHTML = trendChart(trend.trend);
    catEl.innerHTML = donutChart(monthly.expenseByCategory, {
      emptyMessage: `No expenses recorded for ${label}.`,
    });
    hideBanner($('#global-error'));
  } catch (err) {
    handleError(err, 'Could not load your summary.');
    trendEl.innerHTML = '<p class="hint" style="text-align:center;padding:2rem 0">Unavailable</p>';
    catEl.innerHTML = '<p class="hint" style="text-align:center;padding:2rem 0">Unavailable</p>';
  }
}

/* -------------------------------------------------------- transactions */

function activeFilterChips() {
  const { q, type, category, from, to } = state.filters;
  const chips = [];
  if (q) chips.push(['q', `Search: "${escapeHtml(q)}"`]);
  if (type) chips.push(['type', type === 'income' ? 'Income only' : 'Expenses only']);
  if (category) chips.push(['category', `Category: ${escapeHtml(category)}`]);
  if (from) chips.push(['from', `From ${formatDate(from)}`]);
  if (to) chips.push(['to', `To ${formatDate(to)}`]);

  $('#active-filters').innerHTML = chips
    .map(([key, label]) => `<span class="chip">${label}<button type="button" data-clear="${key}" aria-label="Remove filter">&#10005;</button></span>`)
    .join('');
}

async function loadTransactions() {
  const body = $('#tx-body');
  body.innerHTML = skeletonRows(5);
  activeFilterChips();

  try {
    const data = await api.listTransactions(state.filters);

    if (!data.items.length) {
      const filtered = Object.entries(state.filters).some(([k, v]) => ['q', 'type', 'category', 'from', 'to'].includes(k) && v);
      body.innerHTML = `<tr><td colspan="6">${emptyState(
        filtered ? 'No matching transactions' : 'No transactions yet',
        filtered ? 'Try widening your filters or clearing the search.'
          : 'Add your first income or expense to start building your ledger.',
        filtered ? '<button class="btn" id="empty-clear">Clear filters</button>'
          : '<button class="btn btn--mint" id="empty-add">Add a transaction</button>'
      )}</td></tr>`;
      $('#empty-add')?.addEventListener('click', () => openTxDialog());
      $('#empty-clear')?.addEventListener('click', resetFilters);
    } else {
      body.innerHTML = data.items.map((tx) => `
        <tr>
          <td class="num" style="white-space:nowrap">${formatDate(tx.date, { day: '2-digit', month: 'short' })}</td>
          <td><span class="cat-pill">${escapeHtml(tx.category)}</span></td>
          <td class="note-cell hide-sm">${escapeHtml(tx.note) || '<span style="color:var(--ink-faint)">—</span>'}</td>
          <td class="hide-sm" style="color:var(--ink-soft);font-size:.82rem">${escapeHtml(tx.method)}</td>
          <td class="right num amount--${tx.type}">${tx.type === 'income' ? '+' : '−'}${money(tx.amount)}</td>
          <td class="right">
            <span class="row-actions">
              <button class="btn btn--sm btn--ghost" data-edit="${tx.id}" aria-label="Edit transaction">Edit</button>
              <button class="btn btn--sm btn--danger" data-delete="${tx.id}" aria-label="Delete transaction">Delete</button>
            </span>
          </td>
        </tr>`).join('');
    }

    $('#tx-count').textContent = `${data.total} result${data.total === 1 ? '' : 's'} · net ${money(data.totals.balance, { sign: true })}`;
    $('#page-info').textContent = `Page ${data.page} of ${data.pages}`;
    $('#page-prev').disabled = data.page <= 1;
    $('#page-next').disabled = data.page >= data.pages;
    updateSortIndicators();
  } catch (err) {
    handleError(err, 'Could not load transactions.');
    body.innerHTML = `<tr><td colspan="6"><div class="empty"><h3>Something went wrong</h3>
      <p>${escapeHtml(err.message)}</p><button class="btn" onclick="location.reload()">Reload</button></div></td></tr>`;
  }
}

function updateSortIndicators() {
  $$('[data-sort-ind]').forEach((el) => { el.textContent = ''; });
  const field = state.filters.sort.replace('-', '');
  const indicator = $(`[data-sort-ind="${field}"]`);
  if (indicator) indicator.textContent = state.filters.sort.startsWith('-') ? '▾' : '▴';
}

async function loadCategories() {
  try {
    const { categories } = await api.categories();
    state.categories = categories;
    const unique = [...new Set(categories.map((c) => c.category))].sort();
    $('#category-options').innerHTML = unique.map((c) => `<option value="${escapeHtml(c)}"></option>`).join('');
    const select = $('#f-category');
    const current = select.value;
    select.innerHTML = '<option value="">All</option>' +
      unique.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    select.value = current;
  } catch { /* non-critical: the datalist is only a convenience */ }
}

/* -------------------------------------------------------------- budgets */

async function loadBudgets() {
  const host = $('#budget-list');
  host.innerHTML = '<div class="skeleton" style="height:66px;margin-bottom:.6rem"></div><div class="skeleton" style="height:66px"></div>';
  try {
    const { budgets } = await api.budgets(state.month);
    if (!budgets.length) {
      host.innerHTML = emptyState('No budgets set', 'Cap a category and track how much is left this month.',
        '<button class="btn btn--mint btn--sm" id="empty-budget">Create a budget</button>');
      $('#empty-budget')?.addEventListener('click', () => openBudgetDialog());
      return;
    }
    host.innerHTML = budgets.map((b) => `
      <div class="budget">
        <div class="budget__top">
          <span class="budget__name">${escapeHtml(b.category)} ${b.recurring ? '<span class="tag">monthly</span>' : ''}</span>
          <span class="budget__nums num">${money(b.spent)} / ${money(b.limit)}</span>
        </div>
        <div class="bar" role="progressbar" aria-valuenow="${Math.min(b.percent, 100)}" aria-valuemin="0" aria-valuemax="100"
             aria-label="${escapeHtml(b.category)} budget used">
          <div class="bar__fill ${b.status !== 'ok' ? `bar__fill--${b.status}` : ''}" style="width:${Math.min(b.percent, 100)}%"></div>
        </div>
        <div class="budget__foot">
          <span>${b.remaining >= 0 ? `${money(b.remaining)} left` : `${money(-b.remaining)} over budget`} · ${b.percent}%</span>
          <span class="budget__actions">
            <button class="btn btn--sm btn--ghost" data-budget-edit="${b.id}"
              data-category="${escapeHtml(b.category)}" data-limit="${b.limit}" data-recurring="${b.recurring}">Edit</button>
            <button class="btn btn--sm btn--ghost" data-budget-delete="${b.id}" aria-label="Delete budget">&#10005;</button>
          </span>
        </div>
      </div>`).join('');
  } catch (err) {
    handleError(err, 'Could not load budgets.');
    host.innerHTML = '<p class="hint">Budgets unavailable right now.</p>';
  }
}

/* -------------------------------------------------------------- dialogs */

const txDialog = $('#tx-dialog');
const txForm = $('#tx-form');
const budgetDialog = $('#budget-dialog');
const budgetForm = $('#budget-form');
wireDialog(txDialog);
wireDialog(budgetDialog);

function openTxDialog(tx = null) {
  state.editingId = tx?.id || null;
  clearErrors(txForm);
  $('#tx-dialog-title').textContent = tx ? 'Edit transaction' : 'New transaction';
  $('#tx-save').textContent = tx ? 'Save changes' : 'Save transaction';
  txForm.elements.amount.value = tx ? (tx.amount / 100).toFixed(2) : '';
  txForm.elements.category.value = tx?.category || '';
  txForm.elements.note.value = tx?.note || '';
  txForm.elements.method.value = tx?.method || 'other';
  txForm.elements.date.value = tx ? tx.date.slice(0, 10) : todayKey();
  $(`#type-${tx?.type || 'expense'}`).checked = true;
  openDialog(txDialog);
}

txForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearErrors(txForm);
  const form = new FormData(txForm);
  const payload = {
    type: form.get('type'),
    amount: form.get('amount'),
    category: form.get('category').trim(),
    note: form.get('note').trim(),
    date: form.get('date'),
    method: form.get('method'),
  };
  if (!payload.amount || Number(payload.amount) <= 0) {
    return showErrors(txForm, { amount: 'Enter an amount greater than zero' });
  }
  if (!payload.category) return showErrors(txForm, { category: 'Pick a category' });

  try {
    await withBusy($('#tx-save'), 'Saving…', () => (state.editingId
      ? api.updateTransaction(state.editingId, payload)
      : api.createTransaction(payload)));
    txDialog.close();
    toast(state.editingId ? 'Transaction updated.' : 'Transaction added.', 'success');
    await Promise.all([loadCategories(), refreshAll()]);
  } catch (err) {
    if (err instanceof ApiError && err.details?.length) showErrors(txForm, err.fieldErrors);
    else toast(escapeHtml(err.message), 'error');
  }
});

function openBudgetDialog(budget = null) {
  clearErrors(budgetForm);
  budgetForm.elements.category.value = budget?.category || '';
  budgetForm.elements.limit.value = budget ? (budget.limit / 100).toFixed(2) : '';
  $('#b-recurring').checked = budget ? budget.recurring : true;
  $('#budget-dialog-title').textContent = budget ? 'Edit budget' : 'Set a budget';
  openDialog(budgetDialog);
}

budgetForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearErrors(budgetForm);
  const payload = {
    category: budgetForm.elements.category.value.trim(),
    limit: budgetForm.elements.limit.value,
    month: $('#b-recurring').checked ? null : state.month,
  };
  if (!payload.category) return showErrors(budgetForm, { category: 'Pick a category' });
  if (!payload.limit || Number(payload.limit) <= 0) return showErrors(budgetForm, { limit: 'Enter a limit greater than zero' });

  try {
    await withBusy($('#budget-save'), 'Saving…', () => api.saveBudget(payload));
    budgetDialog.close();
    toast('Budget saved.', 'success');
    await loadBudgets();
  } catch (err) {
    if (err instanceof ApiError && err.details?.length) showErrors(budgetForm, err.fieldErrors);
    else toast(escapeHtml(err.message), 'error');
  }
});

/* --------------------------------------------------------------- events */

$('#add-transaction').addEventListener('click', () => openTxDialog());
$('#add-budget').addEventListener('click', () => openBudgetDialog());

document.addEventListener('click', async (event) => {
  const editId = event.target.closest('[data-edit]')?.dataset.edit;
  const deleteId = event.target.closest('[data-delete]')?.dataset.delete;
  const budgetEdit = event.target.closest('[data-budget-edit]');
  const budgetDelete = event.target.closest('[data-budget-delete]')?.dataset.budgetDelete;
  const clearKey = event.target.closest('[data-clear]')?.dataset.clear;

  if (editId) {
    const { items } = await api.listTransactions({ ...state.filters });
    const tx = items.find((t) => t.id === editId);
    if (tx) openTxDialog(tx);
  }
  if (deleteId) {
    if (!confirm('Delete this transaction? This cannot be undone.')) return;
    try {
      await api.deleteTransaction(deleteId);
      toast('Transaction deleted.', 'success');
      await refreshAll();
    } catch (err) { toast(escapeHtml(err.message), 'error'); }
  }
  if (budgetEdit) {
    openBudgetDialog({
      category: budgetEdit.dataset.category,
      limit: Number(budgetEdit.dataset.limit),
      recurring: budgetEdit.dataset.recurring === 'true',
    });
  }
  if (budgetDelete) {
    if (!confirm('Remove this budget?')) return;
    try {
      await api.deleteBudget(budgetDelete);
      toast('Budget removed.', 'success');
      await loadBudgets();
    } catch (err) { toast(escapeHtml(err.message), 'error'); }
  }
  if (clearKey) {
    state.filters[clearKey] = '';
    $(`#f-${clearKey}`).value = '';
    state.filters.page = 1;
    loadTransactions();
  }
});

$$('[data-sort]').forEach((button) => button.addEventListener('click', () => {
  const field = button.dataset.sort;
  state.filters.sort = state.filters.sort === `-${field}` ? field : `-${field}`;
  state.filters.page = 1;
  loadTransactions();
}));

let debounce;
$('#filter-form').addEventListener('input', (event) => {
  const { name, value } = event.target;
  if (!name) return;
  state.filters[name] = value;
  state.filters.page = 1;
  clearTimeout(debounce);
  debounce = setTimeout(loadTransactions, event.target.type === 'search' ? 320 : 0);
});
$('#filter-form').addEventListener('submit', (e) => e.preventDefault());

function resetFilters() {
  state.filters = { ...state.filters, q: '', type: '', category: '', from: '', to: '', page: 1 };
  $('#filter-form').reset();
  loadTransactions();
}
$('#filter-reset').addEventListener('click', resetFilters);

$('#page-prev').addEventListener('click', () => { state.filters.page -= 1; loadTransactions(); });
$('#page-next').addEventListener('click', () => { state.filters.page += 1; loadTransactions(); });

$('#month-picker').addEventListener('change', (e) => {
  state.month = e.target.value || monthKeyOf();
  loadReports(); loadBudgets();
});
const shiftMonth = (delta) => {
  const [y, m] = state.month.split('-').map(Number);
  state.month = monthKeyOf(new Date(y, m - 1 + delta, 1));
  $('#month-picker').value = state.month;
  loadReports(); loadBudgets();
};
$('#month-prev').addEventListener('click', () => shiftMonth(-1));
$('#month-next').addEventListener('click', () => shiftMonth(1));
$('#trend-range').addEventListener('change', loadReports);

document.addEventListener('keydown', (event) => {
  if (event.key === 'n' && !/input|select|textarea/i.test(event.target.tagName) && !appView.hidden) {
    event.preventDefault();
    openTxDialog();
  }
});

function handleError(err, fallback) {
  if (err instanceof ApiError && err.status === 401) {
    appView.hidden = true;
    authView.hidden = false;
    return;
  }
  showBanner($('#global-error'), `${fallback} ${escapeHtml(err.message)}`);
}

/* ---------------------------------------------------------------- start */

(async function boot() {
  try {
    const { user } = await api.me();
    state.user = user;
    await startApp();
  } catch {
    authView.hidden = false;
    renderAuthMode();
  }
})();
