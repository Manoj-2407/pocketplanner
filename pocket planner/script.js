const BASE_URL = "http://127.0.0.1:5005/api/transactions";

let allTransactions = [];

// =================== NAVIGATION ===================
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', function() {
    document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    
    this.classList.add('active');
    const sectionId = 'section-' + this.getAttribute('data-section');
    const sectionEl = document.getElementById(sectionId);
    if (sectionEl) sectionEl.classList.add('active');
  });
});

window.navigate = function(section) {
  const navItem = document.querySelector(`.nav-item[data-section="${section}"]`);
  if (navItem) navItem.click();
}

// =================== API & DATA ===================
async function loadTransactions() {
  try {
    const res = await fetch(BASE_URL);
    if (!res.ok) throw new Error("Failed to fetch");
    allTransactions = await res.json();
    
    updateDashboard();
    renderTransactions();
    updateCharts();
    updateBudgetUI();
    renderCategoryBudgets();
  } catch (error) {
    showToast("Error loading transactions", "error");
    console.error(error);
  }
}

window.addTransaction = async function(type) {
  const prefix = type === 'income' ? 'inc' : 'exp';
  const amount = document.getElementById(`${prefix}-amount`).value;
  const date = document.getElementById(`${prefix}-date`).value || new Date().toISOString().split('T')[0];
  const category = document.getElementById(`${prefix}-category`).value;
  const note = document.getElementById(`${prefix}-note`).value;

  if (!amount || amount <= 0) return showToast("Enter a valid amount", "error");
  if (!category) return showToast("Select a category", "error");

  const newTx = { type, amount: Number(amount), date, category, note: note || undefined };

  try {
    const res = await fetch(BASE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newTx)
    });
    if (!res.ok) throw new Error("Failed to save");
    
    showToast("Transaction Added!", "success");
    document.getElementById(`${prefix}-amount`).value = '';
    document.getElementById(`${prefix}-date`).value = '';
    document.getElementById(`${prefix}-category`).value = '';
    document.getElementById(`${prefix}-note`).value = '';
    
    navigate('transactions');
    loadTransactions();
  } catch (err) {
    showToast("Error saving transaction", "error");
    console.error(err);
  }
}

window.deleteTransaction = async function(id) {
  if (!confirm("Delete this transaction?")) return;
  try {
    const res = await fetch(`${BASE_URL}/${id}`, { method: "DELETE" });
    if (!res.ok) throw new Error("Failed to delete");
    showToast("Deleted transaction", "success");
    loadTransactions();
  } catch (err) {
    showToast("Error deleting", "error");
  }
}

// =================== DASHBOARD & TRANSACTIONS ===================
function updateDashboard() {
  let income = 0;
  let expense = 0;

  allTransactions.forEach(t => {
    if (t.type === 'income') income += t.amount;
    else if (t.type === 'expense') expense += t.amount;
  });

  const balance = income - expense;
  const savingsRate = income > 0 ? ((balance / income) * 100).toFixed(1) : 0;
  const ratio = income > 0 ? ((expense / income) * 100).toFixed(1) : (expense > 0 ? 100 : 0);

  document.getElementById('dash-income').textContent = `₹${income.toLocaleString()}`;
  document.getElementById('dash-expense').textContent = `₹${expense.toLocaleString()}`;
  document.getElementById('dash-balance').textContent = `₹${balance.toLocaleString()}`;
  document.getElementById('dash-savings').textContent = `${savingsRate}%`;

  document.getElementById('ratio-pct').textContent = `${ratio}%`;
  document.getElementById('ratio-bar').style.width = `${Math.min(ratio, 100)}%`;

  const recentTbody = document.getElementById('recent-tbody');
  const emptyState = document.getElementById('recent-empty');
  
  if (allTransactions.length === 0) {
    recentTbody.innerHTML = '';
    emptyState.style.display = 'flex';
  } else {
    emptyState.style.display = 'none';
    recentTbody.innerHTML = allTransactions.slice(0, 5).map(t => {
      const isInc = t.type === 'income';
      return `
        <tr>
          <td>${new Date(t.date).toLocaleDateString()}</td>
          <td><span style="color: ${isInc ? 'green' : 'red'}">${t.type}</span></td>
          <td>${t.category}</td>
          <td>${isInc ? '+' : '-'}₹${t.amount.toLocaleString()}</td>
          <td>${t.note || '-'}</td>
        </tr>
      `;
    }).join('');
  }
}

