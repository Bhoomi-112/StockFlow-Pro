// --- E-Commerce Inventory Management - Reports Page Logic ---

window.initReportsPage = async function() {
    const container = document.getElementById('reports-container');
    if (!container) return;

    container.innerHTML = `
        <div class="controls" style="display:flex; gap:0.75rem; align-items:center; margin-bottom:0.8rem;">
            <label for="supplier-top-n" style="font-weight:600;">Top Suppliers:</label>
            <select id="supplier-top-n" class="form-control" style="max-width:120px;">
                <option value="5">5</option>
                <option value="10" selected>10</option>
                <option value="15">15</option>
            </select>
        </div>
        <div class="chart-grid">
            <div class="chart-container">
                <h3>Revenue by Category</h3>
                <canvas id="revenue-by-category-chart"></canvas>
            </div>
            <div class="chart-container">
                <h3>Supplier Performance (Units Sold)</h3>
                <canvas id="supplier-performance-chart"></canvas>
            </div>
        </div>
    `;

    try {
        // Fetch data for charts
        const revenueData = await api('GET', '/reports/revenue-by-category');
        const supplierData = await api('GET', '/reports/supplier-performance');

        // Render charts, but never fail the page if chart libs are unavailable.
        const safeRevenue = Array.isArray(revenueData) ? revenueData : [];
        const safeSuppliers = Array.isArray(supplierData) ? supplierData : [];

        const chartsAvailable = typeof window.Chart !== 'undefined' && typeof window.getChartConfig === 'function';
        if (chartsAvailable) {
            try {
                renderRevenueChart(safeRevenue);
                renderSupplierChart(safeSuppliers, 10);
            } catch (chartError) {
                console.error('Chart render failed, falling back to tables:', chartError);
                renderReportsFallbackTables(safeRevenue, safeSuppliers);
            }
        } else {
            renderReportsFallbackTables(safeRevenue, safeSuppliers);
        }

        const supplierTopN = document.getElementById('supplier-top-n');
        if (supplierTopN) {
            supplierTopN.onchange = () => {
                if (typeof window.Chart !== 'undefined' && typeof window.getChartConfig === 'function') {
                    renderSupplierChart(safeSuppliers, parseInt(supplierTopN.value, 10));
                } else {
                    renderReportsFallbackTables(safeRevenue, safeSuppliers, parseInt(supplierTopN.value, 10));
                }
            };
        }

    } catch (error) {
        console.error('Failed to load reports:', error);
        container.innerHTML = '<p class="text-danger">Could not load report data.</p>';
    }
};

function renderRevenueChart(data) {
    const ctx = document.getElementById('revenue-by-category-chart')?.getContext('2d');
    if (!ctx) return;

    const labels = data.map(d => d.category_name);
    const values = data.map(d => Number(d.total_revenue || 0));

    new Chart(ctx, getChartConfig('bar', labels, values, 'Total Revenue'));
}

let supplierChartInstance = null;

function renderSupplierChart(data, limit = 10) {
    const ctx = document.getElementById('supplier-performance-chart')?.getContext('2d');
    if (!ctx) return;

    const sortedData = data
        .slice()
        .sort((a, b) => Number(b.total_units_sold || 0) - Number(a.total_units_sold || 0))
        .slice(0, limit);

    const labels = sortedData.map(d => d.supplier_name);
    const values = sortedData.map(d => Number(d.total_units_sold || 0));

    if (supplierChartInstance) supplierChartInstance.destroy();
    supplierChartInstance = new Chart(ctx, getChartConfig('doughnut', labels, values, 'Units Sold by Supplier'));
}

function renderReportsFallbackTables(revenueData, supplierData, topN = 10) {
    const reportsContainer = document.getElementById('reports-container');
    if (!reportsContainer) return;

    const topSuppliers = supplierData
        .slice()
        .sort((a, b) => Number(b.total_units_sold || 0) - Number(a.total_units_sold || 0))
        .slice(0, topN);

    reportsContainer.innerHTML = `
        <p style="margin-bottom:0.8rem; color:#93c5fd;">Charts unavailable. Showing report tables instead.</p>
        <div class="chart-grid">
            <div class="chart-container">
                <h3>Revenue by Category</h3>
                <table class="data-table">
                    <thead><tr><th>Category</th><th>Total Revenue</th></tr></thead>
                    <tbody>
                        ${revenueData.map((d) => `<tr><td>${d.category_name}</td><td>₹${Number(d.total_revenue || 0).toFixed(2)}</td></tr>`).join('')}
                    </tbody>
                </table>
            </div>
            <div class="chart-container">
                <h3>Supplier Performance (Top ${topN})</h3>
                <table class="data-table">
                    <thead><tr><th>Supplier</th><th>Units Sold</th><th>Revenue</th></tr></thead>
                    <tbody>
                        ${topSuppliers.map((d) => `<tr><td>${d.supplier_name}</td><td>${Number(d.total_units_sold || 0)}</td><td>₹${Number(d.total_revenue || 0).toFixed(2)}</td></tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}
