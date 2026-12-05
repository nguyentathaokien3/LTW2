import { apiFetch, formatVND, isAdmin, showToast } from './api.js?v=20261129-session-12h';
import { closeModal, initLayout, openModal } from './layout.js?v=20261207-profile-menu-v1';

let pricingServices = [];

function updateKgCalculator() {
    const slider = document.getElementById('calc-kg-slider');
    if (!slider) return;

    const kg = Number(slider.value);
    let price = 0;
    let tierName = '';
    let pkgQuery = '';

    if (kg <= 3) {
        price = 60000;
        tierName = 'Gói dưới 3 KG (Trọn gói 60.000đ)';
        pkgQuery = 'Giặt sấy dưới 3 KG (60.000đ)';
    } else if (kg <= 5) {
        price = 90000;
        tierName = 'Gói dưới 5 KG (Trọn gói 90.000đ)';
        pkgQuery = 'Giặt sấy dưới 5 KG (90.000đ)';
    } else if (kg <= 7) {
        price = 120000;
        tierName = 'Gói dưới 7 KG (Trọn gói 120.000đ)';
        pkgQuery = 'Giặt sấy dưới 7 KG (120.000đ)';
    } else {
        price = Math.round(kg * 18000);
        tierName = 'Gói trên 7 KG (18.000đ / kg)';
        pkgQuery = `Giặt sấy trên 7 KG (${kg} kg)`;
    }

    document.getElementById('calc-kg-label').textContent = `${kg} kg`;
    document.getElementById('calc-tier-label').textContent = tierName;
    document.getElementById('calc-price-output').textContent = formatVND(price);

    const bookLink = document.getElementById('calc-book-link');
    if (bookLink) {
        bookLink.href = `/index.html?pkg=${encodeURIComponent(pkgQuery)}&qty=${kg}#section-booking`;
    }
}

