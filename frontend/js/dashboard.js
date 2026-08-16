/**
 * Dashboard Controller JavaScript Module (Strict DOM & XSS Security Compliant)
 */
document.addEventListener('DOMContentLoaded', () => {
  // 1. Auth Guard
  requireAuth();

  const user = getUser();
  const userBadge = document.getElementById('userBadge');
  const logoutBtn = document.getElementById('logoutBtn');

  if (user && user.name) {
    userBadge.textContent = `Welcome, ${user.name}`;
  }

  logoutBtn.addEventListener('click', () => {
    logoutAndRedirect();
  });

  // DOM Elements
  const marketTickers = document.getElementById('marketTickers');
  const totalInvestmentEl = document.getElementById('totalInvestment');
  const currentValueEl = document.getElementById('currentValue');
  const unrealizedPnlEl = document.getElementById('unrealizedPnl');
  const unrealizedPnlPctEl = document.getElementById('unrealizedPnlPct');
  const assetsTableBody = document.getElementById('assetsTableBody');
  const txHistoryBody = document.getElementById('txHistoryBody');
  const addTxForm = document.getElementById('addTxForm');
  const txAlertBox = document.getElementById('txAlertBox');
  const addTxBtn = document.getElementById('addTxBtn');

  // Chart Instance
  let allocationChartInstance = null;

  // Number Formatters
  const currencyFormatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const numberFormatter = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 8,
  });

  // Alert Helper
  function showTxAlert(msg, type = 'danger') {
    txAlertBox.className = `alert alert-${type}`;
    txAlertBox.textContent = msg;
    txAlertBox.style.display = 'block';
  }

  function hideTxAlert() {
    txAlertBox.style.display = 'none';
    txAlertBox.textContent = '';
  }

  // 2. Fetch and render Current Market Prices
  async function loadMarketPrices() {
    const result = await apiFetch('/market/prices');
    marketTickers.textContent = '';

    if (result.success && result.data) {
      const { BTC, ETH, SOL } = result.data;
      const tickers = [
        { symbol: 'BTC', price: BTC },
        { symbol: 'ETH', price: ETH },
        { symbol: 'SOL', price: SOL },
      ];

      tickers.forEach((item) => {
        const div = document.createElement('div');
        div.className = 'ticker-item';

        const symSpan = document.createElement('span');
        symSpan.className = 'ticker-symbol';
        symSpan.textContent = item.symbol;

        const priceSpan = document.createElement('span');
        priceSpan.className = 'ticker-price';
        priceSpan.textContent = currencyFormatter.format(item.price || 0);

        div.appendChild(symSpan);
        div.appendChild(priceSpan);
        marketTickers.appendChild(div);
      });
    } else {
      marketTickers.textContent = 'Market data unavailable';
    }
  }

  // 3. Fetch and render Portfolio Performance
  async function loadPortfolio() {
    const result = await apiFetch('/portfolio');

    if (!result.success || !result.data) {
      assetsTableBody.textContent = '';
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 8;
      td.className = 'empty-state';
      td.textContent = 'Failed to load portfolio.';
      tr.appendChild(td);
      assetsTableBody.appendChild(tr);
      return;
    }

    const { summary, assets } = result.data;

    // Update Summary Metrics Cards
    totalInvestmentEl.textContent = currencyFormatter.format(summary.totalInvestment || 0);
    currentValueEl.textContent = currencyFormatter.format(summary.currentValue || 0);

    const pnl = summary.totalUnrealizedProfitLoss || 0;
    const pnlPct = summary.totalUnrealizedProfitLossPercentage || 0;

    unrealizedPnlEl.textContent = currencyFormatter.format(pnl);
    unrealizedPnlEl.className = `metric-value ${pnl >= 0 ? 'text-success' : 'text-danger'}`;

    unrealizedPnlPctEl.textContent = `${pnlPct >= 0 ? '+' : ''}${pnlPct.toFixed(2)}%`;
    unrealizedPnlPctEl.className = `metric-value ${pnlPct >= 0 ? 'text-success' : 'text-danger'}`;

    // Update Holdings Table safely using textContent
    assetsTableBody.textContent = '';

    if (!assets || assets.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 8;
      td.className = 'empty-state';
      td.textContent = 'No active crypto holdings found. Add a BUY transaction to get started!';
      tr.appendChild(td);
      assetsTableBody.appendChild(tr);
    } else {
      assets.forEach((asset) => {
        const tr = document.createElement('tr');
        const isPositive = asset.unrealizedProfitLoss >= 0;
        const pnlClass = isPositive ? 'text-success' : 'text-danger';
        const pnlPrefix = isPositive ? '+' : '';

        const tdSym = document.createElement('td');
        const strong = document.createElement('strong');
        strong.textContent = asset.symbol;
        tdSym.appendChild(strong);

        const tdQty = document.createElement('td');
        tdQty.textContent = numberFormatter.format(asset.quantity);

        const tdAvgPrice = document.createElement('td');
        tdAvgPrice.textContent = currencyFormatter.format(asset.averageBuyPrice);

        const tdCurPrice = document.createElement('td');
        tdCurPrice.textContent = currencyFormatter.format(asset.currentPrice);

        const tdCostBasis = document.createElement('td');
        tdCostBasis.textContent = currencyFormatter.format(asset.costBasis);

        const tdCurVal = document.createElement('td');
        tdCurVal.textContent = currencyFormatter.format(asset.currentValue);

        const tdPnl = document.createElement('td');
        tdPnl.className = pnlClass;
        tdPnl.textContent = `${pnlPrefix}${currencyFormatter.format(asset.unrealizedProfitLoss)}`;

        const tdPnlPct = document.createElement('td');
        tdPnlPct.className = pnlClass;
        tdPnlPct.textContent = `${pnlPrefix}${asset.unrealizedProfitLossPercentage.toFixed(2)}%`;

        tr.appendChild(tdSym);
        tr.appendChild(tdQty);
        tr.appendChild(tdAvgPrice);
        tr.appendChild(tdCurPrice);
        tr.appendChild(tdCostBasis);
        tr.appendChild(tdCurVal);
        tr.appendChild(tdPnl);
        tr.appendChild(tdPnlPct);

        assetsTableBody.appendChild(tr);
      });
    }

    // Update Allocation Doughnut Chart
    renderAllocationChart(assets, summary.currentValue);
  }

  // 4. Render Chart.js Allocation Doughnut Chart
  function renderAllocationChart(assets, totalVal) {
    const canvas = document.getElementById('allocationChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    if (allocationChartInstance) {
      allocationChartInstance.destroy();
    }

    if (!assets || assets.length === 0 || totalVal === 0) {
      allocationChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels: ['No Holdings'],
          datasets: [
            {
              data: [1],
              backgroundColor: ['#334155'],
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom', labels: { color: '#94a3b8' } },
            tooltip: { enabled: false },
          },
        },
      });
      return;
    }

    const labels = assets.map((a) => a.symbol);
    const dataValues = assets.map((a) => a.currentValue);

    const colorMap = {
      BTC: '#3b82f6',
      ETH: '#8b5cf6',
      SOL: '#06b6d4',
    };

    const bgColors = labels.map((sym) => colorMap[sym] || '#10b981');

    allocationChartInstance = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [
          {
            data: dataValues,
            backgroundColor: bgColors,
            borderColor: '#1e293b',
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: '#f8fafc', padding: 16, font: { size: 12 } },
          },
          tooltip: {
            callbacks: {
              label: function (context) {
                const val = context.parsed;
                const pct = ((val / totalVal) * 100).toFixed(1);
                return ` ${context.label}: $${val.toLocaleString()} (${pct}%)`;
              },
            },
          },
        },
      },
    });
  }

  // 5. Fetch and render Transaction History
  async function loadTransactions() {
    const result = await apiFetch('/transactions');
    txHistoryBody.textContent = '';

    if (!result.success || !result.transactions) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 7;
      td.className = 'empty-state';
      td.textContent = 'Failed to load transactions.';
      tr.appendChild(td);
      txHistoryBody.appendChild(tr);
      return;
    }

    if (result.transactions.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 7;
      td.className = 'empty-state';
      td.textContent = 'No transaction history available.';
      tr.appendChild(td);
      txHistoryBody.appendChild(tr);
      return;
    }

    result.transactions.forEach((tx) => {
      const tr = document.createElement('tr');
      const dateStr = new Date(tx.timestamp).toLocaleString();
      const badgeClass = tx.type === 'BUY' ? 'badge-buy' : 'badge-sell';

      const tdDate = document.createElement('td');
      tdDate.textContent = dateStr;

      const tdSymbol = document.createElement('td');
      const strongSym = document.createElement('strong');
      strongSym.textContent = tx.symbol;
      tdSymbol.appendChild(strongSym);

      const tdType = document.createElement('td');
      const badgeSpan = document.createElement('span');
      badgeSpan.className = `badge ${badgeClass}`;
      badgeSpan.textContent = tx.type;
      tdType.appendChild(badgeSpan);

      const tdQty = document.createElement('td');
      tdQty.textContent = numberFormatter.format(tx.quantity);

      const tdPrice = document.createElement('td');
      tdPrice.textContent = currencyFormatter.format(tx.price);

      const tdTotal = document.createElement('td');
      tdTotal.textContent = currencyFormatter.format(tx.totalAmount);

      const tdAction = document.createElement('td');
      const delBtn = document.createElement('button');
      delBtn.className = 'btn btn-danger';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => deleteTx(tx._id));
      tdAction.appendChild(delBtn);

      tr.appendChild(tdDate);
      tr.appendChild(tdSymbol);
      tr.appendChild(tdType);
      tr.appendChild(tdQty);
      tr.appendChild(tdPrice);
      tr.appendChild(tdTotal);
      tr.appendChild(tdAction);

      txHistoryBody.appendChild(tr);
    });
  }

  // 6. Delete Transaction Handler
  async function deleteTx(id) {
    if (!confirm('Are you sure you want to delete this transaction?')) return;

    const result = await apiFetch(`/transactions/${id}`, {
      method: 'DELETE',
    });

    if (result.success) {
      showTxAlert('Transaction deleted successfully', 'success');
      loadPortfolio();
      loadTransactions();
    } else {
      showTxAlert(
        result.error && result.error.message
          ? result.error.message
          : 'Failed to delete transaction',
        'danger'
      );
    }
  }

  // 7. Add Transaction Form Handler
  addTxForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideTxAlert();

    const symbol = document.getElementById('txSymbol').value;
    const type = document.getElementById('txType').value;
    const quantity = parseFloat(document.getElementById('txQuantity').value);
    const price = parseFloat(document.getElementById('txPrice').value);

    if (isNaN(quantity) || quantity <= 0) {
      showTxAlert('Quantity must be a positive number greater than 0.');
      return;
    }

    if (isNaN(price) || price <= 0) {
      showTxAlert('Price must be a positive number greater than 0.');
      return;
    }

    addTxBtn.disabled = true;
    addTxBtn.textContent = 'Processing...';

    const result = await apiFetch('/transactions', {
      method: 'POST',
      body: { symbol, type, quantity, price },
    });

    addTxBtn.disabled = false;
    addTxBtn.textContent = 'Add Transaction';

    if (result.success) {
      showTxAlert(
        `Successfully added ${type} transaction for ${quantity} ${symbol}!`,
        'success'
      );
      addTxForm.reset();
      loadPortfolio();
      loadTransactions();
      loadMarketPrices();
    } else {
      const errMsg =
        result.error && result.error.message
          ? result.error.message
          : 'Failed to create transaction';
      showTxAlert(errMsg, 'danger');
    }
  });

  // Initial Load
  loadMarketPrices();
  loadPortfolio();
  loadTransactions();
});
