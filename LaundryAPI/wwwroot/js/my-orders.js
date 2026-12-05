import { apiFetch, formatVND, getUser, isLoggedIn, SHOP_QR_IMAGE_URL, showToast } from './api.js?v=20261129-payment-invoice';
import { initLayout, openAuthModal } from './layout.js?v=20261207-profile-menu-v1';

let currentLookupKeyword = '';
let isFetchingOrders = false;
const paidStatusByOrder = new Map();

function escapeHtml(value) {
    return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

function getSafeWeightImageUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return '';
    try {
        const url = new URL(value, window.location.origin);
        return url.origin === window.location.origin && /^\/api\/Files\/\d+$/.test(url.pathname)
            ? url.pathname
            : '';
    } catch {
        return '';
    }
}

function getStorageKeys() {
    const username = getUser()?.username || 'guest';
    return {
        phoneKey: `2h_my_phone_${username}`,
        codesKey: `2h_my_codes_${username}`
    };
}

export function saveUserOrderRef(phoneNumber, orderCode) {
    const { phoneKey, codesKey } = getStorageKeys();
    if (phoneNumber) {
        localStorage.setItem(phoneKey, phoneNumber.trim());
    }
    if (orderCode) {
        const existing = JSON.parse(localStorage.getItem(codesKey) || '[]');
        if (!existing.includes(orderCode)) {
            existing.unshift(orderCode);
            localStorage.setItem(codesKey, JSON.stringify(existing.slice(0, 30)));
        }
    }
}

function getStatusInfo(status) {
    const steps = [
        { key: 'Pending', label: 'Chờ nhận đồ', icon: 'clock' },
        { key: 'Washing', label: 'Đang giặt sấy', icon: 'loader' },
        { key: 'Ready', label: 'Sẵn sàng giao', icon: 'package-check' },
        { key: 'Completed', label: 'Hoàn thành', icon: 'check-circle-2' }
    ];

    const indexMap = { Pending: 0, Washing: 1, Ready: 2, Completed: 3 };
    const badgeMap = {
        Pending: { text: 'Chờ nhận đồ', cls: 'bg-amber-50 text-amber-600 border-amber-200' },
        Washing: { text: 'Đang giặt sấy 2H', cls: 'bg-sky-50 text-sky-600 border-sky-200' },
        Ready: { text: 'Sẵn sàng giao trả', cls: 'bg-purple-50 text-purple-600 border-purple-200' },
        Completed: { text: 'Đã hoàn thành', cls: 'bg-emerald-50 text-emerald-600 border-emerald-200' },
        Cancelled: { text: 'Đã hủy đơn', cls: 'bg-rose-50 text-rose-600 border-rose-200' }
    };

    return {
        steps,
        currentIndex: indexMap[status] ?? -1,
        badge: badgeMap[status] || { text: status, cls: 'bg-slate-100 text-slate-600 border-slate-200' }
    };
}

