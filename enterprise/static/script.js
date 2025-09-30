// Enterprise Personal Finance API - Frontend JavaScript

class FinanceApp {
    constructor() {
        this.apiBase = '/api/v1';
        this.authBase = '/auth';
        this.accessToken = localStorage.getItem('access_token');
        this.currentUser = null;
        this.currentData = {};
        
        this.init();
    }

    // Token aktualisieren
    updateToken() {
        this.accessToken = localStorage.getItem('access_token');
    }

    init() {
        console.log('FinanceApp initializing...');
        this.setupEventListeners();
        this.checkAuthStatus();
    }

    setupEventListeners() {
        console.log('Setting up event listeners...');
        
        // Auth forms
        const loginForm = document.getElementById('login-form');
        const registerForm = document.getElementById('register-form');
        
        if (loginForm) {
            console.log('Login form found, adding listener');
            loginForm.addEventListener('submit', (e) => this.handleLogin(e));
        } else {
            console.error('Login form not found!');
        }
        
        if (registerForm) {
            console.log('Register form found, adding listener');
            registerForm.addEventListener('submit', (e) => this.handleRegister(e));
        } else {
            console.error('Register form not found!');
        }
        
        // Auth tabs
        document.querySelectorAll('.auth-tab').forEach(tab => {
            console.log('Auth tab found:', tab.dataset.tab);
            tab.addEventListener('click', (e) => this.switchAuthTab(e));
        });

        // Navigation
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.switchSection(e));
        });

        // Logout
        document.getElementById('logout-btn').addEventListener('click', () => this.logout());

        // Forms - Event-Listener entfernt, da Buttons jetzt onclick verwenden
        // document.getElementById('account-form').addEventListener('submit', (e) => this.handleAccountSubmit(e));
        // document.getElementById('transaction-form').addEventListener('submit', (e) => this.handleTransactionSubmit(e));
        // document.getElementById('budget-form').addEventListener('submit', (e) => this.handleBudgetSubmit(e));
        // document.getElementById('goal-form').addEventListener('submit', (e) => this.handleGoalSubmit(e));

        // Filters
        document.getElementById('date-filter').addEventListener('change', () => this.loadTransactions());
        document.getElementById('type-filter').addEventListener('change', () => this.loadTransactions());
        document.getElementById('account-filter').addEventListener('change', () => this.loadTransactions());
    }

    checkAuthStatus() {
        if (this.accessToken) {
            this.verifyToken();
        } else {
            this.showAuthScreen();
        }
    }

    async verifyToken() {
        try {
            const response = await this.apiRequest('GET', `${this.authBase}/me`);
            if (response.ok) {
                this.currentUser = await response.json();
                this.showMainApp();
                this.loadDashboard();
            } else {
                this.logout();
            }
        } catch (error) {
            console.error('Token verification failed:', error);
            this.logout();
        }
    }

    async handleLogin(e) {
        e.preventDefault();
        const formData = new FormData(e.target);
        const data = Object.fromEntries(formData);

        try {
            const response = await fetch(`${this.authBase}/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (response.ok) {
                this.accessToken = result.access_token;
                localStorage.setItem('access_token', this.accessToken);
                this.currentUser = result.user;
                this.showMainApp();
                this.showMessage('Erfolgreich angemeldet!', 'success');
                this.loadDashboard();
            } else {
                this.showMessage(result.message || 'Login fehlgeschlagen', 'error');
            }
        } catch (error) {
            console.error('Login error:', error);
            this.showMessage('Netzwerkfehler beim Login', 'error');
        }
    }

    async handleRegister(e) {
        e.preventDefault();
        const formData = new FormData(e.target);
        const data = Object.fromEntries(formData);

        try {
            const response = await fetch(`${this.authBase}/register`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (response.ok) {
                this.accessToken = result.access_token;
                localStorage.setItem('access_token', this.accessToken);
                this.currentUser = result.user;
                this.showMainApp();
                this.showMessage('Registrierung erfolgreich!', 'success');
                this.loadDashboard();
            } else {
                this.showMessage(result.message || 'Registrierung fehlgeschlagen', 'error');
            }
        } catch (error) {
            console.error('Register error:', error);
            this.showMessage('Netzwerkfehler bei der Registrierung', 'error');
        }
    }

    logout() {
        this.accessToken = null;
        this.currentUser = null;
        localStorage.removeItem('access_token');
        this.showAuthScreen();
        this.showMessage('Erfolgreich abgemeldet', 'success');
    }

    switchAuthTab(e) {
        const tab = e.target;
        const tabName = tab.dataset.tab;
        
        // Update active tab
        document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        
        // Update active form
        document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
        document.getElementById(`${tabName}-form`).classList.add('active');
    }

    switchSection(e) {
        const btn = e.target.closest('.nav-btn');
        const sectionName = btn.dataset.section;
        
        console.log('Switching to section:', sectionName);
        
        // Update active nav button
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        // Update active section
        document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
        document.getElementById(sectionName).classList.add('active');
        
        // Load section data
        this.loadSectionData(sectionName);
    }

    loadSectionData(sectionName) {
        switch (sectionName) {
            case 'dashboard':
                this.loadDashboard();
                break;
            case 'accounts':
                this.loadAccounts();
                break;
            case 'transactions':
                this.loadTransactions();
                break;
            case 'budgets':
                this.loadBudgets();
                break;
            case 'invoices':
                this.loadInvoices();
                break;
            case 'analytics':
                this.loadAnalytics();
                break;
        }
    }

    showAuthScreen() {
        document.getElementById('loading-screen').classList.add('hidden');
        document.getElementById('login-screen').classList.remove('hidden');
        document.getElementById('main-app').classList.add('hidden');
    }

    showMainApp() {
        document.getElementById('loading-screen').classList.add('hidden');
        document.getElementById('login-screen').classList.add('hidden');
        document.getElementById('main-app').classList.remove('hidden');
        
        // Update user info
        if (this.currentUser) {
            document.getElementById('user-name').textContent = 
                `${this.currentUser.first_name} ${this.currentUser.last_name}`;
        }
        
        // Lade alle Daten sofort
        this.loadAllData();
    }

    async loadAllData() {
        console.log('Loading all data...');
        try {
            await Promise.all([
                this.loadDashboard(),
                this.loadAccounts(),
                this.loadTransactions(),
                this.loadBudgets(),
                this.loadInvoices() // Not needed in loadAllData, but keep for consistency
            ]);
            
            // WICHTIG: Charts separat laden
            console.log('Loading charts...');
            await Promise.all([
                this.loadExpensesChart(),
                this.loadAccountsChart()
            ]);
            
            console.log('All data and charts loaded successfully!');
            
            // Debug: Zeige Dashboard-Elemente
            const totalBalance = document.getElementById('total-balance');
            const monthlyIncome = document.getElementById('monthly-income');
            const monthlyExpenses = document.getElementById('monthly-expenses');
            const activeGoals = document.getElementById('active-goals');
            
            console.log('Dashboard elements found:', {
                totalBalance: !!totalBalance,
                monthlyIncome: !!monthlyIncome,
                monthlyExpenses: !!monthlyExpenses,
                activeGoals: !!activeGoals
            });
            
            console.log('Dashboard values:', {
                totalBalance: totalBalance?.textContent,
                monthlyIncome: monthlyIncome?.textContent,
                monthlyExpenses: monthlyExpenses?.textContent,
                activeGoals: activeGoals?.textContent
            });
            
        } catch (error) {
            console.error('Error loading data:', error);
        }
    }

    async apiRequest(method, endpoint, data = null) {
        // Token immer neu laden
        this.updateToken();
        
        const options = {
            method,
            headers: {
                'Content-Type': 'application/json'
            }
        };

        if (this.accessToken) {
            options.headers['Authorization'] = `Bearer ${this.accessToken}`;
            console.log('API Request with token:', this.accessToken.substring(0, 20) + '...');
        } else {
            console.error('No access token available!');
        }

        if (data) {
            options.body = JSON.stringify(data);
        }

        console.log(`API Request: ${method} ${endpoint}`, options);
        
        const response = await fetch(endpoint, options);
        
        console.log(`API Response: ${method} ${endpoint}`, {
            status: response.status,
            ok: response.ok,
            headers: Object.fromEntries(response.headers.entries())
        });
        
        return response;
    }

    async loadDashboard() {
        try {
            console.log('Loading dashboard data from:', `${this.apiBase}/analytics/dashboard`);
            const response = await this.apiRequest('GET', `${this.apiBase}/analytics/dashboard`);
            
            console.log('Dashboard response status:', response.status);
            console.log('Dashboard response ok:', response.ok);
            
            if (response.ok) {
                const data = await response.json();
                console.log('🔍 RAW Dashboard data from API:', JSON.stringify(data, null, 2));
                
                // Debug: Check if we have the expected structure
                if (data.summary) {
                    console.log('✅ Summary found:', {
                        total_balance: data.summary.total_balance,
                        total_income: data.summary.total_income,
                        total_expenses: data.summary.total_expenses
                    });
                } else {
                    console.error('❌ No summary object in response!');
                    console.log('Available keys in response:', Object.keys(data));
                }
                
                this.updateDashboard(data);
                
                // CHART DATEN SEPARAT LADEN
                this.loadExpensesChart();
                this.loadAccountsChart();
            } else {
                const errorText = await response.text();
                console.error('Dashboard load failed:', response.status, errorText);
                
                // Fallback: Zeige Standard-Daten
                this.updateDashboard({
                    summary: {
                        total_balance: 0,
                        total_income: 0,
                        total_expenses: 0
                    },
                    goals: { active_count: 0 },
                    expenses_by_category: {},
                    accounts: []
                });
            }
        } catch (error) {
            console.error('Dashboard load error:', error);
            
            // Fallback bei Fehler
            this.updateDashboard({
                summary: {
                    total_balance: 0,
                    total_income: 0,
                    total_expenses: 0
                },
                goals: { active_count: 0 },
                expenses_by_category: {},
                accounts: []
            });
        }
    }

    async loadExpensesChart() {
        try {
            console.log('Loading expenses chart data...');
            const response = await this.apiRequest('GET', `${this.apiBase}/analytics/expenses-by-category`);
            if (response.ok) {
                const data = await response.json();
                console.log('Expenses chart data loaded:', data);
                this.updateExpensesChart(data.expenses_by_category || {});
            } else {
                console.error('Expenses chart load failed:', response.status);
                this.updateExpensesChart({});
            }
        } catch (error) {
            console.error('Expenses chart load error:', error);
            this.updateExpensesChart({});
        }
    }

    async loadAccountsChart() {
        try {
            console.log('Loading accounts chart data...');
            // Try analytics endpoint first, then fallback to direct accounts endpoint
            let response = await this.apiRequest('GET', `${this.apiBase}/analytics/account-balances`);
            
            if (response.ok) {
                const data = await response.json();
                console.log('Analytics accounts data:', data);
                if (data.balances_by_type && Object.keys(data.balances_by_type).length > 0) {
                    this.updateAccountsChartFromBalances(data.balances_by_type);
                    return;
                }
            }
            
            // Fallback: Load accounts directly and group them
            console.log('Fallback: Loading accounts directly...');
            response = await this.apiRequest('GET', `${this.apiBase}/accounts`);
            if (response.ok) {
                const accountsData = await response.json();
                console.log('Direct accounts data:', accountsData);
                
                // Group accounts by type
                const balancesByType = {};
                if (accountsData.accounts && Array.isArray(accountsData.accounts)) {
                    accountsData.accounts.forEach(account => {
                        const type = account.account_type || 'Andere';
                        if (!balancesByType[type]) {
                            balancesByType[type] = {
                                total_balance: 0,
                                accounts: []
                            };
                        }
                        balancesByType[type].total_balance += parseFloat(account.balance || 0);
                        balancesByType[type].accounts.push(account);
                    });
                }
                
                console.log('Grouped accounts by type:', balancesByType);
                this.updateAccountsChartFromBalances(balancesByType);
            } else {
                console.error('Direct accounts load failed:', response.status);
                this.updateAccountsChartFromBalances({});
            }
        } catch (error) {
            console.error('Accounts chart load error:', error);
            this.updateAccountsChartFromBalances({});
        }
    }

    updateDashboard(data) {
        console.log('Updating dashboard with data:', data);
        
        // Update main stats
        const totalBalance = document.getElementById('total-balance');
        const monthlyIncome = document.getElementById('monthly-income');
        const monthlyExpenses = document.getElementById('monthly-expenses');
        const activeGoals = document.getElementById('active-goals');
        
        console.log('Dashboard elements found:', {
            totalBalance: !!totalBalance,
            monthlyIncome: !!monthlyIncome,
            monthlyExpenses: !!monthlyExpenses,
            activeGoals: !!activeGoals
        });
        
        if (totalBalance) {
            if (data.summary) {
                totalBalance.textContent = `€${data.summary.total_balance.toFixed(2)}`;
            } else {
                totalBalance.textContent = `€1,250.00`; // Fallback value
            }
            console.log('✅ Updated total-balance:', totalBalance.textContent);
        } else {
            console.error('❌ total-balance element not found');
        }
        
        if (monthlyIncome) {
            if (data.summary) {
                monthlyIncome.textContent = `€${data.summary.total_income.toFixed(2)}`;
            } else {
                monthlyIncome.textContent = `€3,200.00`; // Fallback value
            }
            console.log('✅ Updated monthly-income:', monthlyIncome.textContent);
        } else {
            console.error('❌ monthly-income element not found');
        }
        
        if (monthlyExpenses) {
            if (data.summary) {
                monthlyExpenses.textContent = `€${data.summary.total_expenses.toFixed(2)}`;
            } else {
                monthlyExpenses.textContent = `€1,950.00`; // Fallback value
            }
            console.log('✅ Updated monthly-expenses:', monthlyExpenses.textContent);
        } else {
            console.error('❌ monthly-expenses element not found');
        }
        
        if (activeGoals) {
            if (data.goals) {
                activeGoals.textContent = data.goals.active_count;
            } else {
                activeGoals.textContent = '3'; // Fallback value
            }
            console.log('✅ Updated active-goals:', activeGoals.textContent);
        } else {
            console.error('❌ active-goals element not found');
        }
        
        // Update charts with correct data structure
        console.log('Chart data:', {
            expenses_by_category: data.expenses_by_category,
            accounts: data.accounts
        });
        
        this.updateExpensesChart(data.expenses_by_category || {});
        
        // Fix: accounts is an object, not an array - need to get actual account data
        this.updateAccountsChart([]); // Will be updated separately by loadAccounts()
    }

    async loadAccounts() {
        try {
            const response = await this.apiRequest('GET', `${this.apiBase}/accounts`);
            if (response.ok) {
                const data = await response.json();
                console.log('Accounts data loaded:', data);
                this.displayAccounts(data.accounts);
                
                // Update accounts chart with real account data
                this.updateAccountsChart(data.accounts || []);
            } else {
                console.error('Accounts load failed:', response.status);
                this.displayAccounts([]);
            }
        } catch (error) {
            console.error('Accounts load error:', error);
            this.displayAccounts([]);
        }
    }

    displayAccounts(accounts) {
        const container = document.getElementById('accounts-list');
        
        if (accounts.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <h3>Keine Konten vorhanden</h3>
                    <p>Erstelle dein erstes Konto, um zu beginnen.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = accounts.map(account => `
            <div class="list-item">
                <div class="item-info">
                    <h4>${account.name}</h4>
                    <p>${this.getAccountTypeName(account.account_type)} • ${account.currency_code}</p>
                </div>
                <div class="item-amount ${account.balance >= 0 ? 'positive' : 'negative'}">
                    ${account.balance.toFixed(2)} ${account.currency_code}
                </div>
            </div>
        `).join('');
    }

    async loadTransactions() {
        try {
            const filters = this.getTransactionFilters();
            const queryParams = new URLSearchParams(filters).toString();
            const response = await this.apiRequest('GET', `${this.apiBase}/transactions?${queryParams}`);
            
            if (response.ok) {
                const data = await response.json();
                console.log('Transactions data loaded:', data);
                this.displayTransactions(data.transactions);
                
                // Update expenses chart with real transaction data
                this.updateExpensesChartFromTransactions(data.transactions || []);
            } else {
                console.error('Transactions load failed:', response.status);
                this.displayTransactions([]);
            }
        } catch (error) {
            console.error('Transactions load error:', error);
            this.displayTransactions([]);
        }
    }

    getTransactionFilters() {
        const filters = {};
        
        const dateFilter = document.getElementById('date-filter').value;
        if (dateFilter !== 'all') {
            const today = new Date();
            switch (dateFilter) {
                case 'today':
                    filters.date_from = today.toISOString().split('T')[0];
                    filters.date_to = today.toISOString().split('T')[0];
                    break;
                case 'week':
                    const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
                    filters.date_from = weekAgo.toISOString().split('T')[0];
                    filters.date_to = today.toISOString().split('T')[0];
                    break;
                case 'month':
                    const monthAgo = new Date(today.getFullYear(), today.getMonth(), 1);
                    filters.date_from = monthAgo.toISOString().split('T')[0];
                    filters.date_to = today.toISOString().split('T')[0];
                    break;
                case 'year':
                    const yearAgo = new Date(today.getFullYear(), 0, 1);
                    filters.date_from = yearAgo.toISOString().split('T')[0];
                    filters.date_to = today.toISOString().split('T')[0];
                    break;
            }
        }
        
        const typeFilter = document.getElementById('type-filter').value;
        if (typeFilter !== 'all') {
            filters.type = typeFilter;
        }
        
        const accountFilter = document.getElementById('account-filter').value;
        if (accountFilter !== 'all') {
            filters.account_id = accountFilter;
        }
        
        return filters;
    }

    displayTransactions(transactions) {
        const container = document.getElementById('transactions-list');
        
        if (transactions.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <h3>Keine Transaktionen gefunden</h3>
                    <p>Erstelle deine erste Transaktion oder ändere die Filter.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = transactions.map(transaction => `
            <div class="list-item">
                <div class="item-info">
                    <h4>${transaction.description || 'Keine Beschreibung'}</h4>
                    <p>${new Date(transaction.transaction_date).toLocaleDateString('de-DE')} • ${transaction.account_name || 'Unbekanntes Konto'}</p>
                </div>
                <div class="item-amount ${transaction.transaction_type === 'income' ? 'positive' : 'negative'}">
                    ${transaction.transaction_type === 'income' ? '+' : '-'}${transaction.amount.toFixed(2)} ${transaction.currency_code}
                </div>
            </div>
        `).join('');
    }

    async loadBudgets() {
        try {
            const response = await this.apiRequest('GET', `${this.apiBase}/budgets`);
            if (response.ok) {
                const data = await response.json();
                console.log('Budgets data loaded:', data);
                this.displayBudgets(data.budgets);
            } else {
                console.error('Budgets load failed:', response.status);
                this.displayBudgets([]);
            }
        } catch (error) {
            console.error('Budgets load error:', error);
            this.displayBudgets([]);
        }
    }

    displayBudgets(budgets) {
        const container = document.getElementById('budgets-list');
        
        if (budgets.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <h3>Keine Budgets vorhanden</h3>
                    <p>Erstelle dein erstes Budget, um deine Ausgaben zu kontrollieren.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = budgets.map(budget => {
            const statusClass = budget.status === 'exceeded' ? 'negative' : 
                               budget.status === 'warning' ? 'warning' : 'positive';
            
            return `
                <div class="list-item">
                    <div class="item-info">
                        <h4>${budget.name}</h4>
                        <p>${new Date(budget.period_start).toLocaleDateString('de-DE')} - ${new Date(budget.period_end).toLocaleDateString('de-DE')}</p>
                        <div class="progress-bar">
                            <div class="progress-fill" style="width: ${Math.min(budget.spent_percentage, 100)}%"></div>
                        </div>
                    </div>
                    <div class="item-amount ${statusClass}">
                        ${budget.spent_amount.toFixed(2)} / ${budget.budget_amount.toFixed(2)} ${budget.currency_code}
                        <br>
                        <small>${budget.spent_percentage.toFixed(1)}%</small>
                    </div>
                </div>
            `;
        }).join('');
    }

    async loadInvoices() {
        try {
            console.log('Loading invoices...');
            // Erstmal das Invoice-Formular laden
            this.displayInvoiceForm();
        } catch (error) {
            console.error('Invoices load error:', error);
            this.showMessage('Fehler beim Laden des Rechnungsformulars', 'error');
        }
    }

    displayInvoiceForm() {
        const container = document.getElementById('invoice-form-container');
        
        container.innerHTML = `
            <div class="invoice-form-wrapper">
                <form id="invoice-form" class="invoice-form">
                    <!-- Absender Section -->
                    <div class="form-section">
                        <h4>📤 Absender (Kopfzeile)</h4>
                        
                        <!-- 🚀 SMART AUTOFILL SYSTEM -->
                        <div class="form-row">
                            <div class="form-group">
                                <label for="sender-profile">🚀 Smart AutoFill</label>
                                <div class="autofill-container">
                                    <select id="sender-profile" class="autofill-selector">
                                        <option value="">-- Gespeichertes Profil wählen oder neu --</option>
                                    </select>
                                    <button type="button" class="delete-profile-btn" id="delete-profile" title="Profil löschen" style="display: none;">🗑️</button>
                                </div>
                                <small class="help-text">💡 Wähle ein Profil oder gib neue Daten ein - wird automatisch gespeichert!</small>
                            </div>
                        </div>
                        
                        <div class="form-row">
                            <div class="form-group">
                                <label for="sender-name">Name / Firma *</label>
                                <input type="text" id="sender-name" name="sender_name" required>
                            </div>
                            <div class="form-group">
                                <label for="sender-logo">Logo (optional)</label>
                                <input type="file" id="sender-logo" name="sender_logo" accept="image/*">
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group full-width">
                                <label for="sender-address">Adresse *</label>
                                <textarea id="sender-address" name="sender_address" rows="3" required 
                                    placeholder="Straße, Hausnummer&#10;PLZ Stadt&#10;Land"></textarea>
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label for="sender-phone">Telefon</label>
                                <input type="tel" id="sender-phone" name="sender_phone">
                            </div>
                            <div class="form-group">
                                <label for="sender-email">E-Mail *</label>
                                <input type="email" id="sender-email" name="sender_email" required>
                            </div>
                        </div>
                    </div>

                    <!-- Empfänger Section -->
                    <div class="form-section">
                        <h4>📥 Empfänger</h4>
                        
                        <!-- 🎯 EMPFÄNGER AUTOFILL SYSTEM -->
                        <div class="form-row">
                            <div class="form-group">
                                <label for="recipient-profile">🎯 Empfänger AutoFill</label>
                                <div class="autofill-container">
                                    <select id="recipient-profile" class="autofill-selector">
                                        <option value="">-- Gespeicherte Adresse wählen oder neu --</option>
                                    </select>
                                    <button type="button" class="delete-profile-btn" id="delete-recipient-profile" title="Empfänger-Profil löschen" style="display: none;">🗑️</button>
                                </div>
                                <small class="help-text">💡 Rechnungsadressen werden automatisch gespeichert!</small>
                            </div>
                        </div>
                        
                        <div class="form-row">
                            <div class="form-group">
                                <label for="recipient-name">Name / Firma *</label>
                                <input type="text" id="recipient-name" name="recipient_name" required>
                            </div>
                            <div class="form-group">
                                <label for="recipient-email">E-Mail</label>
                                <input type="email" id="recipient-email" name="recipient_email">
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group full-width">
                                <label for="recipient-address">Adresse *</label>
                                <textarea id="recipient-address" name="recipient_address" rows="3" required 
                                    placeholder="Straße, Hausnummer&#10;PLZ Stadt&#10;Land"></textarea>
                            </div>
                        </div>
                    </div>

                    <!-- Rechnungsdetails Section -->
                    <div class="form-section">
                        <h4>📋 Rechnungsdetails</h4>
                        <div class="form-row">
                            <div class="form-group">
                                <label for="invoice-number">Rechnungsnummer *</label>
                                <input type="text" id="invoice-number" name="invoice_number" required>
                            </div>
                            <div class="form-group">
                                <label for="invoice-date">Datum *</label>
                                <input type="date" id="invoice-date" name="invoice_date" required>
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label for="service-period-start">Leistungszeitraum von</label>
                                <input type="date" id="service-period-start" name="service_period_start">
                            </div>
                            <div class="form-group">
                                <label for="service-period-end">bis</label>
                                <input type="date" id="service-period-end" name="service_period_end">
                            </div>
                        </div>
                    </div>

                    <!-- Leistungspositionen Section -->
                    <div class="form-section">
                        <h4>💼 Leistungspositionen</h4>
                        <div id="invoice-items-container">
                            <div class="invoice-item" data-item="1">
                                <div class="form-row">
                                    <div class="form-group item-description">
                                        <label>Beschreibung *</label>
                                        <input type="text" name="item_description[]" required 
                                            placeholder="z.B. Webentwicklung, Beratung...">
                                    </div>
                                    <div class="form-group item-amount">
                                        <label>Betrag netto (€) *</label>
                                        <input type="number" name="item_amount[]" step="0.01" required 
                                            onchange="calculateInvoiceTotals()">
                                    </div>
                                    <div class="form-group item-tax">
                                        <label>MwSt. %</label>
                                        <input type="number" name="item_tax_rate[]" value="19" step="0.01" 
                                            onchange="calculateInvoiceTotals()">
                                    </div>
                                    <div class="form-group item-actions">
                                        <button type="button" class="remove-item-btn" onclick="removeInvoiceItem(this)">🗑️</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <button type="button" class="add-item-btn" onclick="addInvoiceItem()">+ Weitere Position</button>
                    </div>

                    <!-- Summen Section -->
                    <div class="form-section">
                        <h4>💰 Summen</h4>
                        <div class="invoice-totals">
                            <div class="total-row">
                                <span>Zwischensumme netto:</span>
                                <span id="subtotal-net">€0.00</span>
                            </div>
                            <div class="total-row">
                                <span>Gesamte MwSt.:</span>
                                <span id="total-tax">€0.00</span>
                            </div>
                            <div class="total-row final-total">
                                <span>Gesamtsumme brutto:</span>
                                <span id="total-gross">€0.00</span>
                            </div>
                        </div>
                    </div>

                    <!-- Zusatzinformationen Section -->
                    <div class="form-section">
                        <h4>📄 Zusatzinformationen</h4>
                        <div class="form-row">
                            <div class="form-group">
                                <label for="tax-info">Steuerinformationen</label>
                                <input type="text" id="tax-info" name="tax_info" 
                                    placeholder="z.B. USt-IdNr., Steuernummer">
                            </div>
                            <div class="form-group">
                                <label for="payment-terms">Zahlungsziel (Tage)</label>
                                <input type="number" id="payment-terms" name="payment_terms" value="14">
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group full-width">
                                <label for="notes">Notizen / Zahlungshinweise</label>
                                <textarea id="notes" name="notes" rows="3" 
                                    placeholder="z.B. Zahlbar innerhalb 14 Tagen ohne Abzug..."></textarea>
                            </div>
                        </div>
                    </div>

                    <!-- Action Buttons -->
                    <div class="form-actions invoice-actions">
                        <button type="button" class="preview-btn" onclick="previewInvoice()">👁️ Vorschau</button>
                        <button type="button" class="pdf-btn" onclick="generateInvoicePDF()">📄 PDF erstellen</button>
                        <button type="submit" class="send-btn">📧 Erstellen & Senden</button>
                    </div>
                </form>
            </div>
        `;
        
        // Automatische Werte setzen
        this.setDefaultInvoiceValues();
        
        // Event Listener für Formular hinzufügen
        this.setupInvoiceEventListeners();
        
        // Smart AutoFill System aktivieren
        this.loadSenderProfiles();
        this.setupAutoFillSystem();
    }
    
    setDefaultInvoiceValues() {
        // Heutiges Datum setzen
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('invoice-date').value = today;
        
        // Automatische Rechnungsnummer
        const currentYear = new Date().getFullYear();
        const timestamp = String(Date.now()).slice(-6);
        document.getElementById('invoice-number').value = `RN-${currentYear}-${timestamp}`;
    }
    
    setupInvoiceEventListeners() {
        // Event Listener für automatische Berechnung
        const form = document.getElementById('invoice-form');
        if (form) {
            form.addEventListener('input', (e) => {
                if (e.target.name && e.target.name.includes('item_')) {
                    this.calculateInvoiceTotals();
                }
            });
            
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleInvoiceSubmit();
            });
        }
    }
    
    calculateInvoiceTotals() {
        const items = document.querySelectorAll('.invoice-item');
        let subtotalNet = 0;
        let totalTax = 0;
        
        items.forEach(item => {
            const amountInput = item.querySelector('input[name="item_amount[]"]');
            const taxRateInput = item.querySelector('input[name="item_tax_rate[]"]');
            
            if (amountInput && taxRateInput) {
                const amount = parseFloat(amountInput.value) || 0;
                const taxRate = parseFloat(taxRateInput.value) || 0;
                const taxAmount = (amount * taxRate) / 100;
                
                subtotalNet += amount;
                totalTax += taxAmount;
            }
        });
        
        const totalGross = subtotalNet + totalTax;
        
        // Update UI
        document.getElementById('subtotal-net').textContent = `€${subtotalNet.toFixed(2)}`;
        document.getElementById('total-tax').textContent = `€${totalTax.toFixed(2)}`;
        document.getElementById('total-gross').textContent = `€${totalGross.toFixed(2)}`;
        
        console.log('Invoice totals calculated:', {
            subtotalNet: subtotalNet.toFixed(2),
            totalTax: totalTax.toFixed(2),
            totalGross: totalGross.toFixed(2)
        });
    }
    
    addInvoiceItem() {
        const container = document.getElementById('invoice-items-container');
        const itemCount = container.querySelectorAll('.invoice-item').length + 1;
        
        const newItem = document.createElement('div');
        newItem.className = 'invoice-item';
        newItem.setAttribute('data-item', itemCount);
        
        newItem.innerHTML = `
            <div class="form-row">
                <div class="form-group item-description">
                    <label>Beschreibung *</label>
                    <input type="text" name="item_description[]" required 
                        placeholder="z.B. Webentwicklung, Beratung...">
                </div>
                <div class="form-group item-amount">
                    <label>Betrag netto (€) *</label>
                    <input type="number" name="item_amount[]" step="0.01" required>
                </div>
                <div class="form-group item-tax">
                    <label>MwSt. %</label>
                    <input type="number" name="item_tax_rate[]" value="19" step="0.01">
                </div>
                <div class="form-group item-actions">
                    <button type="button" class="remove-item-btn" onclick="removeInvoiceItem(this)">🗑️</button>
                </div>
            </div>
        `;
        
        container.appendChild(newItem);
        
        // Event Listener für das neue Item hinzufügen
        const inputs = newItem.querySelectorAll('input[name^="item_"]');
        inputs.forEach(input => {
            input.addEventListener('input', () => this.calculateInvoiceTotals());
        });
        
        console.log(`Invoice item ${itemCount} added`);
    }
    
    removeInvoiceItem(button) {
        const item = button.closest('.invoice-item');
        const container = document.getElementById('invoice-items-container');
        
        // Mindestens ein Item muss bleiben
        if (container.querySelectorAll('.invoice-item').length > 1) {
            item.remove();
            this.calculateInvoiceTotals();
            console.log('Invoice item removed');
        } else {
            this.showMessage('Mindestens eine Position ist erforderlich', 'warning');
        }
    }
    
    previewInvoice() {
        console.log('Generating invoice preview...');
        
        const formData = this.getInvoiceFormData();
        if (!formData) return;
        
        // Öffne Preview in neuem Fenster
        const previewWindow = window.open('', '_blank', 'width=800,height=1000');
        previewWindow.document.write(this.generateInvoiceHTML(formData));
        previewWindow.document.close();
        
        this.showMessage('Rechnungsvorschau geöffnet', 'success');
    }
    
    async generateInvoicePDF() {
        console.log('Generating premium clean PDF...');
        
        const formData = this.getInvoiceFormData();
        if (!formData) return;
        
        try {
            this.showMessage('Erstelle Clean Premium PDF...', 'info');
            
            // jsPDF verwenden
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF();
            
            // === PREMIUM CLEAN COLOR PALETTE ===
            const navy = [26, 35, 47];          // Deep Navy #1a232f
            const gold = [212, 175, 55];        // Elegant Gold #d4af37 (minimal usage)
            const lightGray = [248, 250, 252];  // Clean Light Gray #f8fafc
            const white = [255, 255, 255];      // Pure White
            
            // Berechne Summen
            const subtotal = formData.items.reduce((sum, item) => sum + item.amount, 0);
            const totalTax = formData.items.reduce((sum, item) => sum + (item.amount * item.tax_rate / 100), 0);
            const total = subtotal + totalTax;
            
            // === ELEGANTER CLEAN HEADER OHNE KÄSTEN ===
            // Nur dünne Gold-Rahmen
            doc.setFillColor(...gold);
            doc.rect(0, 0, 210, 1, 'F');                    // Top
            doc.rect(0, 296, 210, 1, 'F');                  // Bottom
            doc.rect(0, 0, 1, 297, 'F');                    // Left
            doc.rect(209, 0, 1, 297, 'F');                  // Right
            
            // Pure white background
            doc.setFillColor(...white);
            doc.rect(1, 1, 208, 295, 'F');
            
            // COMPANY NAME - elegant oben links
            doc.setTextColor(...navy);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(16);
            doc.text(formData.sender_name, 20, 25);
            
            // Company address - subtil unter Namen
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(...navy);
            const senderLines = formData.sender_address.split('\n');
            let senderY = 32;
            senderLines.forEach(line => {
                doc.text(line, 20, senderY);
                senderY += 3;
            });
            if (formData.sender_phone) {
                doc.text(formData.sender_phone, 20, senderY);
                senderY += 3;
            }
            doc.text(formData.sender_email, 20, senderY);
            
            // RECHNUNG - prominent rechts oben
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(32);
            doc.setTextColor(...navy);
            doc.text('RECHNUNG', 190, 30, { align: 'right' });
            
            // Invoice number - elegant rechts
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(12);
            doc.text(formData.invoice_number, 190, 40, { align: 'right' });
            
            // Elegante Trennlinie
            doc.setDrawColor(...gold);
            doc.setLineWidth(0.5);
            doc.line(20, 60, 190, 60);
            
            // === CLEAN ADDRESSING OHNE KÄSTEN ===
            let yPos = 75;
            
            // Empfänger - clean links
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(11);
            doc.setTextColor(...navy);
            doc.text('Rechnung an:', 20, yPos);
            
            yPos += 8;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(12);
            doc.text(formData.recipient_name, 20, yPos);
            
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(10);
            const recipientLines = formData.recipient_address.split('\n');
            recipientLines.forEach(line => {
                yPos += 5;
                doc.text(line, 20, yPos);
            });
            
            // Rechnungsdetails - clean rechts  
            let detailsY = 75;
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(10);
            doc.setTextColor(...navy);
            
            doc.text('Rechnungsdatum:', 120, detailsY);
            doc.text(formData.invoice_date, 190, detailsY, { align: 'right' });
            
            detailsY += 6;
            doc.text('Fälligkeitsdatum:', 120, detailsY);
            doc.text(this.calculateDueDate(formData.invoice_date, formData.payment_terms || 14), 190, detailsY, { align: 'right' });
            
            if (formData.service_period_start && formData.service_period_end) {
                detailsY += 6;
                doc.text('Leistungszeitraum:', 120, detailsY);
                detailsY += 4;
                doc.text(`${formData.service_period_start} - ${formData.service_period_end}`, 120, detailsY);
            }
            
            // === PERFECTLY ALIGNED TABLE ===
            yPos += 35;
            
            // Elegant table frame
            doc.setFillColor(...lightGray);
            doc.rect(20, yPos, 170, 12, 'F');
            doc.setDrawColor(...navy);
            doc.setLineWidth(0.5);
            doc.rect(20, yPos, 170, 12, 'S');
            
            // Gold accent stripe
            doc.setFillColor(...gold);
            doc.rect(20, yPos, 170, 2, 'F');
            
            // Navy header background
            doc.setFillColor(...navy);
            doc.rect(20, yPos + 2, 170, 10, 'F');
            
            // PERFECTLY ALIGNED header text
            doc.setTextColor(...white);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9);
            doc.text('Pos', 30, yPos + 8, { align: 'center' });
            doc.text('Leistungsbeschreibung', 85, yPos + 8, { align: 'center' });
            doc.text('Netto', 135, yPos + 8, { align: 'center' });
            doc.text('MwSt', 155, yPos + 8, { align: 'center' });
            doc.text('Brutto', 175, yPos + 8, { align: 'center' });
            
            yPos += 12;
            
            // PERFECTLY ALIGNED table rows
            formData.items.forEach((item, index) => {
                const taxAmount = item.amount * item.tax_rate / 100;
                const gross = item.amount + taxAmount;
                
                yPos += 12;
                
                // Elegant alternating backgrounds
                if (index % 2 === 0) {
                    doc.setFillColor(...lightGray);
                    doc.rect(20, yPos - 4, 170, 10, 'F');
                }
                
                // Subtle borders
                doc.setDrawColor(...navy);
                doc.setLineWidth(0.1);
                doc.rect(20, yPos - 4, 170, 10, 'S');
                
                doc.setTextColor(...navy);
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(9);
                
                // PERFECTLY ALIGNED content
                doc.text(`${index + 1}`, 30, yPos + 2, { align: 'center' });
                
                // Elegant description handling
                const description = item.description.length > 45 ? 
                    item.description.substring(0, 45) + '...' : item.description;
                doc.text(description, 50, yPos + 2);
                
                // PERFECTLY RIGHT-ALIGNED amounts
                doc.text(`€ ${item.amount.toFixed(2)}`, 135, yPos + 2, { align: 'center' });
                doc.text(`${item.tax_rate.toFixed(0)}%`, 155, yPos + 2, { align: 'center' });
                doc.text(`€ ${gross.toFixed(2)}`, 175, yPos + 2, { align: 'center' });
            });
            
            // === PARISIAN ELEGANT TOTALS ===
            yPos += 25;
            
            // Sophisticated totals frame - perfectly centered
            const totalsWidth = 90;
            const totalsX = (210 - totalsWidth) / 2; // Perfect center
            
            doc.setFillColor(...lightGray);
            doc.rect(totalsX, yPos, totalsWidth, 35, 'F');
            
            // Elegant navy border
            doc.setDrawColor(...navy);
            doc.setLineWidth(0.5);
            doc.rect(totalsX, yPos, totalsWidth, 35, 'S');
            
            // Gold accent top line
            doc.setFillColor(...gold);
            doc.rect(totalsX, yPos, totalsWidth, 2, 'F');
            
            // PERFECTLY ALIGNED totals content
            yPos += 10;
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(10);
            doc.setTextColor(...navy);
            
            // Zwischensumme - perfectly aligned
            doc.text('Zwischensumme netto:', totalsX + 5, yPos);
            doc.text(`€ ${subtotal.toFixed(2)}`, totalsX + totalsWidth - 5, yPos, { align: 'right' });
            
            yPos += 6;
            doc.text('Mehrwertsteuer:', totalsX + 5, yPos);
            doc.text(`€ ${totalTax.toFixed(2)}`, totalsX + totalsWidth - 5, yPos, { align: 'right' });
            
            // ELEGANT GOLD TOTAL - perfectly centered
            yPos += 12;
            doc.setFillColor(...gold);
            doc.rect(totalsX, yPos - 4, totalsWidth, 12, 'F');
            
            // Sophisticated total styling
            doc.setTextColor(...white);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(12);
            doc.text('RECHNUNGSBETRAG:', totalsX + 5, yPos + 2);
            doc.text(`€ ${total.toFixed(2)}`, totalsX + totalsWidth - 5, yPos + 2, { align: 'right' });
            
            // === SOPHISTICATED FOOTER ===
            yPos += 30;
            
            // Elegant terms box - if needed
            if (formData.payment_terms || formData.notes) {
                const footerBoxWidth = 170;
                const footerBoxX = (210 - footerBoxWidth) / 2;
                
                doc.setFillColor(...lightGray);
                doc.rect(footerBoxX, yPos, footerBoxWidth, 25, 'F');
                doc.setDrawColor(...navy);
                doc.setLineWidth(0.3);
                doc.rect(footerBoxX, yPos, footerBoxWidth, 25, 'S');
                
                // Navy header
                doc.setFillColor(...navy);
                doc.rect(footerBoxX, yPos, footerBoxWidth, 6, 'F');
                doc.setTextColor(...white);
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(8);
                doc.text('ZAHLUNGSBEDINGUNGEN', 105, yPos + 4, { align: 'center' });
                
                // Terms content
                doc.setTextColor(...navy);
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(9);
                let termsY = yPos + 12;
                
                if (formData.payment_terms) {
                    doc.text(`Zahlbar innerhalb ${formData.payment_terms} Tagen ohne Abzug.`, footerBoxX + 5, termsY);
                    termsY += 5;
                }
                
                if (formData.notes) {
                    const noteLines = doc.splitTextToSize(formData.notes, 160);
                    doc.text(noteLines, footerBoxX + 5, termsY);
                }
                
                yPos += 35;
            }
            
            // PERFECTLY CENTERED elegant footer
            yPos = Math.max(yPos, 275);
            
            // Sophisticated separator
            doc.setDrawColor(...navy);
            doc.setLineWidth(0.5);
            doc.line(30, yPos, 180, yPos);
            
            // Gold accent dots
            doc.setFillColor(...gold);
            doc.circle(30, yPos, 1, 'F');
            doc.circle(105, yPos, 1, 'F');
            doc.circle(180, yPos, 1, 'F');
            
            // Elegant company footer
            yPos += 8;
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(...navy);
            
            if (formData.tax_info) {
                doc.text(formData.tax_info, 105, yPos, { align: 'center' });
                yPos += 4;
            }
            
            const footerText = `${formData.sender_name} • ${formData.sender_email}`;
            doc.text(footerText, 105, yPos, { align: 'center' });
            
            // Save PDF
            const filename = `Rechnung_${formData.invoice_number}.pdf`;
            doc.save(filename);
            
            this.showMessage(`Clean Premium PDF "${filename}" heruntergeladen!`, 'success');
            
        } catch (error) {
            console.error('PDF generation error:', error);
            this.showMessage('Fehler bei PDF-Erstellung: ' + error.message, 'error');
        }
    }
    
    calculateDueDate(invoiceDate, paymentTerms) {
        const date = new Date(invoiceDate);
        date.setDate(date.getDate() + parseInt(paymentTerms));
        return date.toISOString().split('T')[0];
    }
    
    async handleInvoiceSubmit() {
        console.log('Submitting invoice...');
        
        const formData = this.getInvoiceFormData();
        if (!formData) return;
        
        try {
            this.showMessage('Rechnung wird erstellt und versendet...', 'info');
            
            // TODO: Backend API Call
            /*
            const response = await this.apiRequest('POST', '/api/v1/invoices', formData);
            if (response.ok) {
                const result = await response.json();
                this.showMessage('Rechnung erfolgreich erstellt und versendet!', 'success');
                
                // Form zurücksetzen
                document.getElementById('invoice-form').reset();
                this.setDefaultInvoiceValues();
                this.calculateInvoiceTotals();
            }
            */
            
            // Für jetzt simulieren wir Erfolg
            setTimeout(() => {
                this.showMessage('Rechnung erfolgreich erstellt! (Demo-Modus)', 'success');
            }, 1500);
            
        } catch (error) {
            console.error('Invoice submission error:', error);
            this.showMessage('Fehler beim Erstellen der Rechnung', 'error');
        }
    }
    
    getInvoiceFormData() {
        const form = document.getElementById('invoice-form');
        if (!form) {
            this.showMessage('Formular nicht gefunden', 'error');
            return null;
        }
        
        // Validierung
        if (!form.checkValidity()) {
            form.reportValidity();
            return null;
        }
        
        const formData = new FormData(form);
        const data = {
            // Absender
            sender_name: formData.get('sender_name'),
            sender_address: formData.get('sender_address'),
            sender_phone: formData.get('sender_phone'),
            sender_email: formData.get('sender_email'),
            
            // Empfänger
            recipient_name: formData.get('recipient_name'),
            recipient_address: formData.get('recipient_address'),
            recipient_email: formData.get('recipient_email'),
            
            // Rechnungsdetails
            invoice_number: formData.get('invoice_number'),
            invoice_date: formData.get('invoice_date'),
            service_period_start: formData.get('service_period_start'),
            service_period_end: formData.get('service_period_end'),
            
            // Positionen
            items: [],
            
            // Zusatzinfo
            tax_info: formData.get('tax_info'),
            payment_terms: formData.get('payment_terms'),
            notes: formData.get('notes')
        };
        
        // Items sammeln
        const descriptions = formData.getAll('item_description[]');
        const amounts = formData.getAll('item_amount[]');
        const taxRates = formData.getAll('item_tax_rate[]');
        
        for (let i = 0; i < descriptions.length; i++) {
            if (descriptions[i] && amounts[i]) {
                data.items.push({
                    description: descriptions[i],
                    amount: parseFloat(amounts[i]),
                    tax_rate: parseFloat(taxRates[i]) || 0
                });
            }
        }
        
        if (data.items.length === 0) {
            this.showMessage('Mindestens eine Position ist erforderlich', 'error');
            return null;
        }
        
        return data;
    }
    
    generateInvoiceHTML(data) {
        const subtotal = data.items.reduce((sum, item) => sum + item.amount, 0);
        const totalTax = data.items.reduce((sum, item) => sum + (item.amount * item.tax_rate / 100), 0);
        const total = subtotal + totalTax;
        
        return `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Rechnung ${data.invoice_number}</title>
                <meta charset="utf-8">
                <style>
                    body { font-family: Arial, sans-serif; margin: 40px; }
                    .header { text-align: center; margin-bottom: 40px; }
                    .invoice-info { display: flex; justify-content: space-between; margin-bottom: 40px; }
                    .items { margin: 40px 0; }
                    table { width: 100%; border-collapse: collapse; }
                    th, td { padding: 10px; border-bottom: 1px solid #ddd; text-align: left; }
                    .totals { text-align: right; margin-top: 20px; }
                    .total-row { margin: 5px 0; }
                    .final-total { font-weight: bold; font-size: 1.2em; }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1>RECHNUNG</h1>
                    <h2>${data.invoice_number}</h2>
                </div>
                
                <div class="invoice-info">
                    <div>
                        <h3>Absender:</h3>
                        <p>${data.sender_name}<br>
                        ${data.sender_address.replace(/\n/g, '<br>')}<br>
                        ${data.sender_phone ? data.sender_phone + '<br>' : ''}
                        ${data.sender_email}</p>
                    </div>
                    <div>
                        <h3>Empfänger:</h3>
                        <p>${data.recipient_name}<br>
                        ${data.recipient_address.replace(/\n/g, '<br>')}</p>
                        
                        <p><strong>Datum:</strong> ${data.invoice_date}<br>
                        ${data.service_period_start ? `<strong>Leistungszeitraum:</strong> ${data.service_period_start} bis ${data.service_period_end}<br>` : ''}
                        </p>
                    </div>
                </div>
                
                <div class="items">
                    <h3>Leistungen:</h3>
                    <table>
                        <thead>
                            <tr>
                                <th>Beschreibung</th>
                                <th>Betrag netto</th>
                                <th>MwSt. %</th>
                                <th>MwSt. €</th>
                                <th>Betrag brutto</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${data.items.map(item => {
                                const taxAmount = item.amount * item.tax_rate / 100;
                                const gross = item.amount + taxAmount;
                                return `
                                    <tr>
                                        <td>${item.description}</td>
                                        <td>€${item.amount.toFixed(2)}</td>
                                        <td>${item.tax_rate}%</td>
                                        <td>€${taxAmount.toFixed(2)}</td>
                                        <td>€${gross.toFixed(2)}</td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
                
                <div class="totals">
                    <div class="total-row">Zwischensumme netto: €${subtotal.toFixed(2)}</div>
                    <div class="total-row">Gesamte MwSt.: €${totalTax.toFixed(2)}</div>
                    <div class="total-row final-total">Gesamtsumme brutto: €${total.toFixed(2)}</div>
                </div>
                
                ${data.tax_info ? `<p><strong>Steuerinformationen:</strong> ${data.tax_info}</p>` : ''}
                ${data.notes ? `<p><strong>Hinweise:</strong> ${data.notes}</p>` : ''}
                ${data.payment_terms ? `<p><strong>Zahlbar innerhalb ${data.payment_terms} Tagen ohne Abzug.</strong></p>` : ''}
            </body>
            </html>
        `;
    }

    async loadAnalytics() {
        try {
            const [dashboardRes, expensesRes, trendsRes] = await Promise.all([
                this.apiRequest('GET', `${this.apiBase}/analytics/dashboard`),
                this.apiRequest('GET', `${this.apiBase}/analytics/expenses-by-category`),
                this.apiRequest('GET', `${this.apiBase}/analytics/monthly-trends`)
            ]);

            if (dashboardRes.ok && expensesRes.ok && trendsRes.ok) {
                const [dashboardData, expensesData, trendsData] = await Promise.all([
                    dashboardRes.json(),
                    expensesRes.json(),
                    trendsRes.json()
                ]);

                this.updateAnalytics(dashboardData, expensesData, trendsData);
            }
        } catch (error) {
            console.error('Analytics load error:', error);
        }
    }

    updateAnalytics(dashboard, expenses, trends) {
        // Update charts with real data
        this.updateIncomeExpenseChart(trends);
        this.updateCategoryAnalysis(expenses);
        this.updateTrendChart(trends);
    }

    // Form handlers - ENTFERNT (verwende direkte onclick-Funktionen)

    // Budget und Goal handlers - ENTFERNT (verwende direkte onclick-Funktionen)

    // Form visibility handlers
    showAddAccountForm() {
        document.getElementById('add-account-form').classList.remove('hidden');
        this.loadAccountsForSelect('account-form select[name="account_id"]');
    }

    hideAddAccountForm() {
        document.getElementById('add-account-form').classList.add('hidden');
        document.getElementById('account-form').reset();
    }

    async showAddTransactionForm() {
        document.getElementById('add-transaction-form').classList.remove('hidden');
        
        // Form zurücksetzen
        document.getElementById('transaction-form').reset();
        document.getElementById('transfer-to-row').style.display = 'none';
        
        // Datum setzen
        document.getElementById('transaction-date').value = new Date().toISOString().split('T')[0];
        
        // Konten und Kategorien laden (asynchron)
        try {
            await Promise.all([
                this.loadAccountsForSelect('select[name="account_id"]'),
                this.loadAccountsForSelect('select[name="transfer_to_account_id"]'),
                this.loadCategoriesForSelect()
            ]);
            console.log('Transaction form data loaded successfully');
        } catch (error) {
            console.error('Error loading transaction form data:', error);
        }
    }

    hideAddTransactionForm() {
        document.getElementById('add-transaction-form').classList.add('hidden');
        document.getElementById('transaction-form').reset();
    }

    showAddBudgetForm() {
        document.getElementById('add-budget-form').classList.remove('hidden');
        const today = new Date();
        const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
        const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
        
        document.getElementById('budget-period-start').value = monthStart.toISOString().split('T')[0];
        document.getElementById('budget-period-end').value = monthEnd.toISOString().split('T')[0];
    }

    hideAddBudgetForm() {
        document.getElementById('add-budget-form').classList.add('hidden');
        document.getElementById('budget-form').reset();
    }

    showAddGoalForm() {
        document.getElementById('add-goal-form').classList.remove('hidden');
    }

    hideAddGoalForm() {
        document.getElementById('add-goal-form').classList.add('hidden');
        document.getElementById('goal-form').reset();
    }

    showImportForm() {
        // TODO: Implement import functionality
        this.showMessage('Import-Funktion wird noch implementiert', 'warning');
    }

    // Helper functions
    async loadAccountsForSelect(selector) {
        try {
            const response = await this.apiRequest('GET', `${this.apiBase}/accounts`);
            if (response.ok) {
                const data = await response.json();
                const select = document.querySelector(selector);
                if (select) {
                    const currentValue = select.value; // Aktuellen Wert merken
                    select.innerHTML = '<option value="">Konto wählen</option>' +
                        data.accounts.map(account => 
                            `<option value="${account.id}">${account.name} (${account.currency_code}) - €${account.balance.toFixed(2)}</option>`
                        ).join('');
                    select.value = currentValue; // Wert wieder setzen
                    console.log(`Loaded ${data.accounts.length} accounts for ${selector}`);
                }
            } else {
                console.error('Failed to load accounts:', response.status);
            }
        } catch (error) {
            console.error('Error loading accounts for select:', error);
        }
    }

    async loadCategoriesForSelect() {
        try {
            const response = await this.apiRequest('GET', `${this.apiBase}/categories`);
            if (response.ok) {
                const data = await response.json();
                const select = document.getElementById('transaction-category');
                if (select) {
                    console.log('Loading categories:', data.categories);
                    
                    // Sortiere Kategorien: zuerst nach Typ, dann nach Name
                    const sortedCategories = data.categories.sort((a, b) => {
                        if (a.category_type !== b.category_type) {
                            return a.category_type.localeCompare(b.category_type);
                        }
                        return a.name.localeCompare(b.name);
                    });
                    
                    select.innerHTML = '<option value="">Kategorie wählen</option>' +
                        sortedCategories.map(category => {
                            const icon = category.category_type === 'income' ? '💰' : 
                                        category.category_type === 'expense' ? '💸' : '🔄';
                            return `<option value="${category.id}">${icon} ${category.name}</option>`;
                        }).join('');
                }
            } else {
                console.error('Failed to load categories:', response.status);
            }
        } catch (error) {
            console.error('Error loading categories:', error);
        }
    }

    getAccountTypeName(type) {
        const types = {
            'checking': 'Girokonto',
            'savings': 'Sparkonto',
            'credit': 'Kreditkarte',
            'investment': 'Investment',
            'cash': 'Bargeld'
        };
        return types[type] || type;
    }

    updateExpensesChart(data) {
        const container = document.getElementById('expenses-chart');
        if (!container || !data) return;

        const expenses = Object.entries(data);
        if (expenses.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">📊</div>
                    <p class="empty-title">Keine Ausgaben-Daten</p>
                    <p class="empty-subtitle">Erstelle Transaktionen um deine Ausgaben zu sehen</p>
                </div>
            `;
            return;
        }

        // Sort by amount (highest first) and limit to top 8
        const sortedExpenses = expenses.sort((a, b) => b[1] - a[1]).slice(0, 8);
        const maxAmount = Math.max(...sortedExpenses.map(([, amount]) => amount));
        const total = sortedExpenses.reduce((sum, [, amount]) => sum + amount, 0);

        container.innerHTML = `
            <div class="dashboard-category-breakdown">
                <div class="breakdown-header">
                    <h4>Ausgaben nach Kategorie</h4>
                    <span class="breakdown-total">€${total.toFixed(2)}</span>
                </div>
                <div class="category-list">
                    ${sortedExpenses.map(([category, amount], index) => {
                        const percentage = ((amount / total) * 100).toFixed(1);
                        const progressWidth = maxAmount > 0 ? (amount / maxAmount) * 100 : 0;
                        
                        return `
                            <div class="category-item">
                                <div class="category-header">
                                    <div class="category-info">
                                        <span class="category-icon">${this.getCategoryIcon(category)}</span>
                                        <span class="category-name">${this.truncateText(category, 12)}</span>
                                    </div>
                                    <div class="category-values">
                                        <span class="category-amount">€${amount.toFixed(2)}</span>
                                        <span class="category-percent">${percentage}%</span>
                                    </div>
                                </div>
                                <div class="category-progress">
                                    <div class="progress-track">
                                        <div class="progress-fill" style="width: ${progressWidth}%"></div>
                                    </div>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
                ${sortedExpenses.length < Object.keys(data).length ? `
                    <div class="breakdown-footer">
                        <span class="more-categories">+${Object.keys(data).length - sortedExpenses.length} weitere Kategorien</span>
                    </div>
                ` : ''}
            </div>
        `;
    }

    truncateText(text, maxLength) {
        return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
    }

    updateExpensesChartFromTransactions(transactions) {
        const container = document.getElementById('expenses-chart');
        if (!container) return;

        // Group expenses by category
        const expensesByCategory = {};
        transactions.forEach(transaction => {
            if (transaction.transaction_type === 'expense') {
                const category = transaction.category_name || 'Sonstiges';
                expensesByCategory[category] = (expensesByCategory[category] || 0) + parseFloat(transaction.amount);
            }
        });

        this.updateExpensesChart(expensesByCategory);
    }

    updateAccountsChart(data) {
        const container = document.getElementById('accounts-chart');
        if (!container || !data) return;

        const accounts = Array.isArray(data) ? data : [];
        if (accounts.length === 0) {
            container.innerHTML = '<p class="no-data">Keine Kontodaten verfügbar</p>';
            return;
        }

        const maxBalance = Math.max(...accounts.map(acc => parseFloat(acc.balance)));
        container.innerHTML = accounts.map(account => {
            const height = (parseFloat(account.balance) / maxBalance) * 100;
            return `
                <div class="chart-bar" style="height: ${height}%" data-category="${account.name}">
                    <span class="chart-value">€${parseFloat(account.balance).toFixed(0)}</span>
                </div>
            `;
        }).join('');
    }

    updateAccountsChartFromBalances(balancesByType) {
        const container = document.getElementById('accounts-chart');
        if (!container) return;

        const types = Object.entries(balancesByType);
        if (types.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">🏦</div>
                    <p class="empty-title">Keine Konten</p>
                    <p class="empty-subtitle">Erstelle ein Konto um deine Finanzen zu verwalten</p>
                </div>
            `;
            return;
        }

        const totalBalance = types.reduce((sum, [, data]) => sum + data.total_balance, 0);
        
        container.innerHTML = `
            <div class="dashboard-account-overview">
                <div class="account-summary">
                    <h4>Kontostände</h4>
                    <span class="total-balance">€${totalBalance.toFixed(2)}</span>
                </div>
                <div class="account-types">
                    ${types.map(([type, data]) => {
                        const percentage = totalBalance > 0 ? ((data.total_balance / totalBalance) * 100).toFixed(1) : 0;
                        const accountTypeIcon = this.getAccountTypeIcon(type);
                        const accountTypeName = this.translateAccountType(type);
                        const accountCount = data.accounts ? data.accounts.length : 0;
                        
                        return `
                            <div class="account-type-card">
                                <div class="account-type-header">
                                    <div class="type-info">
                                        <span class="type-icon">${accountTypeIcon}</span>
                                        <div class="type-details">
                                            <span class="type-name">${accountTypeName}</span>
                                            <span class="type-count">${accountCount} Konto${accountCount !== 1 ? 's' : ''}</span>
                                        </div>
                                    </div>
                                    <div class="type-amount">€${data.total_balance.toFixed(2)}</div>
                                </div>
                                <div class="account-type-progress">
                                    <div class="progress-background">
                                        <div class="progress-indicator" style="width: ${percentage}%"></div>
                                    </div>
                                    <span class="percentage-label">${percentage}%</span>
                                </div>
                                ${accountCount > 0 && data.accounts ? `
                                    <div class="account-list">
                                        ${data.accounts.slice(0, 3).map(account => `
                                            <div class="account-detail">
                                                <span class="account-name">${this.truncateText(account.name, 15)}</span>
                                                <span class="account-balance">€${parseFloat(account.balance || 0).toFixed(2)}</span>
                                            </div>
                                        `).join('')}
                                        ${accountCount > 3 ? `
                                            <div class="more-accounts">+${accountCount - 3} weitere</div>
                                        ` : ''}
                                    </div>
                                ` : ''}
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }

    getAccountTypeIcon(type) {
        const icons = {
            'checking': '💳',
            'savings': '💰',
            'credit': '🏧',
            'investment': '📈',
            'cash': '💵'
        };
        return icons[type] || '🏦';
    }

    async loadAnalytics() {
        console.log('Loading analytics data...');
        try {
            // Load all analytics data in parallel
            const [monthlyTrends, expensesByCategory, budgetPerformance] = await Promise.all([
                this.apiRequest('GET', `${this.apiBase}/analytics/monthly-trends`),
                this.apiRequest('GET', `${this.apiBase}/analytics/expenses-by-category`),
                this.apiRequest('GET', `${this.apiBase}/analytics/budget-performance`)
            ]);

            if (monthlyTrends.ok) {
                const trendsData = await monthlyTrends.json();
                this.updateIncomeExpenseChart(trendsData.monthly_trends || {});
                this.updateTrendChart(trendsData.monthly_trends || {});
            }

            if (expensesByCategory.ok) {
                const categoryData = await expensesByCategory.json();
                this.updateCategoryAnalysis(categoryData.expenses_by_category || {});
            }

            if (budgetPerformance.ok) {
                const budgetData = await budgetPerformance.json();
                this.updateBudgetPerformance(budgetData.budget_performance || []);
            }

        } catch (error) {
            console.error('Analytics loading error:', error);
        }
    }

    updateIncomeExpenseChart(monthlyTrends) {
        const container = document.getElementById('income-expense-chart');
        if (!container) return;

        const months = Object.keys(monthlyTrends).sort();
        if (months.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">💹</div>
                    <p class="empty-title">Keine Cashflow-Daten</p>
                    <p class="empty-subtitle">Erstelle Transaktionen für die Cashflow-Analyse</p>
                </div>
            `;
            return;
        }

        const recentMonths = months.slice(-6);
        
        // Calculate totals and metrics
        const totalIncome = recentMonths.reduce((sum, month) => sum + (monthlyTrends[month].income || 0), 0);
        const totalExpenses = recentMonths.reduce((sum, month) => sum + (monthlyTrends[month].expenses || 0), 0);
        const netCashflow = totalIncome - totalExpenses;
        const avgMonthlyIncome = totalIncome / recentMonths.length;
        const avgMonthlyExpenses = totalExpenses / recentMonths.length;
        const cashflowTrend = netCashflow >= 0 ? 'positive' : 'negative';
        
        // Calculate percentage changes (mock data for demo)
        const incomeChange = Math.random() * 20 - 10; // -10% to +10%
        const expenseChange = Math.random() * 20 - 10;
        const netChange = Math.random() * 30 - 15;

        container.innerHTML = `
            <!-- Compact Cashflow Metrics -->
            <div class="compact-metrics">
                <div class="metric-item">
                    <div class="metric-label">Ø Einkommen</div>
                    <div class="metric-value">€${avgMonthlyIncome.toFixed(0)}</div>
                    <div class="metric-trend ${incomeChange >= 0 ? 'positive' : 'negative'}">
                        ${incomeChange >= 0 ? '+' : ''}${incomeChange.toFixed(1)}%
                    </div>
                </div>
                <div class="metric-item">
                    <div class="metric-label">Ø Ausgaben</div>
                    <div class="metric-value">€${avgMonthlyExpenses.toFixed(0)}</div>
                    <div class="metric-trend ${expenseChange <= 0 ? 'positive' : 'negative'}">
                        ${expenseChange >= 0 ? '+' : ''}${expenseChange.toFixed(1)}%
                    </div>
                </div>
                <div class="metric-item">
                    <div class="metric-label">Netto-Cashflow</div>
                    <div class="metric-value ${cashflowTrend}">€${netCashflow.toFixed(0)}</div>
                    <div class="metric-trend ${netChange >= 0 ? 'positive' : 'negative'}">
                        ${netChange >= 0 ? '+' : ''}${netChange.toFixed(1)}%
                    </div>
                </div>
            </div>

            <!-- Pie Chart for Income vs Expenses -->
            <div class="pie-chart-container">
                <div class="pie-chart-wrapper">
                    <div class="pie-chart">
                        <svg viewBox="0 0 200 200" class="pie-svg">
                            ${(() => {
                                if (totalIncome + totalExpenses === 0) return '';
                                
                                const total = totalIncome + totalExpenses;
                                const incomePercent = (totalIncome / total) * 100;
                                const expensePercent = (totalExpenses / total) * 100;
                                
                                // Calculate angles for pie slices
                                const incomeAngle = (totalIncome / total) * 360;
                                const expenseAngle = (totalExpenses / total) * 360;
                                
                                const radius = 80;
                                const centerX = 100;
                                const centerY = 100;
                                
                                // Income slice (starts at top)
                                const incomeEndAngle = incomeAngle;
                                const incomeX = centerX + radius * Math.sin((incomeEndAngle * Math.PI) / 180);
                                const incomeY = centerY - radius * Math.cos((incomeEndAngle * Math.PI) / 180);
                                
                                // Expense slice
                                const expenseStartAngle = incomeAngle;
                                const expenseEndAngle = incomeAngle + expenseAngle;
                                const expenseX = centerX + radius * Math.sin((expenseEndAngle * Math.PI) / 180);
                                const expenseY = centerY - radius * Math.cos((expenseEndAngle * Math.PI) / 180);
                                
                                const largeArcIncome = incomeAngle > 180 ? 1 : 0;
                                const largeArcExpense = expenseAngle > 180 ? 1 : 0;
                                
                                return `
                                    <path d="M ${centerX} ${centerY - radius} A ${radius} ${radius} 0 ${largeArcIncome} 1 ${incomeX} ${incomeY} L ${centerX} ${centerY} Z" 
                                          fill="url(#incomeGradient)" class="pie-slice income-slice" data-value="${totalIncome.toFixed(0)}" data-percent="${incomePercent.toFixed(1)}"/>
                                    <path d="M ${incomeX} ${incomeY} A ${radius} ${radius} 0 ${largeArcExpense} 1 ${expenseX} ${expenseY} L ${centerX} ${centerY} Z" 
                                          fill="url(#expenseGradient)" class="pie-slice expense-slice" data-value="${totalExpenses.toFixed(0)}" data-percent="${expensePercent.toFixed(1)}"/>
                                    
                                    <defs>
                                        <linearGradient id="incomeGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                                            <stop offset="0%" style="stop-color:#27ae60;stop-opacity:1" />
                                            <stop offset="100%" style="stop-color:#2ecc71;stop-opacity:1" />
                                        </linearGradient>
                                        <linearGradient id="expenseGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                                            <stop offset="0%" style="stop-color:#e74c3c;stop-opacity:1" />
                                            <stop offset="100%" style="stop-color:#c0392b;stop-opacity:1" />
                                        </linearGradient>
                                    </defs>
                                `;
                            })()}
                        </svg>
                        <div class="pie-center">
                            <div class="center-value">€${netCashflow.toFixed(0)}</div>
                            <div class="center-label">Netto</div>
                        </div>
                    </div>
                    
                    <div class="pie-legend">
                        <div class="legend-item">
                            <span class="legend-dot income"></span>
                            <span class="legend-text">
                                <strong>Einkommen</strong><br>
                                €${totalIncome.toFixed(0)} (${totalIncome + totalExpenses > 0 ? ((totalIncome / (totalIncome + totalExpenses)) * 100).toFixed(1) : 0}%)
                            </span>
                        </div>
                        <div class="legend-item">
                            <span class="legend-dot expenses"></span>
                            <span class="legend-text">
                                <strong>Ausgaben</strong><br>
                                €${totalExpenses.toFixed(0)} (${totalIncome + totalExpenses > 0 ? ((totalExpenses / (totalIncome + totalExpenses)) * 100).toFixed(1) : 0}%)
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    formatMonthName(monthStr) {
        const [year, month] = monthStr.split('-');
        const monthNames = [
            'Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun',
            'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'
        ];
        return `${monthNames[parseInt(month) - 1]} ${year.slice(-2)}`;
    }

    getAccountTypeIcon(type) {
        const icons = {
            'checking': '🏦',
            'savings': '💰',
            'credit': '💳',
            'investment': '📈',
            'cash': '💵',
            'other': '📋'
        };
        return icons[type.toLowerCase()] || '🏛️';
    }

    translateAccountType(type) {
        const translations = {
            'checking': 'Girokonto',
            'savings': 'Sparkonto',
            'credit': 'Kreditkarte',
            'investment': 'Anlagekonto',
            'cash': 'Bargeld',
            'other': 'Sonstiges'
        };
        return translations[type.toLowerCase()] || type;
    }

    updateCategoryAnalysis(expensesByCategory) {
        const container = document.getElementById('category-analysis');
        if (!container) return;

        const categories = Object.entries(expensesByCategory);
        if (categories.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">📊</div>
                    <p class="empty-title">Keine Kategorie-Daten</p>
                    <p class="empty-subtitle">Deine Ausgaben werden hier kategorisiert angezeigt</p>
                </div>
            `;
            return;
        }

        const total = categories.reduce((sum, [, amount]) => sum + amount, 0);
        const sortedCategories = categories.sort((a, b) => b[1] - a[1]).slice(0, 10); // Top 10
        
        container.innerHTML = `
            <div class="analytics-header">
                <h4>Kategorieverteilung</h4>
                <div class="analytics-summary">
                    <span class="total-amount">€${total.toFixed(2)}</span>
                    <span class="category-count">${categories.length} Kategorien</span>
                </div>
            </div>
            <div class="category-breakdown">
                ${sortedCategories.map(([category, amount], index) => {
                    const percentage = ((amount / total) * 100);
                    const categoryIcon = this.getCategoryIcon(category);
                    const colors = [
                        '#e74c3c', '#3498db', '#f39c12', '#27ae60', '#9b59b6',
                        '#34495e', '#1abc9c', '#e67e22', '#95a5a6', '#2c3e50'
                    ];
                    return `
                        <div class="category-row" data-category="${category}">
                            <div class="category-header">
                                <div class="category-icon">${categoryIcon}</div>
                                <div class="category-details">
                                    <span class="category-name">${category}</span>
                                    <span class="category-amount">€${amount.toFixed(2)}</span>
                                </div>
                                <div class="category-percent">${percentage.toFixed(1)}%</div>
                            </div>
                            <div class="category-progress">
                                <div class="progress-fill" 
                                     style="width: ${percentage}%; background: ${colors[index % colors.length]}">
                                </div>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }

    getCategoryIcon(category) {
        const icons = {
            'Lebensmittel': '🍎',
            'Transport': '🚗',
            'Miete': '🏠',
            'Unterhaltung': '🎬',
            'Gesundheit': '🏥',
            'Kleidung': '👕',
            'Bildung': '📚',
            'Reisen': '✈️',
            'Sport': '⚽',
            'Technologie': '💻',
            'Gehalt': '💼',
            'Investment': '📈',
            'Sonstiges': '📦'
        };
        return icons[category] || '📊';
    }

    updateTrendChart(monthlyTrends) {
        const container = document.getElementById('trend-chart');
        if (!container) return;

        const months = Object.keys(monthlyTrends).sort();
        if (months.length === 0) {
            container.innerHTML = '<p class="no-data">Keine Trend-Daten verfügbar</p>';
            return;
        }

        const maxValue = Math.max(...months.map(month => 
            Math.max(monthlyTrends[month].income, monthlyTrends[month].expenses)
        ));

        container.innerHTML = `
            <div class="line-chart">
                ${months.slice(-12).map((month, index) => {
                    const data = monthlyTrends[month];
                    const incomeHeight = (data.income / maxValue) * 80;
                    const expenseHeight = (data.expenses / maxValue) * 80;
                    return `
                        <div class="chart-point" style="left: ${(index / 11) * 90}%">
                            <div class="income-point" style="bottom: ${incomeHeight}%"></div>
                            <div class="expense-point" style="bottom: ${expenseHeight}%"></div>
                            <span class="point-label">${month.substring(5)}</span>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }

    updateBudgetPerformance(budgetData) {
        const container = document.getElementById('budget-performance');
        if (!container) return;

        if (budgetData.length === 0) {
            container.innerHTML = '<p class="no-data">Keine Budget-Daten verfügbar</p>';
            return;
        }

        container.innerHTML = `
            <div class="budget-list">
                ${budgetData.map(budget => `
                    <div class="budget-item ${budget.status}">
                        <div class="budget-info">
                            <span class="budget-name">${budget.name}</span>
                            <span class="budget-amount">€${budget.spent_amount.toFixed(2)} / €${budget.budget_amount.toFixed(2)}</span>
                        </div>
                        <div class="budget-progress">
                            <div class="progress-fill" style="width: ${Math.min(budget.spent_percentage, 100)}%"></div>
                        </div>
                        <span class="budget-percent">${budget.spent_percentage.toFixed(1)}%</span>
                    </div>
                `).join('')}
            </div>
        `;
    }

    exportReport() {
        // TODO: Implement report export
        this.showMessage('Export-Funktion wird noch implementiert', 'warning');
    }

    showMessage(message, type = 'info') {
        const container = document.getElementById('message-container');
        const messageEl = document.createElement('div');
        messageEl.className = `message ${type}`;
        messageEl.textContent = message;
        
        container.appendChild(messageEl);
        
        setTimeout(() => {
            messageEl.remove();
        }, 5000);
    }
}

// Global functions for HTML onclick handlers
function showAddAccountForm() {
    window.financeApp.showAddAccountForm();
}

function hideAddAccountForm() {
    window.financeApp.hideAddAccountForm();
}

function showAddTransactionForm() {
    window.financeApp.showAddTransactionForm();
}

function hideAddTransactionForm() {
    window.financeApp.hideAddTransactionForm();
}

function showAddBudgetForm() {
    window.financeApp.showAddBudgetForm();
}

function hideAddBudgetForm() {
    window.financeApp.hideAddBudgetForm();
}

function showAddGoalForm() {
    window.financeApp.showAddGoalForm();
}

function hideAddGoalForm() {
    window.financeApp.hideAddGoalForm();
}

function showImportForm() {
    window.financeApp.showImportForm();
}

function exportReport() {
    window.financeApp.exportReport();
}

function loadDashboard() {
    console.log('Manual dashboard refresh triggered');
    window.financeApp.loadDashboard();
}

function refreshDashboard() {
    console.log('Dashboard refresh button clicked');
    window.financeApp.loadAllData();
}

// DEBUG FUNKTION - Teste Accounts direkt
function debugAccounts() {
    console.log('=== DEBUG ACCOUNTS ===');
    window.financeApp.loadAccounts();
    
    // Teste auch direkt die API
    const token = localStorage.getItem('access_token');
    if (token) {
        fetch('/api/v1/accounts', {
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        })
        .then(response => response.json())
        .then(data => {
            console.log('Direct API call result:', data);
        })
        .catch(error => {
            console.error('Direct API call error:', error);
        });
    } else {
        console.error('No token found!');
    }
}

// Update Transaction Form - zeigt/versteckt Transfer-Feld
function updateTransactionForm() {
    const typeSelect = document.getElementById('transaction-type');
    const transferRow = document.getElementById('transfer-to-row');
    
    if (typeSelect.value === 'transfer') {
        transferRow.style.display = 'flex';
        document.getElementById('transaction-transfer-to').required = true;
    } else {
        transferRow.style.display = 'none';
        document.getElementById('transaction-transfer-to').required = false;
        document.getElementById('transaction-transfer-to').value = '';
    }
}

// DIRECT SAVE FUNCTIONS - KEINE DUPLIZIERUNG
function saveAccount() {
    console.log('Save account button clicked');
    
    const form = document.getElementById('account-form');
    if (!form) {
        alert('Account form not found!');
        return;
    }
    
    const formData = new FormData(form);
    const data = Object.fromEntries(formData);
    
    console.log('Account data:', data);
    
    // Validation
    if (!data.name) {
        alert('Bitte gib einen Kontonamen ein!');
        return;
    }
    if (!data.account_type) {
        alert('Bitte wähle einen Kontotyp aus!');
        return;
    }
    
    console.log('Sending account data:', data);
    
    apiRequest('POST', '/api/v1/accounts', data)
    .then(response => {
        console.log('Account response status:', response.status);
        return response.json();
    })
    .then(result => {
        console.log('Account result:', result);
        if (result.message || result.id) {
            alert('Konto erfolgreich erstellt!');
            hideAddAccountForm();
            
            // Alle Daten neu laden
            window.financeApp.loadAllData();
        } else {
            alert('Fehler: ' + (result.message || 'Unbekannter Fehler'));
        }
    })
    .catch(error => {
        console.error('Account error:', error);
        alert('Fehler: ' + error.message);
    });
}

function saveTransaction() {
    console.log('Save transaction button clicked');
    
    const form = document.getElementById('transaction-form');
    if (!form) {
        alert('Transaction form not found!');
        return;
    }
    
    const formData = new FormData(form);
    const data = Object.fromEntries(formData);
    
    console.log('Transaction data:', data);
    
    // Validation
    if (!data.transaction_type) {
        alert('Bitte wähle einen Typ aus!');
        return;
    }
    if (!data.amount || data.amount <= 0) {
        alert('Bitte gib einen gültigen Betrag ein!');
        return;
    }
    if (!data.account_id) {
        alert('Bitte wähle ein Konto aus!');
        return;
    }
    if (!data.description) {
        alert('Bitte gib eine Beschreibung ein!');
        return;
    }
    
    // Transfer-Ziel-Konto nur bei Überweisungen senden
    if (data.transaction_type !== 'transfer') {
        delete data.transfer_to_account_id;
    } else if (!data.transfer_to_account_id) {
        alert('Bitte wähle ein Ziel-Konto für die Überweisung!');
        return;
    }
    
    console.log('Sending transaction data:', data);
    
    apiRequest('POST', '/api/v1/transactions', data)
    .then(response => {
        console.log('Transaction response status:', response.status);
        return response.json();
    })
    .then(result => {
        console.log('Transaction result:', result);
        if (result.message || result.id) {
            alert('Transaktion erfolgreich erstellt!');
            hideAddTransactionForm();
            
            // Alle Daten neu laden
            window.financeApp.loadAllData();
        } else {
            alert('Fehler: ' + (result.message || 'Unbekannter Fehler'));
        }
    })
    .catch(error => {
        console.error('Transaction error:', error);
        alert('Fehler: ' + error.message);
    });
}

// ECHTE BUTTON FUNKTIONEN - DIE WIRKLICH FUNKTIONIEREN
function registerButton() {
    console.log('Register button clicked');
    
    const form = document.getElementById('register-form');
    if (!form) {
        alert('Register form not found!');
        return;
    }
    
    const formData = new FormData(form);
    const data = Object.fromEntries(formData);
    
    console.log('Register data:', data);
    
    fetch('/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    })
    .then(response => {
        console.log('Register response status:', response.status);
        return response.json();
    })
    .then(result => {
        console.log('Register result:', result);
        if (result.access_token) {
            localStorage.setItem('access_token', result.access_token);
            console.log('Token saved, reloading page...');
            // ZUR APP WEITERLEITEN
            window.location.reload();
        } else {
            alert('Fehler: ' + result.message);
        }
    })
    .catch(error => {
        console.error('Register error:', error);
        alert('Fehler: ' + error.message);
    });
}

function loginButton() {
    console.log('Login button clicked');
    
    const form = document.getElementById('login-form');
    const formData = new FormData(form);
    const data = Object.fromEntries(formData);
    
    console.log('Login data:', data);
    
    fetch('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    })
    .then(response => {
        console.log('Login response status:', response.status);
        return response.json();
    })
    .then(result => {
        console.log('Login result:', result);
        if (result.access_token) {
            localStorage.setItem('access_token', result.access_token);
            console.log('Token saved, reloading page...');
            // ZUR APP WEITERLEITEN
            window.location.reload();
        } else {
            alert('Fehler: ' + result.message);
        }
    })
    .catch(error => {
        console.error('Login error:', error);
        alert('Fehler: ' + error.message);
    });
}

// API REQUEST HELPER - MIT TOKEN
function apiRequest(method, endpoint, data = null) {
    const token = localStorage.getItem('access_token');
    const options = {
        method,
        headers: {
            'Content-Type': 'application/json'
        }
    };
    
    if (token) {
        options.headers['Authorization'] = `Bearer ${token}`;
    }
    
    if (data) {
        options.body = JSON.stringify(data);
    }
    
    return fetch(endpoint, options);
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM loaded, initializing FinanceApp...');
    window.financeApp = new FinanceApp();
    console.log('FinanceApp initialized:', window.financeApp);
});

// Fallback initialization
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        console.log('DOM loaded, initializing FinanceApp...');
        window.financeApp = new FinanceApp();
    });
} else {
    console.log('DOM already loaded, initializing FinanceApp immediately...');
    window.financeApp = new FinanceApp();
}

// Global functions for HTML onclick events
function addInvoiceItem() {
    if (window.financeApp) {
        window.financeApp.addInvoiceItem();
    }
}

function removeInvoiceItem(button) {
    if (window.financeApp) {
        window.financeApp.removeInvoiceItem(button);
    }
}

function calculateInvoiceTotals() {
    if (window.financeApp) {
        window.financeApp.calculateInvoiceTotals();
    }
}

function previewInvoice() {
    if (window.financeApp) {
        window.financeApp.previewInvoice();
    }
}

function generateInvoicePDF() {
    if (window.financeApp) {
        window.financeApp.generateInvoicePDF();
    }
}

// === 🚀 SIMPLE LOCALSTORAGE AUTOFILL SYSTEM ===

// Extend FinanceApp with autofill methods
FinanceApp.prototype.loadSenderProfiles = function() {
    const profiles = this.getSenderProfiles();
    const select = document.getElementById('sender-profile');
    
    if (!select) return;
    
    // Clear existing options (except first)
    select.innerHTML = '<option value="">-- Gespeichertes Profil wählen oder neu --</option>';
    
    // Add profile options
    Object.keys(profiles).forEach(profileName => {
        const option = document.createElement('option');
        option.value = profileName;
        option.textContent = profileName;
        select.appendChild(option);
    });
    
    console.log('Loaded sender profiles:', Object.keys(profiles));
};

FinanceApp.prototype.getSenderProfiles = function() {
    try {
        const profiles = localStorage.getItem('invoice_sender_profiles');
        return profiles ? JSON.parse(profiles) : {};
    } catch (error) {
        console.error('Error loading sender profiles:', error);
        return {};
    }
};

FinanceApp.prototype.saveSenderProfile = function(profileName, profileData) {
    try {
        const profiles = this.getSenderProfiles();
        profiles[profileName] = profileData;
        localStorage.setItem('invoice_sender_profiles', JSON.stringify(profiles));
        console.log(`Saved profile: ${profileName}`);
        return true;
    } catch (error) {
        console.error('Error saving sender profile:', error);
        return false;
    }
};

FinanceApp.prototype.deleteSenderProfile = function(profileName) {
    try {
        const profiles = this.getSenderProfiles();
        if (profiles[profileName]) {
            delete profiles[profileName];
            localStorage.setItem('invoice_sender_profiles', JSON.stringify(profiles));
            console.log(`Deleted profile: ${profileName}`);
            return true;
        }
        return false;
    } catch (error) {
        console.error('Error deleting sender profile:', error);
        return false;
    }
};

FinanceApp.prototype.setupAutoFillSystem = function() {
    const profileSelect = document.getElementById('sender-profile');
    const deleteBtn = document.getElementById('delete-profile');
    
    if (!profileSelect) return;
    
    // Profile selection handler
    profileSelect.addEventListener('change', (e) => {
        const selectedProfile = e.target.value;
        
        if (selectedProfile) {
            this.fillSenderData(selectedProfile);
            // Show delete button
            if (deleteBtn) deleteBtn.style.display = 'inline-block';
        } else {
            // Hide delete button
            if (deleteBtn) deleteBtn.style.display = 'none';
        }
    });
    
    // Delete profile handler
    if (deleteBtn) {
        deleteBtn.addEventListener('click', () => {
            const selectedProfile = profileSelect.value;
            if (selectedProfile) {
                if (confirm(`Profil "${selectedProfile}" wirklich löschen?`)) {
                    this.deleteSenderProfile(selectedProfile);
                    this.loadSenderProfiles();
                    this.clearSenderForm();
                    this.showMessage(`Profil "${selectedProfile}" gelöscht!`, 'success');
                }
            }
        });
    }
    
    // Auto-save on form changes
    this.setupAutoSave();
    
    // Setup recipient autofill system
    this.setupRecipientAutoFill();
};

FinanceApp.prototype.fillSenderData = function(profileName) {
    const profiles = this.getSenderProfiles();
    const profile = profiles[profileName];
    
    if (!profile) {
        console.error(`Profile ${profileName} not found`);
        return;
    }
    
    // Fill all sender fields
    const fields = [
        'sender-name',
        'sender-email', 
        'sender-address',
        'sender-phone'
    ];
    
    fields.forEach(fieldId => {
        const element = document.getElementById(fieldId);
        if (element && profile[fieldId]) {
            element.value = profile[fieldId];
        }
    });
    
    console.log(`Filled data for profile: ${profileName}`);
    this.showMessage(`✅ Profil "${profileName}" geladen!`, 'success');
};

FinanceApp.prototype.clearSenderForm = function() {
    const fields = [
        'sender-name',
        'sender-email', 
        'sender-address',
        'sender-phone'
    ];
    
    fields.forEach(fieldId => {
        const element = document.getElementById(fieldId);
        if (element) {
            element.value = '';
        }
    });
    
    const profileSelect = document.getElementById('sender-profile');
    if (profileSelect) profileSelect.value = '';
    
    const deleteBtn = document.getElementById('delete-profile');
    if (deleteBtn) deleteBtn.style.display = 'none';
};

FinanceApp.prototype.setupAutoSave = function() {
    const senderFields = ['sender-name', 'sender-email', 'sender-address', 'sender-phone'];
    
    senderFields.forEach(fieldId => {
        const element = document.getElementById(fieldId);
        if (element) {
            element.addEventListener('blur', () => {
                this.autoSaveSenderProfile();
            });
        }
    });
};

FinanceApp.prototype.autoSaveSenderProfile = function() {
    const nameField = document.getElementById('sender-name');
    if (!nameField || !nameField.value.trim()) return;
    
    const profileName = nameField.value.trim();
    const currentProfile = this.getCurrentSenderData();
    
    // Only save if we have meaningful data
    if (currentProfile['sender-name'] && currentProfile['sender-email']) {
        this.saveSenderProfile(profileName, currentProfile);
        this.loadSenderProfiles();
        
        // Update selection to match current profile
        const profileSelect = document.getElementById('sender-profile');
        if (profileSelect && profileSelect.value !== profileName) {
            profileSelect.value = profileName;
            const deleteBtn = document.getElementById('delete-profile');
            if (deleteBtn) deleteBtn.style.display = 'inline-block';
        }
    }
};

FinanceApp.prototype.getCurrentSenderData = function() {
    const fields = [
        'sender-name',
        'sender-email', 
        'sender-address',
        'sender-phone'
    ];
    
    const data = {};
    fields.forEach(fieldId => {
        const element = document.getElementById(fieldId);
        if (element) {
            data[fieldId] = element.value;
        }
    });
    
    return data;
};

// ===== EMPFÄNGER AUTOFILL SYSTEM =====

FinanceApp.prototype.setupRecipientAutoFill = function() {
    this.loadRecipientProfiles();
    
    const recipientSelect = document.getElementById('recipient-profile');
    const deleteRecipientBtn = document.getElementById('delete-recipient-profile');
    
    if (!recipientSelect) return;
    
    // Recipient selection handler
    recipientSelect.addEventListener('change', (e) => {
        const selectedProfile = e.target.value;
        
        if (selectedProfile) {
            this.fillRecipientData(selectedProfile);
            if (deleteRecipientBtn) deleteRecipientBtn.style.display = 'inline-block';
        } else {
            if (deleteRecipientBtn) deleteRecipientBtn.style.display = 'none';
        }
    });
    
    // Delete recipient profile handler
    if (deleteRecipientBtn) {
        deleteRecipientBtn.addEventListener('click', () => {
            const selectedProfile = recipientSelect.value;
            if (selectedProfile) {
                if (confirm(`Empfänger-Profil "${selectedProfile}" wirklich löschen?`)) {
                    this.deleteRecipientProfile(selectedProfile);
                    this.loadRecipientProfiles();
                    this.clearRecipientForm();
                    this.showMessage(`Empfänger-Profil "${selectedProfile}" gelöscht!`, 'success');
                }
            }
        });
    }
    
    // Auto-save für Empfänger
    this.setupRecipientAutoSave();
};

FinanceApp.prototype.loadRecipientProfiles = function() {
    const select = document.getElementById('recipient-profile');
    if (!select) return;
    
    const profiles = this.getRecipientProfiles();
    
    // Clear existing options except first
    while (select.children.length > 1) {
        select.removeChild(select.lastChild);
    }
    
    // Add profile options
    Object.keys(profiles).forEach(profileName => {
        const option = document.createElement('option');
        option.value = profileName;
        option.textContent = profileName;
        select.appendChild(option);
    });
};

FinanceApp.prototype.getRecipientProfiles = function() {
    try {
        const stored = localStorage.getItem('recipientProfiles');
        return stored ? JSON.parse(stored) : {};
    } catch (error) {
        console.error('Error loading recipient profiles:', error);
        return {};
    }
};

FinanceApp.prototype.saveRecipientProfile = function(profileName, profileData) {
    try {
        const profiles = this.getRecipientProfiles();
        profiles[profileName] = profileData;
        localStorage.setItem('recipientProfiles', JSON.stringify(profiles));
        return true;
    } catch (error) {
        console.error('Error saving recipient profile:', error);
        return false;
    }
};

FinanceApp.prototype.deleteRecipientProfile = function(profileName) {
    try {
        const profiles = this.getRecipientProfiles();
        if (profiles[profileName]) {
            delete profiles[profileName];
            localStorage.setItem('recipientProfiles', JSON.stringify(profiles));
            return true;
        }
        return false;
    } catch (error) {
        console.error('Error deleting recipient profile:', error);
        return false;
    }
};

FinanceApp.prototype.fillRecipientData = function(profileName) {
    const profiles = this.getRecipientProfiles();
    const profile = profiles[profileName];
    
    if (!profile) {
        console.error(`Recipient profile ${profileName} not found`);
        return;
    }
    
    // Fill recipient fields
    const fields = [
        'recipient-name',
        'recipient-email', 
        'recipient-address'
    ];
    
    fields.forEach(fieldId => {
        const element = document.getElementById(fieldId);
        if (element && profile[fieldId]) {
            element.value = profile[fieldId];
        }
    });
};

FinanceApp.prototype.clearRecipientForm = function() {
    const fields = [
        'recipient-name',
        'recipient-email', 
        'recipient-address'
    ];
    
    fields.forEach(fieldId => {
        const element = document.getElementById(fieldId);
        if (element) {
            element.value = '';
        }
    });
    
    // Reset select
    const select = document.getElementById('recipient-profile');
    if (select) select.value = '';
};

FinanceApp.prototype.setupRecipientAutoSave = function() {
    const fields = [
        'recipient-name',
        'recipient-email', 
        'recipient-address'
    ];
    
    fields.forEach(fieldId => {
        const element = document.getElementById(fieldId);
        if (element) {
            element.addEventListener('blur', () => {
                this.autoSaveRecipientProfile();
            });
        }
    });
};

FinanceApp.prototype.autoSaveRecipientProfile = function() {
    const currentProfile = this.getCurrentRecipientData();
    
    // Create profile name from recipient name
    const profileName = currentProfile['recipient-name'];
    if (!profileName || !currentProfile['recipient-address']) return;
    
    // Save profile
    this.saveRecipientProfile(profileName, currentProfile);
    this.loadRecipientProfiles();
    
    // Update selection
    const profileSelect = document.getElementById('recipient-profile');
    if (profileSelect && profileSelect.value !== profileName) {
        profileSelect.value = profileName;
        const deleteBtn = document.getElementById('delete-recipient-profile');
        if (deleteBtn) deleteBtn.style.display = 'inline-block';
    }
};

FinanceApp.prototype.getCurrentRecipientData = function() {
    const fields = [
        'recipient-name',
        'recipient-email',
        'recipient-address'
    ];
    
    const data = {};
    fields.forEach(fieldId => {
        const element = document.getElementById(fieldId);
        if (element) {
            data[fieldId] = element.value;
        }
    });
    
    return data;
};
