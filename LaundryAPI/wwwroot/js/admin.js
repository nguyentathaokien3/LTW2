import { apiFetch, clearAuth, formatVND, getUser, isAdmin, SHOP_QR_IMAGE_URL, showToast } from './api.js?v=20261129-payment-invoice';
import { printOrderInvoice } from './invoice.js?v=20261201-admin-invoice';

let servicesCache = [];
let revenueBarChart = null;
let countsBarChart = null;
const DEFAULT_SRV_IMG = 'https://images.unsplash.com/photo-1545173168-9f1947eebb7f?auto=format&fit=crop&w=300&q=80';
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

function escapeHtml(value) {
    return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

function openAdminModal(html) {
    const box = document.getElementById('modal-box');
    const backdrop = document.getElementById('modal-backdrop');
    if (!box || !backdrop) return;
    box.innerHTML = html;
    backdrop.classList.remove('hidden');
    backdrop.classList.add('flex');
    if (window.lucide) window.lucide.createIcons();
}

function closeAdminModal() {
    const backdrop = document.getElementById('modal-backdrop');
    if (backdrop) {
        backdrop.classList.add('hidden');
        backdrop.classList.remove('flex');
    }
}

const statusBadge = (status) => {
    const map = {
        Pending: 'bg-amber-50 text-amber-600 border-amber-200',
        Washing: 'bg-sky-50 text-sky-600 border-sky-200',
        Ready: 'bg-purple-50 text-purple-600 border-purple-200',
        Completed: 'bg-emerald-50 text-emerald-600 border-emerald-200',
        Cancelled: 'bg-rose-50 text-rose-600 border-rose-200'
    };
    return `<span class="px-2.5 py-1 rounded-full text-[11px] font-bold border ${map[status] || 'bg-slate-100'}">${status}</span>`;
};

function renderAdminBarCharts(orders, services, customers) {
    if (typeof Chart === 'undefined') return;

    const dayLabels = [];
    const dayKeys = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        dayKeys.push(key);
        dayLabels.push(`${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`);
    }

    const dailyRevenue = dayKeys.map((key) =>
        orders
            .filter((o) => o.status !== 'Cancelled' && (o.createdAt || o.orderDate || '').startsWith(key))
            .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0)
    );

    const revCanvas = document.getElementById('chart-revenue-bar');
    if (revCanvas) {
        if (revenueBarChart) revenueBarChart.destroy();
        revenueBarChart = new Chart(revCanvas, {
            type: 'bar',
            data: {
                labels: dayLabels,
                datasets: [{
                    label: 'Doanh thu (VNĐ)',
                    data: dailyRevenue,
                    backgroundColor: 'rgba(236, 72, 153, 0.85)',
                    hoverBackgroundColor: 'rgba(219, 39, 119, 1)',
                    borderRadius: 10,
                    maxBarThickness: 36
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: (ctx) => ` ${formatVND(ctx.raw)}`
                        }
                    }
                },
                scales: {
                    x: { grid: { display: false }, ticks: { font: { size: 11, weight: '600' } } },
                    y: {
                        beginAtZero: true,
                        grid: { color: 'rgba(148, 163, 184, 0.15)' },
                        ticks: {
                            font: { size: 11 },
                            callback: (val) => val >= 1000 ? `${val / 1000}k` : val
                        }
                    }
                }
            }
        });
    }

    const pendingCount = orders.filter((o) => o.status === 'Pending' || o.status === 'Washing').length;
    const activeServiceCount = services.filter((s) => s.isActive).length;

    const countsCanvas = document.getElementById('chart-counts-bar');
    if (countsCanvas) {
        if (countsBarChart) countsBarChart.destroy();
        countsBarChart = new Chart(countsCanvas, {
            type: 'bar',
            data: {
                labels: ['Tổng Đơn Hàng', 'Đang Xử Lý', 'Dịch Vụ Đang Mở', 'Tổng Khách Hàng'],
                datasets: [{
                    label: 'Số lượng',
                    data: [orders.length, pendingCount, activeServiceCount, customers.length],
                    backgroundColor: [
                        'rgba(14, 165, 233, 0.85)',
                        'rgba(245, 158, 11, 0.85)',
                        'rgba(168, 85, 247, 0.85)',
                        'rgba(236, 72, 153, 0.85)'
                    ],
                    borderRadius: 10,
                    maxBarThickness: 44
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: { grid: { display: false }, ticks: { font: { size: 11, weight: '600' } } },
                    y: {
                        beginAtZero: true,
                        grid: { color: 'rgba(148, 163, 184, 0.15)' },
                        ticks: { stepSize: 1, precision: 0, font: { size: 11 } }
                    }
                }
            }
        });
    }
}

