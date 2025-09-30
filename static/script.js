// Personal Finance API Frontend - JavaScript

const API_BASE = 'http://127.0.0.1:5000/api';

// Global state
let currentData = {
    income: [],
    expenses: [],
    budgets: [],
    summary: null
};

// DOM Elements
const sections = document.querySelectorAll('.section');
const navButtons = document.querySelectorAll('.nav-btn');

// Initialize the app
document.addEventListener('DOMContentLoaded', function() {
    setupNavigation();
    loadDashboard();
    
    // Auto-refresh dashboard every 30 seconds
    setInterval(() => {
        if (document.getElementById('dashboard').classList.contains('active')) {
            loadDashboard();
        }
    }, 30000);
});

// Navigation
function setupNavigation() {
    navButtons.forEach(button => {
        button.addEventListener('click', () => {
            const section = button.dataset.section;
            showSection(section);
            
            // Update active nav button
            navButtons.forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');
        });
    });
}

function showSection(sectionName) {
    sections.forEach(section => section.classList.remove('active'));
    document.getElementById(sectionName).classList.add('active');
    
    // Load data for the section
    switch(sectionName) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'income':
            loadIncome();
            break;
        case 'expenses':
            loadExpenses();
            break;
        case 'budgets':
            loadBudgets();
            break;
    }
}

// API Functions
async function fetchData(endpoint) {
    try {
        const response = await fetch(`${API_BASE}${endpoint}`);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        return await response.json();
    } catch (error) {
        console.error('Error fetching data:', error);
        showMessage('Fehler beim Laden der Daten', 'error');
        return null;
    }
}

async function postData(endpoint, data) {
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(data)
        });
        
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        return await response.json();
    } catch (error) {
        console.error('Error posting data:', error);
        showMessage('Fehler beim Speichern der Daten', 'error');
        return null;
    }
}

// Dashboard
async function loadDashboard() {
    // Don't show loading for dashboard as it has multiple elements
    const summaryData = await fetchData('/summary');
    if (summaryData) {
        currentData.summary = summaryData;
        updateDashboard(summaryData);
    }
}

function updateDashboard(summary) {
    document.getElementById('total-income').textContent = formatCurrency(summary.total_income);
    document.getElementById('total-expenses').textContent = formatCurrency(summary.total_expenses);
    document.getElementById('net-worth').textContent = formatCurrency(summary.net_worth);
    
    // Update net worth color
    const netWorthElement = document.getElementById('net-worth');
    netWorthElement.className = summary.net_worth >= 0 ? 'amount positive' : 'amount negative';
    
    // Update expense chart
    updateExpenseChart(summary.expense_breakdown);
}

function updateExpenseChart(breakdown) {
    const chart = document.getElementById('expense-chart');
    chart.innerHTML = '';
    
    if (Object.keys(breakdown).length === 0) {
        chart.innerHTML = '<div class="empty-state"><h3>Keine Ausgaben vorhanden</h3><p>Fügen Sie Ausgaben hinzu, um Diagramme zu sehen</p></div>';
        return;
    }
    
    const maxAmount = Math.max(...Object.values(breakdown));
    
    Object.entries(breakdown).forEach(([category, amount]) => {
        const height = (amount / maxAmount) * 200; // Max height 200px
        const bar = document.createElement('div');
        bar.className = 'chart-bar';
        bar.style.height = `${height}px`;
        bar.dataset.category = translateCategory(category);
        bar.title = `${translateCategory(category)}: ${formatCurrency(amount)}`;
        chart.appendChild(bar);
    });
}

// Income Management
async function loadIncome() {
    showLoading('income-list');
    
    const data = await fetchData('/income');
    if (data && data.income) {
        currentData.income = data.income;
        displayIncomeList(data.income);
    }
}

function displayIncomeList(incomeList) {
    const container = document.getElementById('income-list');
    
    if (incomeList.length === 0) {
        container.innerHTML = '<div class="empty-state"><h3>Keine Einkommen vorhanden</h3><p>Fügen Sie Ihr erstes Einkommen hinzu</p></div>';
        return;
    }
    
    container.innerHTML = incomeList.map(income => `
        <div class="list-item">
            <div class="item-info">
                <h4>${income.source}</h4>
                <p>${translateCategory(income.category)} • ${formatDate(income.date)}</p>
                ${income.recurring ? '<span style="color: #27ae60;">🔄 Wiederkehrend</span>' : ''}
            </div>
            <div class="item-amount positive">${formatCurrency(income.amount)}</div>
        </div>
    `).join('');
}

// Expense Management
async function loadExpenses() {
    showLoading('expenses-list');
    
    const data = await fetchData('/expenses');
    if (data && data.expenses) {
        currentData.expenses = data.expenses;
        displayExpenseList(data.expenses);
    }
}

