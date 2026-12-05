import { showToast } from './api.js?v=20261129-session-12h';
import { initLayout } from './layout.js?v=20261207-profile-menu-v1';

initLayout('contact');

document.getElementById('contact-form')?.addEventListener('submit', (e) => {
    e.preventDefault();

    const name = document.getElementById('ct-name').value.trim();
    const phone = document.getElementById('ct-phone').value.trim();
    const topic = document.getElementById('ct-topic').value;

    showToast(
        `Cảm ơn <b>${name}</b>! Yêu cầu "<b>${topic}</b>" đã được ghi nhận. Nhân viên Giặt Ủi 2H sẽ liên hệ qua số <b>${phone}</b> ngay.`
    );

    e.target.reset();
});