async function loadDashboardData() {
    const search = document.getElementById('adm-order-search')?.value.trim() || '';
    const status = document.getElementById('adm-order-status')?.value || '';

    try {
        const [ordersData, servicesData, customersData] = await Promise.all([
            apiFetch(`/Orders?pageNumber=1&pageSize=20&searchTerm=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}`),
            apiFetch('/LaundryServices?pageNumber=1&pageSize=50'),
            apiFetch('/Customers/admin-all')
        ]);

        const orders = ordersData.items || [];
        servicesCache = servicesData.items || [];
        const customers = customersData;

        // 1. Cập nhật số liệu tổng quan
        const validRevenue = orders
            .filter((o) => o.status !== 'Cancelled')
            .reduce((sum, o) => sum + (o.totalAmount || 0), 0);
        const activeOrdersCount = orders.filter((o) => ['Pending', 'Washing', 'Ready'].includes(o.status)).length;
        const activeServicesCount = servicesCache.filter((s) => s.isActive).length;

        document.getElementById('kpi-revenue').textContent = formatVND(validRevenue);
        document.getElementById('kpi-orders').textContent = ordersData.totalCount ?? orders.length;
        document.getElementById('kpi-pending').textContent = `${activeOrdersCount} đơn đang xử lý`;
        document.getElementById('kpi-services').textContent = activeServicesCount;
        document.getElementById('kpi-customers').textContent = customers.length;
        renderAdminBarCharts(orders, servicesCache, customers);

        // 2. Render bảng Đơn hàng
        const ordersBody = document.getElementById('adm-orders-tbody');
        ordersBody.innerHTML = !orders.length
            ? `<tr><td colspan="6" class="py-8 text-center text-slate-400">Chưa có đơn hàng nào.</td></tr>`
            : orders.map((o) => `
                <tr class="hover:bg-pink-50/30 transition">
                    <td class="py-3.5 px-5 font-bold text-pink-600">${o.orderCode}</td>
                    <td class="py-3.5 px-5">
                        <div class="font-bold text-slate-800">${o.customerName}</div>
                        <div class="text-[11px] text-slate-400">${o.customerPhone}</div>
                    </td>
                    <td class="py-3.5 px-5 text-xs text-slate-600">
                        ${o.items.map((i) => `<span class="inline-block bg-sky-50 text-sky-700 px-2 py-0.5 rounded-lg mr-1 mb-1">${i.serviceName} (${i.quantity} ${i.unit})</span>`).join('')}
                    </td>
                    <td class="py-3.5 px-5 font-extrabold text-slate-800">
                        ${formatVND(o.totalAmount)}
                        <div class="text-[11px] font-semibold ${o.isPaid ? 'text-emerald-600' : 'text-amber-500'}">
                            ${o.isPaid ? '● Đã xác nhận thanh toán' : '○ Chưa xác nhận thanh toán'}
                        </div>
                    </td>
                    <td class="py-3.5 px-5">${statusBadge(o.status)}</td>
                    <td class="py-3.5 px-5 text-right">
                        <div class="flex flex-col items-end gap-1.5">
                            ${!o.isPaid && o.status !== 'Cancelled' ? `
                                <button type="button" data-adm-confirm-payment="${o.id}"
                                    class="px-2.5 py-1.5 rounded-xl text-xs font-bold border bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100">
                                    Xác nhận đã nhận tiền
                                </button>
                            ` : ''}
                            ${o.isPaid ? `
                                <button type="button" data-adm-invoice="${o.id}"
                                    class="px-2.5 py-1.5 rounded-xl text-xs font-bold border bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100">
                                    Xuất hóa đơn / Lưu PDF
                                </button>
                            ` : ''}
                            <button type="button" data-adm-weigh="${o.id}"
                                class="px-2.5 py-1.5 rounded-xl text-xs font-bold border ${o.weightImageUrl ? 'bg-sky-50 text-sky-700 border-sky-200' : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'}">
                                ${o.weightImageUrl ? '✓ Đã có ảnh cân · Xem ảnh' : 'Cân & Chụp ảnh'}
                            </button>
                            ${o.status !== 'Completed' && o.status !== 'Cancelled' ? `
                            <select data-adm-status="${o.id}" class="text-xs font-semibold px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:border-pink-400 outline-none">
                                <option value="">Cập nhật...</option>
                                <option value="Washing">Đang giặt sấy</option>
                                <option value="Ready">Sẵn sàng giao (2H)</option>
                                <option value="Completed">Hoàn thành</option>
                                <option value="Cancelled">Hủy đơn</option>
                            </select>
                            ` : '<span class="text-xs text-slate-400 italic">Đã đóng</span>'}
                        </div>
                    </td>
                </tr>
            `).join('');

        ordersBody.querySelectorAll('[data-adm-status]').forEach((sel) =>
            sel.addEventListener('change', async () => {
                if (!sel.value) return;
                try {
                    await apiFetch(`/Orders/${sel.dataset.admStatus}/status`, {
                        method: 'PATCH',
                        body: JSON.stringify({ status: sel.value })
                    });
                    showToast(`Đã chuyển trạng thái đơn sang <b>${sel.value}</b>`);
                    loadDashboardData();
                } catch (err) {
                    showToast(err.message, 'error');
                }
            })
        );

        ordersBody.querySelectorAll('[data-adm-confirm-payment]').forEach((btn) =>
            btn.addEventListener('click', async () => {
                const order = orders.find((item) => item.id === Number(btn.dataset.admConfirmPayment));
                if (!order || !window.confirm(`Bạn đã kiểm tra TPBank và xác nhận đã nhận đủ ${formatVND(order.totalAmount)} cho đơn ${order.orderCode}?`))
                    return;

                btn.disabled = true;
                try {
                    await apiFetch(`/Orders/${order.id}/payment`, { method: 'PATCH' });
                    showToast('Đã xác nhận thanh toán thành công.');
                    await loadDashboardData();
                } catch (err) {
                    btn.disabled = false;
                    showToast(err.message, 'error');
                }
            })
        );

        ordersBody.querySelectorAll('[data-adm-invoice]').forEach((btn) =>
            btn.addEventListener('click', () => {
                const order = orders.find((item) => item.id === Number(btn.dataset.admInvoice));
                if (order) printOrderInvoice(order);
            })
        );

        ordersBody.querySelectorAll('[data-adm-weigh]').forEach((btn) =>
            btn.addEventListener('click', () => {
                const order = orders.find((x) => x.id === Number(btn.dataset.admWeigh));
                if (order) openWeighingModal(order);
            })
        );

        // 3. Render bảng Dịch vụ
        const srvBody = document.getElementById('adm-services-tbody');
        srvBody.innerHTML = !servicesCache.length
            ? `<tr><td colspan="5" class="py-8 text-center text-slate-400">Chưa có dịch vụ nào. Hãy bấm "Thêm dịch vụ".</td></tr>`
            : servicesCache.map((s) => `
                <tr class="hover:bg-sky-50/30 transition">
                    <td class="py-3.5 px-5">
                        <div class="flex items-center gap-3">
                            <img data-service-image src="${escapeHtml(s.imageUrl || DEFAULT_SRV_IMG)}" alt="${escapeHtml(s.serviceName)}"
                                class="w-12 h-12 rounded-2xl object-cover border border-pink-100 shrink-0 bg-slate-100" />
                            <div>
                                <div class="font-bold text-slate-800">${escapeHtml(s.serviceName)}</div>
                                <div class="text-[11px] text-slate-400 line-clamp-1">${escapeHtml(s.description || '')}</div>
                            </div>
                        </div>
                    </td>
                    <td class="py-3.5 px-5 text-xs font-semibold text-sky-700">${escapeHtml(s.unit)}</td>
                    <td class="py-3.5 px-5 font-extrabold text-gradient">${formatVND(s.price)}</td>
                    <td class="py-3.5 px-5">
                        <span class="px-2.5 py-1 rounded-full text-[11px] font-bold ${s.isActive ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-400'}">
                            ${s.isActive ? 'Đang mở' : 'Tạm ngưng'}
                        </span>
                    </td>
                    <td class="py-3.5 px-5 text-right space-x-1">
                        <button type="button" data-adm-edit-srv="${s.id}" class="p-2 rounded-xl text-sky-600 hover:bg-sky-50"><i data-lucide="edit-2" class="w-4 h-4"></i></button>
                        <button type="button" data-adm-del-srv="${s.id}" class="p-2 rounded-xl text-rose-500 hover:bg-rose-50"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
                    </td>
                </tr>
            `).join('');

        srvBody.querySelectorAll('[data-service-image]').forEach((img) =>
            img.addEventListener('error', () => {
                img.src = DEFAULT_SRV_IMG;
            }, { once: true })
        );

        srvBody.querySelectorAll('[data-adm-edit-srv]').forEach((btn) =>
            btn.addEventListener('click', () => {
                const srv = servicesCache.find((x) => x.id === Number(btn.dataset.admEditSrv));
                if (srv) openServiceAdminModal(srv);
            })
        );
        srvBody.querySelectorAll('[data-adm-del-srv]').forEach((btn) =>
            btn.addEventListener('click', async () => {
                if (!confirm('Xóa dịch vụ này?')) return;
                try {
                    await apiFetch(`/LaundryServices/${btn.dataset.admDelSrv}`, { method: 'DELETE' });
                    showToast('Đã xóa dịch vụ.');
                    loadDashboardData();
                } catch (err) {
                    showToast(err.message, 'error');
                }
            })
        );

        renderAdminCustomers(customers);

        if (window.lucide) window.lucide.createIcons();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function openServiceAdminModal(service = null) {
    const isEdit = Boolean(service);
    const previewInit = service?.imageUrl || DEFAULT_SRV_IMG;
    openAdminModal(`
        <div class="flex items-center justify-between mb-5">
            <h3 class="text-lg font-extrabold text-gradient">${isEdit ? 'Chỉnh sửa Dịch vụ' : 'Thêm Dịch vụ Mới'}</h3>
            <button type="button" id="btn-close-adm-modal" class="p-1.5 rounded-xl hover:bg-slate-100"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>
        <form id="adm-service-form" class="space-y-4">
            <div>
                <label class="block text-xs font-bold text-slate-500 mb-1">Tên dịch vụ *</label>
                <input type="text" id="as-name" required placeholder="Vd: Giặt sấy lấy liền 2H" value="${escapeHtml(service?.serviceName || '')}"
                    class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-pink-400 outline-none text-sm" />
            </div>
            <div class="grid grid-cols-2 gap-3">
                <div>
                    <label class="block text-xs font-bold text-slate-500 mb-1">Đơn giá (VNĐ) *</label>
                    <input type="number" id="as-price" required min="1000" step="500" value="${service?.price || 18000}"
                        class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-sky-400 outline-none text-sm" />
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-500 mb-1">Đơn vị tính *</label>
                    <input type="text" id="as-unit" required placeholder="Kg / Bộ / Đôi" value="${escapeHtml(service?.unit || 'Kg')}"
                        class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-sky-400 outline-none text-sm" />
                </div>
            </div>
            <div class="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-2.5">
                <label class="block text-xs font-bold text-slate-600">Hình ảnh minh họa dịch vụ</label>
                <div class="flex items-center gap-3">
                    <img id="as-img-preview" src="${escapeHtml(previewInit)}" alt="Ảnh xem trước"
                        class="w-16 h-16 rounded-2xl object-cover border border-pink-200 bg-white shrink-0" />
                    <div class="flex-1 space-y-2">
                        <label class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-sky-200 text-sky-700 hover:bg-sky-50 font-bold text-xs cursor-pointer transition">
                            <i data-lucide="upload" class="w-3.5 h-3.5"></i>
                            <span>Chọn ảnh từ máy tính</span>
                            <input type="file" id="as-img-file" accept="image/*" class="hidden" />
                        </label>
                        <input type="text" id="as-img-url" placeholder="Hoặc dán đường dẫn ảnh (https://...)"
                            value="${escapeHtml(service?.imageUrl || '')}"
                            class="w-full px-3 py-1.5 rounded-xl bg-white border border-slate-200 focus:border-pink-400 outline-none text-xs" />
                    </div>
                </div>
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-500 mb-1">Mô tả chi tiết</label>
                <textarea id="as-desc" rows="2" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-sky-400 outline-none text-sm">${escapeHtml(service?.description || '')}</textarea>
            </div>
            <label class="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input type="checkbox" id="as-active" ${service?.isActive !== false ? 'checked' : ''} class="rounded text-pink-500" />
                <span>Đang mở phục vụ</span>
            </label>
            <div class="flex justify-end gap-2 pt-3">
                <button type="button" id="btn-cancel-adm-modal" class="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-100">Hủy</button>
                <button type="submit" class="px-5 py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold shadow-md">Lưu dịch vụ</button>
            </div>
        </form>
    `);

    const imgPreview = document.getElementById('as-img-preview');
    const imgUrlInput = document.getElementById('as-img-url');
    const imgFileInput = document.getElementById('as-img-file');
    let previewObjectUrl = null;
    let uploadTask = Promise.resolve();

    imgPreview?.addEventListener('error', () => {
        imgPreview.src = DEFAULT_SRV_IMG;
    }, { once: true });

    imgUrlInput?.addEventListener('input', () => {
        const value = imgUrlInput.value.trim();
        if (!value) {
            imgPreview.src = DEFAULT_SRV_IMG;
            return;
        }
        try {
            const parsedUrl = new URL(value, window.location.origin);
            if (parsedUrl.protocol === 'https:' || parsedUrl.protocol === 'http:') {
                imgPreview.src = parsedUrl.href;
            }
        } catch {
            // Leave the last valid preview visible while the URL is being entered.
        }
    });

    imgFileInput?.addEventListener('change', () => {
        const file = imgFileInput.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            showToast('Vui lòng chọn file hình ảnh.', 'error');
            imgFileInput.value = '';
            return;
        }
        if (file.size > MAX_IMAGE_SIZE) {
            showToast('Ảnh vượt quá giới hạn 5MB.', 'error');
            imgFileInput.value = '';
            return;
        }

        if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
        previewObjectUrl = URL.createObjectURL(file);
        imgPreview.src = previewObjectUrl;
        imgUrlInput.disabled = true;
        imgFileInput.disabled = true;

        uploadTask = (async () => {
            try {
                const formData = new FormData();
                formData.append('file', file);
                const token = localStorage.getItem('laundry_token');
                const response = await fetch('/api/Files/upload', {
                    method: 'POST',
                    headers: token ? { Authorization: `Bearer ${token}` } : {},
                    body: formData
                });
                const data = await response.json().catch(() => null);
                if (!response.ok) {
                    throw new Error(data?.message || data?.title || `Không tải được ảnh (HTTP ${response.status}).`);
                }
                if (!data?.id) {
                    throw new Error('Máy chủ không trả về mã ảnh đã tải lên.');
                }

                const uploadedUrl = `/api/Files/${data.id}`;
                imgUrlInput.value = uploadedUrl;
                imgPreview.src = uploadedUrl;
                URL.revokeObjectURL(previewObjectUrl);
                previewObjectUrl = null;
                showToast('Đã tải ảnh dịch vụ lên máy chủ.');
            } catch (err) {
                showToast(err.message, 'error');
            } finally {
                imgUrlInput.disabled = false;
                imgFileInput.disabled = false;
            }
        })();
    });

    const cleanupPreview = () => {
        if (previewObjectUrl) {
            URL.revokeObjectURL(previewObjectUrl);
            previewObjectUrl = null;
        }
    };

    document.getElementById('btn-close-adm-modal')?.addEventListener('click', closeAdminModal);
    document.getElementById('btn-cancel-adm-modal')?.addEventListener('click', closeAdminModal);
    document.getElementById('btn-close-adm-modal')?.addEventListener('click', cleanupPreview);
    document.getElementById('btn-cancel-adm-modal')?.addEventListener('click', cleanupPreview);

    document.getElementById('adm-service-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        await uploadTask;
        const imageUrl = imgUrlInput.value.trim();
        if (imageUrl) {
            try {
                const parsedUrl = new URL(imageUrl, window.location.origin);
                if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
                    throw new Error('Đường dẫn ảnh phải dùng HTTP hoặc HTTPS.');
                }
            } catch {
                showToast('Đường dẫn ảnh không hợp lệ. Hãy dùng URL HTTP/HTTPS.', 'error');
                imgUrlInput.focus();
                return;
            }
        }

        const payload = {
            serviceName: document.getElementById('as-name').value.trim(),
            price: Number(document.getElementById('as-price').value),
            unit: document.getElementById('as-unit').value.trim(),
            imageUrl,
            description: document.getElementById('as-desc').value.trim(),
            isActive: document.getElementById('as-active').checked
        };
        try {
            await apiFetch(isEdit ? `/LaundryServices/${service.id}` : '/LaundryServices', {
                method: isEdit ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            });
            showToast(isEdit ? 'Đã cập nhật dịch vụ!' : 'Đã thêm dịch vụ mới!');
            closeAdminModal();
            cleanupPreview();
            loadDashboardData();
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
}

// Kiểm tra quyền Admin khi mở trang
if (!isAdmin()) {
    document.getElementById('admin-shell')?.classList.add('hidden');
    document.getElementById('admin-denied')?.classList.remove('hidden');
    document.getElementById('btn-denied-logout')?.addEventListener('click', () => {
        clearAuth();
        location.href = '/index.html';
    });
    if (window.lucide) window.lucide.createIcons();
} else {
    const user = getUser();
    document.getElementById('admin-username-lbl').textContent = user?.username || 'Admin';
    loadDashboardData();

    // Điều hướng tab cuộn mượt trên Dashboard
    document.querySelectorAll('.admin-nav-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.admin-nav-btn').forEach((b) => {
                b.className = 'admin-nav-btn w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-slate-600 hover:bg-pink-50 transition';
            });
            btn.className = 'admin-nav-btn w-full flex items-center gap-3 px-4 py-3 rounded-2xl gradient-primary text-white shadow-md shadow-pink-500/20 transition';

            const tab = btn.dataset.adminTab;
            if (tab === 'overview') window.scrollTo({ top: 0, behavior: 'smooth' });
            else document.getElementById(`panel-${tab}`)?.scrollIntoView({ behavior: 'smooth' });
        });
    });

    document.getElementById('btn-admin-logout')?.addEventListener('click', () => {
        clearAuth();
        location.href = '/index.html';
    });
    document.getElementById('btn-quick-add-service')?.addEventListener('click', () => openServiceAdminModal());
    document.getElementById('btn-panel-add-service')?.addEventListener('click', () => openServiceAdminModal());
    document.getElementById('adm-order-search')?.addEventListener('input', loadDashboardData);
    document.getElementById('adm-order-status')?.addEventListener('change', loadDashboardData);
    document.getElementById('modal-backdrop')?.addEventListener('click', (e) => {
        if (e.target.id === 'modal-backdrop') closeAdminModal();
    });

    function initAdminFloatingChat() {
        let activeCustomer = null;

        const widget = document.createElement('div');
        widget.id = 'admin-chat-widget';
        widget.className = 'fixed bottom-5 right-5 z-40 flex flex-col items-end';
        widget.innerHTML = `
            <div id="adm-float-box" class="hidden mb-3 w-80 sm:w-96 bg-white rounded-3xl shadow-2xl border border-pink-100 overflow-hidden flex flex-col" style="height: min(450px, calc(100vh - 6rem)); max-height: calc(100vh - 6rem); max-width: calc(100vw - 2rem);">
                <div class="px-4 py-3 gradient-primary text-white flex items-center justify-between shrink-0">
                    <div class="flex items-center gap-2 min-w-0">
                        <button type="button" id="adm-chat-back" class="hidden p-1 rounded-lg hover:bg-white/20 transition" title="Quay lại danh sách khách">
                            <i data-lucide="arrow-left" class="w-4 h-4"></i>
                        </button>
                        <div class="truncate">
                            <p id="adm-float-title" class="text-xs font-extrabold truncate">Tin nhắn Khách hàng</p>
                        </div>
                    </div>
                    <button type="button" id="adm-float-close" class="p-1.5 rounded-xl hover:bg-white/20 transition">
                        <i data-lucide="x" class="w-4 h-4"></i>
                    </button>
                </div>

                <div id="adm-float-list" class="flex-1 overflow-y-auto divide-y divide-slate-100 bg-white">
                    <p class="p-6 text-xs text-slate-400 text-center">Đang tải hội thoại...</p>
                </div>

                <div id="adm-float-thread" class="hidden flex-1 flex flex-col min-h-0 bg-slate-50/70">
                    <div id="adm-float-msgs" class="flex-1 p-3.5 overflow-y-auto space-y-2.5 text-xs"></div>
                    <form id="adm-float-form" class="p-2.5 bg-white border-t border-slate-100 flex items-center gap-1.5 shrink-0">
                        <input type="text" id="adm-float-input" placeholder="Nhập tin nhắn trả lời..." autocomplete="off"
                            class="flex-1 px-3 py-2 rounded-xl bg-slate-100 focus:bg-white border border-transparent focus:border-pink-400 outline-none text-xs" />
                        <button type="submit" class="p-2 rounded-xl gradient-primary text-white shadow-sm hover:opacity-95 transition">
                            <i data-lucide="send" class="w-4 h-4"></i>
                        </button>
                    </form>
                </div>
            </div>

            <button type="button" id="adm-float-toggle"
                class="relative p-3 rounded-full gradient-primary text-white shadow-xl shadow-pink-500/30 flex items-center justify-center hover:scale-105 transition">
                <i data-lucide="message-circle" class="w-5 h-5"></i>
                <span id="adm-float-badge" class="hidden -top-1.5 -right-1.5 absolute min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 border-2 border-white text-[10px] font-extrabold flex items-center justify-center">0</span>
            </button>
        `;
        document.body.appendChild(widget);
        if (window.lucide) window.lucide.createIcons();

        const floatBox = document.getElementById('adm-float-box');
        const listView = document.getElementById('adm-float-list');
        const threadView = document.getElementById('adm-float-thread');
        const msgsBox = document.getElementById('adm-float-msgs');
        const backBtn = document.getElementById('adm-chat-back');
        const titleEl = document.getElementById('adm-float-title');
        const badgeEl = document.getElementById('adm-float-badge');

        const showCustomerList = () => {
            activeCustomer = null;
            threadView.classList.add('hidden');
            listView.classList.remove('hidden');
            backBtn.classList.add('hidden');
            titleEl.textContent = 'Tin nhắn Khách hàng';
        };

        const loadThreadMessages = async (scrollToBottom = false) => {
            if (!activeCustomer) return;
            try {
                const msgs = await apiFetch(`/Chat/messages/${encodeURIComponent(activeCustomer)}`);
                const isAtBottom = msgsBox.scrollHeight - msgsBox.scrollTop <= msgsBox.clientHeight + 40;
                msgsBox.innerHTML = msgs.map((m) => {
                    const isMe = m.senderRole === 'Admin';
                    const timeStr = new Date(m.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
                    return `
                        <div class="flex flex-col ${isMe ? 'items-end' : 'items-start'}">
                            <div class="max-w-[80%] px-3 py-2 rounded-2xl ${isMe ? 'gradient-primary text-white rounded-br-sm' : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm shadow-sm'}">
                                ${escapeHtml(m.content)}
                            </div>
                            <span class="text-[10px] text-slate-400 mt-0.5 px-1">${isMe ? 'Admin' : escapeHtml(activeCustomer)} • ${timeStr}</span>
                        </div>
                    `;
                }).join('');

                if (scrollToBottom || isAtBottom) msgsBox.scrollTop = msgsBox.scrollHeight;
            } catch {
                // Bỏ qua lỗi mạng tạm thời
            }
        };

        const openCustomerThread = async (username) => {
            activeCustomer = username;
            listView.classList.add('hidden');
            threadView.classList.remove('hidden');
            backBtn.classList.remove('hidden');
            titleEl.textContent = username;
            await loadThreadMessages(true);
            document.getElementById('adm-float-input')?.focus();
        };

        const refreshConversations = async () => {
            try {
                const convs = await apiFetch('/Chat/conversations');
                const unreadTotal = convs.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
                badgeEl.textContent = unreadTotal;
                badgeEl.classList.toggle('hidden', unreadTotal === 0);

                if (!convs.length) {
                    listView.innerHTML = `<p class="p-8 text-xs text-slate-400 text-center">Chưa có tin nhắn nào từ khách hàng.</p>`;
                    return;
                }

                listView.innerHTML = convs.map((c) => `
                    <button type="button" data-open-chat="${escapeHtml(c.customerUsername)}"
                        class="w-full text-left px-4 py-3 hover:bg-pink-50/60 transition flex items-center justify-between gap-2.5">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <div class="w-9 h-9 rounded-full bg-pink-100 text-pink-600 font-extrabold text-xs flex items-center justify-center shrink-0 uppercase">
                                ${escapeHtml(c.customerUsername.slice(0, 2))}
                            </div>
                            <div class="min-w-0">
                                <p class="text-xs font-extrabold text-slate-800 truncate">${escapeHtml(c.customerUsername)}</p>
                                <p class="text-[11px] text-slate-500 truncate">${c.lastSender === 'Admin' ? 'Bạn: ' : ''}${escapeHtml(c.lastMessage)}</p>
                            </div>
                        </div>
                        ${c.unreadCount > 0 ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500 text-white shrink-0">${c.unreadCount}</span>` : ''}
                    </button>
                `).join('');

                listView.querySelectorAll('[data-open-chat]').forEach((btn) => {
                    btn.addEventListener('click', () => openCustomerThread(btn.dataset.openChat));
                });
            } catch {
                // Bỏ qua lỗi mạng tạm thời
            }
        };

        document.getElementById('adm-float-toggle')?.addEventListener('click', () => {
            const isHidden = floatBox.classList.toggle('hidden');
            if (!isHidden) {
                refreshConversations();
                if (activeCustomer) loadThreadMessages(true);
            }
        });

        document.getElementById('adm-float-close')?.addEventListener('click', () => floatBox.classList.add('hidden'));
        backBtn?.addEventListener('click', () => {
            showCustomerList();
            refreshConversations();
        });

        document.getElementById('adm-float-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!activeCustomer) return;
            const input = document.getElementById('adm-float-input');
            const content = input.value.trim();
            if (!content) return;

            input.value = '';
            try {
                await apiFetch('/Chat/send', {
                    method: 'POST',
                    body: JSON.stringify({ customerUsername: activeCustomer, content })
                });
                await loadThreadMessages(true);
                refreshConversations();
            } catch (err) {
                showToast(err.message, 'error');
            }
        });

        refreshConversations();
        setInterval(() => {
            refreshConversations();
            if (!floatBox.classList.contains('hidden') && activeCustomer) loadThreadMessages(false);
        }, 3000);
    }

    initAdminFloatingChat();
}

function openWeighingModal(order) {
    const items = order.items || [];
    const safeImageUrl = escapeHtml(order.weightImageUrl || '');
    const shippingFee = Number(order.shippingFee) || 0;
    const itemsHtml = items.map((item, idx) => {
        const unitPrice = Number(item.unitPrice) || (Number(item.subTotal) / Number(item.quantity));
        return `
            <div class="flex items-center justify-between gap-2 py-2.5 border-b border-slate-100 text-xs">
                <div class="flex-1">
                    <p class="font-bold text-slate-800">${escapeHtml(item.serviceName)}</p>
                    <p class="text-[11px] text-slate-400">Đơn giá: ${formatVND(unitPrice)} / ${escapeHtml(item.unit)}</p>
                </div>
                <div class="flex items-center gap-1.5">
                    <input type="number" step="0.1" min="0.1" max="1000" value="${item.quantity}"
                        data-weigh-qty="${idx}" data-item-id="${item.id}" data-unit-price="${unitPrice}"
                        class="w-20 px-2.5 py-1.5 rounded-xl border border-pink-200 focus:border-pink-500 text-center font-extrabold text-slate-800 outline-none" />
                    <span class="text-slate-600 font-bold w-8">${escapeHtml(item.unit)}</span>
                </div>
                <div class="w-24 text-right font-extrabold text-slate-800" id="weigh-row-sub-${idx}">
                    ${formatVND(item.subTotal)}
                </div>
            </div>
        `;
    }).join('');

    openAdminModal(`
        <div class="flex items-center justify-between mb-4">
            <div>
                <span class="text-[11px] font-bold text-pink-600 uppercase">Xác nhận nhận đồ</span>
                <h3 class="text-lg font-extrabold text-slate-800">Cân ký & Chụp ảnh — ${escapeHtml(order.orderCode)}</h3>
            </div>
            <button type="button" id="btn-close-weigh" class="p-1.5 rounded-xl hover:bg-slate-100" aria-label="Đóng">
                <i data-lucide="x" class="w-5 h-5"></i>
            </button>
        </div>

        <form id="adm-weigh-form" class="space-y-4">
            <div class="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/80">
                <p class="text-[11px] font-bold uppercase text-slate-500 mb-1">1. Nhập số kg / số lượng thực tế</p>
                ${itemsHtml || '<p class="py-3 text-xs text-slate-500">Đơn hàng chưa có dịch vụ chi tiết.</p>'}
                <div class="flex items-center justify-between pt-3 text-xs">
                    <span class="font-bold text-slate-600">Tổng tiền cập nhật theo số cân:</span>
                    <span id="weigh-total-lbl" class="text-lg font-extrabold text-gradient">${formatVND(order.totalAmount)}</span>
                </div>
            </div>

            <div class="p-3 rounded-2xl bg-white border border-pink-200 flex items-center gap-4">
                <img id="weigh-qr-img" src="${SHOP_QR_IMAGE_URL}"
                    alt="Mã VietQR tài khoản TPBank của NGUYEN TA THAO KIEN"
                    class="w-40 h-40 rounded-xl border border-slate-100 object-cover object-center shrink-0" />
                <div class="text-xs space-y-1">
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-pink-100 text-pink-700">VietQR TPBank</span>
                    <p class="font-extrabold text-slate-800">Đưa mã này cho khách quét</p>
                    <p class="text-[11px] text-slate-500">STK 41379268888 • NGUYEN TA THAO KIEN</p>
                    <p class="text-[11px] text-slate-500">Mã QR cố định tài khoản. Khách nhập số tiền bên trên và nội dung mã đơn khi chuyển khoản.</p>
                </div>
            </div>

            <div class="p-4 rounded-2xl bg-sky-50/60 border border-sky-200/80 space-y-3">
                <div class="flex items-center justify-between">
                    <label class="text-xs font-extrabold text-sky-800">2. Ảnh chụp mặt cân / túi đồ *</label>
                    <label class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl gradient-primary text-white font-bold text-xs cursor-pointer shadow-sm hover:opacity-95 transition">
                        <i data-lucide="camera" class="w-4 h-4"></i>
                        <span>Chụp ảnh / Chọn file</span>
                        <input type="file" id="weigh-file-input" accept="image/*" capture="environment" class="hidden" />
                    </label>
                </div>

                <div id="weigh-preview-wrap" class="${safeImageUrl ? '' : 'hidden'} space-y-2">
                    <img id="weigh-img-preview" src="${safeImageUrl}" alt="Ảnh cân đồ"
                        class="w-full max-h-56 object-contain rounded-2xl border border-sky-200 bg-white p-1" />
                    <p id="weigh-upload-status" class="text-[11px] font-semibold text-emerald-600 text-center">
                        ${safeImageUrl ? 'Ảnh cân đã lưu cho đơn hàng.' : ''}
                    </p>
                </div>
                <input type="hidden" id="weigh-img-url" value="${safeImageUrl}" />
            </div>

            <label class="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" id="weigh-set-washing" checked class="rounded text-pink-500" />
                <span>Đồng thời chuyển trạng thái sang <b>Đang giặt sấy</b></span>
            </label>

            <div class="flex justify-end gap-2 pt-2">
                <button type="button" id="btn-cancel-weigh" class="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100">Đóng</button>
                <button type="submit" id="btn-save-weigh" class="px-5 py-2.5 rounded-xl gradient-primary text-white text-xs font-bold shadow-md flex items-center gap-1.5">
                    <i data-lucide="check-circle-2" class="w-4 h-4"></i> Lưu cân ký & Gửi cho khách
                </button>
            </div>
        </form>
    `);

    const fileInput = document.getElementById('weigh-file-input');
    const previewWrap = document.getElementById('weigh-preview-wrap');
    const imgPreview = document.getElementById('weigh-img-preview');
    const urlInput = document.getElementById('weigh-img-url');
    const statusLabel = document.getElementById('weigh-upload-status');
    const saveButton = document.getElementById('btn-save-weigh');
    let previewObjectUrl = null;

    const updateWeighingTotal = () => {
        let serviceTotal = 0;
        document.querySelectorAll('[data-weigh-qty]').forEach((input) => {
            const quantity = Number(input.value);
            const unitPrice = Number(input.dataset.unitPrice);
            const subtotal = Math.round(quantity * unitPrice);
            serviceTotal += subtotal;
            const rowSubtotal = document.getElementById(`weigh-row-sub-${input.dataset.weighQty}`);
            if (rowSubtotal) rowSubtotal.textContent = formatVND(subtotal);
        });
        const totalLabel = document.getElementById('weigh-total-lbl');
        const currentTotal = serviceTotal + shippingFee;
        if (totalLabel) totalLabel.textContent = formatVND(currentTotal);
    };

    document.querySelectorAll('[data-weigh-qty]').forEach((input) =>
        input.addEventListener('input', updateWeighingTotal)
    );

    fileInput?.addEventListener('change', async () => {
        const file = fileInput.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            showToast('Vui lòng chọn file hình ảnh.', 'error');
            fileInput.value = '';
            return;
        }
        if (file.size > MAX_IMAGE_SIZE) {
            showToast('Ảnh vượt quá giới hạn 5MB.', 'error');
            fileInput.value = '';
            return;
        }

        if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
        previewObjectUrl = URL.createObjectURL(file);
        previewWrap.classList.remove('hidden');
        imgPreview.src = previewObjectUrl;
        urlInput.value = '';
        statusLabel.className = 'text-[11px] font-semibold text-sky-600 text-center';
        statusLabel.textContent = 'Đang tải ảnh lên máy chủ...';
        saveButton.disabled = true;

        try {
            const formData = new FormData();
            formData.append('file', file);
            const token = localStorage.getItem('laundry_token');
            const response = await fetch('/api/Files/upload', {
                method: 'POST',
                headers: token ? { Authorization: `Bearer ${token}` } : {},
                body: formData
            });
            const data = await response.json().catch(() => null);
            if (!response.ok) {
                throw new Error(data?.message || data?.title || `Không thể tải ảnh lên (HTTP ${response.status}).`);
            }
            if (!Number.isInteger(data?.id) || data.id <= 0) {
                throw new Error('Máy chủ không trả về mã ảnh đã tải lên.');
            }

            const uploadedUrl = `/api/Files/${data.id}`;
            urlInput.value = uploadedUrl;
            imgPreview.src = uploadedUrl;
            URL.revokeObjectURL(previewObjectUrl);
            previewObjectUrl = null;
            statusLabel.className = 'text-[11px] font-bold text-emerald-600 text-center';
            statusLabel.textContent = 'Tải ảnh thành công. Bấm lưu để gắn ảnh vào đơn hàng.';
        } catch (err) {
            statusLabel.className = 'text-[11px] font-bold text-rose-600 text-center';
            statusLabel.textContent = err.message;
            showToast(err.message, 'error');
        } finally {
            saveButton.disabled = false;
        }
    });

    const cleanupPreview = () => {
        if (previewObjectUrl) {
            URL.revokeObjectURL(previewObjectUrl);
            previewObjectUrl = null;
        }
    };
    document.getElementById('btn-close-weigh')?.addEventListener('click', () => {
        cleanupPreview();
        closeAdminModal();
    });
    document.getElementById('btn-cancel-weigh')?.addEventListener('click', () => {
        cleanupPreview();
        closeAdminModal();
    });

    document.getElementById('adm-weigh-form')?.addEventListener('submit', async (event) => {
        event.preventDefault();
        const weightImageUrl = urlInput.value.trim();
        if (!weightImageUrl) {
            showToast('Vui lòng chụp hoặc tải ảnh cân lên trước khi lưu.', 'error');
            return;
        }

        const weighInputs = Array.from(document.querySelectorAll('[data-weigh-qty]'));
        const items = weighInputs.map((input) => ({
            orderItemId: Number(input.dataset.itemId),
            quantity: Number(input.value)
        }));
        if (items.some((item) => !Number.isInteger(item.orderItemId) || item.orderItemId <= 0 || !Number.isFinite(item.quantity) || item.quantity <= 0 || item.quantity > 1000)) {
            showToast('Vui lòng nhập số cân hợp lệ cho từng dịch vụ (0.1–1000).', 'error');
            return;
        }

        saveButton.disabled = true;
        try {
            await apiFetch(`/Orders/${order.id}/weighing`, {
                method: 'PATCH',
                body: JSON.stringify({
                    weightImageUrl,
                    shippingFee,
                    setWashingStatus: document.getElementById('weigh-set-washing').checked,
                    items
                })
            });
            showToast(`Đã cập nhật số cân & ảnh cho đơn ${escapeHtml(order.orderCode)}.`);
            cleanupPreview();
            closeAdminModal();
            loadDashboardData();
        } catch (err) {
            showToast(err.message, 'error');
        } finally {
            saveButton.disabled = false;
        }
    });
}

function renderAdminCustomers(customers) {
    const tbody = document.getElementById('adm-customers-body');
    if (!tbody) return;

    if (!customers.length) {
        tbody.innerHTML = `<tr><td colspan="5" class="py-8 text-center text-slate-400">Chưa có tài khoản khách hàng nào.</td></tr>`;
        return;
    }

    tbody.innerHTML = customers.map((customer) => {
        const fullName = customer.fullName || customer.username || 'U';
        const escapedName = escapeHtml(fullName);
        const phoneNumber = customer.phoneNumber || '';
        const address = customer.address || '';
        const avatar = customer.avatarUrl
            ? `<img src="${escapeHtml(customer.avatarUrl)}" alt="${escapedName}" class="w-9 h-9 rounded-full object-cover border border-pink-200 shrink-0" />`
            : `<div class="w-9 h-9 rounded-full gradient-primary text-white font-extrabold text-xs flex items-center justify-center shrink-0">${escapeHtml(fullName.charAt(0).toUpperCase())}</div>`;

        return `
            <tr class="hover:bg-pink-50/30 transition">
                <td class="py-3.5 px-5">
                    <div class="flex items-center gap-3">
                        ${avatar}
                        <div>
                            <p class="font-extrabold text-slate-800">${escapedName}</p>
                            <p class="text-[11px] text-slate-400">@${escapeHtml(customer.username)}</p>
                        </div>
                    </div>
                </td>
                <td class="py-3.5 px-4 font-bold ${phoneNumber ? 'text-slate-700' : 'text-amber-500 italic'}">
                    ${phoneNumber ? escapeHtml(phoneNumber) : 'Chưa cập nhật SĐT'}
                </td>
                <td class="py-3.5 px-4 max-w-xs truncate ${address ? 'text-slate-600' : 'text-slate-400 italic'}" title="${escapeHtml(address)}">
                    ${address ? escapeHtml(address) : 'Chưa cập nhật địa chỉ'}
                </td>
                <td class="py-3.5 px-4 text-center">
                    <span class="font-extrabold text-sky-600">${Number(customer.totalOrders) || 0} đơn</span>
                    <span class="block text-[11px] text-slate-400">${formatVND(customer.totalSpent || 0)}</span>
                </td>
                <td class="py-3.5 px-5 text-right">
                    <button type="button" data-edit-cust="${customer.userId}"
                        class="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 font-bold text-xs transition">
                        Sửa hồ sơ
                    </button>
                </td>
            </tr>
        `;
    }).join('');

    tbody.querySelectorAll('[data-edit-cust]').forEach((button) => {
        button.addEventListener('click', () => {
            const customer = customers.find((item) => item.userId === Number(button.dataset.editCust));
            if (customer) openEditCustomerModal(customer);
        });
    });
}

function openEditCustomerModal(customer) {
    openAdminModal(`
        <div class="flex items-center justify-between mb-4">
            <div>
                <span class="text-[11px] font-bold text-sky-600 uppercase">Quản Lý Hồ Sơ Khách Hàng</span>
                <h3 class="text-lg font-extrabold text-slate-800">Chỉnh sửa: @${escapeHtml(customer.username)}</h3>
            </div>
            <button type="button" id="btn-close-edit-cust" class="p-1.5 rounded-xl hover:bg-slate-100"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>

        <form id="adm-edit-cust-form" class="space-y-4 text-xs">
            <div>
                <label class="block font-bold text-slate-600 mb-1">Họ và tên khách hàng *</label>
                <input type="text" id="edit-cust-name" required maxlength="100" value="${escapeHtml(customer.fullName || '')}"
                    class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-pink-400 outline-none font-semibold" />
            </div>

            <div>
                <label class="block font-bold text-slate-600 mb-1">Số điện thoại liên hệ *</label>
                <input type="tel" id="edit-cust-phone" required maxlength="15" pattern="(0|[+]84)[0-9]{9}"
                    title="Nhập số điện thoại gồm 10 chữ số bắt đầu bằng 0 hoặc +84"
                    value="${escapeHtml(customer.phoneNumber || '')}" placeholder="Vd: 0905123456"
                    class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-pink-400 outline-none font-semibold" />
            </div>

            <div>
                <label class="block font-bold text-slate-600 mb-1">Địa chỉ nhận & giao đồ</label>
                <input type="text" id="edit-cust-address" maxlength="255" value="${escapeHtml(customer.address || '')}"
                    placeholder="Số nhà, đường, phường/quận..."
                    class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-sky-400 outline-none" />
            </div>

            <div class="flex justify-end gap-2 pt-2">
                <button type="button" id="btn-cancel-edit-cust" class="px-4 py-2 rounded-xl font-semibold text-slate-500 hover:bg-slate-100">Hủy</button>
                <button type="submit" class="px-5 py-2 rounded-xl gradient-primary text-white font-bold shadow-sm">Lưu thông tin</button>
            </div>
        </form>
    `);

    document.getElementById('btn-close-edit-cust')?.addEventListener('click', closeAdminModal);
    document.getElementById('btn-cancel-edit-cust')?.addEventListener('click', closeAdminModal);
    document.getElementById('adm-edit-cust-form')?.addEventListener('submit', async (event) => {
        event.preventDefault();
        const submitButton = event.currentTarget.querySelector('[type="submit"]');
        submitButton.disabled = true;

        try {
            await apiFetch(`/Customers/admin-update/${customer.userId}`, {
                method: 'PUT',
                body: JSON.stringify({
                    fullName: document.getElementById('edit-cust-name').value.trim(),
                    phoneNumber: document.getElementById('edit-cust-phone').value.trim(),
                    address: document.getElementById('edit-cust-address').value.trim()
                })
            });
            showToast(`Đã cập nhật hồ sơ khách hàng @${escapeHtml(customer.username)}!`);
            closeAdminModal();
            await loadDashboardData();
        } catch (err) {
            showToast(err.message, 'error');
        } finally {
            submitButton.disabled = false;
        }
    });
}