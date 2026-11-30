const API_ADMIN = (window.location.protocol.startsWith('http') && window.location.port === '3000')
    ? '/api/admin'
    : 'http://127.0.0.1:3000/api/admin';

const MESES_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGO = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

const state = {
    page: 'inicio',
    selectedMonth: 'all',
    globalSearch: '',
    // Inicio
    dashboardData: null,
    // Productos
    productosData: null,
    prodTab: 'todos',
    prodSearch: '',
    prodCategory: 'all',
    prodStatus: 'all',
    prodPage: 1,
    // Clientes
    clientesData: null,
    cliTab: 'todos',
    cliSearch: '',
    cliStatus: 'all',
    cliDateFilter: 'all',
    cliPage: 1,
    // Pedidos
    pedidosData: null,
    pedTab: 'todos',
    pedSearch: '',
    pedPage: 1,
    // Envios
    enviosData: null,
    envSearch: '',
    // Pagos
    pagosData: null,
    pagoTab: 'pagos',
    // Reportes
    reportesData: null,
    // Mantenimientos
    mantData: null,
    mantTab: 'categorias'
};

const PAGE_SIZE = 6;

// ========================================================
// HELPERS
// ========================================================
function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function formatMoney(num) {
    const val = Number(num || 0);
    return 'RD$ ' + val.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function formatDate(dateStr) {
    if (!dateStr) return 'Sin fecha';
    const parts = String(dateStr).slice(0, 10).split('-');
    if (parts.length !== 3) return dateStr;
    const [y, m, d] = parts;
    const mes = MESES_ES[parseInt(m, 10) - 1] || m;
    return `${parseInt(d, 10)} ${mes} ${y}`;
}

function formatMonthLabel(ym) {
    if (!ym || ym === 'all') return 'Todos los meses';
    const [y, m] = ym.split('-');
    const mes = MESES_LARGO[parseInt(m, 10) - 1] || m;
    return `${mes} ${y}`;
}

function padCode(prefix, id, len = 3) {
    return `${prefix}-${String(id).padStart(len, '0')}`;
}

function getOrderBadgeClass(estado) {
    const s = (estado || '').toLowerCase();
    if (s.includes('entregado') || s.includes('facturado')) return 'badge-success';
    if (s.includes('camino') || s.includes('enviado') || s.includes('proceso')) return 'badge-info';
    if (s.includes('pendiente')) return 'badge-warn';
    if (s.includes('cancel')) return 'badge-danger';
    return 'badge-gray';
}

function getProductBadgeClass(estado) {
    if (estado === 'Disponible') return 'badge-success';
    if (estado === 'Stock bajo') return 'badge-warn';
    return 'badge-danger';
}

function showToast(msg, isError = false) {
    const el = document.getElementById('dashToast');
    el.textContent = msg;
    el.className = 'dash-toast show' + (isError ? ' error' : '');
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => {
        el.classList.remove('show');
    }, 3000);
}

async function apiFetch(path, options = {}) {
    const res = await fetch(`${API_ADMIN}${path}`, {
        headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
        ...options
    });
    const data = await res.json();
    if (!res.ok) {
        throw new Error(data.error || data.message || 'Error de comunicación con el servidor');
    }
    return data;
}

function exportCSV(filename, headers, rows) {
    const escapeCsv = (v) => {
        const s = v === null || v === undefined ? '' : String(v);
        return `"${s.replace(/"/g, '""')}"`;
    };
    const csv = [headers.map(escapeCsv).join(',')]
        .concat(rows.map(r => r.map(escapeCsv).join(',')))
        .join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Archivo ${filename} exportado.`);
}

function openModal(title, bodyHtml, footHtml = '') {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = bodyHtml;
    document.getElementById('modalFoot').innerHTML = footHtml;
    document.getElementById('appModal').classList.add('open');
}

function closeModal() {
    document.getElementById('appModal').classList.remove('open');
}

function toggleSidebar(open) {
    document.getElementById('sidebar').classList.toggle('open', open);
    document.getElementById('sidebarOverlay').classList.toggle('open', open);
}

function cerrarSesionAdmin() {
    localStorage.removeItem('novaMindUser');
    window.location.href = 'sesion.html';
}

function loadTopUser() {
    try {
        const raw = localStorage.getItem('novaMindUser');
        if (!raw) return;
        const u = JSON.parse(raw);
        if (u.nombre) {
            document.getElementById('topUserName').textContent = u.nombre;
        }
        if (u.rol) {
            document.getElementById('topUserRole').textContent = u.rol === 'Empleado' ? 'Administrador' : u.rol;
        }
    } catch (_) { /* ignore */ }
}

function handleGlobalSearch(val) {
    state.globalSearch = val.trim().toLowerCase();
    if (state.page === 'productos') {
        state.prodSearch = val.trim();
        state.prodPage = 1;
        renderProductos();
    } else if (state.page === 'clientes') {
        state.cliSearch = val.trim();
        state.cliPage = 1;
        renderClientes();
    } else if (state.page === 'pedidos') {
        state.pedSearch = val.trim();
        state.pedPage = 1;
        renderPedidos();
    } else if (state.page === 'inicio' && state.dashboardData) {
        renderInicio();
    }
}

// ========================================================
// NAVEGACIÓN
// ========================================================
function navigateTo(page) {
    state.page = page;
    toggleSidebar(false);
    document.querySelectorAll('#sidebarNav .nav-item').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.page === page);
    });
    loadCurrentPage();
}

async function loadCurrentPage() {
    const container = document.getElementById('pageContent');
    container.innerHTML = '<div class="empty-state">Cargando datos reales de NovaMind...</div>';
    try {
        switch (state.page) {
            case 'inicio':
                state.dashboardData = await apiFetch(`/dashboard?month=${encodeURIComponent(state.selectedMonth)}`);
                renderInicio();
                break;
            case 'productos':
                state.productosData = await apiFetch('/productos');
                renderProductos();
                break;
            case 'clientes':
                state.clientesData = await apiFetch('/clientes');
                renderClientes();
                break;
            case 'pedidos':
                state.pedidosData = await apiFetch(`/pedidos?month=${encodeURIComponent(state.selectedMonth)}`);
                renderPedidos();
                break;
            case 'envios':
                state.enviosData = await apiFetch('/envios');
                renderEnvios();
                break;
            case 'pagos':
                state.pagosData = await apiFetch('/pagos');
                renderPagos();
                break;
            case 'reportes':
                state.reportesData = await apiFetch('/reportes');
                renderReportes();
                break;
            case 'mantenimientos':
                state.mantData = await apiFetch('/mantenimientos');
                renderMantenimientos();
                break;
        }
    } catch (err) {
        container.innerHTML = `
            <div class="card">
                <div class="empty-state">
                    <strong>No se pudieron cargar los datos de SQL Server.</strong><br>
                    ${escapeHtml(err.message)}<br><br>
                    <button class="btn-primary" onclick="loadCurrentPage()">Reintentar conexión</button>
                </div>
            </div>`;
    }
}

function renderMonthSelectOptions(months) {
    const opts = [`<option value="all" ${state.selectedMonth === 'all' ? 'selected' : ''}>Todos los meses</option>`];
    const uniqueMonths = Array.from(new Set(months || []));
    uniqueMonths.forEach(ym => {
        opts.push(`<option value="${escapeHtml(ym)}" ${state.selectedMonth === ym ? 'selected' : ''}>${escapeHtml(formatMonthLabel(ym))}</option>`);
    });
    return opts.join('');
}

function changeMonthFilter(val) {
    state.selectedMonth = val;
    state.pedPage = 1;
    loadCurrentPage();
}

// ========================================================
// 1. INICIO
// ========================================================
function renderInicio() {
    const data = state.dashboardData;
    const k = data.kpis || {};
    const q = state.globalSearch;

    const recentFiltered = (data.pedidosRecientes || []).filter(r => {
        if (!q) return true;
        return String(r.ID_Pedido).includes(q)
            || (r.Cliente || '').toLowerCase().includes(q)
            || (r.Producto || '').toLowerCase().includes(q)
            || (r.Estado || '').toLowerCase().includes(q);
    });

    const catHtml = (data.ventasPorCategoria || []).length
        ? data.ventasPorCategoria.map(c => `
            <div class="category-row">
                <div class="category-row-top">
                    <span>${escapeHtml(c.categoria)}</span>
                    <strong>${c.porcentaje} %</strong>
                </div>
                <div class="category-bar-bg">
                    <div class="category-bar-fill" style="width:${Math.min(100, c.porcentaje)}%"></div>
                </div>
            </div>`).join('')
        : '<div class="empty-state">Sin ventas por categoría registradas en este período.</div>';

    const recentRows = recentFiltered.length
        ? recentFiltered.map(r => `
            <tr>
                <td class="cell-id">${r.ID_Pedido}</td>
                <td>${escapeHtml(r.Cliente || '—')}</td>
                <td>${escapeHtml(r.Producto || '—')}</td>
                <td>${r.Cantidad || 0}</td>
                <td>${formatDate(r.Fecha)}</td>
                <td><span class="badge ${getOrderBadgeClass(r.Estado)}">${escapeHtml(r.Estado)}</span></td>
                <td class="cell-money">${formatMoney(r.Total)}</td>
            </tr>`).join('')
        : '<tr><td colspan="7" class="empty-state">No hay pedidos recientes para este filtro.</td></tr>';

    document.getElementById('pageContent').innerHTML = `
        <div class="page-header">
            <div>
                <h2 class="page-heading">¡Bienvenido a NovaMind!</h2>
                <p class="page-subtitle">Resumen en tiempo real conectado a la base de datos NovaMind.</p>
            </div>
            <div class="page-actions">
                <div class="date-select-wrap">
                    <span>📅</span>
                    <select onchange="changeMonthFilter(this.value)">
                        ${renderMonthSelectOptions(data.mesesDisponibles)}
                    </select>
                </div>
                <button class="btn-primary" onclick="exportDashboardCSV()">⬇ Exportar</button>
            </div>
        </div>

        <div class="kpi-grid">
            <div class="kpi-card">
                <div class="kpi-label">Total de productos</div>
                <div class="kpi-value">${Number(k.totalProductos || 0).toLocaleString()}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Total de clientes</div>
                <div class="kpi-value">${Number(k.totalClientes || 0).toLocaleString()}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Total de pedidos</div>
                <div class="kpi-value">${Number(k.totalPedidos || 0).toLocaleString()}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">${state.selectedMonth === 'all' ? 'Ventas totales' : 'Ventas del mes'}</div>
                <div class="kpi-value">${formatMoney(k.ventasMes || 0)}</div>
            </div>
        </div>

        <div class="charts-grid">
            <div class="card">
                <div class="card-header">
                    <div class="card-title">Evolución de ventas</div>
                    <span class="card-subtitle">${escapeHtml(formatMonthLabel(state.selectedMonth))}</span>
                </div>
                <div class="chart-container" id="salesChartWrap">
                    ${buildSalesSvgChart(data.evolucionVentas || [])}
                    <div class="chart-tooltip" id="chartTooltip"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header">
                    <div class="card-title">Ventas por categoría</div>
                </div>
                <div class="category-list">
                    ${catHtml}
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header">
                <div class="card-title">Pedidos recientes</div>
                <button class="link-action" onclick="navigateTo('pedidos')">Ver todos los pedidos →</button>
            </div>
            <div class="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>Pedido</th>
                            <th>Cliente</th>
                            <th>Producto</th>
                            <th>Cantidad</th>
                            <th>Fecha</th>
                            <th>Estado</th>
                            <th>Total</th>
                        </tr>
                    </thead>
                    <tbody>${recentRows}</tbody>
                </table>
            </div>
        </div>
    `;
}

function buildSalesSvgChart(series) {
    if (!series || series.length === 0) {
        return '<div class="empty-state">No hay ventas registradas para graficar en este período.</div>';
    }
    const width = 660;
    const height = 220;
    const padL = 62;
    const padR = 16;
    const padT = 18;
    const padB = 34;
    const innerW = width - padL - padR;
    const innerH = height - padT - padB;

    const maxVal = Math.max(...series.map(d => Number(d.total || 0)), 1000);
    const niceMax = Math.ceil(maxVal / 10000) * 10000 || maxVal;
    const steps = 3;

    let gridSvg = '';
    for (let i = 0; i <= steps; i++) {
        const val = (niceMax / steps) * i;
        const y = padT + innerH - (innerH * (i / steps));
        const label = val === 0 ? '0' : (val >= 1000 ? `${Math.round(val / 1000)} mil` : String(Math.round(val)));
        gridSvg += `
            <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="#e2e8f0" stroke-width="1" />
            <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#64748b">${label}</text>
        `;
    }

    const slotW = innerW / series.length;
    const barW = Math.min(34, Math.max(12, slotW * 0.56));

    let barsSvg = '';
    series.forEach((d, idx) => {
        const val = Number(d.total || 0);
        const barH = Math.max(3, (val / niceMax) * innerH);
        const x = padL + idx * slotW + (slotW - barW) / 2;
        const y = padT + innerH - barH;
        const shortDate = formatDate(d.fecha).replace(/\s\d{4}$/, '');
        const showLabel = series.length <= 10 || idx % 2 === 0 || idx === series.length - 1;
        barsSvg += `
            <rect x="${x}" y="${y}" width="${barW}" height="${barH}" rx="2" fill="#2f66cc"
                style="cursor:pointer; transition: opacity 0.15s;"
                onmouseenter="showBarTooltip(event, '${escapeHtml(formatDate(d.fecha))}', '${formatMoney(val)}', ${d.cantidadPedidos || 0})"
                onmouseleave="hideBarTooltip()" />
            ${showLabel ? `<text x="${x + barW / 2}" y="${height - 10}" text-anchor="middle" font-size="11" fill="#64748b">${escapeHtml(shortDate)}</text>` : ''}
        `;
    });

    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="100%" preserveAspectRatio="none">${gridSvg}${barsSvg}</svg>`;
}