async function loadPricingTable() {
    const search = document.getElementById('price-search')?.value.trim() || '';
    try {
        const data = await apiFetch(`/LaundryServices?pageNumber=1&pageSize=100&searchTerm=${encodeURIComponent(search)}`);
        pricingServices = data.items || [];

        const adminSlot = document.getElementById('price-admin-slot');
        if (adminSlot) {
            adminSlot.innerHTML = isAdmin()
                ? `<button type="button" id="btn-price-add" class="px-4 py-2 rounded-xl gradient-primary text-white font-bold text-xs shadow-md flex items-center gap-1.5">
                    <i data-lucide="plus" class="w-4 h-4"></i> Thêm đơn giá
                   </button>`
                : '';
            document.getElementById('btn-price-add')?.addEventListener('click', () => openPriceModal());
        }

        const tbody = document.getElementById('pricing-tbody');
        if (!tbody) return;

        if (!pricingServices.length) {
            tbody.innerHTML = `<tr><td colspan="6" class="py-10 text-center text-slate-400">Chưa có dịch vụ nào trong bảng giá hệ thống.</td></tr>`;
            return;
        }

        tbody.innerHTML = pricingServices.map((s) => `
            <tr class="hover:bg-pink-50/30 transition">
                <td class="py-4 px-5 font-extrabold text-slate-800">${s.serviceName}</td>
                <td class="py-4 px-5 text-xs text-slate-500 max-w-md">${s.description || 'Giặt riêng từng máy, miễn phí nước giặt OMO & xả Comfort, sấy khô xếp gọn.'}</td>
                <td class="py-4 px-5">
                    <span class="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 text-xs font-bold">${s.unit}</span>
                </td>
                <td class="py-4 px-5 font-extrabold text-base text-gradient">${formatVND(s.price)}</td>
                <td class="py-4 px-5">
                    <span class="px-2.5 py-1 rounded-full text-[11px] font-bold ${s.isActive ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-400'}">
                        ${s.isActive ? 'Đang phục vụ' : 'Tạm ngưng'}
                    </span>
                </td>
                <td class="py-4 px-5 text-right whitespace-nowrap space-x-1">
                    ${isAdmin() ? `
                        <button type="button" data-edit-price="${s.id}" class="p-2 rounded-xl text-sky-600 hover:bg-sky-50 transition" title="Sửa">
                            <i data-lucide="edit-2" class="w-4 h-4"></i>
                        </button>
                        <button type="button" data-del-price="${s.id}" class="p-2 rounded-xl text-rose-500 hover:bg-rose-50 transition" title="Xóa">
                            <i data-lucide="trash-2" class="w-4 h-4"></i>
                        </button>
                    ` : ''}
                    ${s.isActive ? `
                        <a href="/index.html?serviceId=${s.id}#section-booking"
                            class="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl gradient-primary text-white font-bold text-xs shadow-sm hover:opacity-95 transition">
                            Đặt ngay
                        </a>
                    ` : ''}
                </td>
            </tr>
        `).join('');

        tbody.querySelectorAll('[data-edit-price]').forEach((btn) =>
            btn.addEventListener('click', () => {
                const srv = pricingServices.find((x) => x.id === Number(btn.dataset.editPrice));
                if (srv) openPriceModal(srv);
            })
        );
        tbody.querySelectorAll('[data-del-price]').forEach((btn) =>
            btn.addEventListener('click', () => deletePriceItem(Number(btn.dataset.delPrice)))
        );

        if (window.lucide) window.lucide.createIcons();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function deletePriceItem(id) {
    if (!confirm('Xóa dịch vụ này khỏi bảng giá?')) return;
    try {
        await apiFetch(`/LaundryServices/${id}`, { method: 'DELETE' });
        showToast('Đã xóa dịch vụ.');
        loadPricingTable();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function openPriceModal(service = null) {
    const isEdit = Boolean(service);
    openModal(`
        <div class="flex items-center justify-between mb-5">
            <h3 class="text-lg font-extrabold text-gradient">${isEdit ? 'Chỉnh sửa Đơn giá' : 'Thêm Dịch vụ & Đơn giá'}</h3>
            <button type="button" onclick="window.closeModal()" class="p-1.5 rounded-xl hover:bg-slate-100"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>
        <form id="price-item-form" class="space-y-4">
            <div>
                <label class="block text-xs font-bold text-slate-500 mb-1">Tên dịch vụ *</label>
                <input type="text" id="pr-name" required value="${service?.serviceName || ''}" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-pink-400 outline-none text-sm" />
            </div>
            <div class="grid grid-cols-2 gap-3">
                <div>
                    <label class="block text-xs font-bold text-slate-500 mb-1">Đơn giá (VNĐ) *</label>
                    <input type="number" id="pr-price" required min="1000" step="500" value="${service?.price || 18000}" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-sky-400 outline-none text-sm" />
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-500 mb-1">Đơn vị tính *</label>
                    <input type="text" id="pr-unit" required value="${service?.unit || 'Kg'}" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-sky-400 outline-none text-sm" />
                </div>
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-500 mb-1">Mô tả quy trình</label>
                <textarea id="pr-desc" rows="2" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-sky-400 outline-none text-sm">${service?.description || ''}</textarea>
            </div>
            <label class="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input type="checkbox" id="pr-active" ${service?.isActive !== false ? 'checked' : ''} class="rounded text-pink-500" />
                <span>Đang phục vụ</span>
            </label>
            <div class="flex justify-end gap-2 pt-3">
                <button type="button" onclick="window.closeModal()" class="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-100">Hủy</button>
                <button type="submit" class="px-5 py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold shadow-md">Lưu bảng giá</button>
            </div>
        </form>
    `);

    document.getElementById('price-item-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            serviceName: document.getElementById('pr-name').value.trim(),
            price: Number(document.getElementById('pr-price').value),
            unit: document.getElementById('pr-unit').value.trim(),
            imageUrl: service?.imageUrl || null,
            description: document.getElementById('pr-desc').value.trim(),
            isActive: document.getElementById('pr-active').checked
        };
        try {
            await apiFetch(isEdit ? `/LaundryServices/${service.id}` : '/LaundryServices', {
                method: isEdit ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            });
            showToast(isEdit ? 'Đã cập nhật đơn giá!' : 'Đã thêm đơn giá mới!');
            closeModal();
            loadPricingTable();
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
}

initLayout('pricing');
updateKgCalculator();
loadPricingTable();

document.getElementById('calc-kg-slider')?.addEventListener('input', updateKgCalculator);
document.getElementById('price-search')?.addEventListener('input', loadPricingTable);