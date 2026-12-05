export const API_BASE = '/api';

export function getToken() {
    return localStorage.getItem('laundry_token') || '';
}

export function getUser() {
    try {
        return JSON.parse(localStorage.getItem('laundry_user') || 'null');
    } catch {
        return null;
    }
}

function decodeJwtPayload(token) {
    const encodedPayload = token.split('.')[1];
    if (!encodedPayload) throw new Error('Invalid JWT payload.');

    const normalizedPayload = encodedPayload.replace(/-/g, '+').replace(/_/g, '/');
    const paddedPayload = normalizedPayload.padEnd(Math.ceil(normalizedPayload.length / 4) * 4, '=');
    return JSON.parse(atob(paddedPayload));
}

export function isLoggedIn() {
    const token = getToken();
    if (!token || !getUser()) return false;

    try {
        const expiresAt = Number(decodeJwtPayload(token).exp);
        if (!Number.isFinite(expiresAt) || expiresAt * 1000 <= Date.now()) {
            clearAuth();
            return false;
        }
        return true;
    } catch {
        clearAuth();
        return false;
    }
}

export function isAdmin() {
    return isLoggedIn() && getUser()?.role === 'Admin';
}

export function parseJwt(token) {
    try {
        const payload = decodeJwtPayload(token);
        return {
            username: payload['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'] || payload.unique_name || 'User',
            role: payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] || payload.role || 'Staff'
        };
    } catch {
        return { username: 'User', role: 'Staff' };
    }
}

export function saveAuth(token) {
    const user = parseJwt(token);
    localStorage.setItem('laundry_token', token);
    localStorage.setItem('laundry_user', JSON.stringify(user));
    return user;
}

export function clearAuth() {
    localStorage.removeItem('laundry_token');
    localStorage.removeItem('laundry_user');
}

export const formatVND = (amount) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount || 0);

export function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    const isError = type === 'error';

    toast.className = `pointer-events-auto p-4 rounded-2xl shadow-xl border backdrop-blur-md flex items-start gap-3 transition-all duration-300 ${
        isError ? 'bg-rose-50/95 border-rose-200 text-rose-800' : 'bg-white/95 border-sky-200 text-slate-800'
    }`;

    toast.innerHTML = `
        <div class="w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
            isError ? 'bg-rose-100 text-rose-600' : 'gradient-primary text-white'
        }">
            <i data-lucide="${isError ? 'alert-circle' : 'check'}" class="w-4 h-4"></i>
        </div>
        <div class="text-xs leading-relaxed font-medium flex-1">${message}</div>
    `;

    container.appendChild(toast);
    if (window.lucide) window.lucide.createIcons();

    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 4500);
}

export async function apiFetch(endpoint, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });

    if (res.status === 401 && endpoint !== '/Auth/login') {
        clearAuth();
        window.dispatchEvent(new CustomEvent('auth:expired'));
        throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
    }

    const data = await res.json().catch(() => null);
    if (!res.ok) {
        const validationMessages = data?.errors
            ? Object.values(data.errors).flat().filter(Boolean).join(' ')
            : '';
        const msg = data?.message || validationMessages || data?.title || 'Có lỗi xảy ra từ máy chủ.';
        const trace = data?.traceId ? `<br><span class="text-[10px] opacity-70">TraceId: ${data.traceId}</span>` : '';
        throw new Error(`${msg}${trace}`);
    }
    return data;
}

export function renderPagination(containerId, pagedData, onPageChange) {
    const el = document.getElementById(containerId);
    if (!el) return;

    const totalPages = Math.max(1, Math.ceil(pagedData.totalCount / pagedData.pageSize));
    el.innerHTML = `
        <span>Hiển thị <b>${pagedData.items.length}</b> / <b>${pagedData.totalCount}</b> bản ghi (Trang ${pagedData.pageNumber}/${totalPages})</span>
        <div class="flex gap-2">
            <button ${pagedData.pageNumber <= 1 ? 'disabled' : ''} id="${containerId}-prev"
                class="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold disabled:opacity-40 hover:border-pink-400">Trước</button>
            <button ${pagedData.pageNumber >= totalPages ? 'disabled' : ''} id="${containerId}-next"
                class="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold disabled:opacity-40 hover:border-sky-400">Sau</button>
        </div>
    `;

    document.getElementById(`${containerId}-prev`)?.addEventListener('click', () => onPageChange(pagedData.pageNumber - 1)); document.getElementById(`${containerId}-next`)?.addEventListener('click', () => onPageChange(pagedData.pageNumber + 1));
}
export function saveCustomerProfile({ fullName, phoneNumber, address, placeType = 'Nhà riêng / Căn hộ' }) {
    const username = getUser()?.username || 'guest';
    const profile = {
        fullName: (fullName || '').trim(),
        phoneNumber: (phoneNumber || '').trim(),
        address: (address || '').trim(),
        placeType
    };
    localStorage.setItem(`2h_customer_profile_${username}`, JSON.stringify(profile));
}