function showBarTooltip(evt, dateLabel, moneyLabel, count) {
    const wrap = document.getElementById('salesChartWrap');
    const tip = document.getElementById('chartTooltip');
    if (!wrap || !tip) return;
    const rect = wrap.getBoundingClientRect();
    tip.innerHTML = `<strong>${dateLabel}</strong><br>${moneyLabel} (${count} pedido${count === 1 ? '' : 's'})`;
    tip.style.left = Math.min(rect.width - 170, Math.max(10, evt.clientX - rect.left + 10)) + 'px';
    tip.style.top = Math.max(6, evt.clientY - rect.top - 48) + 'px';
    tip.style.opacity = '1';
}

function hideBarTooltip() {
    const tip = document.getElementById('chartTooltip');
    if (tip) tip.style.opacity = '0';
}

function exportDashboardCSV() {
    if (!state.dashboardData) return;
    const rows = (state.dashboardData.pedidosRecientes || []).map(r => [
        r.ID_Pedido, r.Cliente, r.Producto, r.Cantidad, r.Fecha, r.Estado, r.Total
    ]);
    exportCSV('novamind_resumen_pedidos.csv', ['Pedido', 'Cliente', 'Producto', 'Cantidad', 'Fecha', 'Estado', 'Total'], rows);
}

// ========================================================
// 2. PRODUCTOS
// ========================================================
function getFilteredProductos() {
    const all = (state.productosData && state.productosData.productos) || [];
    const q = state.prodSearch.toLowerCase();
    return all.filter(p => {
        if (state.prodTab === 'disponibles' && p.Estado !== 'Disponible') return false;
        if (state.prodTab === 'stock_bajo' && p.Estado !== 'Stock bajo') return false;
        if (state.prodTab === 'agotados' && p.Estado !== 'Agotado') return false;
        if (state.prodCategory !== 'all' && String(p.ID_Categoria) !== state.prodCategory) return false;
        if (state.prodStatus !== 'all' && p.Estado !== state.prodStatus) return false;
        if (q) {
            const code = padCode('NVM-PRD', p.ID_Producto).toLowerCase();
            if (!(p.Nombre || '').toLowerCase().includes(q)
                && !code.includes(q)
                && !String(p.ID_Producto).includes(q)
                && !(p.Marca || '').toLowerCase().includes(q)) return false;
        }
        return true;
    });
}

function renderProductos() {
    const all = (state.productosData && state.productosData.productos) || [];
    const cats = (state.productosData && state.productosData.categorias) || [];
    const total = all.length;
    const lowCount = all.filter(p => p.Estado === 'Stock bajo').length;
    const outCount = all.filter(p => p.Estado === 'Agotado').length;
    const dispCount = all.filter(p => p.Estado === 'Disponible').length;

    const filtered = getFilteredProductos();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (state.prodPage > totalPages) state.prodPage = totalPages;
    const start = (state.prodPage - 1) * PAGE_SIZE;
    const pageRows = filtered.slice(start, start + PAGE_SIZE);

    const catOptions = [`<option value="all">Categoría: todas</option>`]
        .concat(cats.map(c => `<option value="${c.ID_Categoria}" ${state.prodCategory === String(c.ID_Categoria) ? 'selected' : ''}>${escapeHtml(c.Nombre)}</option>`))
        .join('');

    const rowsHtml = pageRows.length
        ? pageRows.map(p => {
            const stockClass = p.Stock <= 0 ? 'stock-out' : (p.Estado === 'Stock bajo' ? 'stock-low' : 'stock-ok');
            return `
            <tr>
                <td>
                    <div class="cell-main">${escapeHtml(p.Nombre)}</div>
                    <div class="cell-sub">${padCode('NVM-PRD', p.ID_Producto)} · ${escapeHtml(p.Marca || 'Genérica')}</div>
                </td>
                <td>${escapeHtml(p.Categoria)}</td>
                <td class="cell-money">${formatMoney(p.Precio)}</td>
                <td class="${stockClass}">${p.Stock} uds.</td>
                <td><span class="badge ${getProductBadgeClass(p.Estado)}">${escapeHtml(p.Estado)}</span></td>
                <td>
                    <div class="action-links">
                        <button class="btn-link" onclick="openProductoDetail(${p.ID_Producto})">Ver detalle</button>
                        <button class="btn-link" onclick="openProductoModal(${p.ID_Producto})">Editar</button>
                    </div>
                </td>
            </tr>`;
        }).join('')
        : '<tr><td colspan="6" class="empty-state">No se encontraron productos con estos filtros.</td></tr>';

    document.getElementById('pageContent').innerHTML = `
        <div class="page-header">
            <div>
                <h2 class="page-heading">Productos</h2>
                <p class="page-subtitle">Administra tu catálogo, precios y existencias reales.</p>
            </div>
            <div class="page-actions">
                <button class="btn-primary" onclick="exportProductosCSV()">⬇ Exportar</button>
                <button class="btn-primary" onclick="openProductoModal(null)">+ Nuevo producto</button>
            </div>
        </div>

        <div class="kpi-grid">
            <div class="kpi-card">
                <div class="kpi-label">Total de productos</div>
                <div class="kpi-value navy">${total}</div>
                <div class="kpi-sub">Registrados en el catálogo</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Categorías</div>
                <div class="kpi-value navy">${cats.length}</div>
                <div class="kpi-sub">${escapeHtml(cats.slice(0, 4).map(c => c.Nombre).join(', '))}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Stock bajo</div>
                <div class="kpi-value amber">${lowCount}</div>
                <div class="kpi-sub">Por debajo del mínimo</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Agotados</div>
                <div class="kpi-value red">${outCount}</div>
                <div class="kpi-sub">Sin existencias</div>
            </div>
        </div>

        <div class="card">
            <div class="table-toolbar">
                <div>
                    <div class="card-title">Catálogo de productos</div>
                    <div class="card-subtitle">Consulta y actualiza tu inventario</div>
                </div>
                <div class="filter-controls">
                    <div class="search-box" style="width:230px; display:block;">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                        <input type="text" placeholder="Buscar por nombre o ID..." value="${escapeHtml(state.prodSearch)}" oninput="state.prodSearch=this.value; state.prodPage=1; renderProductos()">
                    </div>
                    <select class="filter-select" onchange="state.prodCategory=this.value; state.prodPage=1; renderProductos()">
                        ${catOptions}
                    </select>
                    <select class="filter-select" onchange="state.prodStatus=this.value; state.prodPage=1; renderProductos()">
                        <option value="all" ${state.prodStatus === 'all' ? 'selected' : ''}>Estado: todos</option>
                        <option value="Disponible" ${state.prodStatus === 'Disponible' ? 'selected' : ''}>Disponible</option>
                        <option value="Stock bajo" ${state.prodStatus === 'Stock bajo' ? 'selected' : ''}>Stock bajo</option>
                        <option value="Agotado" ${state.prodStatus === 'Agotado' ? 'selected' : ''}>Agotado</option>
                    </select>
                </div>
            </div>

            <div class="tabs-bar">
                <button class="tab-btn ${state.prodTab === 'todos' ? 'active' : ''}" onclick="state.prodTab='todos'; state.prodPage=1; renderProductos()">Todos (${total})</button>
                <button class="tab-btn ${state.prodTab === 'disponibles' ? 'active' : ''}" onclick="state.prodTab='disponibles'; state.prodPage=1; renderProductos()">Disponibles (${dispCount})</button>
                <button class="tab-btn ${state.prodTab === 'stock_bajo' ? 'active' : ''}" onclick="state.prodTab='stock_bajo'; state.prodPage=1; renderProductos()">Stock bajo (${lowCount})</button>
                <button class="tab-btn ${state.prodTab === 'agotados' ? 'active' : ''}" onclick="state.prodTab='agotados'; state.prodPage=1; renderProductos()">Agotados (${outCount})</button>
            </div>

            <div class="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>Producto / ID</th>
                            <th>Categoría</th>
                            <th>Precio de venta</th>
                            <th>Existencias</th>
                            <th>Estado</th>
                            <th>Acciones</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>

            ${renderPagination(filtered.length, start, pageRows.length, state.prodPage, totalPages, 'productos', 'setProdPage')}
        </div>
    `;
}

