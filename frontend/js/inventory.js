let inventoryData = [];

window.initInventoryPage = async function () {
    const container = document.getElementById('inventory-table-container');
    const searchInput = document.getElementById('inventory-search');
    const statusFilter = document.getElementById('inventory-status-filter');
    const restockBtn = document.getElementById('open-restock-modal-btn');
    const restockModal = document.getElementById('restock-modal');
    const restockCloseBtn = document.getElementById('restock-modal-close-btn');
    const restockForm = document.getElementById('restock-form');

    if (!container) return;
    container.innerHTML = renderTableSkeleton(10, 6);

    try {
        const rows = await api('GET', '/inventory/');
        inventoryData = Array.isArray(rows) ? rows : [];
        renderInventoryTable(inventoryData);
    } catch (err) {
        container.innerHTML = `<p class="text-danger">Inventory load failed: ${err.message}</p>`;
    }

    if (searchInput) searchInput.oninput = applyInventoryFilters;
    if (statusFilter) statusFilter.onchange = applyInventoryFilters;
    if (restockBtn) {
        restockBtn.onclick = () => openRestockModal();
    }

    if (restockCloseBtn && restockModal) {
        restockCloseBtn.onclick = () => restockModal.classList.add('hidden');
        restockModal.onclick = (e) => {
            if (e.target === restockModal) restockModal.classList.add('hidden');
        };
    }

    if (restockForm) {
        restockForm.onsubmit = submitRestockForm;
    }
};

function openRestockModal() {
    const modal = document.getElementById('restock-modal');
    const productSelect = document.getElementById('restock-product');
    const qtyInput = document.getElementById('restock-quantity');
    if (!modal || !productSelect || !qtyInput) return;

    qtyInput.value = '';

    const options = ['<option value="">Select product</option>'];
    const rows = [...inventoryData].sort((a, b) => String(a.product_name || '').localeCompare(String(b.product_name || '')));
    rows.forEach((row) => {
        options.push(`<option value="${row.product_id}">${row.product_name} (${row.sku}) - Current: ${Number(row.quantity || 0)}</option>`);
    });

    productSelect.innerHTML = options.join('');
    modal.classList.remove('hidden');
}

async function submitRestockForm(e) {
    e.preventDefault();

    const form = e.target;
    const modal = document.getElementById('restock-modal');
    const submitBtn = document.getElementById('restock-submit-btn');
    const productId = parseInt(form.querySelector('#restock-product')?.value || '', 10);
    const quantity = parseInt(form.querySelector('#restock-quantity')?.value || '', 10);

    if (!Number.isInteger(productId) || !Number.isInteger(quantity) || quantity <= 0) {
        showToast('Select a product and enter a valid quantity.', 'error');
        return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Restocking...';

    try {
        await api('POST', '/inventory/restock', {
            product_id: productId,
            quantity,
        });

        showToast('Product restocked successfully.', 'success');
        if (modal) modal.classList.add('hidden');
        await window.initInventoryPage();
    } catch (err) {
        showToast(`Restock failed: ${err.message}`, 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Restock';
    }
}

function applyInventoryFilters() {
    const q = String(document.getElementById('inventory-search')?.value || '').trim().toLowerCase();
    const status = String(document.getElementById('inventory-status-filter')?.value || 'all');

    const filtered = inventoryData.filter((r) => {
        const matchQ = String(r.product_name || '').toLowerCase().includes(q) || String(r.sku || '').toLowerCase().includes(q);
        const matchS = status === 'all' ? true : String(r.stock_status || '') === status;
        return matchQ && matchS;
    });

    renderInventoryTable(filtered);
}

function renderInventoryTable(rows) {
    const container = document.getElementById('inventory-table-container');
    if (!container) return;

    if (!rows || rows.length === 0) {
        container.innerHTML = '<p>No inventory rows found.</p>';
        return;
    }

    container.innerHTML = `
        <p style="margin-bottom:0.65rem; color:#93c5fd;">Showing ${rows.length} inventory rows</p>
        <table class="data-table">
            <thead>
                <tr><th>Product</th><th>SKU</th><th>Qty</th><th>Status</th><th>Warehouse</th></tr>
            </thead>
            <tbody>
                ${rows.map((r) => `
                    <tr>
                        <td>${r.product_name}</td>
                        <td>${r.sku}</td>
                        <td>${r.quantity}</td>
                        <td>${r.stock_status}</td>
                        <td>${r.warehouse_location || 'N/A'}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}
