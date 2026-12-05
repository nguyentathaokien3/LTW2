import { apiFetch, clearAuth, getUser, isAdmin, isLoggedIn, saveAuth, showToast } from './api.js?v=20261129-session-12h';
import { applyLanguage } from './i18n.js?v=20261201-language-toggle-v4';

let pendingAuthCallback = null;
let currentLang = localStorage.getItem('2h_language') === 'en' ? 'en' : 'vi';
const escapeHtml = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
        window.location.reload();
    }
});

export function openAuthModal(mode = 'login', hint = 'Đăng nhập hoặc đăng ký để xác nhận đặt đơn giặt', onSuccess = null) {
    pendingAuthCallback = onSuccess;
    const hintEl = document.getElementById('auth-modal-hint');
    if (hintEl) hintEl.textContent = hint;

    switchAuthMode(mode);
    const modal = document.getElementById('auth-modal');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
    if (window.lucide) window.lucide.createIcons();
}

export function closeAuthModal() {
    const modal = document.getElementById('auth-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}

export function switchAuthMode(mode) {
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

export function openModal(html) {
    const box = document.getElementById('modal-box');
    const backdrop = document.getElementById('modal-backdrop');
    if (!box || !backdrop) return;

    box.innerHTML = html;
    backdrop.classList.remove('hidden');
    backdrop.classList.add('flex');
    if (window.lucide) window.lucide.createIcons();
}

export function closeModal() {
    const backdrop = document.getElementById('modal-backdrop');
    if (backdrop) {
        backdrop.classList.add('hidden');
        backdrop.classList.remove('flex');
    }
}

export function initLayout(activePage = 'home') {
    const user = getUser();
    const loggedIn = isLoggedIn();
    const profileName = escapeHtml(user?.fullName || user?.username || 'U');
    const avatarUrl = escapeHtml(user?.avatarUrl || '');

    // 1. Chèn Toast + Modals vào cuối body
    document.body.insertAdjacentHTML('beforeend', `
        <div id="toast-container" class="fixed top-24 right-5 z-50 flex flex-col gap-3 max-w-sm w-full pointer-events-none"></div>

        <!-- MODAL ĐĂNG NHẬP & ĐĂNG KÝ -->
        <div id="auth-modal" class="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 hidden items-center justify-center p-4">
            <div class="bg-white rounded-3xl p-7 md:p-8 w-full max-w-md relative shadow-2xl border border-pink-100">
                <button type="button" onclick="window.closeAuthModal()" class="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600">
                    <i data-lucide="x" class="w-5 h-5"></i>
                </button>

                <div class="text-center mb-5">
                    <div class="w-12 h-12 mx-auto rounded-2xl gradient-primary flex items-center justify-center text-white font-extrabold text-lg shadow-lg shadow-pink-500/25 mb-3">
                        2H
                    </div>
                    <h2 class="text-xl font-extrabold text-gradient">Tài khoản 2H Laundry</h2>
                    <p id="auth-modal-hint" class="text-xs text-slate-500 mt-1">Đăng nhập hoặc đăng ký để xác nhận đặt đơn giặt</p>
                </div>

                <div class="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100 mb-5">
                    <button type="button" id="tab-btn-login" onclick="window.switchAuthMode('login')"
                        class="py-2 rounded-xl text-xs font-bold gradient-primary text-white shadow-sm transition">
                        Đăng nhập
                    </button>
                    <button type="button" id="tab-btn-register" onclick="window.switchAuthMode('register')"
                        class="py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-700 transition">
                        Đăng ký mới
                    </button>
                </div>

                <form id="login-form" class="space-y-4">
                    <div>
                        <label class="block text-xs font-bold text-slate-500 mb-1">Tên đăng nhập</label>
                        <input type="text" id="login-username" required placeholder="Nhập username (vd: user15)"
                            class="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-200 focus:border-pink-400 outline-none text-sm" />
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-slate-500 mb-1">Mật khẩu</label>
                        <input type="password" id="login-password" required placeholder="••••••••"
                            class="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-200 focus:border-sky-400 outline-none text-sm" />
                    </div>
                    <button type="submit"
                        class="w-full py-3 rounded-xl gradient-primary text-white font-bold text-sm shadow-lg shadow-pink-500/25 hover:opacity-95 transition">
                        Đăng nhập & Tiếp tục
                    </button>
                </form>

                <form id="register-form" class="hidden space-y-3.5">
                    <div>
                        <label class="block text-xs font-bold text-slate-500 mb-1">Tên đăng nhập *</label>
                        <input type="text" id="reg-username" required placeholder="Vd: khachhang01"
                            class="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-200 focus:border-pink-400 outline-none text-sm" />
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-slate-500 mb-1">Email</label>
                        <input type="email" id="reg-email" placeholder="email@giatui2h.vn"
                            class="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-200 focus:border-purple-400 outline-none text-sm" />
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-slate-500 mb-1">Mật khẩu *</label>
                        <input type="password" id="reg-password" required minlength="6" placeholder="Tối thiểu 6 ký tự"
                            class="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-200 focus:border-sky-400 outline-none text-sm" />
                    </div>
                    <button type="submit"
                        class="w-full py-3 rounded-xl gradient-primary text-white font-bold text-sm shadow-lg shadow-sky-500/25 hover:opacity-95 transition">
                        Tạo tài khoản mới
                    </button>
                </form>
            </div>
        </div>

        <!-- MODAL CHỨC NĂNG CHUNG -->
        <div id="modal-backdrop" class="fixed inset-0 bg-slate-900/45 backdrop-blur-sm z-40 hidden items-center justify-center p-4">
            <div id="modal-box" class="bg-white rounded-3xl max-w-lg w-full p-6 md:p-7 shadow-2xl border border-pink-100 max-h-[90vh] overflow-y-auto"></div>
        </div>
    `);

    // 2. Render Topbar + Header + Subbar vào #app-header
    const headerHost = document.getElementById('app-header');
    if (headerHost) {
        headerHost.innerHTML = `
            <div class="bg-gradient-to-r from-pink-50 via-white to-sky-50 border-b border-pink-100/80 text-xs text-slate-600">
                <div class="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-4">
                        <a href="mailto:dn.giatui2h@gmail.com" class="flex items-center gap-1.5 hover:text-pink-600 transition">
                            <i data-lucide="mail" class="w-3.5 h-3.5 text-pink-500"></i>
                            <span>Email</span>
                        </a>
                        <a href="/index.html#section-process" class="flex items-center gap-1.5 hover:text-rose-600 transition">
                            <i data-lucide="youtube" class="w-3.5 h-3.5 text-rose-500"></i>
                            <span>YouTube</span>
                        </a>
                        <a href="/contact.html" class="flex items-center gap-1.5 hover:text-sky-600 transition">
                            <i data-lucide="map-pin" class="w-3.5 h-3.5 text-sky-500"></i>
                            <span>Maps: 29 Trần Đức Thảo, TP. Đà Nẵng</span>
                        </a>
                    </div>
                    <div class="flex items-center gap-3 font-semibold">
                        <span class="text-pink-600 flex items-center gap-1"><i data-lucide="phone" class="w-3.5 h-3.5"></i> 0384 577 489</span>
                        <span class="text-slate-300">|</span>
                        <span class="hidden sm:inline text-sky-600">Zalo: 0384 577 489</span>
                        <span class="hidden md:inline text-slate-400">• 07h00 – 22h00</span>
                    </div>
                </div>
            </div>

            <header class="sticky top-0 z-30 bg-white/95 backdrop-blur-xl border-b border-pink-100 shadow-sm">
                <div class="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-3">
                    <a href="/index.html" class="flex items-center gap-3 shrink-0 group">
                        <div class="w-12 h-12 rounded-full gradient-primary p-0.5 shadow-md shadow-pink-500/20 group-hover:scale-105 transition">
                            <div class="w-full h-full rounded-full bg-white flex flex-col items-center justify-center leading-none">
                                <span class="text-sm font-extrabold text-gradient">2H</span>
                                <span class="text-[7px] font-extrabold text-sky-600 tracking-tighter">DN.GIATUI2H</span>
                            </div>
                        </div>
                        <div class="hidden xl:block">
                            <span class="font-extrabold text-base text-gradient block leading-tight">Giặt Ủi 2H</span>
                            <span class="text-[11px] font-medium text-slate-400">Đà Nẵng Laundry</span>
                        </div>
                    </a>

                    <nav class="hidden lg:flex items-center gap-5 text-[13px] font-bold text-slate-600">
                        <a href="/index.html#section-home" class="${activePage === 'home' ? 'text-sky-500' : 'hover:text-pink-600'} transition">Home</a>
                        <a href="/services.html" class="${activePage === 'services' ? 'text-sky-500' : 'hover:text-pink-600'} transition">Dịch vụ</a>
                        <a href="/dry_cleaning.html" class="${activePage === 'dry-cleaning' ? 'text-sky-500' : 'hover:text-pink-600'} transition">Giặt hấp</a>
                        <a href="/pricing.html" class="${activePage === 'pricing' ? 'text-sky-500' : 'hover:text-pink-600'} transition">Bảng giá</a>
                        <a href="/booking.html" class="${activePage === 'booking' ? 'text-sky-500' : 'hover:text-pink-600'} transition">Booking</a>
                        <a href="/about.html" class="${activePage === 'about' ? 'text-sky-500' : 'hover:text-pink-600'} transition">Về chúng tôi</a>
                        <a href="/contact.html" class="${activePage === 'contact' ? 'text-sky-500' : 'hover:text-pink-600'} transition">Liên hệ</a>

                        <button type="button" onclick="window.toggleLanguage()"
                            class="flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-slate-100 text-slate-700 transition">
                            <span class="inline-flex items-center justify-center w-4 h-3 bg-red-600 text-yellow-300 text-[9px] rounded-[2px] font-bold">★</span>
                            <span id="lang-label">Tiếng Việt</span>
                            <i data-lucide="chevron-down" class="w-3.5 h-3.5 text-slate-400"></i>
                        </button>
                    </nav>

                    <div class="flex items-center gap-2">
                        ${loggedIn ? `
                            <a href="/profile.html" title="Chỉnh sửa hồ sơ cá nhân"
                                class="flex items-center gap-2.5 pl-2 pr-3.5 py-1.5 rounded-full bg-pink-50/80 hover:bg-pink-100/80 border border-pink-200/70 transition">
                                ${avatarUrl
                                    ? `<img src="${avatarUrl}" alt="Avatar" class="w-8 h-8 rounded-full object-cover border border-white shadow-sm" />`
                                    : `<div class="w-8 h-8 rounded-full gradient-primary text-white font-extrabold text-xs flex items-center justify-center">${profileName.charAt(0).toUpperCase()}</div>`
                                }
                                <div class="leading-tight text-left">
                                    <span class="text-xs font-extrabold text-slate-800 block">${profileName}</span>
                                    <span class="text-[10px] font-bold text-pink-600">Hồ sơ của tôi</span>
                                </div>
                            </a>
                            <button type="button" onclick="window.logout()" class="p-2 rounded-xl text-rose-500 hover:bg-rose-50 transition" title="Đăng xuất">
                                <i data-lucide="log-out" class="w-4 h-4"></i>
                            </button>
                        ` : `
                            <button type="button" onclick="window.openAuthModal('login')" class="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 hover:text-pink-600 hover:bg-pink-50 transition">
                                Đăng nhập
                            </button>
                            <button type="button" onclick="window.openAuthModal('register')" class="px-4 py-2 rounded-xl gradient-primary text-white text-xs font-bold shadow-md shadow-pink-500/20 hover:opacity-95 transition">
                                Đăng ký
                            </button>
                        `}
                    </div>
                </div>

                ${loggedIn ? `
                    <div class="bg-gradient-to-r from-pink-500/10 via-purple-500/10 to-sky-500/10 border-t border-pink-100">
                        <div class="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div class="flex flex-wrap items-center gap-2">
                                ${isAdmin() ? `
                                    <a href="/admin.html" class="px-3 py-1.5 rounded-xl font-extrabold gradient-primary text-white shadow-sm flex items-center gap-1.5">
                                        <i data-lucide="layout-dashboard" class="w-3.5 h-3.5"></i> Trang Quản trị (Admin)
                                    </a>
                                    <a href="/index.html" class="px-3 py-1.5 rounded-xl font-bold transition ${activePage === 'home' ? 'bg-white text-pink-600 shadow-sm' : 'text-slate-600 hover:bg-white/80'}">
                                        Trang chủ Cửa hàng
                                    </a>
                                    <a href="/orders.html" class="px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 ${activePage === 'orders' ? 'bg-white text-pink-600 shadow-sm' : 'text-slate-600 hover:bg-white/80'}">
                                        <i data-lucide="shopping-bag" class="w-3.5 h-3.5 text-pink-500"></i> Quản lý Đơn hàng
                                    </a>
                                    <a href="/customers.html" class="px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 ${activePage === 'customers' ? 'bg-white text-pink-600 shadow-sm' : 'text-slate-600 hover:bg-white/80'}">
                                        <i data-lucide="users" class="w-3.5 h-3.5 text-sky-500"></i> Khách hàng
                                    </a>
                                    <a href="/profile.html" class="px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 ${activePage === 'profile' ? 'bg-white text-pink-600 shadow-sm' : 'text-slate-600 hover:bg-white/80'}">
                                        <i data-lucide="user-round-cog" class="w-3.5 h-3.5 text-pink-500"></i> Hồ sơ cá nhân
                                    </a>
                                ` : `
                                    <a href="/index.html" class="px-3 py-1.5 rounded-xl font-bold transition ${activePage === 'home' ? 'bg-white text-pink-600 shadow-sm' : 'text-slate-600 hover:bg-white/80'}">
                                        Trang chủ Cửa hàng
                                    </a>
                                    <a href="/my-orders.html" class="px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 ${activePage === 'my-orders' ? 'bg-white text-pink-600 shadow-sm' : 'text-slate-600 hover:bg-white/80'}">
                                        <i data-lucide="package-search" class="w-3.5 h-3.5 text-pink-500"></i> Đơn hàng của tôi
                                    </a>
                                    <a href="/profile.html" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold text-slate-600 hover:bg-white/80 transition">
                                        <i data-lucide="user" class="w-3.5 h-3.5 text-pink-500"></i>
                                        <span>Hồ sơ cá nhân</span>
                                    </a>
                                `}
                            </div>
                            <span class="text-[11px] font-semibold text-slate-500">Hệ thống Giặt Ủi 2H Đà Nẵng — Sẵn sàng phục vụ</span>
                        </div>
                    </div>
                ` : ''}
            </header>

            <div class="bg-gradient-to-r from-pink-200/75 via-purple-100/75 to-sky-200/75 border-b border-pink-200/60 py-2.5 px-4 text-center text-xs font-bold text-slate-700">
                ⚡ Giặt ủi lấy liền chỉ trong <span class="text-pink-600">2 Giờ</span> tại 29 Trần Đức Thảo, Đà Nẵng — <span class="text-sky-700">Giặt riêng từng khách</span> — Giao nhận tận nơi từ <span class="text-pink-600">60.000đ/lần</span>!
            </div>
        `;
    }

    // 3. Render Footer dùng chung
    const footerHost = document.getElementById('app-footer');
    if (footerHost) {
        footerHost.innerHTML = `
            <footer class="mt-10 border-t border-pink-100 bg-white/85">
                <div class="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
                    <span>© 2026 <b>Giặt Ủi 2H Đà Nẵng (DN.GiatUi2H.com)</b> — 29 Trần Đức Thảo, TP. Đà Nẵng</span>
                    <a href="/swagger" target="_blank" class="text-sky-600 font-bold hover:underline">Swagger API Docs</a>
                </div>
            </footer>
        `;
    }

    initCustomerChatWidget();

    // 4. Gắn sự kiện cho Form Đăng nhập / Đăng ký & Backdrop
    document.getElementById('auth-modal')?.addEventListener('click', (e) => {
        if (e.target.id === 'auth-modal') closeAuthModal();
    });

    document.getElementById('modal-backdrop')?.addEventListener('click', (e) => {
        if (e.target.id === 'modal-backdrop') closeModal();
    });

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
            const loggedUser = saveAuth(token);
            closeAuthModal();
            showToast(`Chào mừng <b>${loggedUser.username}</b> đăng nhập thành công!`);

            if (pendingAuthCallback) {
                const fn = pendingAuthCallback;
                pendingAuthCallback = null;
                await fn();
            } else {
                location.href = loggedUser.role === 'Admin' ? '/admin.html' : '/index.html';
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

    window.addEventListener('auth:expired', () => {
        openAuthModal('login', 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', () => location.reload());
    });

    // Expose hàm toàn cục cho các nút inline onclick
    window.openAuthModal = openAuthModal;
    window.closeAuthModal = closeAuthModal;
    window.switchAuthMode = switchAuthMode;
    window.closeModal = closeModal;
    window.logout = () => {
        clearAuth();
        location.href = '/index.html';
    };
    window.toggleLanguage = () => {
        currentLang = currentLang === 'vi' ? 'en' : 'vi';
        localStorage.setItem('2h_language', currentLang);
        applyLanguage(currentLang);
        const lbl = document.getElementById('lang-label');
        if (lbl) lbl.textContent = currentLang === 'vi' ? 'Tiếng Việt' : 'English';
        showToast(currentLang === 'vi' ? 'Đã chuyển sang Tiếng Việt' : 'Switched to English');
    };

    applyLanguage(currentLang);
    const languageLabel = document.getElementById('lang-label');
    if (languageLabel) languageLabel.textContent = currentLang === 'vi' ? 'Tiếng Việt' : 'English';

    if (window.lucide) window.lucide.createIcons();
}

function initCustomerChatWidget() {
    if (isAdmin() || document.getElementById('customer-chat-widget')) return;

    const widget = document.createElement('div');
    widget.id = 'customer-chat-widget';
    widget.className = 'fixed bottom-5 right-5 z-40 flex flex-col items-end';
    widget.innerHTML = `
        <div id="cust-chat-box" class="hidden mb-3 w-80 sm:w-96 bg-white rounded-3xl shadow-2xl border border-pink-100 overflow-hidden flex flex-col" style="height: 430px;">
            <div class="px-4 py-3.5 gradient-primary text-white flex items-center justify-between">
                <div class="flex items-center gap-2.5">
                    <div class="w-9 h-9 rounded-2xl bg-white/20 flex items-center justify-center font-extrabold text-sm">2H</div>
                    <div>
                        <p class="text-xs font-extrabold leading-tight">Hỗ Trợ Giặt Ủi 2H Đà Nẵng</p>
                        <span class="text-[10px] text-pink-100 flex items-center gap-1">
                            <span class="w-1.5 h-1.5 rounded-full bg-emerald-300 inline-block"></span> Trực tuyến • Phản hồi nhanh
                        </span>
                    </div>
                </div>
                <button type="button" id="btn-close-cust-chat" class="p-1.5 rounded-xl hover:bg-white/20 transition">
                    <i data-lucide="x" class="w-4 h-4"></i>
                </button>
            </div>
            <div id="cust-chat-messages" class="flex-1 p-4 overflow-y-auto space-y-2.5 bg-slate-50/70 text-xs">
                <div class="p-3 rounded-2xl bg-white border border-pink-100 text-slate-600 shadow-sm">
                    Xin chào! <b>Giặt Ủi 2H Đà Nẵng</b> có thể hỗ trợ gì cho đơn hàng hoặc bảng giá của bạn ạ?
                </div>
            </div>
            <div id="cust-quick-replies" class="px-3 py-2 bg-white border-t border-slate-100 flex gap-1.5 overflow-x-auto whitespace-nowrap">
                <button type="button" data-quick-msg="Cho mình hỏi bảng giá giặt ủi?"
                    class="px-2.5 py-1 rounded-full bg-pink-50 text-pink-600 hover:bg-pink-100 text-[11px] font-bold transition shrink-0">
                    Bảng giá giặt ủi
                </button>
                <button type="button" data-quick-msg="Phí ship giao nhận tận nơi bao nhiêu?"
                    class="px-2.5 py-1 rounded-full bg-sky-50 text-sky-600 hover:bg-sky-100 text-[11px] font-bold transition shrink-0">
                    Phí ship tận nơi
                </button>
                <button type="button" data-quick-msg="Địa chỉ và giờ mở cửa của tiệm?"
                    class="px-2.5 py-1 rounded-full bg-purple-50 text-purple-600 hover:bg-purple-100 text-[11px] font-bold transition shrink-0">
                    Địa chỉ & Giờ mở cửa
                </button>
            </div>
            <form id="cust-chat-form" class="p-3 bg-white border-t border-slate-100 flex items-center gap-2">
                <input type="text" id="cust-chat-input" placeholder="Nhập tin nhắn gửi tiệm..." autocomplete="off"
                    class="flex-1 px-3.5 py-2 rounded-xl bg-slate-100 focus:bg-white border border-transparent focus:border-pink-400 outline-none text-xs" />
                <button type="submit" class="p-2.5 rounded-xl gradient-primary text-white shadow-sm hover:opacity-95 transition">
                    <i data-lucide="send" class="w-4 h-4"></i>
                </button>
            </form>
        </div>
        <button type="button" id="btn-toggle-cust-chat" aria-label="Mở chat hỗ trợ" title="Chat hỗ trợ"
            class="p-3 rounded-full gradient-primary text-white shadow-xl shadow-pink-500/30 flex items-center justify-center hover:scale-105 transition">
            <i data-lucide="message-circle" class="w-5 h-5"></i>
        </button>
    `;
    document.body.appendChild(widget);
    if (window.lucide) window.lucide.createIcons();

    const chatBox = document.getElementById('cust-chat-box');
    const msgContainer = document.getElementById('cust-chat-messages');
    const chatInput = document.getElementById('cust-chat-input');
    let pollTimer = null;
    const escapeHtml = (value) => String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');

    const loadMyChat = async () => {
        if (!isLoggedIn()) return;
        try {
            const list = await apiFetch('/Chat/my-messages');
            const intro = `
                <div class="p-3 rounded-2xl bg-white border border-pink-100 text-slate-600 shadow-sm">
                    Xin chào <b>${escapeHtml(getUser()?.username || '')}</b>! <b>Giặt Ủi 2H</b> sẵn sàng hỗ trợ bạn.
                </div>
            `;
            const html = list.map((m) => {
                const isMe = m.senderRole === 'User';
                const timeStr = new Date(m.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
                return `
                    <div class="flex flex-col ${isMe ? 'items-end' : 'items-start'}">
                        <div class="max-w-[80%] px-3.5 py-2 rounded-2xl ${isMe ? 'gradient-primary text-white rounded-br-sm' : 'bg-white border border-slate-200 text-slate-700 rounded-bl-sm shadow-sm'}">
                            ${escapeHtml(m.content)}
                        </div>
                        <span class="text-[10px] text-slate-400 mt-0.5 px-1">${isMe ? 'Bạn' : 'Admin 2H'} • ${timeStr}</span>
                    </div>
                `;
            }).join('');

            const isAtBottom = msgContainer.scrollHeight - msgContainer.scrollTop <= msgContainer.clientHeight + 40;
            msgContainer.innerHTML = intro + html;
            if (isAtBottom) msgContainer.scrollTop = msgContainer.scrollHeight;
        } catch {
            // Bỏ qua lỗi mạng tạm thời khi polling
        }
    };

    document.getElementById('btn-toggle-cust-chat')?.addEventListener('click', () => {
        if (!isLoggedIn()) {
            openAuthModal('login', 'Vui lòng đăng nhập hoặc đăng ký tài khoản để trò chuyện trực tiếp với Giặt Ủi 2H.');
            return;
        }
        const isHidden = chatBox.classList.toggle('hidden');
        if (!isHidden) {
            loadMyChat();
            chatInput?.focus();
            pollTimer = setInterval(loadMyChat, 3000);
        } else if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
        }
    });

    document.getElementById('btn-close-cust-chat')?.addEventListener('click', () => {
        chatBox.classList.add('hidden');
        if (pollTimer) clearInterval(pollTimer);
        pollTimer = null;
    });

    document.getElementById('cust-chat-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!isLoggedIn()) {
            openAuthModal('login', 'Vui lòng đăng nhập hoặc đăng ký tài khoản để gửi tin nhắn.');
            return;
        }
        const content = chatInput.value.trim();
        if (!content) return;

        chatInput.value = '';
        try {
            await apiFetch('/Chat/send', {
                method: 'POST',
                body: JSON.stringify({ content })
            });
            await loadMyChat();
            msgContainer.scrollTop = msgContainer.scrollHeight;
        } catch (err) {
            showToast(err.message, 'error');
        }
    });

    document.querySelectorAll('[data-quick-msg]').forEach((btn) => {
        btn.addEventListener('click', () => {
            if (!isLoggedIn()) {
                openAuthModal('login', 'Vui lòng đăng nhập hoặc đăng ký tài khoản để trò chuyện trực tiếp với Giặt Ủi 2H.');
                return;
            }
            chatInput.value = btn.dataset.quickMsg;
            document.getElementById('cust-chat-form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        });
    });
}