function displayExpenseList(expenseList) {
    const container = document.getElementById('expenses-list');
    
    if (expenseList.length === 0) {
        container.innerHTML = '<div class="empty-state"><h3>Keine Ausgaben vorhanden</h3><p>Fügen Sie Ihre erste Ausgabe hinzu</p></div>';
        return;
    }
    
    container.innerHTML = expenseList.map(expense => `
        <div class="list-item">
            <div class="item-info">
                <h4>${expense.description}</h4>
                <p>${translateCategory(expense.category)} • ${formatDate(expense.date)}</p>
            </div>
            <div class="item-amount negative">${formatCurrency(expense.amount)}</div>
        </div>
    `).join('');
}

// Budget Management
async function loadBudgets() {
    showLoading('budgets-list');
    
    const data = await fetchData('/budgets');
    if (data && data.budgets) {
        currentData.budgets = data.budgets;
        displayBudgetList(data.budgets);
    }
}

function displayBudgetList(budgetList) {
    const container = document.getElementById('budgets-list');
    
    if (budgetList.length === 0) {
        container.innerHTML = '<div class="empty-state"><h3>Keine Budgets vorhanden</h3><p>Erstellen Sie Ihr erstes Budget</p></div>';
        return;
    }
    
    container.innerHTML = budgetList.map(budget => `
        <div class="list-item">
            <div class="item-info">
                <h4>${translateCategory(budget.category)}</h4>
                <p>${formatMonth(budget.month)}</p>
            </div>
            <div class="item-amount">${formatCurrency(budget.amount)}</div>
        </div>
    `).join('');
}

// Form Management
function showAddForm(type) {
    document.getElementById(`${type}-form`).classList.remove('hidden');
}

function hideAddForm(type) {
    document.getElementById(`${type}-form`).classList.add('hidden');
    document.getElementById(`add-${type}-form`).reset();
}

// Form Submissions
document.addEventListener('DOMContentLoaded', function() {
    // Income form
    document.getElementById('add-income-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const data = {
            amount: parseFloat(document.getElementById('income-amount').value),
            source: document.getElementById('income-source').value,
            category: document.getElementById('income-category').value,
            recurring: document.getElementById('income-recurring').checked
        };
        
        const result = await postData('/income', data);
        if (result) {
            showMessage('Einkommen erfolgreich hinzugefügt!', 'success');
            hideAddForm('income');
            await loadIncome();
            await loadDashboard(); // Update dashboard
        }
    });
    
    // Expense form
    document.getElementById('add-expense-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const data = {
            amount: parseFloat(document.getElementById('expense-amount').value),
            description: document.getElementById('expense-description').value,
            category: document.getElementById('expense-category').value
        };
        
        const result = await postData('/expenses', data);
        if (result) {
            showMessage('Ausgabe erfolgreich hinzugefügt!', 'success');
            hideAddForm('expenses');
            await loadExpenses();
            await loadDashboard(); // Update dashboard
        }
    });
    
    // Budget form
    document.getElementById('add-budget-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const data = {
            category: document.getElementById('budget-category').value,
            amount: parseFloat(document.getElementById('budget-amount').value),
            month: document.getElementById('budget-month').value
        };
        
        const result = await postData('/budgets', data);
        if (result) {
            showMessage('Budget erfolgreich erstellt!', 'success');
            hideAddForm('budgets');
            await loadBudgets();
        }
    });
});

// Utility Functions
function formatCurrency(amount) {
    return new Intl.NumberFormat('de-DE', {
        style: 'currency',
        currency: 'EUR'
    }).format(amount);
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('de-DE');
}

function formatMonth(monthString) {
    const date = new Date(monthString + '-01');
    return date.toLocaleDateString('de-DE', { year: 'numeric', month: 'long' });
}

function translateCategory(category) {
    const translations = {
        'salary': 'Gehalt',
        'freelance': 'Freelance',
        'investment': 'Investition',
        'other': 'Sonstiges',
        'food': 'Essen',
        'transport': 'Transport',
        'entertainment': 'Unterhaltung',
        'health': 'Gesundheit',
        'housing': 'Wohnen',
        'shopping': 'Einkaufen'
    };
    return translations[category] || category;
}

function showMessage(text, type) {
    const message = document.createElement('div');
    message.className = `message ${type}`;
    message.textContent = text;
    
    const container = document.querySelector('.container');
    container.insertBefore(message, container.firstChild);
    
    setTimeout(() => {
        message.remove();
    }, 3000);
}

function showLoading(elementId) {
    const element = document.getElementById(elementId);
    element.innerHTML = '<div class="loading"></div>';
}
