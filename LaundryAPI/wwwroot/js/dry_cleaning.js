import { apiFetch, formatVND, showToast } from './api.js?v=20261129-session-12h';
import { initLayout } from './layout.js?v=20261207-profile-menu-v1';

async function loadDryCleaningServices() {
    const search = document.getElementById('dc-search')?.value.trim() || '';
    try {
        const data = await apiFetch(`/LaundryServices?pageNumber=1&pageSize=50&searchTerm=${encodeURIComponent(search)}`);
        const items = (data.items || []).filter((s) => s.isActive);

        // Ưu tiên hiển thị nhóm dịch vụ giặt hấp / đồ cao cấp nếu có
        const dryCleanMatches = items.filter((s) =>
            /hấp|vest|suit|da|dài|cưới|styler/i.test(`${s.serviceName} ${s.description || ''}`)
        );
        const displayItems = (!search && dryCleanMatches.length > 0) ? dryCleanMatches : items;

        const grid = document.getElementById('dc-services-grid');
        if (!grid) return;

        if (!displayItems.length) {
            grid.innerHTML = `<div class="col-span-full glass rounded-3xl p-8 text-center text-slate-400">Chưa có dịch vụ phù hợp trong bảng giá. Bạn vẫn có thể bấm "Đặt lịch giặt hấp tận nơi" ở phía trên!</div>`;
            return;
        }

        grid.innerHTML = displayItems.map((s) => `
            <div class="glass rounded-3xl p-6 flex flex-col justify-between hover:-translate-y-1 transition duration-300 border border-white">
                <div>
                    <span class="px-3 py-1 rounded-full text-[11px] font-bold bg-pink-100 text-pink-700">
                        ✨ LG Styler • Giặt hấp cao cấp
                    </span>
                    <h3 class="text-lg font-extrabold text-slate-800 mt-3">${s.serviceName}</h3>
                    <p class="text-xs text-slate-500 mt-1.5 leading-relaxed">${s.description || 'Giặt hấp hơi nước tinh khiết, diệt khuẩn 99.99%, không hóa chất, giữ chuẩn phom dáng.'}</p>
                </div>

                <div class="mt-6 pt-4 border-t border-slate-200/70 flex items-center justify-between gap-2">
                    <div>
                        <span class="text-xl font-extrabold text-gradient">${formatVND(s.price)}</span>
                        <span class="text-xs font-semibold text-slate-400">/ ${s.unit}</span>
                    </div>
                    <a href="/index.html?serviceId=${s.id}#section-booking"
                        class="px-4 py-2 rounded-xl gradient-primary text-white font-bold text-xs shadow-md shadow-pink-500/20 hover:opacity-95 transition flex items-center gap-1.5">
                        <i data-lucide="calendar-plus" class="w-3.5 h-3.5"></i> Đặt ngay
                    </a>
                </div>
            </div>
        `).join('');

        if (window.lucide) window.lucide.createIcons();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

initLayout('dry-cleaning');
loadDryCleaningServices();

document.getElementById('dc-search')?.addEventListener('input', loadDryCleaningServices);