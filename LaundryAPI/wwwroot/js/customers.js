import { apiFetch, isAdmin, renderPagination, showToast } from './api.js?v=20261129-session-12h';
import { closeModal, initLayout, openAuthModal, openModal } from './layout.js?v=20261207-profile-menu-v1';

let customerPage = 1;
let searchTimer = null;

function escapeHtml(value) {
    return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

async function loadCustomers() {
    const search = document.getElementById('customer-search')?.value.trim() || '';
    const tbody = document.getElementById('customers-tbody');
    if (!tbody) return;

    tbody.innerHTML = `<tr><td colspan="6" class="py-10 text-center text-slate-400">Đang tải danh sách khách hàng...</td></tr>`;

    try {
        const data = await apiFetch(`/Customers?pageNumber=${customerPage}&pageSize=15&searchTerm=${encodeURIComponent(search)}`);
        if (!data.items.length) {
            tbody.innerHTML = `<tr><td colspan="6" class="py-10 text-center text-slate-400">Chưa có khách hàng nào.</td></tr>`;
        } else {
            tbody.innerHTML = data.items.map((customer) => `
                <tr class="hover:bg-sky-50/40 transition">
                    <td class="py-4 px-5 font-semibold text-slate-400">#${customer.id}</td>
                    <td class="py-4 px-5 font-bold text-slate-800">${escapeHtml(customer.fullName)}</td>
                    <td class="py-4 px-5 font-medium text-sky-600">${escapeHtml(customer.phoneNumber)}</td>
                    <td class="py-4 px-5 text-slate-500">${escapeHtml(customer.address || '—')}</td>
                    <td class="py-4 px-5">
                        <span class="px-2.5 py-1 rounded-full text-xs font-bold bg-pink-50 text-pink-600">${customer.totalOrders} đơn</span>
                    </td>
                    <td class="py-4 px-5 text-right whitespace-nowrap">
                        <button type="button" data-view-customer="${customer.id}" class="p-2 rounded-xl text-sky-600 hover:bg-sky-50 transition" title="Xem chi tiết">
                            <i data-lucide="eye" class="w-4 h-4"></i>
                        </button>
                        <button type="button" data-edit-customer="${customer.id}" class="p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition" title="Chỉnh sửa">
                            <i data-lucide="edit-3" class="w-4 h-4"></i>
                        </button>
                        ${isAdmin() ? `
                            <button type="button" data-delete-customer="${customer.id}" class="p-2 rounded-xl text-rose-500 hover:bg-rose-50 transition" title="Xóa">
                                <i data-lucide="trash-2" class="w-4 h-4"></i>
                            </button>` : ''}
                    </td>
                </tr>
            `).join('');

            tbody.querySelectorAll('[data-view-customer]').forEach((button) =>
                button.addEventListener('click', () => openCustomerDetail(Number(button.dataset.viewCustomer)))
            );
            tbody.querySelectorAll('[data-edit-customer]').forEach((button) =>
                button.addEventListener('click', () => openCustomerModal(data.items.find((item) => item.id === Number(button.dataset.editCustomer))))
            );
            tbody.querySelectorAll('[data-delete-customer]').forEach((button) =>
                button.addEventListener('click', () => deleteCustomer(Number(button.dataset.deleteCustomer)))
            );
        }

        renderPagination('customers-pagination', data, (page) => {
            customerPage = page;
            loadCustomers();
        });
        if (window.lucide) window.lucide.createIcons();
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="6" class="py-10 text-center text-rose-500">Không thể tải danh sách khách hàng.</td></tr>`;
        showToast(err.message, 'error');
    }
}

async function openCustomerDetail(id) {
    try {
        const customer = await apiFetch(`/Customers/${id}`);
        openModal(`
            <div class="flex items-center justify-between mb-5">
                <div>
                    <p class="text-[11px] font-bold uppercase tracking-wider text-sky-600">Hồ sơ khách hàng</p>
                    <h3 class="text-lg font-extrabold text-slate-800 mt-1">${escapeHtml(customer.fullName)}</h3>
                </div>
                <button type="button" data-close-modal class="p-2 rounded-xl hover:bg-slate-100">
                    <i data-lucide="x" class="w-5 h-5"></i>
                </button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div class="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                    <p class="text-xs text-slate-400">Số điện thoại</p>
                    <p class="font-bold text-slate-800 mt-1">${escapeHtml(customer.phoneNumber)}</p>
                </div>
                <div class="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                    <p class="text-xs text-slate-400">Số đơn đã sử dụng</p>
                    <p class="font-bold text-slate-800 mt-1">${customer.totalOrders} đơn</p>
                </div>
                <div class="p-4 rounded-2xl bg-slate-50 border border-slate-100 sm:col-span-2">
                    <p class="text-xs text-slate-400">Địa chỉ</p>
                    <p class="font-semibold text-slate-700 mt-1">${escapeHtml(customer.address || 'Chưa cập nhật')}</p>
                </div>
            </div>
            <div class="flex justify-end gap-2 mt-5">
                <button type="button" data-close-modal class="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-100">Đóng</button>
            </div>
        `);
        document.querySelectorAll('[data-close-modal]').forEach((button) =>
            button.addEventListener('click', closeModal)
        );
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function openCustomerModal(customer = null) {
    const isEdit = Boolean(customer);
    openModal(`
        <div class="flex items-center justify-between mb-5">
            <h3 class="text-lg font-extrabold text-gradient">${isEdit ? 'Cập nhật Khách hàng' : 'Thêm Khách hàng mới'}</h3>
            <button type="button" data-close-modal class="p-2 rounded-xl hover:bg-slate-100">
                <i data-lucide="x" class="w-5 h-5"></i>
            </button>
        </div>
        <form id="customer-form" class="space-y-4">
            <div>
                <label class="block text-xs font-bold text-slate-500 mb-1">Họ và tên *</label>
                <input type="text" id="cust-name" required maxlength="100" value="${escapeHtml(customer?.fullName || '')}" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-sky-400 outline-none text-sm" />
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-500 mb-1">Số điện thoại (VN) *</label>
                <input type="tel" id="cust-phone" required maxlength="15" inputmode="tel" placeholder="0905123456" value="${escapeHtml(customer?.phoneNumber || '')}" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-sky-400 outline-none text-sm" />
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-500 mb-1">Địa chỉ</label>
                <input type="text" id="cust-address" maxlength="255" value="${escapeHtml(customer?.address || '')}" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-sky-400 outline-none text-sm" />
            </div>
            <div class="flex justify-end gap-2 pt-3">
                <button type="button" data-close-modal class="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-100">Hủy</button>
                <button type="submit" class="px-5 py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold shadow-md">Lưu thông tin</button>
            </div>
        </form>
    `);

    document.querySelectorAll('[data-close-modal]').forEach((button) =>
        button.addEventListener('click', closeModal)
    );

    document.getElementById('customer-form')?.addEventListener('submit', async (event) => {
        event.preventDefault();
        const phoneNumber = document.getElementById('cust-phone').value.trim();
        if (!/^((0[0-9]{9})|(\+84[0-9]{9}))$/.test(phoneNumber)) {
            showToast('Số điện thoại không đúng định dạng Việt Nam.', 'error');
            document.getElementById('cust-phone').focus();
            return;
        }

        const payload = {
            fullName: document.getElementById('cust-name').value.trim(),
            phoneNumber,
            address: document.getElementById('cust-address').value.trim()
        };

        try {
            await apiFetch(isEdit ? `/Customers/${customer.id}` : '/Customers', {
                method: isEdit ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            });
            showToast(isEdit ? 'Đã cập nhật khách hàng.' : 'Đã thêm khách hàng.');
            closeModal();
            customerPage = 1;
            loadCustomers();
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
}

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

initLayout('customers');

if (!isAdmin()) {
    document.getElementById('customers-content')?.classList.add('hidden');
    document.getElementById('customers-locked')?.classList.remove('hidden');
    openAuthModal('login', 'Vui lòng đăng nhập bằng tài khoản Admin để quản lý khách hàng.', () => location.reload());
} else {
    document.getElementById('customers-content')?.classList.remove('hidden');
    loadCustomers();
    document.getElementById('customer-search')?.addEventListener('input', () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
            customerPage = 1;
            loadCustomers();
        }, 250);
    });
    document.getElementById('btn-add-customer')?.addEventListener('click', () => openCustomerModal());
}