function renderOrderCards(orders, emptyMessage) {
    const container = document.getElementById('my-orders-list');
    if (!container) return;

    if (!orders.length) {
        container.innerHTML = `
            <div class="glass rounded-3xl p-10 text-center space-y-3 border border-slate-100">
                <div class="w-12 h-12 mx-auto rounded-2xl bg-pink-50 text-pink-500 flex items-center justify-center">
                    <i data-lucide="shopping-bag" class="w-6 h-6"></i>
                </div>
                <h3 class="text-base font-extrabold text-slate-800">Chưa tìm thấy đơn hàng</h3>
                <p class="text-xs text-slate-500 max-w-md mx-auto">${emptyMessage}</p>
                <div class="pt-2">
                    <a href="/booking.html" class="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl gradient-primary text-white font-bold text-xs shadow-sm">
                        Đặt lịch giặt ủi ngay
                    </a>
                </div>
            </div>
        `;
        if (window.lucide) window.lucide.createIcons();
        return;
    }

    container.innerHTML = orders.map((o) => {
        const { steps, currentIndex, badge } = getStatusInfo(o.status);
        const isCancelled = o.status === 'Cancelled';
        const weightImageUrl = getSafeWeightImageUrl(o.weightImageUrl);

        const progressHtml = isCancelled
            ? `<div class="p-3 rounded-2xl bg-rose-50 border border-rose-100 text-xs font-semibold text-rose-600 flex items-center gap-2">
                    <i data-lucide="x-circle" class="w-4 h-4"></i> Đơn hàng này đã được hủy. Liên hệ hotline 0384 577 489 nếu bạn cần hỗ trợ đặt lại.
               </div>`
            : `<div class="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                    ${steps.map((st, idx) => {
                        const done = idx <= currentIndex;
                        const active = idx === currentIndex;
                        return `
                            <div class="p-2.5 rounded-2xl border text-center transition ${
                                active
                                    ? 'gradient-primary text-white border-transparent shadow-sm'
                                    : done
                                        ? 'bg-sky-50/80 border-sky-200 text-sky-700'
                                        : 'bg-slate-50/70 border-slate-100 text-slate-400'
                            }">
                                <i data-lucide="${st.icon}" class="w-4 h-4 mx-auto mb-1"></i>
                                <span class="text-[11px] font-bold block">${st.label}</span>
                            </div>
                        `;
                    }).join('')}
               </div>`;

        return `
            <div class="glass rounded-3xl p-6 border border-pink-100/80 space-y-4">
                <div class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                        <div class="flex items-center gap-2.5">
                            <span class="text-base font-extrabold text-pink-600">${o.orderCode}</span>
                            <span class="px-3 py-1 rounded-full text-[11px] font-bold border ${badge.cls}">${badge.text}</span>
                        </div>
                        <p class="text-xs text-slate-500 mt-1">
                            Khách hàng: <b class="text-slate-700">${o.customerName}</b> • SĐT: <b class="text-sky-600">${o.customerPhone}</b>
                        </p>
                    </div>
                    <div class="text-left sm:text-right">
                        <span class="text-lg font-extrabold text-gradient block">${formatVND(o.totalAmount)}</span>
                        <span class="text-[11px] font-semibold ${o.isPaid ? 'text-emerald-600' : 'text-amber-600'}">
                            ${o.isPaid ? '● Thanh toán thành công' : '○ Chưa xác nhận thanh toán'}
                        </span>
                    </div>
                </div>

                <!-- Thanh tiến độ xử lý -->
                ${progressHtml}

                ${o.isPaid ? `
                    <div class="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200">
                        <span class="text-xs font-bold text-emerald-700">✓ Đã thanh toán thành công</span>
                    </div>
                ` : ''}

                <!-- Danh sách dịch vụ trong đơn -->
                <div class="space-y-1.5 pt-1">
                    <span class="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Chi tiết dịch vụ đã đặt</span>
                    <div class="flex flex-wrap gap-2">
                        ${(o.items || []).map((i) => `
                            <span class="px-3 py-1.5 rounded-xl bg-white border border-slate-200/80 text-xs font-semibold text-slate-700">
                                ${i.serviceName} <b class="text-pink-600">× ${i.quantity} ${i.unit}</b>
                            </span>
                        `).join('')}
                    </div>
                </div>

                ${weightImageUrl ? `
                    <div class="p-4 rounded-2xl bg-sky-50/70 border border-sky-200/80 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                        <a href="${escapeHtml(weightImageUrl)}" target="_blank" rel="noopener noreferrer"
                            title="Bấm để phóng to ảnh cân thực tế" class="shrink-0 group relative">
                            <img src="${escapeHtml(weightImageUrl)}" alt="Ảnh cân ký thực tế ${escapeHtml(o.orderCode)}"
                                class="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover border-2 border-white shadow-sm group-hover:opacity-90 transition" />
                            <span class="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-lg bg-slate-900/75 text-white text-[10px] font-bold">
                                Phóng to
                            </span>
                        </a>
                        <div class="space-y-1">
                            <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700">
                                <i data-lucide="camera" class="w-3 h-3"></i> Đã cân xác nhận tại tiệm
                            </span>
                            <p class="text-xs font-bold text-slate-800">Hình ảnh cân ký thực tế đơn hàng của bạn</p>
                            <p class="text-[11px] text-slate-500">
                                Khối lượng và thành tiền phía trên đã được cập nhật theo số cân thực tế. Bấm vào ảnh để xem rõ chi tiết.
                            </p>
                        </div>
                    </div>
                ` : ''}

                ${!o.isPaid && o.status !== 'Cancelled' ? `
                    <div class="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <span class="text-[11px] text-slate-500">
                            Bạn có thể trả tiền mặt khi nhận đồ hoặc quét mã VietQR bên cạnh:
                        </span>
                        <button type="button" data-toggle-qr="${escapeHtml(o.orderCode)}" aria-expanded="false"
                            class="px-4 py-2 rounded-xl gradient-primary text-white font-bold text-xs shadow-sm inline-flex items-center gap-1.5 self-start sm:self-auto">
                            <i data-lucide="qr-code" class="w-4 h-4"></i> Quét mã VietQR (${formatVND(o.totalAmount)})
                        </button>
                    </div>
                    <div id="qr-box-${escapeHtml(o.orderCode)}" class="hidden p-4 rounded-2xl bg-white border border-pink-200 text-center space-y-2">
                        <p class="text-xs font-extrabold text-slate-800">Quét mã TPBank bằng ứng dụng ngân hàng</p>
                        <img src="${escapeHtml(SHOP_QR_IMAGE_URL)}" alt="Mã VietQR TPBank của NGUYEN TA THAO KIEN"
                            class="w-60 h-60 mx-auto rounded-xl border border-slate-100 object-cover object-center" />
                        <p class="text-[11px] text-slate-500">
                            TPBank • STK: <b class="text-slate-800">41379268888</b> • Chủ TK: <b class="text-slate-800">NGUYEN TA THAO KIEN</b><br />
                            Nhập số tiền <b class="text-slate-800">${formatVND(o.totalAmount)}</b> và nội dung chuyển khoản <b class="text-pink-600">${escapeHtml(o.orderCode)}</b>.
                        </p>
                    </div>
                ` : ''}
            </div>
        `;
    }).join('');

    container.querySelectorAll('[data-toggle-qr]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const box = document.getElementById(`qr-box-${btn.dataset.toggleQr}`);
            if (!box) return;
            const isHidden = box.classList.toggle('hidden');
            btn.setAttribute('aria-expanded', String(!isHidden));
        });
    });

    if (window.lucide) window.lucide.createIcons();
}

