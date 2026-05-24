// NOTE: db, app, and TRANSACTIONS_COLLECTION are initialized in the index.html script block.

// Currency data (code: {symbol, rate to INR})
const currencies = {
    INR: { symbol: '₹', rate: 1 },
    USD: { symbol: '$', rate: 0.012 }, // Approx conversion for demo
    EUR: { symbol: '€', rate: 0.011 },
    GBP: { symbol: '£', rate: 0.0095 },
    JPY: { symbol: '¥', rate: 1.8 },
    AUD: { symbol: 'A$', rate: 0.018 },
    CAD: { symbol: 'C$', rate: 0.0165 },
    CHF: { symbol: 'CHF', rate: 0.0105 },
    CNY: { symbol: '¥', rate: 0.085 },
    SEK: { symbol: 'SEK', rate: 0.128 },
    NZD: { symbol: 'NZ$', rate: 0.02 }
};
let currentCurrency = 'INR';
let chart; 
let allTransactions = []; 

// --- DOM Elements ---
const balanceEl = document.getElementById('balance');
const currencySelectEl = document.getElementById('currencySelect');
const categorySelectEl = document.getElementById('category');
const transactionListEl = document.getElementById('transactionList');
const transactionForm = document.getElementById('transactionForm');
const transactionModal = document.getElementById('transactionModal');


// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    populateCurrencySelect();
    populateCategorySelect();
    showSection('welcome'); 
    transactionForm.addEventListener('submit', handleTransactionSubmit);
});


// Populate Currency Dropdown
function populateCurrencySelect() {
    const select = currencySelectEl;
    Object.keys(currencies).forEach(code => {
        const option = document.createElement('option');
        option.value = code;
        option.textContent = code;
        if (code === 'INR') option.selected = true;
        select.appendChild(option);
    });
    select.addEventListener('change', (e) => {
        currentCurrency = e.target.value;
        updateBalance(allTransactions); 
        updateList(allTransactions);
        updateChart(allTransactions);
    });
}


// Populate Category Select
function populateCategorySelect() {
    // Added Salary for income tracking
    const categories = ['Food', 'Transport', 'Shopping', 'Entertainment', 'Salary', 'Other']; 
    const select = categorySelectEl;
    select.innerHTML = '<option value="" disabled selected>Select Category</option>';
    categories.forEach(cat => {
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = cat;
        select.appendChild(option);
    });
}


// Show/Hide Sections
function showSection(sectionId) {
    document.querySelectorAll('section').forEach(sec => sec.classList.add('d-none'));
    document.getElementById(sectionId).classList.remove('d-none');
    
    if (sectionId === 'activity') {
        loadTransactions();
    } else if (sectionId === 'new-card') {
        // Handle Card Form submission (Local Storage Demo)
        document.getElementById('cardForm').onsubmit = function(e) {
            e.preventDefault();
            localStorage.setItem('cardDetails', JSON.stringify({
                nickname: e.target[0].value,
                holder: e.target[1].value
            }));
            showSection('activity');
        };
    }
}
window.showSection = showSection; 


// --- SUPABASE DATABASE LOGIC ---

let transactionsSubscription;

// Load and subscribe to Transactions from Supabase
async function loadTransactions() {
    // 1. Fetch initial data
    await fetchTransactions();

    // 2. Setup real-time subscription if not already active
    if (!transactionsSubscription) {
        transactionsSubscription = supabaseClient
            .channel('public:transactions')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, () => {
                fetchTransactions();
            })
            .subscribe();
    }
}

// Fetch all transactions from Supabase
async function fetchTransactions() {
    try {
        const { data, error } = await supabaseClient
            .from('transactions')
            .select('*')
            .order('date', { ascending: false });

        if (error) throw error;

        allTransactions = data || [];
        console.log("Transactions fetched:", allTransactions.length);
        updateBalance(allTransactions);
        updateList(allTransactions);
        updateChart(allTransactions);
    } catch (error) {
        console.error('Error fetching transactions from Supabase:', error);
    }
}