export function getCustomerProfile() {
    const username = getUser()?.username || 'guest';
    try {
        return JSON.parse(localStorage.getItem(`2h_customer_profile_${username}`) || 'null');
    } catch {
        return null;
    }
}

export function bindGoogleMapPreview({ inputId, iframeId, linkId, gpsBtnId, defaultQuery = '29 Trần Đức Thảo, Đà Nẵng' }) {
    const inputEl = document.getElementById(inputId);
    const iframeEl = document.getElementById(iframeId);
    const linkEl = document.getElementById(linkId);
    const gpsBtn = document.getElementById(gpsBtnId);

    if (!inputEl || !iframeEl) return;

    let debounceTimer = null;
    let currentMapQuery = null;
    let currentMapZoom = null;

    const setMapQuery = (query, zoom = 16) => {
        if (query === currentMapQuery && zoom === currentMapZoom) return;
        currentMapQuery = query;
        currentMapZoom = zoom;
        const encoded = encodeURIComponent(query);
        iframeEl.src = `https://maps.google.com/maps?q=${encoded}&t=&z=${zoom}&ie=UTF8&iwloc=&output=embed`;
        if (linkEl) {
            linkEl.href = `https://www.google.com/maps/search/?api=1&query=${encoded}`;
        }
    };

    const updateMap = (rawAddress) => {
        const clean = String(rawAddress || '').trim();
        const lowerAddress = clean.toLowerCase();
        const query = clean
            ? (lowerAddress.includes('đà nẵng') || lowerAddress.includes('da nang') ? clean : `${clean}, Đà Nẵng`)
            : defaultQuery;

        setMapQuery(query);
    };

    updateMap(inputEl.value);

    inputEl.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => updateMap(inputEl.value), 1200);
    });

    inputEl.addEventListener('blur', () => {
        clearTimeout(debounceTimer);
        updateMap(inputEl.value);
    });

    if (gpsBtn) {
        gpsBtn.addEventListener('click', () => {
            if (!navigator.geolocation) {
                showToast('Trình duyệt của bạn không hỗ trợ định vị GPS.', 'error');
                return;
            }

            const oldHtml = gpsBtn.innerHTML;
            gpsBtn.disabled = true;
            gpsBtn.setAttribute('aria-busy', 'true');
            gpsBtn.innerHTML = '<span>Đang định vị...</span>';

            const restoreButton = () => {
                gpsBtn.disabled = false;
                gpsBtn.removeAttribute('aria-busy');
                gpsBtn.innerHTML = oldHtml;
            };

            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const { latitude, longitude } = position.coords;
                    const coordinates = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
                    clearTimeout(debounceTimer);
                    inputEl.value = coordinates;
                    setMapQuery(coordinates, 17);
                    restoreButton();
                    showToast('Đã ghim vị trí GPS. Địa chỉ được lưu bằng tọa độ; bạn có thể nhập thêm tên đường.');
                },
                (error) => {
                    restoreButton();
                    if (error.code === error.PERMISSION_DENIED) {
                        showToast('Bạn cần cho phép trình duyệt truy cập vị trí để dùng GPS.', 'error');
                    } else if (error.code === error.TIMEOUT) {
                        showToast('Không lấy được vị trí GPS kịp thời. Vui lòng thử lại.', 'error');
                    } else {
                        showToast('Không lấy được vị trí GPS. Hãy kiểm tra thiết bị và thử lại.', 'error');
                    }
                },
                { enableHighAccuracy: true, timeout: 10000 }
            );
        });
    }

    return updateMap;
}

export const SHOP_BANK_INFO = {
    bankId: 'TPB',
    accountNo: '41379268888',
    accountName: 'NGUYEN TA THAO KIEN'
};

export const SHOP_QR_IMAGE_URL = '/images/tpbank-vietqr.png';

export function buildVietQrUrl(amount, orderCode) {
    const numericAmount = Number(amount);
    const cleanAmount = Math.max(0, Math.round(Number.isFinite(numericAmount) ? numericAmount : 0));
    const info = encodeURIComponent(String(orderCode ?? '').trim());
    const accName = encodeURIComponent(SHOP_BANK_INFO.accountName);
    return `https://img.vietqr.io/image/${SHOP_BANK_INFO.bankId}-${SHOP_BANK_INFO.accountNo}-compact2.png?amount=${cleanAmount}&addInfo=${info}&accountName=${accName}`;
}