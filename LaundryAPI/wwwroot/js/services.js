import { apiFetch, formatVND, isAdmin, showToast } from './api.js?v=20261129-session-12h';
import { closeModal, initLayout, openModal } from './layout.js?v=20261207-profile-menu-v1';

let servicesList = [];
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

async function loadServicesPage() {
    const search = document.getElementById('srv-page-search')?.value.trim() || '';
    const onlyActive = document.getElementById('srv-only-active')?.checked ?? true;

    try {
        const data = await apiFetch(`/LaundryServices?pageNumber=1&pageSize=100&searchTerm=${encodeURIComponent(search)}`);
        const rawItems = data.items || [];
        servicesList = onlyActive ? rawItems.filter((s) => s.isActive) : rawItems;

        const adminSlot = document.getElementById('srv-page-admin-slot');
        if (adminSlot) {
            adminSlot.innerHTML = isAdmin()
                ? `<button type="button" id="btn-srv-page-add" class="px-4 py-2 rounded-xl gradient-primary text-white font-bold text-xs shadow-md flex items-center gap-1.5">
                    <i data-lucide="plus" class="w-4 h-4"></i> Thêm dịch vụ
                   </button>`
                : '';
            document.getElementById('btn-srv-page-add')?.addEventListener('click', () => openServiceFormModal());
        }

        const grid = document.getElementById('srv-page-grid');
        if (!grid) return;

        if (!servicesList.length) {
            grid.innerHTML = `<div class="col-span-full glass rounded-3xl p-10 text-center text-slate-400">Không tìm thấy dịch vụ phù hợp.</div>`;
            return;
        }

        grid.innerHTML = servicesList.map((s, idx) => `
            <div class="glass rounded-3xl p-6 flex flex-col justify-between hover:-translate-y-1 transition duration-300 border border-white">
                <div>
                    <div class="flex items-start justify-between gap-2 mb-3">
                        <span class="px-3 py-1 rounded-full text-[11px] font-bold ${s.isActive ? 'bg-sky-100 text-sky-700' : 'bg-slate-200 text-slate-500'}">
                            ${s.isActive ? '⚡ Nhận & Giao 2H' : 'Tạm ngưng'}
                        </span>
                        ${isAdmin() ? `
                            <div class="flex gap-1">
                                <button type="button" data-edit-id="${s.id}" class="p-1.5 rounded-lg text-sky-600 hover:bg-sky-50" title="Sửa">
                                    <i data-lucide="edit-2" class="w-4 h-4"></i>
                                </button>
                                <button type="button" data-del-id="${s.id}" class="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50" title="Xóa">
                                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                                </button>
                            </div>` : ''}
                    </div>
                            <div class="h-44 overflow-hidden rounded-2xl mb-4 bg-slate-100">
                                <img data-service-image data-fallback-src="${SERVICE_IMAGES[idx % SERVICE_IMAGES.length]}"
                                    src="${escapeHtml(s.imageUrl || SERVICE_IMAGES[idx % SERVICE_IMAGES.length])}" alt="${escapeHtml(s.serviceName)}"
                                    class="w-full h-full object-cover" />
                            </div>
                            <h3 class="text-lg font-extrabold text-slate-800">${escapeHtml(s.serviceName)}</h3>
                    <p class="text-xs text-slate-500 mt-1.5 leading-relaxed">${s.description || 'Giặt riêng từng máy, sấy khô khử khuẩn, miễn phí nước giặt OMO & nước xả Comfort.'}</p>
                </div>

                <div class="mt-6 pt-4 border-t border-slate-200/70 flex items-center justify-between gap-2">
                    <div>
                        <span class="text-xl font-extrabold text-gradient">${formatVND(s.price)}</span>
                        <span class="text-xs font-semibold text-slate-400">/ ${s.unit}</span>
                    </div>
                    ${s.isActive ? `
                        <a href="/index.html?serviceId=${s.id}#section-booking"
                            class="px-4 py-2 rounded-xl gradient-primary text-white font-bold text-xs shadow-md shadow-pink-500/20 hover:opacity-95 transition flex items-center gap-1.5">
                            <i data-lucide="calendar-plus" class="w-3.5 h-3.5"></i> Đặt ngay
                        </a>` : ''}
                </div>
            </div>
        `).join('');

        grid.querySelectorAll('[data-service-image]').forEach((img) =>
            img.addEventListener('error', () => {
                img.src = img.dataset.fallbackSrc;
            }, { once: true })
        );
        grid.querySelectorAll('[data-edit-id]').forEach((btn) =>
            btn.addEventListener('click', () => {
                const srv = servicesList.find((x) => x.id === Number(btn.dataset.editId));
                if (srv) openServiceFormModal(srv);
            })
        );
        grid.querySelectorAll('[data-del-id]').forEach((btn) =>
            btn.addEventListener('click', () => removeService(Number(btn.dataset.delId)))
        );

        if (window.lucide) window.lucide.createIcons();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function removeService(id) {
    if (!confirm('Xóa dịch vụ này khỏi bảng giá?')) return;
    try {
        await apiFetch(`/LaundryServices/${id}`, { method: 'DELETE' });
        showToast('Đã xóa dịch vụ.');
        loadServicesPage();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function openServiceFormModal(service = null) {
    const isEdit = Boolean(service);
    openModal(`
        <div class="flex items-center justify-between mb-5">
            <h3 class="text-lg font-extrabold text-gradient">${isEdit ? 'Chỉnh sửa Dịch vụ' : 'Thêm Dịch vụ Giặt'}</h3>
            <button type="button" onclick="window.closeModal()" class="p-1.5 rounded-xl hover:bg-slate-100"><i data-lucide="x" class="w-5 h-5"></i></button>
        </div>
        <form id="srv-page-form" class="space-y-4">
            <div>
                <label class="block text-xs font-bold text-slate-500 mb-1">Tên dịch vụ *</label>
                <input type="text" id="sp-name" required value="${service?.serviceName || ''}" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-pink-400 outline-none text-sm" />
            </div>
            <div class="grid grid-cols-2 gap-3">
                <div>
                    <label class="block text-xs font-bold text-slate-500 mb-1">Đơn giá (VNĐ) *</label>
                    <input type="number" id="sp-price" required min="1000" step="500" value="${service?.price || 18000}" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-sky-400 outline-none text-sm" />
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-500 mb-1">Đơn vị tính *</label>
                    <input type="text" id="sp-unit" required value="${service?.unit || 'Kg'}" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-sky-400 outline-none text-sm" />
                </div>
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-500 mb-1">Mô tả chi tiết</label>
                <textarea id="sp-desc" rows="2" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-sky-400 outline-none text-sm">${service?.description || ''}</textarea>
            </div>
            <label class="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input type="checkbox" id="sp-active" ${service?.isActive !== false ? 'checked' : ''} class="rounded text-pink-500" />
                <span>Đang mở phục vụ</span>
            </label>
            <div class="flex justify-end gap-2 pt-3">
                <button type="button" onclick="window.closeModal()" class="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-100">Hủy</button>
                <button type="submit" class="px-5 py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold shadow-md">Lưu dịch vụ</button>
            </div>
        </form>
    `);

    document.getElementById('srv-page-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            serviceName: document.getElementById('sp-name').value.trim(),
            price: Number(document.getElementById('sp-price').value),
            unit: document.getElementById('sp-unit').value.trim(),
            imageUrl: service?.imageUrl || null,
            description: document.getElementById('sp-desc').value.trim(),
            isActive: document.getElementById('sp-active').checked
        };
        try {
            await apiFetch(isEdit ? `/LaundryServices/${service.id}` : '/LaundryServices', {
                method: isEdit ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            });
            showToast(isEdit ? 'Đã cập nhật dịch vụ!' : 'Đã thêm dịch vụ mới!');
            closeModal();
            loadServicesPage();
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
}

initLayout('services');
loadServicesPage();

document.getElementById('srv-page-search')?.addEventListener('input', loadServicesPage);
document.getElementById('srv-only-active')?.addEventListener('change', loadServicesPage);