// Add Transaction to Supabase
async function handleTransactionSubmit(e) {
    e.preventDefault();
    const amount = parseFloat(document.getElementById('amount').value);
    const category = document.getElementById('category').value;
    const description = document.getElementById('description').value;
    
    const newTransaction = {
        amount: amount, 
        category: category,
        description: description,
        currency: currentCurrency
        // date will be automatically set to now() by Supabase if omitted, 
        // or we can let the database default handle it.
    };

    try {
        const { error } = await supabaseClient
            .from('transactions')
            .insert([newTransaction]);

        if (error) throw error;

        bootstrap.Modal.getInstance(transactionModal).hide();
        e.target.reset();
    } catch (error) {
        console.error('Error saving transaction to Supabase:', error);
        alert('Error saving transaction. Check console for details.');
    }
}

// Delete Transaction from Supabase
window.deleteTransaction = async function(id) {
    if (confirm('Delete this transaction?')) {
        try {
            const { error } = await supabaseClient
                .from('transactions')
                .delete()
                .eq('id', id);

            if (error) throw error;
        } catch (error) {
            console.error('Error deleting transaction from Supabase:', error);
            alert('Error deleting transaction. Check console for details.');
        }
    }
};


// --- UI RENDERING LOGIC ---

// Update Balance
function updateBalance(transactions) {
    // Total income (Salary) minus total expenses
    const totalINR = transactions.reduce((sum, t) => {
        const amountINR = t.amount * currencies[t.currency].rate;
        return t.category === 'Salary' ? sum + amountINR : sum - amountINR;
    }, 0);
    
    const total = totalINR / currencies[currentCurrency].rate;
    balanceEl.textContent = `${currencies[currentCurrency].symbol}${total.toFixed(2)}`;
}

// Update Transaction List
function updateList(transactions) {
    const list = transactionListEl;
    list.innerHTML = '';
    const recent = transactions.slice(0, 5); 
    
    recent.forEach(t => {
        const isExpense = t.category !== 'Salary';
        const amountClass = isExpense ? 'text-danger' : 'text-success';
        const sign = isExpense ? '-' : '+';
        const dateObject = t.date ? new Date(t.date) : new Date();
        const converted = t.amount * (currencies[t.currency].rate / currencies[currentCurrency].rate);
        
        const li = document.createElement('li');
        li.className = 'list-group-item d-flex justify-content-between align-items-center border-0 px-4 py-3';
        
        li.innerHTML = `
            <div>
                <div class="fw-bold">${t.description || t.category}</div>
                <small class="text-muted">${t.category} • ${dateObject.toLocaleDateString()}</small>
            </div>
            <div class="text-end">
                <div class="fw-bold ${amountClass}">${sign}${currencies[currentCurrency].symbol}${converted.toFixed(2)}</div>
                <small class="text-muted">${t.currency}</small>
            </div>
            <button onclick="deleteTransaction('${t.id}')" class="btn btn-sm btn-outline-danger rounded-pill ms-2"><i class="fas fa-trash"></i></button>
        `;
        list.appendChild(li);
    });
    if (recent.length === 0) list.innerHTML = '<li class="list-group-item text-center text-muted py-4">No transactions yet</li>';
}

// Update Bar Chart
function updateChart(transactions) {
    const ctx = document.getElementById('barChart').getContext('2d');
    const categories = ['Food', 'Transport', 'Shopping', 'Entertainment', 'Other'];
    
    // Aggregate expenses only (excluding Salary)
    const data = categories.map(cat => {
        const expenses = transactions.filter(t => t.category === cat).reduce((s, t) => s + (t.amount * currencies[t.currency].rate), 0);
        return expenses / currencies[currentCurrency].rate;
    });
    
    if (chart) chart.destroy();
    
    chart = new Chart(ctx, {
        type: 'bar',
        data: { labels: categories, datasets: [{ label: `Expenses in ${currentCurrency}`, data, backgroundColor: '#00C851' }] },
        options: { responsive: true, scales: { y: { beginAtZero: true, title: { display: true, text: `Amount (${currentCurrency})` } } } }
    });
}

// Global helper for HTML buttons
window.addTransaction = function() {
    new bootstrap.Modal(transactionModal).show();
}