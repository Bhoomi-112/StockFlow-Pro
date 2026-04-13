// --- E-Commerce Inventory Management - Users Page Logic ---

let usersData = [];

window.initUsersPage = async function() {
    const container = document.getElementById('users-table-container');
    if (!container) return;

    container.innerHTML = renderTableSkeleton(8, 4);

    try {
        usersData = await api('GET', '/users');
        renderUsersTable(usersData);
        setupUserEventListeners();
    } catch (error) {
        console.error('Failed to load users:', error);
        container.innerHTML = '<p class="text-danger">Could not load users.</p>';
    }
};

function renderUsersTable(users) {
    const container = document.getElementById('users-table-container');
    if (!users || users.length === 0) {
        container.innerHTML = '<p>No users found.</p>';
        return;
    }

    const tableHtml = `
        <table class="data-table">
            <thead>
                <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Created</th>
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>
                ${users.map((user) => `
                    <tr data-id="${user.id}" data-role="${user.role}">
                        <td>${user.name}</td>
                        <td>${user.email}</td>
                        <td>
                            <select class="role-select" data-id="${user.id}">
                                <option value="viewer" ${user.role === 'viewer' ? 'selected' : ''}>Viewer</option>
                                <option value="manager" ${user.role === 'manager' ? 'selected' : ''}>Manager</option>
                                <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Admin</option>
                            </select>
                        </td>
                        <td>${user.created_at ? new Date(user.created_at).toLocaleDateString() : 'N/A'}</td>
                        <td>
                            <div class="action-buttons">
                                <button class="btn btn-sm btn-action btn-edit-user" data-id="${user.id}">Edit</button>
                                <button class="btn btn-sm btn-action btn-delete-user" data-id="${user.id}">Delete</button>
                            </div>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
    container.innerHTML = tableHtml;
}

function setupUserEventListeners() {
    const container = document.getElementById('users-table-container');
    const searchInput = document.getElementById('users-search');
    const roleFilter = document.getElementById('users-role-filter');
    const addUserBtn = document.getElementById('add-user-btn');
    const userModal = document.getElementById('user-modal');
    const closeBtn = document.getElementById('user-modal-close-btn');
    const userForm = document.getElementById('user-form');

    searchInput.oninput = applyUserFilters;
    roleFilter.onchange = applyUserFilters;

    addUserBtn.onclick = () => openUserModal();
    closeBtn.onclick = () => userModal.classList.add('hidden');
    userModal.onclick = (e) => {
        if (e.target === userModal) userModal.classList.add('hidden');
    };

    userForm.onsubmit = submitUserForm;

    container.addEventListener('change', async (e) => {
        if (!e.target.classList.contains('role-select')) return;

        const select = e.target;
        const userId = select.dataset.id;
        const newRole = select.value;
        const previousRole = select.dataset.previousRole || usersData.find((u) => String(u.id) === String(userId))?.role || 'viewer';

        if (!confirm(`Change this user's role to ${newRole}?`)) {
            select.value = previousRole;
            return;
        }

        select.disabled = true;

        try {
            await api('PUT', `/users/${userId}/role?role=${newRole}`);
            showToast('User role updated successfully.', 'success');
            select.dataset.previousRole = newRole;
            initUsersPage();
        } catch (error) {
            showToast('Failed to update role.', 'error');
            select.disabled = false;
            select.value = previousRole;
        }
    });

    container.addEventListener('click', async (e) => {
        if (e.target.classList.contains('btn-edit-user')) {
            const userId = e.target.dataset.id;
            const user = usersData.find((row) => String(row.id) === String(userId));
            if (user) openUserModal(user);
            return;
        }

        if (!e.target.classList.contains('btn-delete-user')) return;

        const deleteBtn = e.target;
        const userId = e.target.dataset.id;
        if (confirm('Are you sure you want to delete this user?')) {
            deleteBtn.disabled = true;
            deleteBtn.textContent = 'Deleting...';
            try {
                await api('DELETE', `/users/${userId}`);
                showToast('User deleted.', 'success');
                initUsersPage();
            } catch (error) {
                console.error('Delete user failed:', error);
                showToast('Failed to delete user.', 'error');
                deleteBtn.disabled = false;
                deleteBtn.textContent = 'Delete';
            }
        }
    });
}

function applyUserFilters() {
    const search = document.getElementById('users-search').value.trim().toLowerCase();
    const role = document.getElementById('users-role-filter').value;

    const filtered = usersData.filter((user) => {
        const matchesSearch = user.name.toLowerCase().includes(search) || user.email.toLowerCase().includes(search);
        const matchesRole = role === 'all' ? true : user.role === role;
        return matchesSearch && matchesRole;
    });

    renderUsersTable(filtered);
}

function openUserModal(user = null) {
    const modal = document.getElementById('user-modal');
    const title = document.getElementById('user-modal-title');
    const form = document.getElementById('user-form');

    form.reset();
    document.getElementById('user-id').value = '';

    if (user) {
        title.textContent = 'Edit User';
        document.getElementById('user-id').value = user.id;
        document.getElementById('user-name').value = user.name;
        document.getElementById('user-email').value = user.email;
        document.getElementById('user-role').value = user.role;
    } else {
        title.textContent = 'Add User';
    }

    modal.classList.remove('hidden');
}

async function submitUserForm(e) {
    e.preventDefault();

    const userId = document.getElementById('user-id').value;
    const name = document.getElementById('user-name').value.trim();
    const email = document.getElementById('user-email').value.trim();
    const role = document.getElementById('user-role').value;
    const submitBtn = document.getElementById('user-submit-btn');

    if (name.length < 2) {
        showToast('Name must be at least 2 characters.', 'error');
        return;
    }

    if (!email.includes('@')) {
        showToast('Please enter a valid email address.', 'error');
        return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving...';

    try {
        if (userId) {
            await api('PUT', `/users/${userId}`, { name, email, role });
            showToast('User updated successfully.', 'success');
        } else {
            await api('POST', '/users', { name, email, role });
            showToast('User created successfully.', 'success');
        }

        document.getElementById('user-modal').classList.add('hidden');
        initUsersPage();
    } catch (error) {
        console.error('Failed to save user:', error);
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Save User';
    }
}
