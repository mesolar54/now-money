const STORAGE_KEY = 'ledgerly-transactions-v1';
const categories = ['Food', 'Transport', 'Shopping', 'Bills', 'Other'];

const form = document.querySelector('#transaction-form');
const transactionList = document.querySelector('#transaction-list');
const emptyState = document.querySelector('#empty-state');
const incomeTotal = document.querySelector('#total-income');
const expenseTotal = document.querySelector('#total-expenses');
const balanceTotal = document.querySelector('#remaining-balance');
const transactionCount = document.querySelector('#transaction-count');
const descriptionInput = document.querySelector('#description');
const amountInput = document.querySelector('#amount');
const currencyInput = document.querySelector('#currency');
const descriptionError = document.querySelector('#description-error');
const amountError = document.querySelector('#amount-error');

let transactions = loadTransactions();

function loadTransactions() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(saved)) return [];
    return saved.filter((item) =>
      item && typeof item.id === 'string' &&
      (item.type === 'income' || item.type === 'expense') &&
      Number.isFinite(Number(item.amount)) && Number(item.amount) > 0 &&
      typeof item.description === 'string' &&
      categories.includes(item.category) &&
      typeof item.date === 'string'
    ).map((item) => ({ ...item, amount: Number(item.amount), currency: ['AED', 'USD', 'GHS'].includes(item.currency) ? item.currency : 'AED' }));
  } catch (error) {
    console.warn('Could not read saved transactions:', error);
    return [];
  }
}

function saveTransactions() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  } catch (error) {
    alert('Your browser could not save this transaction. Check that local storage is available.');
  }
}

function formatMoney(amount) {
  return `${new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount)}`;
}

function renderCurrencyTotals(element, totals, isBalance = false) {
  element.innerHTML = ['AED', 'USD', 'GHS'].map((currency) => {
    const amount = totals[currency] || 0;
    return `<span class="currency-total-line"><span class="currency-total-code">${currency}</span><span>${formatMoney(amount)}</span></span>`;
  }).join('');
  element.classList.toggle('negative-balance', isBalance && Object.values(totals).some((amount) => amount < 0));
}

function formatDate(dateString) {
  const date = new Date(`${dateString}T12:00:00`);
  return Number.isNaN(date.getTime()) ? 'Unknown date' : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function setFieldError(input, errorElement, message) {
  errorElement.textContent = message;
  if (message) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

function validateDescription() {
  const message = descriptionInput.value.trim() ? '' : 'Enter a description for this transaction.';
  setFieldError(descriptionInput, descriptionError, message);
  return !message;
}

function validateAmount() {
  const amount = Number(amountInput.value);
  let message = '';
  if (!amountInput.value.trim() || !Number.isFinite(amount) || amount <= 0) {
    message = 'Enter an amount greater than 0.';
  } else if (amount > 999999999) {
    message = 'Enter an amount of AED 999,999,999.00 or less.';
  }
  setFieldError(amountInput, amountError, message);
  return !message;
}

descriptionInput.addEventListener('input', validateDescription);
amountInput.addEventListener('input', validateAmount);

function renderTransactions() {
  const income = { AED: 0, USD: 0, GHS: 0 };
  const expenses = { AED: 0, USD: 0, GHS: 0 };
  transactions.forEach((item) => {
    const currency = ['AED', 'USD', 'GHS'].includes(item.currency) ? item.currency : 'AED';
    if (item.type === 'income') income[currency] += item.amount;
    else expenses[currency] += item.amount;
  });
  const balances = { AED: income.AED - expenses.AED, USD: income.USD - expenses.USD, GHS: income.GHS - expenses.GHS };
  renderCurrencyTotals(incomeTotal, income);
  renderCurrencyTotals(expenseTotal, expenses);
  renderCurrencyTotals(balanceTotal, balances, true);

  const count = transactions.length;
  transactionCount.textContent = `${count} ${count === 1 ? 'entry' : 'entries'}`;
  emptyState.hidden = count > 0;
  transactionList.innerHTML = [...transactions].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).map((item) => {
    const isIncome = item.type === 'income';
    const safeDescription = escapeHtml(item.description);
    return `<tr>
      <td><div class="transaction-cell"><span class="transaction-icon ${isIncome ? 'income' : ''}" aria-hidden="true">${isIncome ? '↙' : '↗'}</span><div><div class="transaction-name">${safeDescription}</div><div class="transaction-category">${item.category}</div></div></div></td>
      <td>${formatDate(item.date)}</td>
      <td class="transaction-amount ${isIncome ? 'income' : ''}">${isIncome ? '+' : '−'}${item.currency || 'AED'} ${formatMoney(item.amount)}</td>
      <td><button class="delete-button" type="button" data-delete-id="${item.id}" aria-label="Delete ${safeDescription}">×</button></td>
    </tr>`;
  }).join('');
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const formData = new FormData(form);
  const amount = Number(formData.get('amount'));
  const description = String(formData.get('description')).trim();
  const category = String(formData.get('category'));
  const type = String(formData.get('type'));
  const currency = String(formData.get('currency'));

  const descriptionIsValid = validateDescription();
  const amountIsValid = validateAmount();
  if (!descriptionIsValid || !amountIsValid || !categories.includes(category) || !['income', 'expense'].includes(type) || !['AED', 'USD', 'GHS'].includes(currency)) return;

  transactions.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    type,
    description,
    amount: Math.round(amount * 100) / 100,
    currency,
    category,
    date: new Date().toISOString().slice(0, 10)
  });
  saveTransactions();
  renderTransactions();
  form.reset();
  setFieldError(descriptionInput, descriptionError, '');
  setFieldError(amountInput, amountError, '');
  document.querySelector('input[name="type"][value="expense"]').checked = true;
  document.querySelector('#description').focus();
});

transactionList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-delete-id]');
  if (!button) return;
  transactions = transactions.filter((item) => item.id !== button.dataset.deleteId);
  saveTransactions();
  renderTransactions();
});

document.querySelector('#today-label').textContent = new Intl.DateTimeFormat(undefined, {
  weekday: 'short', month: 'short', day: 'numeric'
}).format(new Date());

renderTransactions();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error) => {
      console.warn('Offline support could not be enabled:', error);
    });
  });
}
