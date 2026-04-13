// --- E-Commerce Inventory Management - Audit Log Page Logic ---

let auditLogsData = [];

window.initAuditLogPage = async function() {
    const container = document.getElementById('audit-log-table-container');
    if (!container) return;

    container.innerHTML = renderTableSkeleton(10, 5);

    try {
        auditLogsData = await api('GET', '/reports/audit-log');
        renderAuditLogTable(auditLogsData);
        setupAuditListeners();
        updateAuditCount(auditLogsData.length);
    } catch (error) {
        console.error('Failed to load audit log:', error);
        container.innerHTML = '<p class="text-danger">Could not load audit log.</p>';
    }
};

function renderAuditLogTable(logs) {
    const container = document.getElementById('audit-log-table-container');
    if (!logs || logs.length === 0) {
        container.innerHTML = '<p>No audit log entries found.</p>';
        return;
    }

    const tableHtml = `
        <table class="data-table">
            <thead>
                <tr>
                    <th>Timestamp</th>
                    <th>User</th>
                    <th>Action</th>
                    <th>Table</th>
                    <th>Record ID</th>
                </tr>
            </thead>
            <tbody>
                ${logs.map((log) => `
                    <tr>
                        <td>${new Date(log.timestamp).toLocaleString()}</td>
                        <td>${log.user_name || 'System'}</td>
                        <td>${log.action}</td>
                        <td>${log.table_name}</td>
                        <td>${log.record_id}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
    container.innerHTML = tableHtml;
    updateAuditCount((logs || []).length);
}

function setupAuditListeners() {
    const search = document.getElementById('audit-search');
    const tableFilter = document.getElementById('audit-table-filter');
    const exportBtn = document.getElementById('audit-export-btn');

    if (search) search.oninput = applyAuditFilters;
    if (tableFilter) tableFilter.onchange = applyAuditFilters;
    if (exportBtn) exportBtn.onclick = exportAuditCsv;
}

function applyAuditFilters() {
    const term = document.getElementById('audit-search').value.trim().toLowerCase();
    const table = document.getElementById('audit-table-filter').value;

    const filtered = auditLogsData.filter((log) => {
        const text = `${log.user_name || 'system'} ${log.action} ${log.table_name} ${log.record_id}`.toLowerCase();
        const matchesTerm = text.includes(term);
        const matchesTable = table === 'all' ? true : log.table_name === table;
        return matchesTerm && matchesTable;
    });

    renderAuditLogTable(filtered);
}

function updateAuditCount(count) {
    const badge = document.getElementById('audit-count');
    if (badge) {
        badge.textContent = String(count);
    }
}

function exportAuditCsv() {
    const logs = auditLogsData || [];
    const header = ['timestamp', 'user_name', 'action', 'table_name', 'record_id'];
    const csv = [
        header.join(','),
        ...logs.map((log) => header.map((key) => csvEscape(log[key])).join(',')),
    ].join('\n');

    downloadCsv(csv, 'audit-log.csv');
}

function csvEscape(value) {
    const text = value == null ? '' : String(value);
    if (/[,"\n]/.test(text)) {
        return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
}

function downloadCsv(csvContent, filename) {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}
