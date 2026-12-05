import { apiFetch, formatVND, isAdmin, renderPagination, showToast } from './api.js?v=20261129-payment-invoice';
import { initLayout, openAuthModal } from './layout.js?v=20261207-profile-menu-v1';

let orderPage = 1;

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
    const query = `?pageNumber=${orderPage}&pageSize=8&searchTerm=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}`;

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
                        ${o.items.map((i) => `<span class="inline-block bg-sky-50 text-sky-700 px-2 py-0.5 rounded-lg mr-1 mb-1">${i.serviceName} (${i.quantity}${i.unit})</span>`).join('')}
                    </td>
                    <td class="py-4 px-5 font-extrabold text-slate-800">
                        ${formatVND(o.totalAmount)}
                        <div class="text-[11px] font-semibold ${o.isPaid ? 'text-emerald-600' : 'text-amber-500'}">
                            ${o.isPaid ? '● Đã xác nhận thanh toán' : '○ Chưa xác nhận thanh toán'}
                        </div>
                    </td>
                    <td class="py-4 px-5">${statusBadge(o.status)}</td>
                    <td class="py-4 px-5 text-right">
                        <div class="flex flex-col items-end gap-1.5">
                            ${!o.isPaid && o.status !== 'Cancelled' ? `
                                <button type="button" data-confirm-payment="${o.id}"
                                    class="px-2.5 py-1.5 rounded-xl text-xs font-bold border bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100">
                                    Xác nhận đã nhận tiền
                                </button>
                            ` : ''}
                            ${o.status !== 'Completed' && o.status !== 'Cancelled' ? `
                                <select data-order-status="${o.id}" class="text-xs font-semibold px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:border-pink-400 outline-none">
                                    <option value="">Cập nhật...</option>
                                    <option value="Washing">Đang giặt sấy</option>
                                    <option value="Ready">Sẵn sàng giao (2H)</option>
                                    <option value="Completed">Hoàn thành</option>
                                    <option value="Cancelled">Hủy đơn</option>
                                </select>
                            ` : '<span class="text-xs text-slate-400 italic">Đã hoàn tất</span>'}
                        </div>
                    </td>
                </tr>
            `).join('');

            tbody.querySelectorAll('[data-order-status]').forEach((sel) =>
                sel.addEventListener('change', () => updateOrderStatus(Number(sel.dataset.orderStatus), sel.value))
            );
        }

        tbody.querySelectorAll('[data-confirm-payment]').forEach((btn) =>
            btn.addEventListener('click', async () => {
                const order = data.items.find((item) => item.id === Number(btn.dataset.confirmPayment));
                if (!order || !window.confirm(`Bạn đã kiểm tra ngân hàng và xác nhận đã nhận đủ ${formatVND(order.totalAmount)} cho đơn ${order.orderCode}?`))
                    return;

                btn.disabled = true;
                try {
                    await apiFetch(`/Orders/${order.id}/payment`, { method: 'PATCH' });
                    showToast('Đã xác nhận thanh toán thành công. Khách hàng có thể xem và xuất hóa đơn.');
                    loadOrders();
                } catch (err) {
                    btn.disabled = false;
                    showToast(err.message, 'error');
                }
            })
        );

        renderPagination('orders-pagination', data, (p) => {
            orderPage = p;
            loadOrders();
        });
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

initLayout('orders');

if (!isAdmin()) {
    document.getElementById('orders-content')?.classList.add('hidden');
    document.getElementById('orders-locked')?.classList.remove('hidden');
    openAuthModal('login', 'Vui lòng đăng nhập để xem và quản lý đơn hàng.', () => location.reload());
} else {
    loadOrders();
    document.getElementById('order-search')?.addEventListener('input', () => { orderPage = 1; loadOrders(); });
    document.getElementById('order-status-filter')?.addEventListener('change', () => { orderPage = 1; loadOrders(); });
}