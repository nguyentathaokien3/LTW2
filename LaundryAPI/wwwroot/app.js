const API_BASE = '/api';

let state = {
    token: localStorage.getItem('laundry_token') || '',
    user: (() => {
        try { return JSON.parse(localStorage.getItem('laundry_user') || 'null'); }
        catch { return null; }
    })(),
    lang: 'vi',
    orderPage: 1,
    customerPage: 1,
    servicesCache: [],
    customersCache: [],
    pendingAction: null
};

// ================= TIỆN ÍCH CHUNG =================
const formatVND = (amount) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount || 0);

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    const isError = type === 'error';

    toast.className = `pointer-events-auto p-4 rounded-2xl shadow-xl border backdrop-blur-md flex items-start gap-3 transition-all duration-300 ${
        isError ? 'bg-rose-50/95 border-rose-200 text-rose-800' : 'bg-white/95 border-sky-200 text-slate-800'
    }`;

    toast.innerHTML = `
        <div class="w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
            isError ? 'bg-rose-100 text-rose-600' : 'gradient-primary text-white'
        }">
            <i data-lucide="${isError ? 'alert-circle' : 'check'}" class="w-4 h-4"></i>
        </div>
        <div class="text-xs leading-relaxed font-medium flex-1">${message}</div>
    `;

    container.appendChild(toast);
    if (window.lucide) lucide.createIcons();
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 4500);
}

async function apiFetch(endpoint, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (state.token) headers['Authorization'] = `Bearer ${state.token}`;

    const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });

    if (res.status === 401 && endpoint !== '/Auth/login') {
        logout(false);
        openAuthModal('login', 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.');
        throw new Error('Vui lòng đăng nhập để tiếp tục.');
    }

    const data = await res.json().catch(() => null);
    if (!res.ok) {
        const msg = data?.message || 'Có lỗi xảy ra từ máy chủ.';
        const trace = data?.traceId ? `<br><span class="text-[10px] opacity-70">TraceId: ${data.traceId}</span>` : '';
        throw new Error(`${msg}${trace}`);
    }
    return data;
}

function parseJwt(token) {
    try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        return {
            username: payload['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'] || payload.unique_name || 'User',
            role: payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] || payload.role || 'User'
        };
    } catch {
        return { username: 'User', role: 'User' };
    }
}

function toggleLanguage() {
    state.lang = state.lang === 'vi' ? 'en' : 'vi';
    const lbl = document.getElementById('lang-label');
    if (lbl) lbl.textContent = state.lang === 'vi' ? 'Tiếng Việt' : 'English';
    showToast(state.lang === 'vi' ? 'Đã chuyển ngôn ngữ sang Tiếng Việt' : 'Switched display label to English');
}

// ================= AUTHENTICATION & HEADER =================
function openAuthModal(mode = 'login', hint = 'Đăng nhập hoặc đăng ký để xác nhận đặt đơn giặt') {
    const hintEl = document.getElementById('auth-modal-hint');
    if (hintEl) hintEl.textContent = hint;
    switchAuthMode(mode);
    const modal = document.getElementById('auth-modal');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
    if (window.lucide) lucide.createIcons();
}

