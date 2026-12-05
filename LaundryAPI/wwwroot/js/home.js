import { apiFetch, bindGoogleMapPreview, formatVND, getCustomerProfile, isAdmin, isLoggedIn, saveCustomerProfile, showToast } from './api.js?v=20261129-session-12h';
import { closeModal, initLayout, openAuthModal, openModal } from './layout.js?v=20261207-profile-menu-v1';

let servicesCache = [];
const SHIPPER_FEE = 15000;
const SERVICE_IMAGES = [
    'https://images.unsplash.com/photo-1545173168-9f1947eebb7f?auto=format&fit=crop&w=700&q=80',
    'https://images.unsplash.com/photo-1610557892470-55d9e80c0bce?auto=format&fit=crop&w=700&q=80',
    'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=700&q=80',
    'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=700&q=80'
];

function escapeHtml(value) {
    return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

async function loadServices() {
    const search = document.getElementById('service-search')?.value.trim() || '';
    try {
        const data = await apiFetch(`/LaundryServices?pageNumber=1&pageSize=50&searchTerm=${encodeURIComponent(search)}`);
        servicesCache = data.items || [];

        const adminSlot = document.getElementById('admin-add-service-slot');
        if (adminSlot) {
            adminSlot.innerHTML = isAdmin()
                ? `<button type="button" id="btn-open-add-srv" class="px-4 py-2 rounded-xl gradient-primary text-white font-bold text-xs shadow-md flex items-center gap-1.5">
                    <i data-lucide="plus" class="w-4 h-4"></i> Thêm dịch vụ
                   </button>`
                : '';
            document.getElementById('btn-open-add-srv')?.addEventListener('click', () => openServiceModal());
        }

        const grid = document.getElementById('services-grid');
        if (grid) {
            if (!servicesCache.length) {
                grid.innerHTML = `<div class="col-span-full glass rounded-3xl p-8 text-center text-slate-400">Chưa có dịch vụ chi tiết trong database. Bạn vẫn có thể đặt các gói giặt sấy theo Kg phía trên!</div>`;
            } else {
                grid.innerHTML = servicesCache.map((s, idx) => `
                    <div class="glass rounded-3xl p-6 flex flex-col justify-between hover:-translate-y-1 transition duration-300 border border-white">
                        <div>
                            <div class="h-48 overflow-hidden rounded-2xl mb-4 bg-[#eeeae1]">
                                <img data-service-image data-fallback-src="${SERVICE_IMAGES[idx % SERVICE_IMAGES.length]}"
                                    src="${escapeHtml(s.imageUrl || SERVICE_IMAGES[idx % SERVICE_IMAGES.length])}" alt="${escapeHtml(s.serviceName)}"
                                    class="w-full h-full object-cover" loading="lazy" />
                            </div>
                            <div class="flex items-start justify-between gap-2 mb-3">
                                <span class="px-3 py-1 rounded-full text-[11px] font-bold ${s.isActive ? 'bg-sky-100 text-sky-700' : 'bg-slate-200 text-slate-500'}">
                                    ${s.isActive ? 'Đang phục vụ' : 'Tạm ngưng'}
                                </span>
                                ${isAdmin() ? `
                                    <div class="flex gap-1">
                                        <button type="button" data-edit-srv="${s.id}" class="px-2.5 py-1 rounded-lg text-xs font-semibold text-sky-700 hover:bg-sky-50">Sửa</button>
                                        <button type="button" data-del-srv="${s.id}" class="px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50">Xóa</button>
                                    </div>` : ''}
                            </div>
                            <h3 class="text-lg font-extrabold text-slate-800">${escapeHtml(s.serviceName)}</h3>
                            <p class="text-xs text-slate-500 mt-1.5 leading-relaxed">${escapeHtml(s.description || 'Giặt riêng từng máy, sấy khô khử khuẩn và đóng gói sạch thơm.')}</p>
                        </div>

                        <div class="mt-6 pt-4 border-t border-slate-200/70 flex items-center justify-between gap-2">
                            <div>
                                <span class="text-xl font-extrabold text-gradient">${formatVND(s.price)}</span>
                                <span class="text-xs font-semibold text-slate-400">/ ${s.unit}</span>
                            </div>
                            ${s.isActive ? `
                                <button type="button" data-book-srv="${s.id}"
                                    class="px-4 py-2 rounded-xl gradient-primary text-white font-bold text-xs shadow-md shadow-pink-500/20 hover:opacity-95 transition">
                                    Chọn đặt
                                </button>` : ''}
                        </div>
                    </div>
                `).join('');

                grid.querySelectorAll('[data-service-image]').forEach((img) =>
                    img.addEventListener('error', () => {
                        img.src = img.dataset.fallbackSrc;
                    }, { once: true })
                );
                grid.querySelectorAll('[data-book-srv]').forEach((btn) =>
                    btn.addEventListener('click', () => chooseServiceToBooking(Number(btn.dataset.bookSrv)))
                );
                grid.querySelectorAll('[data-edit-srv]').forEach((btn) =>
                    btn.addEventListener('click', () => {
                        const srv = servicesCache.find((x) => x.id === Number(btn.dataset.editSrv));
                        if (srv) openServiceModal(srv);
                    })
                );
                grid.querySelectorAll('[data-del-srv]').forEach((btn) =>
                    btn.addEventListener('click', () => deleteService(Number(btn.dataset.delSrv)))
                );
            }
        }

        const container = document.getElementById('booking-rows-container');
        if (container && container.children.length === 0) {
            addBookingRow();
        }
        if (window.lucide) window.lucide.createIcons();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function addBookingRow(selectedId = null, defaultQty = 1) {
    const container = document.getElementById('booking-rows-container');
    if (!container) return;

    const activeServices = servicesCache.filter((s) => s.isActive);
    const optionsHtml = activeServices.length
        ? activeServices.map((s) => `<option value="${s.id}" data-price="${s.price}" ${s.id === selectedId ? 'selected' : ''}>${s.serviceName} — ${formatVND(s.price)}/${s.unit}</option>`).join('')
        : `<option value="0" data-price="18000">Giặt sấy lấy liền 2H — 18.000 ₫/Kg</option>`;

    const row = document.createElement('div');
    row.className = 'flex gap-2 items-center booking-row';
    row.innerHTML = `
        <select class="bk-srv-select flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-semibold outline-none focus:border-pink-400">
            ${optionsHtml}
        </select>
        <input type="number" step="0.5" min="0.5" value="${defaultQty}"
            class="bk-qty-input w-24 px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-bold text-center outline-none focus:border-sky-400" />
        <button type="button" class="bk-remove-btn p-2.5 text-rose-500 hover:bg-rose-50 rounded-xl">
            <i data-lucide="trash-2" class="w-4 h-4"></i>
        </button>
    `;

    row.querySelector('.bk-srv-select').addEventListener('change', recalcBookingTotal);
    row.querySelector('.bk-qty-input').addEventListener('input', recalcBookingTotal);
    row.querySelector('.bk-remove-btn').addEventListener('click', () => {
        row.remove();
        recalcBookingTotal();
    });

    container.appendChild(row);
    if (window.lucide) window.lucide.createIcons();
    recalcBookingTotal();
}

function recalcBookingTotal() {
    let serviceSubtotal = 0;
    document.querySelectorAll('.booking-row').forEach((row) => {
        const sel = row.querySelector('.bk-srv-select');
        const price = Number(sel?.options[sel.selectedIndex]?.dataset.price || 0);
        const qty = Number(row.querySelector('.bk-qty-input')?.value || 0);
        serviceSubtotal += price * qty;
    });

    const isShipper = document.querySelector('input[name="bk-delivery"]:checked')?.value === 'Shipper';
    const shippingFee = isShipper ? SHIPPER_FEE : 0;
    const subtotalEl = document.getElementById('bk-service-subtotal');
    const shippingEl = document.getElementById('bk-shipping-fee');
    const totalEl = document.getElementById('bk-total-preview');

    if (subtotalEl) subtotalEl.textContent = formatVND(Math.round(serviceSubtotal));
    if (shippingEl) {
        shippingEl.textContent = isShipper ? `+${formatVND(shippingFee)}` : '0 ₫ (Mang tới tiệm)';
        shippingEl.className = isShipper ? 'font-bold text-amber-600' : 'font-bold text-emerald-600';
    }
    if (totalEl) totalEl.textContent = formatVND(Math.round(serviceSubtotal) + shippingFee);
}

function toggleHomeDeliveryUI() {
    const isShipper = document.querySelector('input[name="bk-delivery"]:checked')?.value === 'Shipper';
    const box = document.getElementById('bk-shipper-box');
    const addressInput = document.getElementById('bk-address');

    if (box) box.classList.toggle('hidden', !isShipper);
    if (addressInput) addressInput.required = isShipper;
    recalcBookingTotal();
}

function chooseServiceToBooking(serviceId) {
    const container = document.getElementById('booking-rows-container');
    if (container) container.innerHTML = '';
    addBookingRow(serviceId, 1);
    document.getElementById('section-booking')?.scrollIntoView({ behavior: 'smooth' });
}

function selectPackageForBooking(packageName, qty) {
    const noteEl = document.getElementById('bk-note');
    if (noteEl) noteEl.value = `Đặt gói: ${packageName}`;
    const container = document.getElementById('booking-rows-container');
    if (container) container.innerHTML = '';
    const firstActive = servicesCache.find((s) => s.isActive);
    addBookingRow(firstActive?.id || null, qty);
    document.getElementById('section-booking')?.scrollIntoView({ behavior: 'smooth' });
}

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

function openServiceModal(service = null) {
    const isEdit = Boolean(service);
    openModal(`
        <div class="flex items-center justify-between mb-5">
            <h3 class="text-lg font-extrabold text-gradient">${isEdit ? 'Chỉnh sửa Dịch vụ' : 'Thêm Dịch vụ Giặt'}</h3>
            <button type="button" onclick="window.closeModal()" class="p-1.5 rounded-xl hover:bg-slate-100"><i data-lucide="x" class="w-5 h-5"></i></button>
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
                <button type="button" onclick="window.closeModal()" class="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-100">Hủy</button>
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

// Khởi tạo trang chủ
initLayout('home');
function fillSavedProfileToHomeForm() {
    const saved = getCustomerProfile();
    if (!saved) return;
    const nameEl = document.getElementById('bk-fullname');
    const phoneEl = document.getElementById('bk-phone');
    const addrEl = document.getElementById('bk-address');

    if (nameEl && !nameEl.value) nameEl.value = saved.fullName || '';
    if (phoneEl && !phoneEl.value) phoneEl.value = saved.phoneNumber || '';
    if (addrEl && !addrEl.value) addrEl.value = saved.address || '';
}
fillSavedProfileToHomeForm();
document.querySelectorAll('input[name="bk-delivery"]').forEach((radio) =>
    radio.addEventListener('change', toggleHomeDeliveryUI)
);
toggleHomeDeliveryUI();
bindGoogleMapPreview({
    inputId: 'bk-address',
    iframeId: 'bk-map-iframe',
    linkId: 'bk-map-external',
    gpsBtnId: 'bk-gps-btn'
});
loadServices();

// Tự động chọn dịch vụ nếu chuyển từ trang services.html sang
const params = new URLSearchParams(location.search);
const preServiceId = Number(params.get('serviceId'));
const prePkg = params.get('pkg');
const preQty = Number(params.get('qty')) || 1;

if (preServiceId > 0) {
    setTimeout(() => chooseServiceToBooking(preServiceId), 300);
} else if (prePkg) {
    setTimeout(() => selectPackageForBooking(prePkg, preQty), 300);
}

document.getElementById('service-search')?.addEventListener('input', loadServices);
document.getElementById('btn-add-booking-row')?.addEventListener('click', () => addBookingRow());
document.querySelectorAll('[data-package-name]').forEach((btn) =>
    btn.addEventListener('click', () => selectPackageForBooking(btn.dataset.packageName, Number(btn.dataset.packageQty)))
);

document.getElementById('inline-booking-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const submitBooking = async () => {
        const fullName = document.getElementById('bk-fullname').value.trim();
        const phoneNumber = document.getElementById('bk-phone').value.trim();
        if (!/^((0[0-9]{9})|(\+84[0-9]{9}))$/.test(phoneNumber)) {
            showToast('Số điện thoại không đúng định dạng Việt Nam. Vui lòng nhập 10 chữ số bắt đầu bằng 0.', 'error');
            document.getElementById('bk-phone').focus();
            return;
        }
        const deliveryMethod = document.querySelector('input[name="bk-delivery"]:checked')?.value || 'AtStore';
        const isShipper = deliveryMethod === 'Shipper';
        const shippingFee = isShipper ? SHIPPER_FEE : 0;
        const rawAddress = document.getElementById('bk-address').value.trim();
        if (isShipper && !rawAddress) {
            showToast('Vui lòng nhập địa chỉ để shipper đến nhận đồ.', 'error');
            document.getElementById('bk-address').focus();
            return;
        }
        const finalAddress = isShipper
            ? rawAddress
            : 'Khách mang đồ trực tiếp tới tiệm (29 Trần Đức Thảo)';
        const note = document.getElementById('bk-note').value.trim();
        const combinedNote = [
            `[${deliveryMethod}] ${isShipper
                ? `Shipper lấy/giao (+${formatVND(shippingFee)}), địa chỉ: ${finalAddress}`
                : 'Khách mang đồ trực tiếp tới tiệm (29 Trần Đức Thảo)'}`,
            note ? `Ghi chú: ${note}` : ''
        ].filter(Boolean).join(' | ');
        if (combinedNote.length > 500) {
            showToast('Ghi chú và địa chỉ quá dài. Vui lòng rút gọn dưới 500 ký tự.', 'error');
            return;
        }

        const items = [];
        document.querySelectorAll('.booking-row').forEach((row) => {
            const srvId = Number(row.querySelector('.bk-srv-select').value);
            const qty = Number(row.querySelector('.bk-qty-input').value);
            if (srvId > 0 && qty > 0) {
                items.push({ laundryServiceId: srvId, quantity: qty });
            }
        });

        if (!items.length) {
            showToast('Hiện chưa có dịch vụ hợp lệ để tạo đơn. Admin hãy thêm dịch vụ vào bảng giá!', 'error');
            return;
        }

        try {
            const savedProfile = getCustomerProfile();
            saveCustomerProfile({
                fullName,
                phoneNumber,
                address: isShipper ? rawAddress : (savedProfile?.address || '')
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
        openAuthModal('login', 'Vui lòng đăng nhập hoặc đăng ký tài khoản để xác nhận đặt đơn giặt.', submitBooking);
        return;
    }

    await submitBooking();
});