async function fetchCustomerOrders(keyword = currentLookupKeyword) {
    if (!isLoggedIn()) {
        renderOrderCards([], 'Vui lòng đăng nhập tài khoản của bạn để tra cứu lịch sử đơn hàng.');
        openAuthModal('login', 'Đăng nhập để xem lịch sử đơn hàng của bạn.', () => location.reload());
        return;
    }

    if (isFetchingOrders) return;
    isFetchingOrders = true;
    currentLookupKeyword = keyword.trim();

    const { phoneKey } = getStorageKeys();
    const savedPhone = localStorage.getItem(phoneKey) || '';
    const cleanKeyword = currentLookupKeyword;

    if (cleanKeyword) {
        const inputEl = document.getElementById('lookup-keyword');
        if (inputEl && !inputEl.value) inputEl.value = cleanKeyword;
    } else if (savedPhone) {
        const inputEl = document.getElementById('lookup-keyword');
        if (inputEl) inputEl.value = savedPhone;
    }

    try {
        const query = new URLSearchParams({ pageNumber: '1', pageSize: '50' });
        if (cleanKeyword) query.set('searchTerm', cleanKeyword);
        const data = await apiFetch(`/Orders/mine?${query}`);
        const allItems = data.items || [];

        const kwLower = cleanKeyword.toLowerCase();
        const myFilteredOrders = cleanKeyword
            ? allItems.filter((o) =>
                (o.customerPhone && o.customerPhone.trim() === cleanKeyword) ||
                (o.orderCode && o.orderCode.toLowerCase() === kwLower))
            : allItems;

        myFilteredOrders.forEach((order) => {
            const previousStatus = paidStatusByOrder.get(order.orderCode);
            if (previousStatus === false && order.isPaid) {
                showToast('✓ Đã thanh toán thành công.');
            }
            paidStatusByOrder.set(order.orderCode, Boolean(order.isPaid));
        });

        // Lưu lại SĐT nếu khách tra cứu đúng bằng mã đơn
        if (myFilteredOrders.length > 0 && myFilteredOrders[0].customerPhone) {
            saveUserOrderRef(myFilteredOrders[0].customerPhone, myFilteredOrders[0].orderCode);
        }

        renderOrderCards(
            myFilteredOrders,
            'Không tìm thấy đơn hàng nào khớp chính xác với số điện thoại hoặc mã đơn bạn vừa nhập.'
        );
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        isFetchingOrders = false;
    }
}

initLayout('my-orders');
fetchCustomerOrders();
window.setInterval(() => {
    if (!document.hidden && isLoggedIn()) fetchCustomerOrders();
}, 30000);

document.getElementById('my-order-lookup-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const kw = document.getElementById('lookup-keyword').value.trim();
    if (!kw) return;
    fetchCustomerOrders(kw);
});