function closeAuthModal() {
    const modal = document.getElementById('auth-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}

document.getElementById('auth-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'auth-modal') closeAuthModal();
});

function switchAuthMode(mode) {
    const isLogin = mode === 'login';
    document.getElementById('login-form')?.classList.toggle('hidden', !isLogin);
    document.getElementById('register-form')?.classList.toggle('hidden', isLogin);

    const activeCls = 'py-2 rounded-xl text-xs font-bold gradient-primary text-white shadow-sm transition';
    const inactiveCls = 'py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-700 transition';

    const btnLogin = document.getElementById('tab-btn-login');
    const btnReg = document.getElementById('tab-btn-register');
    if (btnLogin) btnLogin.className = isLogin ? activeCls : inactiveCls;
    if (btnReg) btnReg.className = !isLogin ? activeCls : inactiveCls;
}

function renderHeaderAuth() {
    const area = document.getElementById('header-auth-controls');
    const subbar = document.getElementById('member-subbar');
    const adminAddSlot = document.getElementById('admin-add-service-slot');
    if (!area) return;

    if (state.token && state.user) {
        subbar?.classList.remove('hidden');
        area.innerHTML = `
            <div class="flex items-center gap-2 pl-2.5 pr-3 py-1.5 rounded-2xl bg-pink-50/80 border border-pink-200/70">
                <div class="w-7 h-7 rounded-full gradient-primary text-white font-bold text-xs flex items-center justify-center">
                    ${state.user.username[0].toUpperCase()}
                </div>
                <div class="leading-tight">
                    <span class="text-xs font-bold text-slate-800 block">${state.user.username}</span>
                    <span class="text-[10px] font-bold text-sky-600">${state.user.role}</span>
                </div>
            </div>
            <button onclick="logout(true)" class="p-2 rounded-xl text-rose-500 hover:bg-rose-50 transition" title="Đăng xuất">
                <i data-lucide="log-out" class="w-4 h-4"></i>
            </button>
        `;
        if (adminAddSlot) {
            adminAddSlot.innerHTML = state.user.role === 'Admin'
                ? `<button onclick="openServiceModal()" class="px-4 py-2 rounded-xl gradient-primary text-white font-bold text-xs shadow-md flex items-center gap-1.5">
                    <i data-lucide="plus" class="w-4 h-4"></i> Thêm dịch vụ
                   </button>`
                : '';
        }
    } else {
        subbar?.classList.add('hidden');
        area.innerHTML = `
            <button onclick="openAuthModal('login')" class="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 hover:text-pink-600 hover:bg-pink-50 transition">
                Đăng nhập
            </button>
            <button onclick="openAuthModal('register')" class="px-4 py-2 rounded-xl gradient-primary text-white text-xs font-bold shadow-md shadow-pink-500/20 hover:opacity-95 transition">
                Đăng ký
            </button>
        `;
        if (adminAddSlot) adminAddSlot.innerHTML = '';
    }
    if (window.lucide) lucide.createIcons();
}

document.getElementById('login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;

    try {
        const res = await apiFetch('/Auth/login', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });

        const token = res.token || res.accessToken || res;
        state.token = token;
        state.user = parseJwt(token);

        localStorage.setItem('laundry_token', token);
        localStorage.setItem('laundry_user', JSON.stringify(state.user));

        closeAuthModal();
        renderHeaderAuth();
        loadServices();
        showToast(`Chào mừng <b>${state.user.username}</b> đăng nhập thành công!`);

        if (state.pendingAction) {
            const action = state.pendingAction;
            state.pendingAction = null;
            await action();
        }
    } catch (err) {
        showToast(err.message, 'error');
    }
});

document.getElementById('register-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('reg-username').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;

    try {
        await apiFetch('/Auth/register', {
            method: 'POST',
            body: JSON.stringify({
                username,
                email: email || `${username}@giatui2h.vn`,
                password
            })
        });

        showToast(`Đăng ký tài khoản <b>${username}</b> thành công! Mời bạn đăng nhập để tiếp tục.`);
        document.getElementById('login-username').value = username;
        document.getElementById('login-password').value = password;
        switchAuthMode('login');
    } catch (err) {
        showToast(err.message, 'error');
    }
});

function logout(notify = true) {
    state.token = '';
    state.user = null;
    state.pendingAction = null;
    localStorage.removeItem('laundry_token');
    localStorage.removeItem('laundry_user');
    renderHeaderAuth();
    switchPage('home');
    if (notify) showToast('Bạn đã đăng xuất.');
}

// ================= CHUYỂN TRANG (HOME / ORDERS / CUSTOMERS) =================
function switchPage(page) {
    if (!state.token && (page === 'orders' || page === 'customers')) {
        state.pendingAction = () => switchPage(page);
        openAuthModal('login', 'Vui lòng đăng nhập để quản lý đơn hàng và khách hàng.');
        return;
    }

    ['home', 'orders', 'customers'].forEach((p) => {
        document.getElementById(`page-${p}`)?.classList.toggle('hidden', p !== page);
        const subBtn = document.getElementById(`subnav-${p}`);
        if (subBtn) {
            subBtn.className = p === page
                ? 'px-3 py-1.5 rounded-xl font-bold transition bg-white text-pink-600 shadow-sm'
                : 'px-3 py-1.5 rounded-xl font-bold text-slate-600 hover:bg-white/80 transition flex items-center gap-1.5';
        }
    });

    if (page === 'home') loadServices();
    if (page === 'orders') loadOrders();
    if (page === 'customers') loadCustomers();
}