window.renderTransactions = function() {
  const typeFilter = document.getElementById('filter-type').value;
  const catFilter = document.getElementById('filter-cat').value;

  let filtered = allTransactions;
  if (typeFilter) filtered = filtered.filter(t => t.type === typeFilter);
  if (catFilter) filtered = filtered.filter(t => t.category === catFilter);

  const tbody = document.getElementById('tx-tbody');
  const empty = document.getElementById('tx-empty');

  if (filtered.length === 0) {
    tbody.innerHTML = '';
    empty.style.display = 'flex';
  } else {
    empty.style.display = 'none';
    tbody.innerHTML = filtered.map(t => {
      const isInc = t.type === 'income';
      return `
        <tr>
          <td>${new Date(t.date).toLocaleDateString()}</td>
          <td><span style="color: ${isInc ? 'green' : 'red'}">${t.type}</span></td>
          <td>${t.category}</td>
          <td>${isInc ? '+' : '-'}₹${t.amount.toLocaleString()}</td>
          <td>${t.note || '-'}</td>
          <td>
            <button onclick="deleteTransaction('${t._id}')" class="btn btn-primary" style="background:#ff4d4d;border:none;padding:5px 10px;font-size:0.8rem;">Delete</button>
          </td>
        </tr>
      `;
    }).join('');
  }
}

// =================== CHARTS ===================
let pieChart, barChart, lineChart;
function updateCharts() {
  if (typeof Chart === 'undefined') return;

  const expensesByCategory = {};
  const monthlyData = {};

  allTransactions.forEach(t => {
    // using "YYYY-MM" for sorting correctly
    const d = new Date(t.date);
    const monthKey = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, '0');
    
    if (!monthlyData[monthKey]) {
      monthlyData[monthKey] = { income: 0, expense: 0, label: d.toLocaleString('default', { month: 'short', year: 'numeric' }) };
    }
    
    if (t.type === 'expense') {
      expensesByCategory[t.category] = (expensesByCategory[t.category] || 0) + t.amount;
      monthlyData[monthKey].expense += t.amount;
    } else {
      monthlyData[monthKey].income += t.amount;
    }
  });

  // Pie Chart
  const pieCtx = document.getElementById('pieChart');
  if (pieCtx && Object.keys(expensesByCategory).length > 0) {
    const pieCanvas = pieCtx.getContext('2d');
    if (pieChart) pieChart.destroy();
    pieChart = new Chart(pieCanvas, {
      type: 'doughnut',
      data: {
        labels: Object.keys(expensesByCategory),
        datasets: [{
          data: Object.values(expensesByCategory),
          backgroundColor: ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', '#FF9F40', '#E7E9ED', '#71B37C']
        }]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });
  }

  // Bar / Line Chart preparation
  const sortedKeys = Object.keys(monthlyData).sort();
  const labels = sortedKeys.map(k => monthlyData[k].label);
  const incomeData = sortedKeys.map(k => monthlyData[k].income);
  const expenseData = sortedKeys.map(k => monthlyData[k].expense);
  const savingsData = sortedKeys.map(k => monthlyData[k].income - monthlyData[k].expense);

  // Bar Chart
  const barCtx = document.getElementById('barChart');
  if (barCtx && labels.length > 0) {
    if (barChart) barChart.destroy();
    barChart = new Chart(barCtx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { label: 'Income', data: incomeData, backgroundColor: '#4BC0C0' },
          { label: 'Expense', data: expenseData, backgroundColor: '#FF6384' }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });
  }

  // Line Chart
  const lineCtx = document.getElementById('lineChart');
  if (lineCtx && labels.length > 0) {
    if (lineChart) lineChart.destroy();
    lineChart = new Chart(lineCtx, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: 'Savings',
          data: savingsData,
          borderColor: '#36A2EB',
          borderWidth: 2,
          fill: true,
          backgroundColor: 'rgba(54, 162, 235, 0.1)'
        }]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });
  }
}

// =================== BUDGETS (LocalStorage fallback) ===================

// Monthly Budget
window.saveMonthlyBudget = function() {
  const month = document.getElementById('mb-month').value;
  const amount = Number(document.getElementById('mb-amount').value);
  if (!month || amount <= 0) return showToast("Enter valid month and amount", "error");

  const budgets = JSON.parse(localStorage.getItem('monthlyBudgets') || '{}');
  budgets[month] = amount;
  localStorage.setItem('monthlyBudgets', JSON.stringify(budgets));
  showToast("Budget saved", "success");
  updateBudgetUI();
};

