let productsData = [];
let categoriesData = [];
let suppliersData = [];

window.initProductsPage = async function () {
    const container = document.getElementById('products-table-container');
    if (!container) return;

    container.innerHTML = renderTableSkeleton(10, 6);

    try {
        const rows = await api('GET', '/products/');
        productsData = Array.isArray(rows) ? rows : [];
        renderProductsTable(productsData);
        setupProductEventListeners();
    } catch (err) {
        container.innerHTML = `<p class="text-danger">Products load failed: ${err.message}</p>`;
    }
};

function renderProductsTable(rows) {
    const container = document.getElementById('products-table-container');
    if (!container) return;

    if (!rows || rows.length === 0) {
        container.innerHTML = '<p>No products found.</p>';
        return;
    }

    container.innerHTML = `
        <p style="margin-bottom:0.65rem; color:#93c5fd;">Showing ${rows.length} products</p>
        <table class="data-table">
            <thead>
                <tr><th>Name</th><th>SKU</th><th>Category</th><th>Price</th><th>Qty</th><th>Actions</th></tr>
            </thead>
            <tbody>
                ${rows.map((p) => `
                    <tr>
                        <td>${p.product_name}</td>
                        <td>${p.sku}</td>
                        <td>${p.category_name || 'N/A'}</td>
                        <td>₹${Number(p.price || 0).toFixed(2)}</td>
                        <td>${Number(p.quantity || 0)}</td>
                        <td>
                            <div class="action-buttons">
                                <button class="btn btn-sm btn-action btn-edit" data-id="${p.product_id}">Edit</button>
                                <button class="btn btn-sm btn-action btn-delete" data-id="${p.product_id}">Delete</button>
                            </div>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

function setupProductEventListeners() {
    const searchInput = document.getElementById('product-search');
    const addBtn = document.getElementById('add-product-btn');
    const tableContainer = document.getElementById('products-table-container');
    const modal = document.getElementById('product-modal');
    const closeBtn = document.getElementById('modal-close-btn');
    const form = document.getElementById('product-form');

    if (searchInput) {
        searchInput.oninput = () => {
            const q = searchInput.value.trim().toLowerCase();
            const filtered = productsData.filter((p) =>
                String(p.product_name || '').toLowerCase().includes(q) ||
                String(p.sku || '').toLowerCase().includes(q)
            );
            renderProductsTable(filtered);
        };
    }

    if (addBtn) {
        addBtn.onclick = () => openProductModal();
    }

    if (closeBtn && modal) {
        closeBtn.onclick = () => modal.classList.add('hidden');
        modal.onclick = (e) => {
            if (e.target === modal) modal.classList.add('hidden');
        };
    }

    if (form) {
        form.onsubmit = submitProductForm;
    }

    if (tableContainer) {
        tableContainer.onclick = (e) => {
            const editBtn = e.target.closest('.btn-edit');
            const delBtn = e.target.closest('.btn-delete');

            if (editBtn) {
                const id = Number(editBtn.getAttribute('data-id'));
                const product = productsData.find((p) => Number(p.product_id) === id);
                if (product) openProductModal(product);
                return;
            }

            if (delBtn) {
                const id = Number(delBtn.getAttribute('data-id'));
                if (id) deleteProduct(id, delBtn);
            }
        };
    }
}

async function openProductModal(product = null) {
    const modal = document.getElementById('product-modal');
    const title = document.getElementById('modal-title');
    const form = document.getElementById('product-form');
    if (!modal || !title || !form) return;

    form.reset();
    document.getElementById('product-id').value = '';

    if (product) {
        title.textContent = 'Edit Product';
        document.getElementById('product-id').value = String(product.product_id);
        document.getElementById('product-name').value = product.product_name || '';
        document.getElementById('product-sku').value = product.sku || '';
        document.getElementById('product-price').value = Number(product.price || 0);
    } else {
        title.textContent = 'Add Product';
    }

    await populateDropdowns(product);
    modal.classList.remove('hidden');
}

async function populateDropdowns(product = null) {
    const categorySelect = document.getElementById('product-category');
    const supplierSelect = document.getElementById('product-supplier');
    if (!categorySelect || !supplierSelect) return;

    if (categoriesData.length === 0) {
        const categories = await api('GET', '/products/categories');
        categoriesData = Array.isArray(categories) ? categories : [];
    }
    if (suppliersData.length === 0) {
        const suppliers = await api('GET', '/products/suppliers');
        suppliersData = Array.isArray(suppliers) ? suppliers : [];
    }

    categorySelect.innerHTML = ['<option value="">Select category</option>', ...categoriesData.map((c) => `<option value="${c.id}">${c.name}</option>`)].join('');
    supplierSelect.innerHTML = ['<option value="">Select supplier</option>', ...suppliersData.map((s) => `<option value="${s.id}">${s.name}</option>`)].join('');

    if (product) {
        categorySelect.value = product.category_id != null ? String(product.category_id) : '';
        supplierSelect.value = product.supplier_id != null ? String(product.supplier_id) : '';
    }
}

async function submitProductForm(e) {
    e.preventDefault();
    const form = e.target;

    const id = form.querySelector('#product-id').value;
    const payload = {
        name: form.querySelector('#product-name').value.trim(),
        sku: form.querySelector('#product-sku').value.trim().toUpperCase(),
        price: parseFloat(form.querySelector('#product-price').value),
        category_id: parseInt(form.querySelector('#product-category').value, 10),
        supplier_id: parseInt(form.querySelector('#product-supplier').value, 10),
    };

    if (!payload.name || !payload.sku || !Number.isFinite(payload.price) || payload.price <= 0 || !Number.isInteger(payload.category_id) || !Number.isInteger(payload.supplier_id)) {
        showToast('Please fill all fields with valid values.', 'error');
        return;
    }

    try {
        if (id) {
            await api('PUT', `/products/${id}`, payload);
            showToast('Product updated successfully.', 'success');
        } else {
            await api('POST', '/products/', payload);
            showToast('Product created successfully.', 'success');
        }

        document.getElementById('product-modal').classList.add('hidden');
        await window.initProductsPage();
    } catch (err) {
        showToast(`Save failed: ${err.message}`, 'error');
    }
}

async function deleteProduct(productId, triggerBtn = null) {
    if (!confirm('Delete this product?')) return;
    if (triggerBtn) {
        triggerBtn.disabled = true;
        triggerBtn.textContent = 'Deleting...';
    }
    try {
        await api('DELETE', `/products/${productId}`);
        showToast('Product deleted successfully.', 'success');
        await window.initProductsPage();
    } catch (err) {
        showToast(`Delete failed: ${err.message}`, 'error');
        if (triggerBtn) {
            triggerBtn.disabled = false;
            triggerBtn.textContent = 'Delete';
        }
    }
}
