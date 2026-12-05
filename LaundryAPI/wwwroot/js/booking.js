import { apiFetch, bindGoogleMapPreview, formatVND, getCustomerProfile, isAdmin, isLoggedIn, saveCustomerProfile, showToast } from './api.js?v=20261129-session-12h';
import { initLayout, openAuthModal } from './layout.js?v=20261207-profile-menu-v1';

let bookingServices = [];
const SHIPPER_FEE = 15000;

function getSelectedDeliveryMethod() {
    return document.querySelector('input[name="bp-delivery"]:checked')?.value || 'AtStore';
}

function toggleDeliveryUI() {
    const isShipper = getSelectedDeliveryMethod() === 'Shipper';
    const box = document.getElementById('bp-shipper-box');
    const addressInput = document.getElementById('bp-address');

    if (box) box.classList.toggle('hidden', !isShipper);
    if (addressInput) addressInput.required = isShipper;
    recalcBookingPageTotal();
}

async function initBookingServices() {
    try {
        const data = await apiFetch('/LaundryServices?pageNumber=1&pageSize=100');
        bookingServices = (data.items || []).filter((s) => s.isActive);

        const params = new URLSearchParams(location.search);
        const preServiceId = Number(params.get('serviceId'));
        const prePkg = params.get('pkg');
        const preQty = Number(params.get('qty')) || 1;

        if (prePkg) {
            const noteEl = document.getElementById('bp-note');
            if (noteEl) noteEl.value = `Đặt gói: ${prePkg}`;
        }

        addBookingPageRow(preServiceId > 0 ? preServiceId : null, preQty);
    } catch (err) {
        showToast(err.message, 'error');
        addBookingPageRow();
    }
}

function addBookingPageRow(selectedId = null, defaultQty = 1) {
    const container = document.getElementById('bp-rows-container');
    if (!container) return;

    const optionsHtml = bookingServices.length
        ? bookingServices.map((s) => `<option value="${s.id}" data-price="${s.price}" ${s.id === selectedId ? 'selected' : ''}>${s.serviceName} — ${formatVND(s.price)}/${s.unit}</option>`).join('')
        : `<option value="0" data-price="18000">Giặt sấy lấy liền 2H — 18.000 ₫/Kg</option>`;

    const row = document.createElement('div');
    row.className = 'flex gap-2 items-center bp-row';
    row.innerHTML = `
        <select class="bp-srv-select flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-semibold outline-none focus:border-pink-400">
            ${optionsHtml}
        </select>
        <input type="number" step="0.5" min="0.5" value="${defaultQty}"
            class="bp-qty-input w-24 px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-bold text-center outline-none focus:border-sky-400" />
        <button type="button" class="bp-remove-btn p-2.5 text-rose-500 hover:bg-rose-50 rounded-xl" title="Xóa dòng">
            <i data-lucide="trash-2" class="w-4 h-4"></i>
        </button>
    `;

    row.querySelector('.bp-srv-select').addEventListener('change', recalcBookingPageTotal);
    row.querySelector('.bp-qty-input').addEventListener('input', recalcBookingPageTotal);
    row.querySelector('.bp-remove-btn').addEventListener('click', () => {
        row.remove();
        recalcBookingPageTotal();
    });

    container.appendChild(row);
    if (window.lucide) window.lucide.createIcons();
    recalcBookingPageTotal();
}

function recalcBookingPageTotal() {
    let serviceSubtotal = 0;
    document.querySelectorAll('.bp-row').forEach((row) => {
        const sel = row.querySelector('.bp-srv-select');
        const price = Number(sel?.options[sel.selectedIndex]?.dataset.price || 0);
        const qty = Number(row.querySelector('.bp-qty-input')?.value || 0);
        serviceSubtotal += price * qty;
    });

    const isShipper = getSelectedDeliveryMethod() === 'Shipper';
    const shippingFee = isShipper ? SHIPPER_FEE : 0;
    const subtotalEl = document.getElementById('bp-service-subtotal');
    const shippingEl = document.getElementById('bp-shipping-fee');
    const totalEl = document.getElementById('bp-total-price');

    if (subtotalEl) subtotalEl.textContent = formatVND(Math.round(serviceSubtotal));
    if (shippingEl) {
        shippingEl.textContent = isShipper ? `+${formatVND(shippingFee)}` : '0 ₫ (Mang tới tiệm)';
        shippingEl.className = isShipper ? 'font-bold text-amber-600' : 'font-bold text-emerald-600';
    }
    if (totalEl) totalEl.textContent = formatVND(Math.round(serviceSubtotal) + shippingFee);
}

initLayout('booking');
function fillSavedProfileToBookingPage() {
    const saved = getCustomerProfile();
    if (!saved) return;
    const nameEl = document.getElementById('bp-fullname');
    const phoneEl = document.getElementById('bp-phone');
    const addrEl = document.getElementById('bp-address');
    const placeEl = document.getElementById('bp-place-type');

    if (nameEl && !nameEl.value) nameEl.value = saved.fullName || '';
    if (phoneEl && !phoneEl.value) phoneEl.value = saved.phoneNumber || '';
    if (addrEl && !addrEl.value) addrEl.value = saved.address || '';
    if (placeEl && saved.placeType) placeEl.value = saved.placeType;
}
fillSavedProfileToBookingPage();
document.querySelectorAll('input[name="bp-delivery"]').forEach((radio) =>
    radio.addEventListener('change', toggleDeliveryUI)
);
toggleDeliveryUI();
bindGoogleMapPreview({
    inputId: 'bp-address',
    iframeId: 'bp-map-iframe',
    linkId: 'bp-map-external',
    gpsBtnId: 'bp-gps-btn'
});
initBookingServices();