function setProdPage(p) {
    state.prodPage = p;
    renderProductos();
}

function openProductoDetail(id) {
    const p = (state.productosData.productos || []).find(x => x.ID_Producto === id);
    if (!p) return;
    openModal(`Detalle de producto · ${padCode('NVM-PRD', p.ID_Producto)}`, `
        <div class="detail-list">
            <div class="detail-item"><span>Nombre</span><strong>${escapeHtml(p.Nombre)}</strong></div>
            <div class="detail-item"><span>Marca</span><strong>${escapeHtml(p.Marca || '—')}</strong></div>
            <div class="detail-item"><span>Categoría</span><strong>${escapeHtml(p.Categoria)}</strong></div>
            <div class="detail-item"><span>Proveedor</span><strong>${escapeHtml(p.Proveedor)}</strong></div>
            <div class="detail-item"><span>Precio de venta</span><strong>${formatMoney(p.Precio)}</strong></div>
            <div class="detail-item"><span>Existencias / Mínimo</span><strong>${p.Stock} uds. (mín. ${p.StockMinimo})</strong></div>
        </div>
        <div class="detail-item">
            <span>Descripción</span>
            <strong>${escapeHtml(p.Descripcion || 'Sin descripción registrada.')}</strong>
        </div>
    `, `
        <button class="btn-outline" onclick="closeModal()">Cerrar</button>
        <button class="btn-primary" onclick="closeModal(); openProductoModal(${p.ID_Producto})">Editar producto</button>
    `);
}

function openProductoModal(id) {
    const isEdit = id !== null;
    const p = isEdit ? (state.productosData.productos || []).find(x => x.ID_Producto === id) : {};
    const cats = state.productosData.categorias || [];
    const provs = state.productosData.proveedores || [];

    const catOpts = cats.map(c => `<option value="${c.ID_Categoria}" ${p.ID_Categoria === c.ID_Categoria ? 'selected' : ''}>${escapeHtml(c.Nombre)}</option>`).join('');
    const provOpts = provs.map(pr => `<option value="${pr.ID_Proveedor}" ${p.ID_Proveedor === pr.ID_Proveedor ? 'selected' : ''}>${escapeHtml(pr.Nombre)}</option>`).join('');

    openModal(isEdit ? `Editar producto #${p.ID_Producto}` : 'Nuevo producto', `
        <form id="prodForm" class="form-grid" onsubmit="saveProducto(event, ${isEdit ? p.ID_Producto : 'null'})">
            <div class="form-field full">
                <label>Nombre del producto</label>
                <input type="text" id="pfNombre" required value="${escapeHtml(p.Nombre || '')}" placeholder="Ej. Laptop Académica Pro">
            </div>
            <div class="form-field">
                <label>Marca</label>
                <input type="text" id="pfMarca" value="${escapeHtml(p.Marca || '')}" placeholder="Ej. HP, Samsung, Apple">
            </div>
            <div class="form-field">
                <label>Categoría</label>
                <select id="pfCat" required>${catOpts}</select>
            </div>
            <div class="form-field">
                <label>Proveedor</label>
                <select id="pfProv" required>${provOpts}</select>
            </div>
            <div class="form-field">
                <label>Precio de venta (RD$)</label>
                <input type="number" id="pfPrecio" step="0.01" min="0" required value="${p.Precio !== undefined ? p.Precio : ''}">
            </div>
            <div class="form-field">
                <label>Existencias (Stock)</label>
                <input type="number" id="pfStock" min="0" required value="${p.Stock !== undefined ? p.Stock : 0}">
            </div>
            <div class="form-field">
                <label>Stock mínimo</label>
                <input type="number" id="pfMin" min="0" value="${p.StockMinimo !== undefined ? p.StockMinimo : 10}">
            </div>
            <div class="form-field full">
                <label>Descripción</label>
                <textarea id="pfDesc" rows="2" placeholder="Detalles del producto...">${escapeHtml(p.Descripcion || '')}</textarea>
            </div>
        </form>
    `, `
        ${isEdit ? `<button class="btn-outline" style="color:#dc2626; margin-right:auto;" onclick="deleteProducto(${p.ID_Producto})">Eliminar</button>` : ''}
        <button class="btn-outline" onclick="closeModal()">Cancelar</button>
        <button class="btn-primary" onclick="document.getElementById('prodForm').requestSubmit()">Guardar en SQL Server</button>
    `);
}