// ================= DỊCH VỤ & FORM BOOKING TRÊN TRANG CHỦ =================
async function loadServices() {
    const search = document.getElementById('service-search')?.value.trim() || '';
    try {
        const data = await apiFetch(`/LaundryServices?pageNumber=1&pageSize=50&searchTerm=${encodeURIComponent(search)}`);
        state.servicesCache = data.items || [];

        const grid = document.getElementById('services-grid');
        if (grid) {
            if (!state.servicesCache.length) {
                grid.innerHTML = `<div class="col-span-full glass rounded-3xl p-8 text-center text-slate-400">Chưa có dịch vụ chi tiết trong database. Bạn vẫn có thể đặt các gói giặt sấy theo Kg phía trên!</div>`;
            } else {
                grid.innerHTML = state.servicesCache.map((s) => `
                    <div class="glass rounded-3xl p-6 flex flex-col justify-between hover:-translate-y-1 transition duration-300 border border-white">
                        <div>
                            <div class="flex items-start justify-between gap-2 mb-3">
                                <span class="px-3 py-1 rounded-full text-[11px] font-bold ${s.isActive ? 'bg-sky-100 text-sky-700' : 'bg-slate-200 text-slate-500'}">
                                    ${s.isActive ? '⚡ Nhận & Giao 2H' : 'Tạm ngưng'}
                                </span>
                                ${state.user?.role === 'Admin' ? `
                                    <div class="flex gap-1">
                                        <button onclick='openServiceModal(${JSON.stringify(s)})' class="p-1.5 rounded-lg text-sky-600 hover:bg-sky-50"><i data-lucide="edit-2" class="w-4 h-4"></i></button>
                                        <button onclick="deleteService(${s.id})" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
                                    </div>` : ''}
                            </div>
                            <h3 class="text-lg font-extrabold text-slate-800">${s.serviceName}</h3>
                            <p class="text-xs text-slate-500 mt-1.5 leading-relaxed">${s.description || 'Giặt riêng từng máy, sấy khô khử khuẩn và đóng gói sạch thơm.'}</p>
                        </div>

                        <div class="mt-6 pt-4 border-t border-slate-200/70 flex items-center justify-between gap-2">
                            <div>
                                <span class="text-xl font-extrabold text-gradient">${formatVND(s.price)}</span>
                                <span class="text-xs font-semibold text-slate-400">/ ${s.unit}</span>
                            </div>
                            ${s.isActive ? `
                                <button onclick="chooseServiceToBooking(${s.id})"
                                    class="px-4 py-2 rounded-xl gradient-primary text-white font-bold text-xs shadow-md shadow-pink-500/20 hover:opacity-95 transition flex items-center gap-1.5">
                                    <i data-lucide="calendar-plus" class="w-3.5 h-3.5"></i> Chọn đặt
                                </button>` : ''}
                        </div>
                    </div>
                `).join('');
            }
        }

        const container = document.getElementById('booking-rows-container');
        if (container && container.children.length === 0) {
            addBookingRow();
        }
        if (window.lucide) lucide.createIcons();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

document.getElementById('service-search')?.addEventListener('input', loadServices);

function addBookingRow(selectedId = null, defaultQty = 1) {
    const container = document.getElementById('booking-rows-container');
    if (!container) return;

    const activeServices = state.servicesCache.filter((s) => s.isActive);
    const optionsHtml = activeServices.length
        ? activeServices.map((s) => `<option value="${s.id}" data-price="${s.price}" ${s.id === selectedId ? 'selected' : ''}>${s.serviceName} — ${formatVND(s.price)}/${s.unit}</option>`).join('')
        : `<option value="0" data-price="18000">Giặt sấy lấy liền 2H — 18.000 ₫/Kg</option>`;

    const row = document.createElement('div');
    row.className = 'flex gap-2 items-center booking-row';
    row.innerHTML = `
        <select onchange="recalcBookingTotal()" class="bk-srv-select flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-semibold outline-none focus:border-pink-400">
            ${optionsHtml}
        </select>
        <input type="number" step="0.5" min="0.5" value="${defaultQty}" oninput="recalcBookingTotal()"
            class="bk-qty-input w-24 px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-bold text-center outline-none focus:border-sky-400" />
        <button type="button" onclick="this.parentElement.remove(); recalcBookingTotal();" class="p-2.5 text-rose-500 hover:bg-rose-50 rounded-xl">
            <i data-lucide="trash-2" class="w-4 h-4"></i>
        </button>
    `;
    container.appendChild(row);
    if (window.lucide) lucide.createIcons();
    recalcBookingTotal();
}

function recalcBookingTotal() {
    let total = 0;
    document.querySelectorAll('.booking-row').forEach((row) => {
        const sel = row.querySelector('.bk-srv-select');
        const price = Number(sel?.options[sel.selectedIndex]?.dataset.price || 0);
        const qty = Number(row.querySelector('.bk-qty-input')?.value || 0);
        total += price * qty;
    });
    const el = document.getElementById('bk-total-preview');
    if (el) el.textContent = formatVND(Math.round(total));
}

function chooseServiceToBooking(serviceId) {
    const container = document.getElementById('booking-rows-container');
    if (container) container.innerHTML = '';
    addBookingRow(serviceId, 1);
    document.getElementById('section-booking')?.scrollIntoView({ behavior: 'smooth' });
}

function selectPackageForBooking(packageName, qty) {
    const noteEl = document.getElementById('bk-note');
    if (noteEl) noteEl.value = `Đặt gói: ${packageName} (${qty} Kg)`;
    const container = document.getElementById('booking-rows-container');
    if (container) container.innerHTML = '';
    const firstActive = state.servicesCache.find((s) => s.isActive);
    addBookingRow(firstActive?.id || null, qty);
    document.getElementById('section-booking')?.scrollIntoView({ behavior: 'smooth' });
}

document.getElementById('inline-booking-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const submitBooking = async () => {
        const fullName = document.getElementById('bk-fullname').value.trim();
        const phoneNumber = document.getElementById('bk-phone').value.trim();
        const address = document.getElementById('bk-address').value.trim();
        const note = document.getElementById('bk-note').value.trim();

        const items = [];
        document.querySelectorAll('.booking-row').forEach((row) => {
            const srvId = Number(row.querySelector('.bk-srv-select').value);
            const qty = Number(row.querySelector('.bk-qty-input').value);
            if (srvId > 0 && qty > 0) {
                items.push({ laundryServiceId: srvId, quantity: qty });
            }
        });

        if (!items.length) {
            showToast('Admin cần thêm ít nhất 1 dịch vụ vào bảng giá để tạo đơn!', 'error');
            return;
        }

        try {
            const searchCust = await apiFetch(`/Customers?pageNumber=1&pageSize=10&searchTerm=${encodeURIComponent(phoneNumber)}`);
            let customer = searchCust.items.find((c) => c.phoneNumber === phoneNumber);

            if (!customer) {
                customer = await apiFetch('/Customers', {
                    method: 'POST',
                    body: JSON.stringify({ fullName, phoneNumber, address })
                });
            }

            const order = await apiFetch('/Orders', {
                method: 'POST',
                body: JSON.stringify({
                    customerId: customer.id,
                    isPaid: false,
                    note,
                    items
                })
            });

            showToast(`Đặt lịch thành công! Mã đơn: <b>${order.orderCode}</b> — Tổng: <b>${formatVND(order.totalAmount)}</b>`);
            document.getElementById('inline-booking-form').reset();
            document.getElementById('booking-rows-container').innerHTML = '';
            addBookingRow();
            switchPage('orders');
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    if (!state.token) {
        state.pendingAction = submitBooking;
        openAuthModal('login', 'Vui lòng đăng nhập hoặc đăng ký tài khoản để xác nhận đặt đơn giặt.');
        return;
    }

    await submitBooking();
});

async function deleteService(id) {
    if (!confirm('Xóa dịch vụ này khỏi bảng giá?')) return;
    try {
        await apiFetch(`/LaundryServices/${id}`, { method: 'DELETE' });
        showToast('Đã xóa dịch vụ.');
        loadServices();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ================= QUẢN LÝ ĐƠN HÀNG =================
const statusBadge = (status) => {
    const map = {
        Pending: 'bg-amber-50 text-amber-600 border-amber-200',
        Washing: 'bg-sky-50 text-sky-600 border-sky-200',
        Ready: 'bg-purple-50 text-purple-600 border-purple-200',
        Completed: 'bg-emerald-50 text-emerald-600 border-emerald-200',
        Cancelled: 'bg-rose-50 text-rose-600 border-rose-200'
    };
    return `<span class="px-2.5 py-1 rounded-full text-xs font-bold border ${map[status] || 'bg-slate-100'}">${status}</span>`;
};

async function loadOrders() {
    const search = document.getElementById('order-search')?.value.trim() || '';
    const status = document.getElementById('order-status-filter')?.value || '';
    const query = `?pageNumber=${state.orderPage}&pageSize=8&searchTerm=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}`;

    try {
        const data = await apiFetch(`/Orders${query}`);
        const tbody = document.getElementById('orders-tbody');
        if (!tbody) return;
        if (!data.items.length) {
            tbody.innerHTML = `<tr><td colspan="6" class="py-10 text-center text-slate-400">Chưa có đơn hàng nào.</td></tr>`;
        } else {
            tbody.innerHTML = data.items.map((o) => `
                <tr class="hover:bg-pink-50/30 transition">
                    <td class="py-4 px-5 font-bold text-pink-600">${o.orderCode}</td>
                    <td class="py-4 px-5">
                        <div class="font-semibold text-slate-800">${o.customerName}</div>
                        <div class="text-xs text-slate-400">${o.customerPhone}</div>
                    </td>
                    <td class="py-4 px-5 text-xs text-slate-600 max-w-xs">
                        ${o.items.map((i) => `<span class="inline-block bg-sky-50 text-sky-700 px-2 py-0.5 rounded-lg mr-1 mb-1">${i.serviceName} (${i.quantity} ${i.unit})</span>`).join('')}
                    </td>
                    <td class="py-4 px-5 font-extrabold text-slate-800">
                        ${formatVND(o.totalAmount)}
                        <div class="text-[11px] font-semibold ${o.isPaid ? 'text-emerald-600' : 'text-amber-500'}">
                            ${o.isPaid ? '● Đã thanh toán' : '○ Thu khi giao đồ'}
                        </div>
                    </td>
                    <td class="py-4 px-5">${statusBadge(o.status)}</td>
                    <td class="py-4 px-5 text-right">
                        ${o.status !== 'Completed' && o.status !== 'Cancelled' ? `
                            <select onchange="updateOrderStatus(${o.id}, this.value)" class="text-xs font-semibold px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:border-pink-400 outline-none">
                                <option value="">Cập nhật...</option>
                                <option value="Washing">Đang giặt sấy</option>
                                <option value="Ready">Sẵn sàng giao (2H)</option>
                                <option value="Completed">Hoàn thành & Thu tiền</option>
                                <option value="Cancelled">Hủy đơn</option>
                            </select>
                        ` : '<span class="text-xs text-slate-400 italic">Đã hoàn tất</span>'}
                    </td>
                </tr>
            `).join('');
        }
        renderPagination('orders-pagination', data, (p) => { state.orderPage = p; loadOrders(); });
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function updateOrderStatus(id, status) {
    if (!status) return;
    try {
        await apiFetch(`/Orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
        showToast(`Đã cập nhật trạng thái đơn sang <b>${status}</b>`);
        loadOrders();
    } catch (err) {
        showToast(err.message, 'error');
        loadOrders();
    }
}

document.getElementById('order-search')?.addEventListener('input', () => { state.orderPage = 1; loadOrders(); });
document.getElementById('order-status-filter')?.addEventListener('change', () => { state.orderPage = 1; loadOrders(); });

// ================= QUẢN LÝ KHÁCH HÀNG =================
async function loadCustomers() {
    const search = document.getElementById('customer-search')?.value.trim() || '';
    try {
        const data = await apiFetch(`/Customers?pageNumber=${state.customerPage}&pageSize=8&searchTerm=${encodeURIComponent(search)}`);
        state.customersCache = data.items;

        const tbody = document.getElementById('customers-tbody');
        if (!tbody) return;
        if (!data.items.length) {
            tbody.innerHTML = `<tr><td colspan="6" class="py-10 text-center text-slate-400">Chưa có khách hàng nào.</td></tr>`;
        } else {
            tbody.innerHTML = data.items.map((c) => `
                <tr class="hover:bg-sky-50/40 transition">
                    <td class="py-4 px-5 font-semibold text-slate-400">#${c.id}</td>
                    <td class="py-4 px-5 font-bold text-slate-800">${c.fullName}</td>
                    <td class="py-4 px-5 font-medium text-sky-600">${c.phoneNumber}</td>
                    <td class="py-4 px-5 text-slate-500">${c.address || '—'}</td>
                    <td class="py-4 px-5"><span class="px-2.5 py-1 rounded-full text-xs font-bold bg-pink-50 text-pink-600">${c.totalOrders} đơn</span></td>
                    <td class="py-4 px-5 text-right space-x-1">
                        <button onclick='openCustomerModal(${JSON.stringify(c)})' class="p-2 rounded-xl text-sky-600 hover:bg-sky-50 transition"><i data-lucide="edit-3" class="w-4 h-4"></i></button>
                        ${state.user?.role === 'Admin' ? `
                            <button onclick="deleteCustomer(${c.id})" class="p-2 rounded-xl text-rose-500 hover:bg-rose-50 transition"><i data-lucide="trash-2" class="w-4 h-4"></i></button>` : ''}
                    </td>
                </tr>
            `).join('');
        }
        if (window.lucide) lucide.createIcons();
        renderPagination('customers-pagination', data, (p) => { state.customerPage = p; loadCustomers(); });
    } catch (err) {
        showToast(err.message, 'error');
    }
}

document.getElementById('customer-search')?.addEventListener('input', () => { state.customerPage = 1; loadCustomers(); });

async function deleteCustomer(id) {
    if (!confirm('Bạn chắc chắn muốn xóa khách hàng này?')) return;
    try {
        await apiFetch(`/Customers/${id}`, { method: 'DELETE' });
        showToast('Đã xóa khách hàng.');
        loadCustomers();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ================= MODALS CHỨC NĂNG QUẢN TRỊ =================
function openModal(html) {
    document.getElementById('modal-box').innerHTML = html;
    document.getElementById('modal-backdrop').classList.remove('hidden');
    document.getElementById('modal-backdrop').classList.add('flex');
    if (window.lucide) lucide.createIcons();
}

function closeModal() {
    document.getElementById('modal-backdrop').classList.add('hidden');
    document.getElementById('modal-backdrop').classList.remove('flex');
}

document.getElementById('modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-backdrop') closeModal();
});

function openCustomerModal(customer = null) {
    const isEdit = !!customer;
    openModal(`
        <div class="flex items-center justify-between mb-5">
            <h3 class="text-lg font-extrabold text-gradient">${isEdit ? 'Cập nhật Khách hàng' : 'Thêm Khách hàng mới'}</h3>
            <button onclick="closeModal()" class="p-1.5 rounded-xl hover:bg-slate-100"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>
        <form id="customer-form" class="space-y-4">
            <div>
                <label class="block text-xs font-bold text-slate-500 mb-1">Họ và tên *</label>
                <input type="text" id="cust-name" required value="${customer?.fullName || ''}" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-pink-400 outline-none text-sm" />
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-500 mb-1">Số điện thoại (VN) *</label>
                <input type="text" id="cust-phone" required placeholder="0905123456" value="${customer?.phoneNumber || ''}" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-sky-400 outline-none text-sm" />
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-500 mb-1">Địa chỉ</label>
                <input type="text" id="cust-address" value="${customer?.address || ''}" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-sky-400 outline-none text-sm" />
            </div>
            <div class="flex justify-end gap-2 pt-3">
                <button type="button" onclick="closeModal()" class="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-100">Hủy</button>
                <button type="submit" class="px-5 py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold shadow-md">Lưu thông tin</button>
            </div>
        </form>
    `);

    document.getElementById('customer-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            fullName: document.getElementById('cust-name').value.trim(),
            phoneNumber: document.getElementById('cust-phone').value.trim(),
            address: document.getElementById('cust-address').value.trim()
        };
        try {
            await apiFetch(isEdit ? `/Customers/${customer.id}` : '/Customers', {
                method: isEdit ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            });
            showToast(isEdit ? 'Đã cập nhật khách hàng!' : 'Đã thêm khách hàng!');
            closeModal();
            loadCustomers();
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
}

function openServiceModal(service = null) {
    const isEdit = !!service;
    openModal(`
        <div class="flex items-center justify-between mb-5">
            <h3 class="text-lg font-extrabold text-gradient">${isEdit ? 'Chỉnh sửa Dịch vụ' : 'Thêm Dịch vụ Giặt'}</h3>
            <button onclick="closeModal()" class="p-1.5 rounded-xl hover:bg-slate-100"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>
        <form id="service-form" class="space-y-4">
            <div>
                <label class="block text-xs font-bold text-slate-500 mb-1">Tên dịch vụ *</label>
                <input type="text" id="srv-name" required placeholder="Vd: Giặt sấy lấy liền 2H" value="${service?.serviceName || ''}" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-pink-400 outline-none text-sm" />
            </div>
            <div class="grid grid-cols-2 gap-3">
                <div>
                    <label class="block text-xs font-bold text-slate-500 mb-1">Đơn giá (VNĐ) *</label>
                    <input type="number" id="srv-price" required min="1000" step="500" value="${service?.price || 18000}" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-sky-400 outline-none text-sm" />
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-500 mb-1">Đơn vị tính *</label>
                    <input type="text" id="srv-unit" required placeholder="Kg / Cái / Đôi / Bộ" value="${service?.unit || 'Kg'}" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-sky-400 outline-none text-sm" />
                </div>
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-500 mb-1">Mô tả chi tiết</label>
                <textarea id="srv-desc" rows="2" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-sky-400 outline-none text-sm">${service?.description || ''}</textarea>
            </div>
            <label class="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input type="checkbox" id="srv-active" ${service?.isActive !== false ? 'checked' : ''} class="rounded text-pink-500" />
                <span>Đang mở phục vụ</span>
            </label>
            <div class="flex justify-end gap-2 pt-3">
                <button type="button" onclick="closeModal()" class="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-100">Hủy</button>
                <button type="submit" class="px-5 py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold shadow-md">Lưu dịch vụ</button>
            </div>
        </form>
    `);

    document.getElementById('service-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            serviceName: document.getElementById('srv-name').value.trim(),
            price: Number(document.getElementById('srv-price').value),
            unit: document.getElementById('srv-unit').value.trim(),
            imageUrl: service?.imageUrl || null,
            description: document.getElementById('srv-desc').value.trim(),
            isActive: document.getElementById('srv-active').checked
        };
        try {
            await apiFetch(isEdit ? `/LaundryServices/${service.id}` : '/LaundryServices', {
                method: isEdit ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            });
            showToast(isEdit ? 'Đã cập nhật dịch vụ!' : 'Đã thêm dịch vụ mới!');
            closeModal();
            loadServices();
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
}

// ================= PHÂN TRANG & KHỞI TẠO =================
function renderPagination(containerId, pagedData, onPageChange) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const totalPages = Math.max(1, Math.ceil(pagedData.totalCount / pagedData.pageSize));
    el.innerHTML = `
        <span>Hiển thị <b>${pagedData.items.length}</b> / <b>${pagedData.totalCount}</b> bản ghi (Trang ${pagedData.pageNumber}/${totalPages})</span>
        <div class="flex gap-2">
            <button ${pagedData.pageNumber <= 1 ? 'disabled' : ''} id="${containerId}-prev"
                class="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold disabled:opacity-40 hover:border-pink-400">Trước</button>
            <button ${pagedData.pageNumber >= totalPages ? 'disabled' : ''} id="${containerId}-next"
                class="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold disabled:opacity-40 hover:border-sky-400">Sau</button>
        </div>
    `;
    document.getElementById(`${containerId}-prev`)?.addEventListener('click', () => onPageChange(pagedData.pageNumber - 1));
    document.getElementById(`${containerId}-next`)?.addEventListener('click', () => onPageChange(pagedData.pageNumber + 1));
}

function initApp() {
    renderHeaderAuth();
    switchPage('home');
}

initApp();