document.getElementById('bp-add-row')?.addEventListener('click', () => addBookingPageRow());

document.getElementById('booking-page-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const executeBooking = async () => {
        const fullName = document.getElementById('bp-fullname').value.trim();
        const phoneNumber = document.getElementById('bp-phone').value.trim();
        if (!/^((0[0-9]{9})|(\+84[0-9]{9}))$/.test(phoneNumber)) {
            showToast('Số điện thoại không đúng định dạng Việt Nam. Vui lòng nhập 10 chữ số bắt đầu bằng 0.', 'error');
            document.getElementById('bp-phone').focus();
            return;
        }
        const deliveryMethod = getSelectedDeliveryMethod();
        const isShipper = deliveryMethod === 'Shipper';
        const shippingFee = isShipper ? SHIPPER_FEE : 0;
        const placeType = document.getElementById('bp-place-type').value;
        const rawAddress = document.getElementById('bp-address').value.trim();
        const pickupTime = document.getElementById('bp-pickup-time').value;
        const deliveryMode = document.getElementById('bp-delivery-mode').value;
        const extraNote = document.getElementById('bp-note').value.trim();
        const paymentMethod = document.querySelector('input[name="bp-payment"]:checked')?.value || 'Cash';
        const payLabel = paymentMethod === 'VietQR' ? 'Chuyển khoản VietQR' : 'Tiền mặt COD';

        if (isShipper && !rawAddress) {
            showToast('Vui lòng nhập địa chỉ để shipper đến nhận đồ.', 'error');
            document.getElementById('bp-address').focus();
            return;
        }

        const finalAddress = isShipper
            ? `[${placeType}] ${rawAddress}`
            : 'Khách mang đồ trực tiếp tới tiệm (29 Trần Đức Thảo)';
        const noteParts = [
            isShipper
                ? `Shipper lấy/giao (${formatVND(shippingFee)}), địa chỉ: ${finalAddress}`
                : 'Khách mang đồ trực tiếp tới tiệm (29 Trần Đức Thảo)',
            ...(isShipper ? [`Hẹn lấy: ${pickupTime}`, `Giao trả: ${deliveryMode}`] : []),
            extraNote ? `Ghi chú: ${extraNote}` : ''
        ].filter(Boolean);
        const combinedNote = `[${deliveryMethod}] [${payLabel}] ${noteParts.join(' | ')}`;
        if (combinedNote.length > 500) {
            showToast('Ghi chú và địa chỉ quá dài. Vui lòng rút gọn dưới 500 ký tự.', 'error');
            return;
        }

        const items = [];
        document.querySelectorAll('.bp-row').forEach((row) => {
            const srvId = Number(row.querySelector('.bp-srv-select').value);
            const qty = Number(row.querySelector('.bp-qty-input').value);
            if (srvId > 0 && qty > 0) {
                items.push({ laundryServiceId: srvId, quantity: qty });
            }
        });

        if (!items.length) {
            showToast('Vui lòng chọn ít nhất 1 dịch vụ hợp lệ trong bảng giá!', 'error');
            return;
        }

        try {
            const savedProfile = getCustomerProfile();
            saveCustomerProfile({
                fullName,
                phoneNumber,
                address: isShipper ? rawAddress : (savedProfile?.address || ''),
                placeType: isShipper ? placeType : (savedProfile?.placeType || 'Nhà riêng / Căn hộ')
            });
            const searchCust = await apiFetch(`/Customers?pageNumber=1&pageSize=10&searchTerm=${encodeURIComponent(phoneNumber)}`);
            let customer = searchCust.items.find((c) => c.phoneNumber === phoneNumber);

            if (!customer) {
                customer = await apiFetch('/Customers', {
                    method: 'POST',
                    body: JSON.stringify({ fullName, phoneNumber, address: finalAddress })
                });
            }

            const order = await apiFetch('/Orders', {
                method: 'POST',
                body: JSON.stringify({
                    customerId: customer.id,
                    deliveryMethod,
                    shippingFee,
                    note: combinedNote,
                    items
                })
            });

            const username = JSON.parse(localStorage.getItem('laundry_user') || '{}')?.username || 'guest';
            localStorage.setItem(`2h_my_phone_${username}`, phoneNumber);
            const codes = JSON.parse(localStorage.getItem(`2h_my_codes_${username}`) || '[]');
            if (!codes.includes(order.orderCode)) {
                codes.unshift(order.orderCode);
                localStorage.setItem(`2h_my_codes_${username}`, JSON.stringify(codes));
            }

            showToast(`Đặt lịch thành công! Mã đơn: <b>${order.orderCode}</b> — Tổng: <b>${formatVND(order.totalAmount)}</b>`);
            setTimeout(() => {
                location.href = isAdmin() ? '/orders.html' : '/my-orders.html';
            }, 900);
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    if (!isLoggedIn()) {
        openAuthModal('login', 'Vui lòng đăng nhập hoặc đăng ký tài khoản để xác nhận đặt lịch giao nhận.', executeBooking);
        return;
    }

    await executeBooking();
});