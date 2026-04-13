const API_BASE_URL = 'http://127.0.0.1:8000';
const TEMPLATE_VERSION = '20260413v';

async function api(method, path, body = null) {
    const headers = new Headers({ Accept: 'application/json' });
    const options = { method, headers };

    if (body != null) {
        headers.set('Content-Type', 'application/json');
        options.body = JSON.stringify(body);
    }

    const response = await fetch(API_BASE_URL + path, options);
    const text = await response.text();
    const data = text ? JSON.parse(text) : null;

    if (!response.ok) {
        const detail = data && data.detail ? data.detail : `HTTP ${response.status}`;
        throw new Error(detail);
    }

    return data;
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
}

function renderTableSkeleton(rows = 8, cols = 5) {
    const header = Array.from({ length: cols }, () => '<th><span class="skeleton-line" style="width:70%"></span></th>').join('');
    const body = Array.from({ length: rows }, () => `<tr>${Array.from({ length: cols }, () => '<td><span class="skeleton-line"></span></td>').join('')}</tr>`).join('');
    return `<table class="data-table"><thead><tr>${header}</tr></thead><tbody>${body}</tbody></table>`;
}

function normalizePath(path) {
    let p = String(path || '').trim();
    if (!p) return '/dashboard';
    if (p.startsWith('#')) p = p.slice(1);
    p = p.split('?')[0].trim();
    if (!p.startsWith('/')) p = `/${p}`;
    if (p.length > 1) p = p.replace(/\/+$/g, '');

    const aliases = {
        '/product': '/products',
        '/home': '/dashboard'
    };
    return aliases[p] || p;
}

function updateActiveLink(path) {
    document.querySelectorAll('.sidebar-nav a').forEach((link) => {
        link.classList.toggle('active', link.getAttribute('href') === `#${path}`);
    });
}

const routes = {
    '/dashboard': { template: 'templates/dashboard.html', init: 'initDashboardPage' },
    '/products': { template: 'templates/products.html', init: 'initProductsPage' },
    '/inventory': { template: 'templates/inventory.html', init: 'initInventoryPage' },
    '/orders': { template: 'templates/orders.html', init: 'initOrdersPage' },
    '/reports': { template: 'templates/reports.html', init: 'initReportsPage' },
    '/users': { template: 'templates/users.html', init: 'initUsersPage' },
    '/audit-log': { template: 'templates/audit.html', init: 'initAuditLogPage' },
    '/404': { template: 'templates/404.html', init: null }
};

function resolveInitialPath() {
    const hashPath = normalizePath(window.location.hash);
    if (window.location.hash && routes[hashPath]) {
        return hashPath;
    }

    let pathname = String(window.location.pathname || '/').trim();
    pathname = pathname.replace(/\/index\.html$/i, '');
    const pathFromLocation = normalizePath(pathname);
    if (routes[pathFromLocation]) {
        return pathFromLocation;
    }

    return '/dashboard';
}

async function navigateTo(path, updateHash = true) {
    const normalized = normalizePath(path);
    const route = routes[normalized] || routes['/404'];

    if (updateHash && window.location.hash !== `#${normalized}`) {
        window.location.hash = normalized;
    }

    const response = await fetch(`${route.template}?v=${TEMPLATE_VERSION}`, { cache: 'no-store' });
    const html = await response.text();

    const view = document.getElementById('view');
    view.innerHTML = html;
    updateActiveLink(normalized);

    const initFn = route.init ? window[route.init] : null;
    if (typeof initFn === 'function') {
        await initFn();
    }
}

function router() {
    const path = normalizePath(window.location.hash);
    navigateTo(path, false).catch((err) => {
        const view = document.getElementById('view');
        if (view) view.innerHTML = `<p class="text-danger">Routing error: ${err.message}</p>`;
    });
}

document.addEventListener('DOMContentLoaded', () => {
    const userProfile = document.getElementById('user-profile');
    if (userProfile) userProfile.textContent = 'Guest';

    document.body.addEventListener('click', (e) => {
        const link = e.target.closest('[data-link]');
        if (!link) return;
        e.preventDefault();
        navigateTo(link.getAttribute('href') || '#/dashboard').catch((err) => {
            showToast(err.message, 'error');
        });
    });

    const initialPath = resolveInitialPath();
    if (window.location.hash !== `#${initialPath}`) {
        window.location.hash = initialPath;
    }
    navigateTo(initialPath, false).catch((err) => {
        const view = document.getElementById('view');
        if (view) view.innerHTML = `<p class="text-danger">Routing error: ${err.message}</p>`;
    });
});

window.addEventListener('hashchange', router);
