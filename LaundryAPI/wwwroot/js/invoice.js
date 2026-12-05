import { formatVND, showToast } from './api.js?v=20261129-payment-invoice';

function escapeHtml(value) {
    return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

export function printOrderInvoice(order) {
    if (!order.isPaid) {
        showToast('Hóa đơn chỉ có thể xuất sau khi cửa hàng xác nhận đã nhận tiền.', 'error');
        return;
    }

    const printWindow = window.open('', '_blank', 'width=900,height=700');
    if (!printWindow) {
        showToast('Trình duyệt đang chặn cửa sổ hóa đơn. Hãy cho phép cửa sổ bật lên rồi thử lại.', 'error');
        return;
    }

    const items = (order.items || []).map((item) => `
        <tr>
            <td>${escapeHtml(item.serviceName)}</td>
            <td class="number">${escapeHtml(item.quantity)} ${escapeHtml(item.unit)}</td>
            <td class="number">${formatVND(item.unitPrice)}</td>
            <td class="number">${formatVND(item.subTotal)}</td>
        </tr>
    `).join('');
    const issuedAt = new Date(order.createdAt);
    const issuedAtText = Number.isNaN(issuedAt.getTime()) ? '' : issuedAt.toLocaleString('vi-VN');
    const invoiceDateText = new Date().toLocaleString('vi-VN');
    const deliveryLabel = order.deliveryMethod === 'Shipper' ? 'Giao nhận tận nơi' : 'Khách mang đến tiệm';
    const serviceTotal = (order.items || []).reduce((sum, item) => sum + Number(item.subTotal || 0), 0);

    printWindow.document.write(`<!doctype html>
        <html lang="vi">
        <head>
            <meta charset="utf-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1" />
            <title>Hóa đơn ${escapeHtml(order.orderCode)}</title>
            <style>
                * { box-sizing: border-box; }
                body { margin: 0; padding: 32px; color: #1e293b; font: 14px Arial, sans-serif; }
                main { max-width: 760px; margin: auto; }
                h1 { margin: 0 0 6px; font-size: 24px; text-align: center; }
                .muted { color: #64748b; }
                .center { text-align: center; }
                .meta { display: flex; justify-content: space-between; gap: 20px; margin: 24px 0; }
                table { width: 100%; border-collapse: collapse; margin: 20px 0; }
                th, td { padding: 10px 8px; border-bottom: 1px solid #e2e8f0; text-align: left; }
                th { background: #f8fafc; }
                .number { text-align: right; white-space: nowrap; }
                .totals { width: min(100%, 340px); margin-left: auto; }
                .totals p { display: flex; justify-content: space-between; margin: 8px 0; }
                .grand-total { padding-top: 10px; border-top: 2px solid #1e293b; font-size: 18px; font-weight: 700; }
                .paid { margin: 20px 0; padding: 12px; border: 1px solid #86efac; border-radius: 8px; color: #166534; text-align: center; font-weight: 700; }
                @media print { body { padding: 0; } }
            </style>
            <script>window.addEventListener('load', () => window.print(), { once: true });</script>
        </head>
        <body>
            <main>
                <h1>HÓA ĐƠN THANH TOÁN</h1>
                <p class="center muted">Giặt Ủi 2H Đà Nẵng</p>
                <p class="center muted">29 Trần Đức Thảo, TP. Đà Nẵng • 0384 577 489</p>
                <div class="paid">THANH TOÁN THÀNH CÔNG</div>
                <div class="meta">
                    <div>
                        <p><b>Mã đơn:</b> ${escapeHtml(order.orderCode)}</p>
                        <p><b>Ngày đặt:</b> ${escapeHtml(issuedAtText)}</p>
                        <p><b>Ngày xuất hóa đơn:</b> ${escapeHtml(invoiceDateText)}</p>
                    </div>
                    <div>
                        <p><b>Khách hàng:</b> ${escapeHtml(order.customerName)}</p>
                        <p><b>Số điện thoại:</b> ${escapeHtml(order.customerPhone)}</p>
                        <p><b>Hình thức:</b> ${escapeHtml(deliveryLabel)}</p>
                    </div>
                </div>
                <table>
                    <thead>
                        <tr><th>Dịch vụ</th><th class="number">Số lượng</th><th class="number">Đơn giá</th><th class="number">Thành tiền</th></tr>
                    </thead>
                    <tbody>${items}</tbody>
                </table>
                <div class="totals">
                    <p><span>Tiền dịch vụ</span><b>${formatVND(serviceTotal)}</b></p>
                    <p><span>Phí giao nhận</span><b>${formatVND(order.shippingFee)}</b></p>
                    <p class="grand-total"><span>Tổng đã thanh toán</span><span>${formatVND(order.totalAmount)}</span></p>
                </div>
                <p class="center muted">Cảm ơn Quý khách đã sử dụng dịch vụ!</p>
            </main>
        </body>
        </html>`);
    printWindow.document.close();
}
