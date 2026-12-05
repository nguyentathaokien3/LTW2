import { apiFetch, bindGoogleMapPreview, getUser, isLoggedIn, saveCustomerProfile, showToast } from './api.js?v=20261129-session-12h';
import { initLayout } from './layout.js?v=20261207-profile';

initLayout('profile');

if (!isLoggedIn()) {
    window.location.href = '/index.html';
}

const fullnameInp = document.getElementById('prof-fullname');
const usernameInp = document.getElementById('prof-username');
const phoneInp = document.getElementById('prof-phone');
const addressInp = document.getElementById('prof-address');
const avatarUrlInp = document.getElementById('prof-avatar-url');
const avatarImg = document.getElementById('prof-avatar-img');
const avatarFallback = document.getElementById('prof-avatar-fallback');
const cardName = document.getElementById('prof-card-name');
const cardUsername = document.getElementById('prof-card-username');
const uploadMsg = document.getElementById('prof-upload-msg');

function renderAvatarPreview(url, nameText) {
    const initial = (nameText || 'U').trim().charAt(0).toUpperCase();
    avatarFallback.textContent = initial || 'U';

    if (url) {
        avatarImg.src = url;
        avatarImg.classList.remove('hidden');
        avatarFallback.classList.add('hidden');
    } else {
        avatarImg.removeAttribute('src');
        avatarImg.classList.add('hidden');
        avatarFallback.classList.remove('hidden');
    }
}

async function loadUserProfile() {
    const localUser = getUser() || {};
    usernameInp.value = localUser.username || '';
    cardUsername.textContent = `@${localUser.username || 'user'}`;

    try {
        const data = await apiFetch('/Auth/profile');
        fullnameInp.value = data.fullName || data.username || '';
        phoneInp.value = data.phoneNumber || '';
        addressInp.value = data.address || '';
        avatarUrlInp.value = data.avatarUrl || '';
        cardName.textContent = data.fullName || data.username || 'Khách hàng';
        renderAvatarPreview(data.avatarUrl, data.fullName || data.username);

        bindGoogleMapPreview({
            inputId: 'prof-address',
            iframeId: 'prof-map-iframe',
            gpsBtnId: 'prof-gps-btn',
            defaultQuery: '29 Trần Đức Thảo, Đà Nẵng'
        });
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function handleAvatarUpload(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
        showToast('Vui lòng chọn tệp hình ảnh hợp lệ.', 'error');
        return;
    }
    if (file.size > 5 * 1024 * 1024) {
        showToast('Vui lòng chọn ảnh dung lượng dưới 5MB.', 'error');
        return;
    }

    renderAvatarPreview(URL.createObjectURL(file), fullnameInp.value);
    uploadMsg.textContent = 'Đang tải ảnh đại diện lên...';
    uploadMsg.className = 'text-[11px] font-semibold text-sky-600';

    try {
        const formData = new FormData();
        formData.append('file', file);
        const token = localStorage.getItem('laundry_token');
        const res = await fetch('/api/Files/upload', {
            method: 'POST',
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            body: formData
        });

        if (!res.ok) {
            throw new Error('Không thể tải ảnh lên.');
        }

        const data = await res.json();
        const uploadedUrl = data.filePath || data.url || data.path || (data.id ? `/api/Files/${data.id}` : '');
        if (!uploadedUrl) {
            throw new Error('Máy chủ không trả về đường dẫn ảnh.');
        }

        avatarUrlInp.value = uploadedUrl;
        renderAvatarPreview(uploadedUrl, fullnameInp.value);
        uploadMsg.textContent = 'Đã tải ảnh lên! Bấm "Lưu thay đổi hồ sơ" để hoàn tất.';
        uploadMsg.className = 'text-[11px] font-bold text-emerald-600';
    } catch (err) {
        uploadMsg.textContent = err.message;
        uploadMsg.className = 'text-[11px] font-bold text-rose-600';
        showToast(err.message, 'error');
    }
}

document.getElementById('prof-avatar-file')?.addEventListener('change', (event) => {
    handleAvatarUpload(event.target.files?.[0]);
});
document.getElementById('prof-avatar-file-btn')?.addEventListener('change', (event) => {
    handleAvatarUpload(event.target.files?.[0]);
});

document.getElementById('user-profile-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const btn = document.getElementById('btn-save-profile');
    btn.disabled = true;

    try {
        const payload = {
            fullName: fullnameInp.value.trim(),
            phoneNumber: phoneInp.value.trim(),
            address: addressInp.value.trim(),
            avatarUrl: avatarUrlInp.value.trim()
        };
        const res = await apiFetch('/Auth/profile', {
            method: 'PUT',
            body: JSON.stringify(payload)
        });

        const currentUser = getUser() || {};
        localStorage.setItem('laundry_user', JSON.stringify({
            ...currentUser,
            fullName: payload.fullName,
            phoneNumber: payload.phoneNumber,
            address: payload.address,
            avatarUrl: res.user?.avatarUrl || payload.avatarUrl
        }));

        saveCustomerProfile({
            fullName: payload.fullName,
            phoneNumber: payload.phoneNumber,
            address: payload.address
        });

        cardName.textContent = payload.fullName;
        renderAvatarPreview(res.user?.avatarUrl || payload.avatarUrl, payload.fullName);
        showToast(res.message || 'Đã lưu hồ sơ thành công!');
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        btn.disabled = false;
    }
});

loadUserProfile();