async function saveProducto(e, id) {
    e.preventDefault();
    const payload = {
        Nombre: document.getElementById('pfNombre').value.trim(),
        Marca: document.getElementById('pfMarca').value.trim(),
        ID_Categoria: document.getElementById('pfCat').value,
        ID_Proveedor: document.getElementById('pfProv').value,
        Precio: document.getElementById('pfPrecio').value,
        Stock: document.getElementById('pfStock').value,
        StockMinimo: document.getElementById('pfMin').value,
        Descripcion: document.getElementById('pfDesc').value.trim()
    };
    try {
        if (id) {
            await apiFetch(`/productos/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
            showToast('Producto actualizado en la base de datos.');
        } else {
            await apiFetch('/productos', { method: 'POST', body: JSON.stringify(payload) });
            showToast('Producto creado en la base de datos.');
        }
        closeModal();
        loadCurrentPage();
    } catch (err) {
        showToast(err.message, true);
    }
}

async function deleteProducto(id) {
    if (!confirm('¿Deseas eliminar este producto de la base de datos?')) return;
    try {
        await apiFetch(`/productos/${id}`, { method: 'DELETE' });
        showToast('Producto eliminado.');
        closeModal();
        loadCurrentPage();
    } catch (err) {
        showToast(err.message, true);
    }
}

function exportProductosCSV() {
    const rows = getFilteredProductos().map(p => [
        padCode('NVM-PRD', p.ID_Producto), p.Nombre, p.Marca, p.Categoria, p.Precio, p.Stock, p.Estado
    ]);
    exportCSV('novamind_productos.csv', ['ID', 'Nombre', 'Marca', 'Categoría', 'Precio', 'Stock', 'Estado'], rows);
}

// ========================================================
// 3. CLIENTES
// ========================================================
function getFilteredClientes() {
    const all = (state.clientesData && state.clientesData.clientes) || [];
    const q = state.cliSearch.toLowerCase();
    return all.filter(c => {
        if (state.cliTab === 'activos' && c.Estado !== 'Activo') return false;
        if (state.cliTab === 'inactivos' && c.Estado === 'Activo') return false;
        if (state.cliTab === 'con_pedidos' && Number(c.TotalPedidos) <= 0) return false;
        if (state.cliStatus !== 'all' && c.Estado !== state.cliStatus) return false;
        if (q) {
            const fullName = `${c.Nombre} ${c.Apellido}`.toLowerCase();
            const code = padCode('CL', c.ID_Cliente, 4).toLowerCase();
            if (!fullName.includes(q)
                && !(c.Correo || '').toLowerCase().includes(q)
                && !code.includes(q)
                && !(c.Cedula || '').toLowerCase().includes(q)) return false;
        }
        return true;
    });
}

function renderClientes() {
    const all = (state.clientesData && state.clientesData.clientes) || [];
    const total = all.length;
    const activos = all.filter(c => c.Estado === 'Activo').length;
    const inactivos = all.filter(c => c.Estado !== 'Activo').length;
    const conPedidos = all.filter(c => Number(c.TotalPedidos) > 0).length;

    const filtered = getFilteredClientes();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (state.cliPage > totalPages) state.cliPage = totalPages;
    const start = (state.cliPage - 1) * PAGE_SIZE;
    const pageRows = filtered.slice(start, start + PAGE_SIZE);

    const rowsHtml = pageRows.length
        ? pageRows.map(c => `
            <tr>
                <td>
                    <div class="cell-main">${escapeHtml(c.Nombre)} ${escapeHtml(c.Apellido)}</div>
                    <div class="cell-sub">${padCode('CL', c.ID_Cliente, 4)}</div>
                </td>
                <td>
                    <div>${escapeHtml(c.Correo)}</div>
                    <div class="cell-sub">${escapeHtml(c.Cedula || c.Ciudad || '—')}</div>
                </td>
                <td>${c.TotalPedidos}</td>
                <td class="cell-money">${formatMoney(c.TotalComprado)}</td>
                <td>${c.UltimoPedido ? formatDate(c.UltimoPedido) : 'Sin pedidos'}</td>
                <td><span class="badge ${c.Estado === 'Activo' ? 'badge-success' : 'badge-gray'}">${escapeHtml(c.Estado)}</span></td>
                <td>
                    <div class="action-links">
                        <button class="btn-link" onclick="openClienteProfile(${c.ID_Cliente})">Ver perfil</button>
                        <button class="btn-link" onclick="openClienteModal(${c.ID_Cliente})">Editar</button>
                    </div>
                </td>
            </tr>`).join('')
        : '<tr><td colspan="7" class="empty-state">No se encontraron clientes con estos filtros.</td></tr>';

    document.getElementById('pageContent').innerHTML = `
        <div class="page-header">
            <div>
                <h2 class="page-heading">Clientes</h2>
                <p class="page-subtitle">Consulta los datos y el historial real de tus clientes.</p>
            </div>
            <div class="page-actions">
                <button class="btn-primary" onclick="exportClientesCSV()">⬇ Exportar</button>
                <button class="btn-primary" onclick="openClienteModal(null)">+ Nuevo cliente</button>
            </div>
        </div>

        <div class="kpi-grid">
            <div class="kpi-card">
                <div class="kpi-label">Total de clientes</div>
                <div class="kpi-value navy">${total}</div>
                <div class="kpi-sub">Registrados en NovaMind</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Activos</div>
                <div class="kpi-value green">${activos}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Inactivos</div>
                <div class="kpi-value muted">${inactivos}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Con pedidos</div>
                <div class="kpi-value blue">${conPedidos}</div>
            </div>
        </div>

        <div class="card">
            <div class="table-toolbar">
                <div>
                    <div class="card-title">Directorio de clientes</div>
                    <div class="card-subtitle">Información de contacto e historial</div>
                </div>
                <div class="filter-controls">
                    <div class="search-box" style="width:230px; display:block;">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                        <input type="text" placeholder="Buscar por nombre o correo..." value="${escapeHtml(state.cliSearch)}" oninput="state.cliSearch=this.value; state.cliPage=1; renderClientes()">
                    </div>
                    <select class="filter-select" onchange="state.cliStatus=this.value; state.cliPage=1; renderClientes()">
                        <option value="all" ${state.cliStatus === 'all' ? 'selected' : ''}>Estado: todos</option>
                        <option value="Activo" ${state.cliStatus === 'Activo' ? 'selected' : ''}>Activo</option>
                        <option value="Inactivo" ${state.cliStatus === 'Inactivo' ? 'selected' : ''}>Inactivo</option>
                    </select>
                </div>
            </div>

            <div class="tabs-bar">
                <button class="tab-btn ${state.cliTab === 'todos' ? 'active' : ''}" onclick="state.cliTab='todos'; state.cliPage=1; renderClientes()">Todos (${total})</button>
                <button class="tab-btn ${state.cliTab === 'activos' ? 'active' : ''}" onclick="state.cliTab='activos'; state.cliPage=1; renderClientes()">Activos (${activos})</button>
                <button class="tab-btn ${state.cliTab === 'inactivos' ? 'active' : ''}" onclick="state.cliTab='inactivos'; state.cliPage=1; renderClientes()">Inactivos (${inactivos})</button>
                <button class="tab-btn ${state.cliTab === 'con_pedidos' ? 'active' : ''}" onclick="state.cliTab='con_pedidos'; state.cliPage=1; renderClientes()">Con pedidos (${conPedidos})</button>
            </div>

            <div class="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>Cliente / ID</th>
                            <th>Contacto</th>
                            <th>Pedidos</th>
                            <th>Total comprado</th>
                            <th>Último pedido</th>
                            <th>Estado</th>
                            <th>Acciones</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>

            ${renderPagination(filtered.length, start, pageRows.length, state.cliPage, totalPages, 'clientes', 'setCliPage')}
        </div>
    `;
}

function setCliPage(p) {
    state.cliPage = p;
    renderClientes();
}

function openClienteProfile(id) {
    const c = (state.clientesData.clientes || []).find(x => x.ID_Cliente === id);
    if (!c) return;
    openModal(`Perfil de cliente · ${padCode('CL', c.ID_Cliente, 4)}`, `
        <div class="detail-list">
            <div class="detail-item"><span>Nombre completo</span><strong>${escapeHtml(c.Nombre)} ${escapeHtml(c.Apellido)}</strong></div>
            <div class="detail-item"><span>Cédula</span><strong>${escapeHtml(c.Cedula || '—')}</strong></div>
            <div class="detail-item"><span>Correo</span><strong>${escapeHtml(c.Correo)}</strong></div>
            <div class="detail-item"><span>Carrera</span><strong>${escapeHtml(c.Carrera || 'No especificada')}</strong></div>
            <div class="detail-item"><span>Ciudad / Sector</span><strong>${escapeHtml(c.Ciudad)} · ${escapeHtml(c.Sector)}</strong></div>
            <div class="detail-item"><span>Estado</span><strong>${escapeHtml(c.Estado)}</strong></div>
            <div class="detail-item"><span>Total de pedidos</span><strong>${c.TotalPedidos}</strong></div>
            <div class="detail-item"><span>Total comprado</span><strong>${formatMoney(c.TotalComprado)}</strong></div>
        </div>
    `, `
        <button class="btn-outline" onclick="closeModal()">Cerrar</button>
        <button class="btn-primary" onclick="closeModal(); openClienteModal(${c.ID_Cliente})">Editar cliente</button>
    `);
}

function openClienteModal(id) {
    const isEdit = id !== null;
    const c = isEdit ? (state.clientesData.clientes || []).find(x => x.ID_Cliente === id) : {};
    const ciudades = state.clientesData.ciudades || [];
    const sectores = state.clientesData.sectores || [];

    const selectedCiudad = c.ID_Ciudad || (ciudades[0] ? ciudades[0].ID_Ciudad : '');
    const ciudadOpts = ciudades.map(ci => `<option value="${ci.ID_Ciudad}" ${String(selectedCiudad) === String(ci.ID_Ciudad) ? 'selected' : ''}>${escapeHtml(ci.Nombre)}</option>`).join('');

    openModal(isEdit ? `Editar cliente ${padCode('CL', c.ID_Cliente, 4)}` : 'Nuevo cliente', `
        <form id="cliForm" class="form-grid" onsubmit="saveCliente(event, ${isEdit ? c.ID_Cliente : 'null'})">
            <div class="form-field">
                <label>Nombre</label>
                <input type="text" id="cfNombre" required value="${escapeHtml(c.Nombre || '')}">
            </div>
            <div class="form-field">
                <label>Apellido</label>
                <input type="text" id="cfApellido" required value="${escapeHtml(c.Apellido || '')}">
            </div>
            <div class="form-field">
                <label>Correo electrónico</label>
                <input type="email" id="cfCorreo" required value="${escapeHtml(c.Correo === 'Sin correo' ? '' : (c.Correo || ''))}">
            </div>
            <div class="form-field">
                <label>Cédula</label>
                <input type="text" id="cfCedula" value="${escapeHtml(c.Cedula || '')}" placeholder="001-0000000-0">
            </div>
            <div class="form-field">
                <label>Ciudad</label>
                <select id="cfCiudad" required onchange="updateSectorSelect(this.value)">${ciudadOpts}</select>
            </div>
            <div class="form-field">
                <label>Sector</label>
                <select id="cfSector" required></select>
            </div>
            <div class="form-field">
                <label>Carrera</label>
                <input type="text" id="cfCarrera" value="${escapeHtml(c.Carrera || '')}" placeholder="Ej. Ingeniería en Sistemas">
            </div>
            <div class="form-field">
                <label>Estado</label>
                <select id="cfEstado">
                    <option value="Activo" ${(!c.Estado || c.Estado === 'Activo') ? 'selected' : ''}>Activo</option>
                    <option value="Inactivo" ${c.Estado === 'Inactivo' ? 'selected' : ''}>Inactivo</option>
                </select>
            </div>
        </form>
    `, `
        <button class="btn-outline" onclick="closeModal()">Cancelar</button>
        <button class="btn-primary" onclick="document.getElementById('cliForm').requestSubmit()">Guardar en SQL Server</button>
    `);

    window.__sectoresCache = sectores;
    updateSectorSelect(selectedCiudad, c.ID_Sector);
}

function updateSectorSelect(idCiudad, selectedSectorId = null) {
    const sel = document.getElementById('cfSector');
    if (!sel) return;
    const list = (window.__sectoresCache || []).filter(s => String(s.ID_Ciudad) === String(idCiudad));
    const fallback = list.length ? list : (window.__sectoresCache || []);
    sel.innerHTML = fallback.map(s =>
        `<option value="${s.ID_Sector}" ${String(selectedSectorId) === String(s.ID_Sector) ? 'selected' : ''}>${escapeHtml(s.NombreSector)}</option>`
    ).join('');
}

async function saveCliente(e, id) {
    e.preventDefault();
    const payload = {
        Nombre: document.getElementById('cfNombre').value.trim(),
        Apellido: document.getElementById('cfApellido').value.trim(),
        Correo: document.getElementById('cfCorreo').value.trim(),
        Cedula: document.getElementById('cfCedula').value.trim(),
        ID_Ciudad: document.getElementById('cfCiudad').value,
        ID_Sector: document.getElementById('cfSector').value,
        Carrera: document.getElementById('cfCarrera').value.trim(),
        Estado: document.getElementById('cfEstado').value
    };
    try {
        if (id) {
            await apiFetch(`/clientes/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
            showToast('Cliente actualizado en SQL Server.');
        } else {
            await apiFetch('/clientes', { method: 'POST', body: JSON.stringify(payload) });
            showToast('Cliente creado en SQL Server.');
        }
        closeModal();
        loadCurrentPage();
    } catch (err) {
        showToast(err.message, true);
    }
}

function exportClientesCSV() {
    const rows = getFilteredClientes().map(c => [
        padCode('CL', c.ID_Cliente, 4), `${c.Nombre} ${c.Apellido}`, c.Correo, c.Ciudad, c.TotalPedidos, c.TotalComprado, c.Estado
    ]);
    exportCSV('novamind_clientes.csv', ['ID', 'Nombre', 'Correo', 'Ciudad', 'Pedidos', 'Total Comprado', 'Estado'], rows);
}

// ========================================================
// 4. PEDIDOS
// ========================================================
function getFilteredPedidos() {
    const all = (state.pedidosData && state.pedidosData.pedidos) || [];
    const q = state.pedSearch.toLowerCase();
    return all.filter(p => {
        const est = (p.Estado || '').toLowerCase();
        if (state.pedTab === 'pendientes' && !est.includes('pendiente') && !est.includes('proceso')) return false;
        if (state.pedTab === 'en_camino' && !est.includes('camino') && !est.includes('enviado')) return false;
        if (state.pedTab === 'entregados' && !est.includes('entregado') && !est.includes('facturado')) return false;
        if (q) {
            if (!String(p.ID_Pedido).includes(q)
                && !(p.Cliente || '').toLowerCase().includes(q)
                && !(p.Producto || '').toLowerCase().includes(q)) return false;
        }
        return true;
    });
}

function renderPedidos() {
    const data = state.pedidosData || {};
    const all = data.pedidos || [];
    const total = all.length;
    const pendientes = all.filter(p => (p.Estado || '').toLowerCase().includes('pendiente') || (p.Estado || '').toLowerCase().includes('proceso')).length;
    const enCamino = all.filter(p => (p.Estado || '').toLowerCase().includes('camino') || (p.Estado || '').toLowerCase().includes('enviado')).length;
    const entregados = all.filter(p => (p.Estado || '').toLowerCase().includes('entregado') || (p.Estado || '').toLowerCase().includes('facturado')).length;

    const filtered = getFilteredPedidos();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (state.pedPage > totalPages) state.pedPage = totalPages;
    const start = (state.pedPage - 1) * PAGE_SIZE;
    const pageRows = filtered.slice(start, start + PAGE_SIZE);

    const rowsHtml = pageRows.length
        ? pageRows.map(p => `
            <tr>
                <td class="cell-id">${p.ID_Pedido}</td>
                <td>${escapeHtml(p.Cliente || '—')}</td>
                <td>${escapeHtml(p.Producto || '—')}</td>
                <td>${p.Cantidad || 0}</td>
                <td>${formatDate(p.Fecha)}</td>
                <td><span class="badge ${getOrderBadgeClass(p.Estado)}">${escapeHtml(p.Estado)}</span></td>
                <td class="cell-money">${formatMoney(p.Total)}</td>
                <td>
                    <button class="btn-link" onclick="openPedidoDetail(${p.ID_Pedido})">Ver detalle</button>
                </td>
            </tr>`).join('')
        : '<tr><td colspan="8" class="empty-state">No hay pedidos que coincidan con los filtros.</td></tr>';

    document.getElementById('pageContent').innerHTML = `
        <div class="page-header">
            <div>
                <h2 class="page-heading">Pedidos</h2>
                <p class="page-subtitle">Consulta y administra los pedidos reales de tus clientes.</p>
            </div>
            <div class="page-actions">
                <div class="date-select-wrap">
                    <span>📅</span>
                    <select onchange="changeMonthFilter(this.value)">
                        ${renderMonthSelectOptions(data.mesesDisponibles)}
                    </select>
                </div>
                <button class="btn-primary" onclick="exportPedidosCSV()">⬇ Exportar</button>
            </div>
        </div>

        <div class="kpi-grid">
            <div class="kpi-card">
                <div class="kpi-label">Total de pedidos</div>
                <div class="kpi-value navy">${total}</div>
                <div class="kpi-sub">Todos los registros</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Pendientes</div>
                <div class="kpi-value amber">${pendientes}</div>
                <div class="kpi-sub">En espera o proceso</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">En camino</div>
                <div class="kpi-value blue">${enCamino}</div>
                <div class="kpi-sub">Enviados al cliente</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Entregados</div>
                <div class="kpi-value green">${entregados}</div>
                <div class="kpi-sub">Completados</div>
            </div>
        </div>

        <div class="card">
            <div class="table-toolbar">
                <div>
                    <div class="card-title">Listado de pedidos</div>
                    <div class="card-subtitle">${filtered.length} pedidos encontrados</div>
                </div>
                <div class="filter-controls">
                    <div class="search-box" style="width:230px; display:block;">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                        <input type="text" placeholder="Buscar por pedido o cliente..." value="${escapeHtml(state.pedSearch)}" oninput="state.pedSearch=this.value; state.pedPage=1; renderPedidos()">
                    </div>
                    <button class="btn-primary" onclick="openNuevoPedidoModal()">+ Nuevo pedido</button>
                </div>
            </div>

            <div class="tabs-bar">
                <button class="tab-btn ${state.pedTab === 'todos' ? 'active' : ''}" onclick="state.pedTab='todos'; state.pedPage=1; renderPedidos()">Todos (${total})</button>
                <button class="tab-btn ${state.pedTab === 'pendientes' ? 'active' : ''}" onclick="state.pedTab='pendientes'; state.pedPage=1; renderPedidos()">Pendientes (${pendientes})</button>
                <button class="tab-btn ${state.pedTab === 'en_camino' ? 'active' : ''}" onclick="state.pedTab='en_camino'; state.pedPage=1; renderPedidos()">En camino (${enCamino})</button>
                <button class="tab-btn ${state.pedTab === 'entregados' ? 'active' : ''}" onclick="state.pedTab='entregados'; state.pedPage=1; renderPedidos()">Entregados (${entregados})</button>
            </div>

            <div class="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>Pedido</th>
                            <th>Cliente</th>
                            <th>Producto</th>
                            <th>Cant.</th>
                            <th>Fecha</th>
                            <th>Estado</th>
                            <th>Total</th>
                            <th>Acción</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>

            ${renderPagination(filtered.length, start, pageRows.length, state.pedPage, totalPages, 'pedidos', 'setPedPage')}
        </div>
    `;
}

function setPedPage(p) {
    state.pedPage = p;
    renderPedidos();
}

async function openPedidoDetail(id) {
    try {
        const d = await apiFetch(`/pedidos/${id}`);
        const p = d.pedido;
        const itemsHtml = (d.items || []).length
            ? d.items.map(i => `
                <tr>
                    <td>${escapeHtml(i.Nombre)}</td>
                    <td>${i.Cantidad}</td>
                    <td>${formatMoney(i.Precio)}</td>
                    <td class="cell-money">${formatMoney(i.Subtotal)}</td>
                </tr>`).join('')
            : '<tr><td colspan="4" class="empty-state">Este pedido no tiene líneas de detalle registradas.</td></tr>';

        const estados = ['Pendiente', 'En proceso', 'En camino', 'Enviado', 'Entregado', 'Facturado', 'Cancelado'];
        const estOpts = estados.map(st => `<option value="${st}" ${p.Estado === st ? 'selected' : ''}>${st}</option>`).join('');

        openModal(`Pedido #${p.ID_Pedido}`, `
            <div class="detail-list">
                <div class="detail-item"><span>Cliente</span><strong>${escapeHtml(p.Cliente)}</strong></div>
                <div class="detail-item"><span>Fecha</span><strong>${formatDate(p.Fecha)}</strong></div>
                <div class="detail-item"><span>Ubicación</span><strong>${escapeHtml(p.Ciudad)} · ${escapeHtml(p.Sector)}</strong></div>
                <div class="detail-item"><span>Método de pago</span><strong>${escapeHtml(p.MetodoPago)}</strong></div>
                <div class="detail-item"><span>Total</span><strong>${formatMoney(p.Total)}</strong></div>
                <div class="detail-item">
                    <span>Actualizar estado</span>
                    <select id="pedEstadoSelect" style="width:100%; margin-top:4px; padding:5px; border:1px solid #cbd5e1; border-radius:4px;">
                        ${estOpts}
                    </select>
                </div>
            </div>
            <div class="table-wrap">
                <table>
                    <thead><tr><th>Producto</th><th>Cant.</th><th>Precio</th><th>Subtotal</th></tr></thead>
                    <tbody>${itemsHtml}</tbody>
                </table>
            </div>
        `, `
            <button class="btn-outline" onclick="closeModal()">Cerrar</button>
            <button class="btn-primary" onclick="updatePedidoEstado(${p.ID_Pedido})">Guardar estado</button>
        `);
    } catch (err) {
        showToast(err.message, true);
    }
}

async function updatePedidoEstado(id) {
    const estado = document.getElementById('pedEstadoSelect').value;
    try {
        await apiFetch(`/pedidos/${id}/estado`, { method: 'PUT', body: JSON.stringify({ estado }) });
        showToast(`Pedido #${id} actualizado a "${estado}".`);
        closeModal();
        loadCurrentPage();
    } catch (err) {
        showToast(err.message, true);
    }
}

function openNuevoPedidoModal() {
    const clientes = state.pedidosData.clientes || [];
    const productos = state.pedidosData.productos || [];
    const metodos = state.pedidosData.metodosPago || [];

    const cliOpts = clientes.map(c => `<option value="${c.ID_Cliente}">${escapeHtml(c.NombreCompleto)}</option>`).join('');
    const prodOpts = productos.map(p => `<option value="${p.ID_Producto}">${escapeHtml(p.Nombre)} (${formatMoney(p.Precio)} · Stock: ${p.Stock})</option>`).join('');
    const metOpts = metodos.map(m => `<option value="${m.ID_Metodo_pago}">${escapeHtml(m.Descripcion)}</option>`).join('');

    openModal('Nuevo pedido', `
        <form id="pedForm" class="form-grid" onsubmit="saveNuevoPedido(event)">
            <div class="form-field full">
                <label>Cliente</label>
                <select id="npCliente" required>${cliOpts}</select>
            </div>
            <div class="form-field full">
                <label>Producto</label>
                <select id="npProd" required>${prodOpts}</select>
            </div>
            <div class="form-field">
                <label>Cantidad</label>
                <input type="number" id="npQty" min="1" value="1" required>
            </div>
            <div class="form-field">
                <label>Método de pago</label>
                <select id="npMetodo" required>${metOpts}</select>
            </div>
            <div class="form-field full">
                <label>Estado inicial</label>
                <select id="npEstado">
                    <option value="Pendiente">Pendiente</option>
                    <option value="En camino">En camino</option>
                    <option value="Entregado">Entregado</option>
                </select>
            </div>
        </form>
    `, `
        <button class="btn-outline" onclick="closeModal()">Cancelar</button>
        <button class="btn-primary" onclick="document.getElementById('pedForm').requestSubmit()">Registrar pedido</button>
    `);
}

async function saveNuevoPedido(e) {
    e.preventDefault();
    const payload = {
        ID_Cliente: document.getElementById('npCliente').value,
        ID_Producto: document.getElementById('npProd').value,
        Cantidad: document.getElementById('npQty').value,
        ID_Metodo_pago: document.getElementById('npMetodo').value,
        estado_pedido: document.getElementById('npEstado').value
    };
    try {
        await apiFetch('/pedidos', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Pedido creado y stock actualizado en SQL Server.');
        closeModal();
        loadCurrentPage();
    } catch (err) {
        showToast(err.message, true);
    }
}

function exportPedidosCSV() {
    const rows = getFilteredPedidos().map(p => [
        p.ID_Pedido, p.Cliente, p.Producto, p.Cantidad, p.Fecha, p.Estado, p.Total
    ]);
    exportCSV('novamind_pedidos.csv', ['Pedido', 'Cliente', 'Producto', 'Cantidad', 'Fecha', 'Estado', 'Total'], rows);
}

// ========================================================
// 5. ENVÍOS
// ========================================================
function renderEnvios() {
    const data = state.enviosData || {};
    const envios = data.envios || [];
    const sinEnvio = data.pedidosSinEnvio || [];

    const pendientes = envios.filter(e => e.Estado_Envio === 'Pendiente').length;
    const enCamino = envios.filter(e => e.Estado_Envio === 'En camino').length;
    const entregados = envios.filter(e => e.Estado_Envio === 'Entregado').length;

    const q = state.envSearch.toLowerCase();
    const filtered = envios.filter(e => !q
        || String(e.ID_Pedido).includes(q)
        || (e.Cliente || '').toLowerCase().includes(q)
        || (e.Codigo_Rastreo || '').toLowerCase().includes(q));

    const rowsHtml = filtered.length
        ? filtered.map(e => `
            <tr>
                <td class="cell-id">#${e.ID_Envio}</td>
                <td>Pedido #${e.ID_Pedido}</td>
                <td>${escapeHtml(e.Cliente)}</td>
                <td><code>${escapeHtml(e.Codigo_Rastreo)}</code></td>
                <td>${escapeHtml(e.Ciudad)}</td>
                <td>${escapeHtml(e.Vehiculo)}</td>
                <td>${formatDate(e.Fecha_envio)}</td>
                <td><span class="badge ${getOrderBadgeClass(e.Estado_Envio)}">${escapeHtml(e.Estado_Envio)}</span></td>
                <td>
                    <select class="filter-select" style="height:30px; font-size:12px;" onchange="updateEnvioEstado(${e.ID_Envio}, this.value)">
                        <option value="Pendiente" ${e.Estado_Envio === 'Pendiente' ? 'selected' : ''}>Pendiente</option>
                        <option value="En camino" ${e.Estado_Envio === 'En camino' ? 'selected' : ''}>En camino</option>
                        <option value="Entregado" ${e.Estado_Envio === 'Entregado' ? 'selected' : ''}>Entregado</option>
                    </select>
                </td>
            </tr>`).join('')
        : '<tr><td colspan="9" class="empty-state">No hay envíos registrados aún. Puedes asignar un envío a cualquier pedido pendiente.</td></tr>';

    document.getElementById('pageContent').innerHTML = `
        <div class="page-header">
            <div>
                <h2 class="page-heading">Envíos</h2>
                <p class="page-subtitle">Control logístico de despachos, rastreo y vehículos.</p>
            </div>
            <div class="page-actions">
                <button class="btn-primary" onclick="openNuevoEnvioModal()">+ Nuevo envío</button>
            </div>
        </div>

        <div class="kpi-grid">
            <div class="kpi-card">
                <div class="kpi-label">Envíos registrados</div>
                <div class="kpi-value navy">${envios.length}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Pedidos sin envío</div>
                <div class="kpi-value amber">${sinEnvio.length}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">En camino</div>
                <div class="kpi-value blue">${enCamino}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Entregados</div>
                <div class="kpi-value green">${entregados}</div>
            </div>
        </div>

        <div class="card">
            <div class="table-toolbar">
                <div>
                    <div class="card-title">Seguimiento de envíos</div>
                    <div class="card-subtitle">Despachos activos desde la tabla Envio</div>
                </div>
                <div class="search-box" style="width:240px; display:block;">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    <input type="text" placeholder="Buscar rastreo o cliente..." value="${escapeHtml(state.envSearch)}" oninput="state.envSearch=this.value; renderEnvios()">
                </div>
            </div>
            <div class="table-wrap">
                <table>
                    <thead>
                        <tr>
                            <th>Envío</th>
                            <th>Pedido</th>
                            <th>Cliente</th>
                            <th>Código rastreo</th>
                            <th>Ciudad</th>
                            <th>Vehículo</th>
                            <th>Fecha</th>
                            <th>Estado</th>
                            <th>Cambiar</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        </div>
    `;
}

function openNuevoEnvioModal() {
    const sinEnvio = state.enviosData.pedidosSinEnvio || [];
    const ciudades = state.enviosData.ciudades || [];
    const vehiculos = state.enviosData.vehiculos || [];

    if (sinEnvio.length === 0) {
        showToast('Todos los pedidos activos ya tienen un envío asignado.');
        return;
    }

    const pedOpts = sinEnvio.map(p => `<option value="${p.ID_Pedido}">Pedido #${p.ID_Pedido} · ${escapeHtml(p.Cliente)}</option>`).join('');
    const ciuOpts = ciudades.map(c => `<option value="${c.ID_Ciudad}">${escapeHtml(c.Nombre)}</option>`).join('');
    const vehOpts = ['<option value="">Sin vehículo asignado</option>']
        .concat(vehiculos.map(v => `<option value="${v.ID_Vehiculo}">${escapeHtml(v.Modelo)} (${escapeHtml(v.Matricula)})</option>`)).join('');

    openModal('Programar envío', `
        <form id="envForm" class="form-grid" onsubmit="saveNuevoEnvio(event)">
            <div class="form-field full">
                <label>Pedido</label>
                <select id="efPedido" required>${pedOpts}</select>
            </div>
            <div class="form-field">
                <label>Ciudad destino</label>
                <select id="efCiudad" required>${ciuOpts}</select>
            </div>
            <div class="form-field">
                <label>Vehículo</label>
                <select id="efVehiculo">${vehOpts}</select>
            </div>
            <div class="form-field">
                <label>Código de rastreo</label>
                <input type="text" id="efTracking" value="NVM-${Date.now().toString().slice(-6)}" required>
            </div>
            <div class="form-field">
                <label>Estado inicial</label>
                <select id="efEstado">
                    <option value="Pendiente">Pendiente</option>
                    <option value="En camino" selected>En camino</option>
                    <option value="Entregado">Entregado</option>
                </select>
            </div>
        </form>
    `, `
        <button class="btn-outline" onclick="closeModal()">Cancelar</button>
        <button class="btn-primary" onclick="document.getElementById('envForm').requestSubmit()">Crear envío</button>
    `);
}

async function saveNuevoEnvio(e) {
    e.preventDefault();
    try {
        await apiFetch('/envios', {
            method: 'POST',
            body: JSON.stringify({
                ID_Pedido: document.getElementById('efPedido').value,
                ID_Ciudad: document.getElementById('efCiudad').value,
                id_vehiculo: document.getElementById('efVehiculo').value || null,
                Codigo_Rastreo: document.getElementById('efTracking').value.trim(),
                Estado_Envio: document.getElementById('efEstado').value
            })
        });
        showToast('Envío registrado en SQL Server.');
        closeModal();
        loadCurrentPage();
    } catch (err) {
        showToast(err.message, true);
    }
}

async function updateEnvioEstado(id, estado) {
    try {
        await apiFetch(`/envios/${id}`, { method: 'PUT', body: JSON.stringify({ Estado_Envio: estado }) });
        showToast('Estado de envío actualizado.');
        loadCurrentPage();
    } catch (err) {
        showToast(err.message, true);
    }
}

// ========================================================
// 6. PAGOS
// ========================================================
function renderPagos() {
    const data = state.pagosData || {};
    const pagos = data.pagos || [];
    const facturas = data.facturas || [];
    const totalPagado = pagos.reduce((s, p) => s + Number(p.Monto || 0), 0);
    const totalFacturado = facturas.reduce((s, f) => s + Number(f.Total || 0), 0);
    const totalItbis = facturas.reduce((s, f) => s + Number(f.ITBIS || 0), 0);

    const pagosRows = pagos.length
        ? pagos.map(p => `
            <tr>
                <td class="cell-id">#${p.ID_Pago}</td>
                <td>${escapeHtml(p.MetodoPago)}</td>
                <td>${formatDate(p.Fecha)}</td>
                <td class="cell-money">${formatMoney(p.Monto)}</td>
            </tr>`).join('')
        : '<tr><td colspan="4" class="empty-state">No hay pagos registrados.</td></tr>';

    const facturasRows = facturas.length
        ? facturas.map(f => `
            <tr>
                <td class="cell-id">FAC-${f.ID_Factura}</td>
                <td>Pedido #${f.ID_Pedido}</td>
                <td>${escapeHtml(f.Cliente || '—')}</td>
                <td>${formatDate(f.Fecha)}</td>
                <td>${formatMoney(f.Subtotal)}</td>
                <td>${formatMoney(f.ITBIS)}</td>
                <td class="cell-money">${formatMoney(f.Total)}</td>
            </tr>`).join('')
        : '<tr><td colspan="7" class="empty-state">No hay facturas registradas.</td></tr>';

    document.getElementById('pageContent').innerHTML = `
        <div class="page-header">
            <div>
                <h2 class="page-heading">Pagos y Facturación</h2>
                <p class="page-subtitle">Historial real de transacciones y comprobantes en SQL Server.</p>
            </div>
            <div class="page-actions">
                <button class="btn-primary" onclick="exportPagosCSV()">⬇ Exportar</button>
                <button class="btn-primary" onclick="openNuevoPagoModal()">+ Registrar pago</button>
            </div>
        </div>

        <div class="kpi-grid">
            <div class="kpi-card">
                <div class="kpi-label">Total recaudado (Pagos)</div>
                <div class="kpi-value navy">${formatMoney(totalPagado)}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Pagos registrados</div>
                <div class="kpi-value blue">${pagos.length}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Total facturado</div>
                <div class="kpi-value green">${formatMoney(totalFacturado)}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">ITBIS acumulado</div>
                <div class="kpi-value">${formatMoney(totalItbis)}</div>
            </div>
        </div>

        <div class="card">
            <div class="tabs-bar" style="margin-bottom:12px;">
                <button class="tab-btn ${state.pagoTab === 'pagos' ? 'active' : ''}" onclick="state.pagoTab='pagos'; renderPagos()">Pagos registrados (${pagos.length})</button>
                <button class="tab-btn ${state.pagoTab === 'facturas' ? 'active' : ''}" onclick="state.pagoTab='facturas'; renderPagos()">Facturas (${facturas.length})</button>
            </div>

            <div class="table-wrap">
                ${state.pagoTab === 'pagos' ? `
                    <table>
                        <thead><tr><th>ID Pago</th><th>Método de pago</th><th>Fecha</th><th>Monto</th></tr></thead>
                        <tbody>${pagosRows}</tbody>
                    </table>
                ` : `
                    <table>
                        <thead><tr><th>Factura</th><th>Pedido</th><th>Cliente</th><th>Fecha</th><th>Monto</th><th>ITBIS</th><th>Total</th></tr></thead>
                        <tbody>${facturasRows}</tbody>
                    </table>
                `}
            </div>
        </div>
    `;
}

function openNuevoPagoModal() {
    const metodos = state.pagosData.metodosPago || [];
    const metOpts = metodos.map(m => `<option value="${m.ID_Metodo_pago}">${escapeHtml(m.Descripcion)}</option>`).join('');
    const today = new Date().toISOString().slice(0, 10);

    openModal('Registrar pago', `
        <form id="pagoForm" class="form-grid" onsubmit="saveNuevoPago(event)">
            <div class="form-field full">
                <label>Método de pago</label>
                <select id="pgMetodo" required>${metOpts}</select>
            </div>
            <div class="form-field">
                <label>Monto (RD$)</label>
                <input type="number" id="pgMonto" step="0.01" min="1" required>
            </div>
            <div class="form-field">
                <label>Fecha de pago</label>
                <input type="date" id="pgFecha" value="${today}" required>
            </div>
        </form>
    `, `
        <button class="btn-outline" onclick="closeModal()">Cancelar</button>
        <button class="btn-primary" onclick="document.getElementById('pagoForm').requestSubmit()">Guardar pago</button>
    `);
}

async function saveNuevoPago(e) {
    e.preventDefault();
    try {
        await apiFetch('/pagos', {
            method: 'POST',
            body: JSON.stringify({
                ID_Metodo_pago: document.getElementById('pgMetodo').value,
                Monto: document.getElementById('pgMonto').value,
                fecha_pago: document.getElementById('pgFecha').value
            })
        });
        showToast('Pago registrado en SQL Server.');
        closeModal();
        loadCurrentPage();
    } catch (err) {
        showToast(err.message, true);
    }
}

function exportPagosCSV() {
    const pagos = (state.pagosData && state.pagosData.pagos) || [];
    exportCSV('novamind_pagos.csv', ['ID', 'Método', 'Fecha', 'Monto'], pagos.map(p => [p.ID_Pago, p.MetodoPago, p.Fecha, p.Monto]));
}

// ========================================================
// 7. REPORTES
// ========================================================
function renderReportes() {
    const r = state.reportesData || {};
    const inv = r.resumenInventario || {};
    const mensuales = r.ventasMensuales || [];
    const topProd = r.topProductos || [];
    const topCli = r.topClientes || [];
    const metodos = r.pagosPorMetodo || [];

    document.getElementById('pageContent').innerHTML = `
        <div class="page-header">
            <div>
                <h2 class="page-heading">Reportes</h2>
                <p class="page-subtitle">Analítica consolidada directamente desde SQL Server.</p>
            </div>
            <div class="page-actions">
                <button class="btn-primary" onclick="exportReportesCSV()">⬇ Exportar reporte</button>
            </div>
        </div>

        <div class="kpi-grid">
            <div class="kpi-card">
                <div class="kpi-label">Valor del inventario</div>
                <div class="kpi-value navy">${formatMoney(inv.ValorInventario || 0)}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Unidades en stock</div>
                <div class="kpi-value blue">${Number(inv.TotalUnidades || 0).toLocaleString()}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Meses con ventas</div>
                <div class="kpi-value">${mensuales.length}</div>
            </div>
            <div class="kpi-card">
                <div class="kpi-label">Métodos de pago usados</div>
                <div class="kpi-value green">${metodos.length}</div>
            </div>
        </div>

        <div class="two-col-grid">
            <div class="card">
                <div class="card-header"><div class="card-title">Productos más vendidos</div></div>
                <div class="table-wrap">
                    <table>
                        <thead><tr><th>Producto</th><th>Categoría</th><th>Uds.</th><th>Ingresos</th></tr></thead>
                        <tbody>
                            ${topProd.length ? topProd.map(p => `
                                <tr>
                                    <td class="cell-main">${escapeHtml(p.Nombre)}</td>
                                    <td>${escapeHtml(p.Categoria)}</td>
                                    <td>${p.UnidadesVendidas}</td>
                                    <td class="cell-money">${formatMoney(p.Ingresos)}</td>
                                </tr>`).join('') : '<tr><td colspan="4" class="empty-state">Sin ventas detalladas aún.</td></tr>'}
                        </tbody>
                    </table>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><div class="card-title">Mejores clientes</div></div>
                <div class="table-wrap">
                    <table>
                        <thead><tr><th>Cliente</th><th>Ciudad</th><th>Pedidos</th><th>Total</th></tr></thead>
                        <tbody>
                            ${topCli.length ? topCli.map(c => `
                                <tr>
                                    <td class="cell-main">${escapeHtml(c.Cliente)}</td>
                                    <td>${escapeHtml(c.Ciudad)}</td>
                                    <td>${c.Pedidos}</td>
                                    <td class="cell-money">${formatMoney(c.TotalGastado)}</td>
                                </tr>`).join('') : '<tr><td colspan="4" class="empty-state">Sin compras registradas.</td></tr>'}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <div class="two-col-grid">
            <div class="card">
                <div class="card-header"><div class="card-title">Ventas mensuales</div></div>
                <div class="table-wrap">
                    <table>
                        <thead><tr><th>Mes</th><th>Pedidos</th><th>Total ventas</th></tr></thead>
                        <tbody>
                            ${mensuales.length ? mensuales.map(m => `
                                <tr>
                                    <td class="cell-main">${escapeHtml(formatMonthLabel(m.Mes))}</td>
                                    <td>${m.CantidadPedidos}</td>
                                    <td class="cell-money">${formatMoney(m.TotalVentas)}</td>
                                </tr>`).join('') : '<tr><td colspan="3" class="empty-state">Sin datos mensuales.</td></tr>'}
                        </tbody>
                    </table>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><div class="card-title">Pagos por método</div></div>
                <div class="table-wrap">
                    <table>
                        <thead><tr><th>Método</th><th>Transacciones</th><th>Total</th></tr></thead>
                        <tbody>
                            ${metodos.length ? metodos.map(m => `
                                <tr>
                                    <td class="cell-main">${escapeHtml(m.Metodo)}</td>
                                    <td>${m.Transacciones}</td>
                                    <td class="cell-money">${formatMoney(m.TotalMonto)}</td>
                                </tr>`).join('') : '<tr><td colspan="3" class="empty-state">Sin pagos registrados.</td></tr>'}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    `;
}

function exportReportesCSV() {
    const r = state.reportesData || {};
    exportCSV('novamind_reporte_clientes.csv', ['Cliente', 'Ciudad', 'Pedidos', 'Total Gastado'],
        (r.topClientes || []).map(c => [c.Cliente, c.Ciudad, c.Pedidos, c.TotalGastado]));
}

// ========================================================
// 8. MANTENIMIENTOS
// ========================================================
function renderMantenimientos() {
    const m = state.mantData || {};
    const cats = m.categorias || [];
    const provs = m.proveedores || [];
    const mets = m.metodosPago || [];
    const users = m.usuarios || [];
    const sucs = m.sucursales || [];

    let tabHtml = '';
    if (state.mantTab === 'categorias') {
        tabHtml = `
            <div class="table-toolbar">
                <div class="card-title">Categorías de productos</div>
                <button class="btn-primary" onclick="openMantCategoriaModal()">+ Nueva categoría</button>
            </div>
            <div class="table-wrap">
                <table>
                    <thead><tr><th>ID</th><th>Nombre</th><th>Productos asociados</th></tr></thead>
                    <tbody>
                        ${cats.map(c => `<tr><td class="cell-id">${c.ID_Categoria}</td><td class="cell-main">${escapeHtml(c.Nombre)}</td><td>${c.TotalProductos}</td></tr>`).join('')}
                    </tbody>
                </table>
            </div>`;
    } else if (state.mantTab === 'proveedores') {
        tabHtml = `
            <div class="table-toolbar">
                <div class="card-title">Proveedores registrados</div>
                <button class="btn-primary" onclick="openMantProveedorModal()">+ Nuevo proveedor</button>
            </div>
            <div class="table-wrap">
                <table>
                    <thead><tr><th>ID</th><th>Nombre</th><th>Teléfono</th><th>Correo</th><th>Dirección</th></tr></thead>
                    <tbody>
                        ${provs.map(p => `<tr><td class="cell-id">${p.ID_Proveedor}</td><td class="cell-main">${escapeHtml(p.Nombre)}</td><td>${escapeHtml(p.Telefono || '—')}</td><td>${escapeHtml(p.Correo || '—')}</td><td>${escapeHtml(p.Direccion || '—')}</td></tr>`).join('')}
                    </tbody>
                </table>
            </div>`;
    } else if (state.mantTab === 'metodos') {
        tabHtml = `
            <div class="table-toolbar">
                <div class="card-title">Métodos de pago</div>
                <button class="btn-primary" onclick="openMantMetodoModal()">+ Nuevo método</button>
            </div>
            <div class="table-wrap">
                <table>
                    <thead><tr><th>ID</th><th>Descripción</th></tr></thead>
                    <tbody>
                        ${mets.map(x => `<tr><td class="cell-id">${x.ID_Metodo_pago}</td><td class="cell-main">${escapeHtml(x.Descripcion)}</td></tr>`).join('')}
                    </tbody>
                </table>
            </div>`;
    } else if (state.mantTab === 'usuarios') {
        tabHtml = `
            <div class="table-toolbar">
                <div class="card-title">Usuarios y roles del sistema</div>
            </div>
            <div class="table-wrap">
                <table>
                    <thead><tr><th>ID</th><th>Usuario</th><th>Correo</th><th>Rol</th><th>Estado</th><th>Acción</th></tr></thead>
                    <tbody>
                        ${users.map(u => `
                            <tr>
                                <td class="cell-id">${u.ID_Usuario}</td>
                                <td class="cell-main">${escapeHtml(u.nombre_usuario)}</td>
                                <td>${escapeHtml(u.Correo || '—')}</td>
                                <td>${escapeHtml(u.Rol || 'Cliente')}</td>
                                <td><span class="badge ${u.Estado === 'Activo' ? 'badge-success' : 'badge-gray'}">${escapeHtml(u.Estado || 'Activo')}</span></td>
                                <td><button class="btn-link" onclick="toggleUsuarioEstado(${u.ID_Usuario}, '${escapeHtml(u.Rol || 'Cliente')}', '${u.Estado === 'Activo' ? 'Inactivo' : 'Activo'}')">${u.Estado === 'Activo' ? 'Desactivar' : 'Activar'}</button></td>
                            </tr>`).join('')}
                    </tbody>
                </table>
            </div>`;
    } else {
        tabHtml = `
            <div class="table-toolbar"><div class="card-title">Sucursales NovaMind</div></div>
            <div class="table-wrap">
                <table>
                    <thead><tr><th>ID</th><th>Sucursal</th><th>Encargado</th><th>Teléfono</th><th>Dirección</th><th>Estado</th></tr></thead>
                    <tbody>
                        ${sucs.map(s => `
                            <tr>
                                <td class="cell-id">${s.ID_Sucursal}</td>
                                <td class="cell-main">${escapeHtml(s.Nombre_sucursal)}</td>
                                <td>${escapeHtml(s.Nombre_encargado)}</td>
                                <td>${escapeHtml(s.Telefono)}</td>
                                <td>${escapeHtml(s.Direccion)}</td>
                                <td><span class="badge ${s.Estado_sucursal === 'Activa' || s.Estado_sucursal === 'Activo' ? 'badge-success' : 'badge-gray'}">${escapeHtml(s.Estado_sucursal)}</span></td>
                            </tr>`).join('')}
                    </tbody>
                </table>
            </div>`;
    }

    document.getElementById('pageContent').innerHTML = `
        <div class="page-header">
            <div>
                <h2 class="page-heading">Mantenimientos</h2>
                <p class="page-subtitle">Administra catálogos maestros, usuarios y sucursales.</p>
            </div>
        </div>

        <div class="card">
            <div class="tabs-bar" style="margin-bottom:16px;">
                <button class="tab-btn ${state.mantTab === 'categorias' ? 'active' : ''}" onclick="state.mantTab='categorias'; renderMantenimientos()">Categorías (${cats.length})</button>
                <button class="tab-btn ${state.mantTab === 'proveedores' ? 'active' : ''}" onclick="state.mantTab='proveedores'; renderMantenimientos()">Proveedores (${provs.length})</button>
                <button class="tab-btn ${state.mantTab === 'metodos' ? 'active' : ''}" onclick="state.mantTab='metodos'; renderMantenimientos()">Métodos de pago (${mets.length})</button>
                <button class="tab-btn ${state.mantTab === 'usuarios' ? 'active' : ''}" onclick="state.mantTab='usuarios'; renderMantenimientos()">Usuarios (${users.length})</button>
                <button class="tab-btn ${state.mantTab === 'sucursales' ? 'active' : ''}" onclick="state.mantTab='sucursales'; renderMantenimientos()">Sucursales (${sucs.length})</button>
            </div>
            ${tabHtml}
        </div>
    `;
}

function openMantCategoriaModal() {
    openModal('Nueva categoría', `
        <form id="catForm" onsubmit="saveMantCategoria(event)">
            <div class="form-field">
                <label>Nombre de la categoría</label>
                <input type="text" id="mcNombre" required placeholder="Ej. Redes y Conectividad">
            </div>
        </form>
    `, `
        <button class="btn-outline" onclick="closeModal()">Cancelar</button>
        <button class="btn-primary" onclick="document.getElementById('catForm').requestSubmit()">Guardar</button>
    `);
}

async function saveMantCategoria(e) {
    e.preventDefault();
    try {
        await apiFetch('/mantenimientos/categorias', { method: 'POST', body: JSON.stringify({ Nombre: document.getElementById('mcNombre').value.trim() }) });
        showToast('Categoría creada.');
        closeModal();
        loadCurrentPage();
    } catch (err) {
        showToast(err.message, true);
    }
}

function openMantProveedorModal() {
    openModal('Nuevo proveedor', `
        <form id="provForm" class="form-grid" onsubmit="saveMantProveedor(event)">
            <div class="form-field full"><label>Nombre</label><input type="text" id="mpNombre" required></div>
            <div class="form-field"><label>Teléfono</label><input type="text" id="mpTel"></div>
            <div class="form-field"><label>Correo</label><input type="email" id="mpCorreo"></div>
            <div class="form-field full"><label>Dirección</label><input type="text" id="mpDir"></div>
        </form>
    `, `
        <button class="btn-outline" onclick="closeModal()">Cancelar</button>
        <button class="btn-primary" onclick="document.getElementById('provForm').requestSubmit()">Guardar</button>
    `);
}

async function saveMantProveedor(e) {
    e.preventDefault();
    try {
        await apiFetch('/mantenimientos/proveedores', {
            method: 'POST',
            body: JSON.stringify({
                Nombre: document.getElementById('mpNombre').value.trim(),
                Telefono: document.getElementById('mpTel').value.trim(),
                Correo: document.getElementById('mpCorreo').value.trim(),
                Direccion: document.getElementById('mpDir').value.trim()
            })
        });
        showToast('Proveedor creado.');
        closeModal();
        loadCurrentPage();
    } catch (err) {
        showToast(err.message, true);
    }
}

function openMantMetodoModal() {
    openModal('Nuevo método de pago', `
        <form id="metForm" onsubmit="saveMantMetodo(event)">
            <div class="form-field">
                <label>Descripción</label>
                <input type="text" id="mmDesc" required placeholder="Ej. Apple Pay">
            </div>
        </form>
    `, `
        <button class="btn-outline" onclick="closeModal()">Cancelar</button>
        <button class="btn-primary" onclick="document.getElementById('metForm').requestSubmit()">Guardar</button>
    `);
}

async function saveMantMetodo(e) {
    e.preventDefault();
    try {
        await apiFetch('/mantenimientos/metodos-pago', { method: 'POST', body: JSON.stringify({ Descripcion: document.getElementById('mmDesc').value.trim() }) });
        showToast('Método de pago creado.');
        closeModal();
        loadCurrentPage();
    } catch (err) {
        showToast(err.message, true);
    }
}

async function toggleUsuarioEstado(id, rol, nuevoEstado) {
    try {
        await apiFetch(`/mantenimientos/usuarios/${id}`, {
            method: 'PUT',
            body: JSON.stringify({ Rol: rol, Estado: nuevoEstado })
        });
        showToast(`Usuario actualizado a "${nuevoEstado}".`);
        loadCurrentPage();
    } catch (err) {
        showToast(err.message, true);
    }
}

// ========================================================
// PAGINATION HELPER
// ========================================================
function renderPagination(totalItems, start, shownCount, currentPage, totalPages, label, fnName) {
    const from = totalItems === 0 ? 0 : start + 1;
    const to = start + shownCount;
    let btns = `<button class="page-btn" ${currentPage <= 1 ? 'disabled' : ''} onclick="${fnName}(${currentPage - 1})">Anterior</button>`;
    for (let i = 1; i <= totalPages; i++) {
        if (i === 1 || i === totalPages || Math.abs(i - currentPage) <= 1) {
            btns += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="${fnName}(${i})">${i}</button>`;
        } else if (i === 2 && currentPage > 3) {
            btns += `<span style="padding:0 4px; color:#64748b;">...</span>`;
        } else if (i === totalPages - 1 && currentPage < totalPages - 2) {
            btns += `<span style="padding:0 4px; color:#64748b;">...</span>`;
        }
    }
    btns += `<button class="page-btn" ${currentPage >= totalPages ? 'disabled' : ''} onclick="${fnName}(${currentPage + 1})">Siguiente</button>`;

    return `
        <div class="table-footer">
            <div class="table-info">Mostrando ${from}–${to} de ${totalItems} ${label}</div>
            <div class="pagination">${btns}</div>
        </div>
    `;
}

// ========================================================
// INIT & ADMIN ACCESS GUARD
// ========================================================
function isAdminUser(user) {
    if (!user) return false;
    const rol = (user.rol || '').trim().toLowerCase();
    const nombre = (user.nombre || '').trim().toLowerCase();
    return rol === 'empleado' || rol === 'administrador' || rol === 'admin' || nombre === 'admin_nvm';
}

function getCurrentUser() {
    try {
        const raw = localStorage.getItem('novaMindUser');
        return raw ? JSON.parse(raw) : null;
    } catch (_) {
        return null;
    }
}

window.addEventListener('DOMContentLoaded', () => {
    const user = getCurrentUser();
    if (!isAdminUser(user)) {
        const sidebarNav = document.getElementById('sidebarNav');
        if (sidebarNav) sidebarNav.style.display = 'none';
        const searchBox = document.querySelector('.topbar .search-box');
        if (searchBox) searchBox.style.display = 'none';
        document.getElementById('topUserName').textContent = user ? (user.nombre || 'Cliente') : 'Sin sesión';
        document.getElementById('topUserRole').textContent = 'Acceso restringido';
        document.getElementById('pageContent').innerHTML = `
            <div class="card" style="max-width:520px; margin:48px auto; text-align:center; padding:32px;">
                <h2 class="page-heading" style="margin-bottom:10px;">Acceso exclusivo para administradores</h2>
                <p class="page-subtitle" style="margin-bottom:22px;">
                    ${user
                        ? 'Tu cuenta actual no tiene permisos de administrador para ver el panel.'
                        : 'Debes iniciar sesión con una cuenta de administrador para acceder al Dashboard.'}
                </p>
                <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap;">
                    <a href="sesion.html" class="btn-primary" style="text-decoration:none;">Iniciar sesión como admin</a>
                    <a href="index.html" class="btn-outline" style="text-decoration:none;">Volver a la tienda</a>
                </div>
            </div>
        `;
        return;
    }

    loadTopUser();
    loadCurrentPage();
});
