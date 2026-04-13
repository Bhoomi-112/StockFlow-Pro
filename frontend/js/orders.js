let ordersData = [];

window.initOrdersPage = async function () {
    const container = document.getElementById('orders-table-container');
    const placeBtn = document.getElementById('place-order-btn');
    if (!container) return;

    container.innerHTML = renderTableSkeleton(10, 7);

    try {
        const rows = await api('GET', '/orders/');
        ordersData = Array.isArray(rows) ? rows : [];
        renderOrdersTable(ordersData);
    } catch (err) {
        container.innerHTML = `<p class="text-danger">Orders load failed: ${err.message}</p>`;
    }

    if (placeBtn) {
        placeBtn.onclick = () => showToast('Place order flow is temporarily disabled in recovery mode.', 'info');
    }

    const table = document.getElementById('orders-table-container');
    if (table) {
        table.onclick = async (e) => {
            const btn = e.target.closest('.btn-cancel-order');
            if (!btn) return;
            const id = btn.getAttribute('data-id');
            if (!id) return;
            if (!confirm(`Cancel order #${id}?`)) return;
            btn.disabled = true;
            btn.textContent = 'Cancelling...';
            try {
                await api('PUT', `/orders/${id}/cancel`);
                showToast('Order cancelled.', 'success');
                window.initOrdersPage();
            } catch (err) {
                showToast(err.message, 'error');
                btn.disabled = false;
                btn.textContent = 'Cancel';
            }
        };
    }
};

function renderOrdersTable(rows) {
    const container = document.getElementById('orders-table-container');
    if (!container) return;

    if (!rows || rows.length === 0) {
        container.innerHTML = '<p>No orders found.</p>';
        return;
    }

    container.innerHTML = `
        <p style="margin-bottom:0.65rem; color:#93c5fd;">Showing ${rows.length} orders</p>
        <table class="data-table">
            <thead>
                <tr><th>Order</th><th>Customer</th><th>Status</th><th>Total</th><th>Items</th><th>Date</th><th>Actions</th></tr>
            </thead>
            <tbody>
                ${rows.map((o) => `
                    <tr>
                        <td>#${o.order_id}</td>
                        <td>${o.customer_name || 'System'}</td>
                        <td>${o.status}</td>
                        <td>₹${Number(o.total_amount || 0).toFixed(2)}</td>
                        <td>${o.item_count || 0}</td>
                        <td>${o.order_date ? new Date(o.order_date).toLocaleString() : 'N/A'}</td>
                        <td>${(o.status === 'pending' || o.status === 'processing') ? `<button class="btn btn-sm btn-action btn-cancel-order" data-id="${o.order_id}">Cancel</button>` : ''}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}