function updateBudgetUI() {
  const currentMonthStr = new Date().toISOString().slice(0, 7); // YYYY-MM
  const budgets = JSON.parse(localStorage.getItem('monthlyBudgets') || '{}');
  
  let monthlyExpenses = 0;
  allTransactions.forEach(t => {
    if (t.type === 'expense' && t.date.startsWith(currentMonthStr)) {
      monthlyExpenses += t.amount;
    }
  });

  const currentBudget = budgets[currentMonthStr] || 0;
  document.getElementById('mb-total').textContent = `₹${currentBudget.toLocaleString()}`;
  document.getElementById('mb-spent').textContent = `₹${monthlyExpenses.toLocaleString()}`;
  document.getElementById('mb-remaining').textContent = `₹${Math.max(0, currentBudget - monthlyExpenses).toLocaleString()}`;
  
  const usagePct = currentBudget > 0 ? ((monthlyExpenses / currentBudget) * 100).toFixed(1) : 0;
  document.getElementById('mb-usage-pct').textContent = `${usagePct}%`;
  document.getElementById('mb-bar-pct').textContent = `${usagePct}%`;
  document.getElementById('mb-bar').style.width = `${Math.min(usagePct, 100)}%`;
  
  const formattedMonth = new Date().toLocaleString('default', { month: 'long', year: 'numeric' });
  document.getElementById('mb-month-label').textContent = formattedMonth;

  // History
  const historyTbody = document.getElementById('mb-history-tbody');
  const emptyHistory = document.getElementById('mb-history-empty');
  
  const historyHtml = Object.keys(budgets).sort().reverse().map(m => {
    let exp = 0;
    allTransactions.forEach(t => {
      if (t.type === 'expense' && t.date.startsWith(m)) exp += t.amount;
    });
    const b = budgets[m];
    const rem = b - exp;
    const u = ((exp/b)*100).toFixed(1);
    const status = exp > b ? "🔴 Over Budget" : "🟢 Under Budget";
    return `<tr><td>${m}</td><td>₹${b.toLocaleString()}</td><td>₹${exp.toLocaleString()}</td><td>₹${rem.toLocaleString()}</td><td>${u}%</td><td>${status}</td></tr>`;
  }).join('');

  if (historyHtml) {
    historyTbody.innerHTML = historyHtml;
    if (emptyHistory) emptyHistory.style.display = 'none';
  } else {
    if (emptyHistory) emptyHistory.style.display = 'flex';
  }

  // Populate Categories in filter dynamically
  const cats = [...new Set(allTransactions.map(t => t.category))].filter(Boolean);
  const filterCat = document.getElementById('filter-cat');
  if (filterCat) {
    // Preserve current selection if possible
    const currentVal = filterCat.value;
    filterCat.innerHTML = '<option value="">All Categories</option>' + cats.map(c => `<option value="${c}">${c}</option>`).join('');
    if (cats.includes(currentVal)) {
      filterCat.value = currentVal;
    }
  }
}

// Category Budgets
window.addBudget = function() {
  const cat = document.getElementById('budget-cat').value;
  const limit = Number(document.getElementById('budget-limit').value);

  if (!cat || limit <= 0) return showToast("Select a category and valid limit", "error");

  const catBudgets = JSON.parse(localStorage.getItem('categoryBudgets') || '{}');
  catBudgets[cat] = limit;
  localStorage.setItem('categoryBudgets', JSON.stringify(catBudgets));
  
  showToast("Category Limit Set", "success");
  document.getElementById('budget-cat').value = '';
  document.getElementById('budget-limit').value = '';
  renderCategoryBudgets();
}

function renderCategoryBudgets() {
  const catBudgets = JSON.parse(localStorage.getItem('categoryBudgets') || '{}');
  const listEl = document.getElementById('budget-list');
  const emptyEl = document.getElementById('budget-empty');
  
  const currentMonthStr = new Date().toISOString().slice(0, 7);

  const html = Object.keys(catBudgets).map(cat => {
    const limit = catBudgets[cat];
    let spent = 0;
    allTransactions.forEach(t => {
      if (t.type === 'expense' && t.category === cat && t.date.startsWith(currentMonthStr)) {
        spent += t.amount;
      }
    });

    const pct = Math.min((spent / limit) * 100, 100).toFixed(0);
    const over = spent > limit;

    return `
      <div class="budget-item">
        <div style="display:flex; justify-content:space-between; margin-bottom: 8px;">
          <strong>${cat}</strong>
          <span>₹${spent} / ₹${limit}</span>
        </div>
        <div class="progress-track" style="height: 10px;">
          <div class="progress-fill" style="width: ${pct}%; background: ${over ? '#ff4d4d' : '#8B5CF6'}"></div>
        </div>
        ${over ? `<span style="font-size: 0.8rem; color: #ff4d4d;">Exceeded by ₹${spent - limit}</span>` : ''}
      </div>
    `;
  }).join('');

  if (html) {
    if (emptyEl) emptyEl.style.display = 'none';
    const oldItems = listEl.querySelectorAll('.budget-item');
    oldItems.forEach(item => item.remove());
    listEl.insertAdjacentHTML('beforeend', html);
  } else {
    if (emptyEl) emptyEl.style.display = 'flex';
  }
}

// =================== UTILS ===================
function showToast(message, type = "success") {
  const toast = document.getElementById('toast');
  document.getElementById('toast-msg').textContent = message;
  document.getElementById('toast-icon').textContent = type === 'success' ? '✅' : '❌';
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3000);
}

// Set Today's Date
document.getElementById('today-date').textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

// Init
loadTransactions();