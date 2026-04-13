let dashboardChartRefs = {
    revenue: null,
    status: null,
    trend: null,
};

window.initDashboardPage = async function () {
    const kpis = document.getElementById('dashboard-kpis');
    const lowStock = document.getElementById('dashboard-low-stock');
    const recentOrders = document.getElementById('dashboard-recent-orders');
    const refreshBtn = document.getElementById('dashboard-refresh-btn');

    if (!kpis || !lowStock || !recentOrders) return;

    const load = async () => {
        kpis.innerHTML = renderTableSkeleton(1, 4);
        lowStock.innerHTML = renderTableSkeleton(5, 4);
        recentOrders.innerHTML = renderTableSkeleton(5, 4);

        try {
            const [stats, inventory, orders, revenue] = await Promise.all([
                api('GET', '/reports/dashboard'),
                api('GET', '/inventory/'),
                api('GET', '/orders/'),
                api('GET', '/reports/revenue-by-category'),
            ]);

            const invRows = Array.isArray(inventory) ? inventory : [];
            const orderRows = Array.isArray(orders) ? orders : [];
            const revenueRows = Array.isArray(revenue) ? revenue : [];

            renderKpis(kpis, stats);
            renderTables(lowStock, recentOrders, invRows, orderRows);
            renderCharts(revenueRows, orderRows);
        } catch (err) {
            kpis.innerHTML = `<p class="text-danger">Dashboard load failed: ${err.message}</p>`;
            lowStock.innerHTML = '';
            recentOrders.innerHTML = '';
        }
    };

    if (refreshBtn) {
        refreshBtn.onclick = async () => {
            refreshBtn.disabled = true;
            refreshBtn.textContent = 'Refreshing...';
            await load();
            refreshBtn.disabled = false;
            refreshBtn.textContent = 'Refresh';
        };
    }

    await load();
};

function renderKpis(kpisContainer, stats) {
    kpisContainer.innerHTML = `
        <div class="kpi-card"><div class="title">Total Products</div><div class="value">${stats.total_products ?? 0}</div></div>
        <div class="kpi-card"><div class="title">Low Stock Alerts</div><div class="value text-warn">${stats.low_stock_count ?? 0}</div></div>
        <div class="kpi-card"><div class="title">Orders Today</div><div class="value">${stats.orders_today ?? 0}</div></div>
        <div class="kpi-card"><div class="title">Revenue MTD</div><div class="value">₹${Number(stats.revenue_mtd || 0).toFixed(2)}</div></div>
    `;
}

function renderTables(lowStockContainer, recentOrdersContainer, inventoryRows, orderRows) {
    const low = inventoryRows
        .filter((r) => r.stock_status === 'low_stock')
        .sort((a, b) => Number(a.quantity || 0) - Number(b.quantity || 0))
        .slice(0, 8);

    const recent = [...orderRows]
        .sort((a, b) => new Date(b.order_date) - new Date(a.order_date))
        .slice(0, 8);

    lowStockContainer.innerHTML = low.length === 0
        ? '<p>No low-stock rows.</p>'
        : `<table class="data-table"><thead><tr><th>Product</th><th>SKU</th><th>Qty</th><th>Status</th></tr></thead><tbody>${low.map((r) => `<tr><td>${r.product_name}</td><td>${r.sku}</td><td>${r.quantity}</td><td>${r.stock_status}</td></tr>`).join('')}</tbody></table>`;

    recentOrdersContainer.innerHTML = recent.length === 0
        ? '<p>No recent orders.</p>'
        : `<table class="data-table"><thead><tr><th>Order</th><th>Status</th><th>Total</th><th>Date</th></tr></thead><tbody>${recent.map((r) => `<tr><td>#${r.order_id}</td><td>${r.status}</td><td>₹${Number(r.total_amount || 0).toFixed(2)}</td><td>${new Date(r.order_date).toLocaleString()}</td></tr>`).join('')}</tbody></table>`;
}

function renderCharts(revenueRows, orderRows) {
    const hasChartRuntime = typeof window.Chart !== 'undefined' && typeof window.getChartConfig === 'function';
    const revenueCanvas = document.getElementById('revenue-by-category-chart');
    const statusCanvas = document.getElementById('order-status-chart');
    const trendCanvas = document.getElementById('orders-over-time-chart');

    if (!revenueCanvas || !statusCanvas || !trendCanvas) return;

    if (!hasChartRuntime) {
        [revenueCanvas, statusCanvas, trendCanvas].forEach((canvas) => {
            const note = document.createElement('p');
            note.style.color = '#93c5fd';
            note.textContent = 'Charts unavailable.';
            canvas.replaceWith(note);
        });
        return;
    }

    const revenueLabels = revenueRows.map((r) => r.category_name);
    const revenueValues = revenueRows.map((r) => Number(r.total_revenue || 0));

    const statusMap = {};
    orderRows.forEach((o) => {
        const key = String(o.status || 'unknown');
        statusMap[key] = (statusMap[key] || 0) + 1;
    });
    const statusLabels = Object.keys(statusMap);
    const statusValues = statusLabels.map((k) => statusMap[k]);

    const dayMap = {};
    const now = new Date();
    for (let i = 29; i >= 0; i -= 1) {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        dayMap[d.toISOString().slice(0, 10)] = 0;
    }
    orderRows.forEach((o) => {
        const dt = new Date(o.order_date);
        const key = dt.toISOString().slice(0, 10);
        if (key in dayMap) dayMap[key] += 1;
    });

    if (dashboardChartRefs.revenue) dashboardChartRefs.revenue.destroy();
    if (dashboardChartRefs.status) dashboardChartRefs.status.destroy();
    if (dashboardChartRefs.trend) dashboardChartRefs.trend.destroy();

    dashboardChartRefs.revenue = new Chart(revenueCanvas.getContext('2d'), getChartConfig('bar', revenueLabels, revenueValues, 'Category Revenue'));
    dashboardChartRefs.status = new Chart(statusCanvas.getContext('2d'), getChartConfig('doughnut', statusLabels, statusValues, 'Order Status'));
    dashboardChartRefs.trend = new Chart(trendCanvas.getContext('2d'), getChartConfig('line', Object.keys(dayMap), Object.values(dayMap), 'Orders / Day'));
}
