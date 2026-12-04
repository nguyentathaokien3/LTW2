using System.Security.Claims;
using LaundryAPI.Data;
using LaundryAPI.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LaundryAPI.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class ChatController : ControllerBase
    {
        private readonly AppDbContext _context;

        public ChatController(AppDbContext context)
        {
            _context = context;
        }

        // 1. Khách hàng lấy toàn bộ lịch sử chat của chính mình
        [HttpGet("my-messages")]
        public async Task<IActionResult> GetMyMessages()
        {
            var username = User.Identity?.Name;
            if (string.IsNullOrEmpty(username)) return Unauthorized();

            var messages = await _context.ChatMessages
                .Where(m => m.CustomerUsername == username)
                .OrderBy(m => m.CreatedAt)
                .ToListAsync();

            // Đánh dấu tin nhắn từ Admin là đã đọc
            var unreadAdminMsgs = messages.Where(m => m.SenderRole == "Admin" && !m.IsRead).ToList();
            if (unreadAdminMsgs.Any())
            {
                unreadAdminMsgs.ForEach(m => m.IsRead = true);
                await _context.SaveChangesAsync();
            }

            return Ok(messages);
        }

        // 2. Khách hàng gửi tin cho Admin HOẶC Admin trả lời cho một khách hàng
        [HttpPost("send")]
        public async Task<IActionResult> SendMessage([FromBody] SendChatDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Content))
                return BadRequest(new { message = "Nội dung tin nhắn không được để trống." });

            var currentUsername = User.Identity?.Name ?? string.Empty;
            var isAdmin = User.IsInRole("Admin");

            var targetCustomer = isAdmin ? dto.CustomerUsername?.Trim() : currentUsername;
            if (string.IsNullOrEmpty(targetCustomer))
                return BadRequest(new { message = "Thiếu thông tin khách hàng nhận tin." });

            var now = DateTime.UtcNow;
            var msg = new ChatMessage
            {
                CustomerUsername = targetCustomer,
                SenderRole = isAdmin ? "Admin" : "User",
                Content = dto.Content.Trim(),
                IsRead = false,
                CreatedAt = now
            };

            _context.ChatMessages.Add(msg);

            if (!isAdmin)
            {
                var autoReply = GenerateAutoReply(dto.Content);
                _context.ChatMessages.Add(new ChatMessage
                {
                    CustomerUsername = targetCustomer,
                    SenderRole = "Admin",
                    Content = autoReply,
                    IsRead = true,
                    CreatedAt = now.AddMilliseconds(500)
                });
            }

            await _context.SaveChangesAsync();

            return Ok(msg);
        }

        private static string GenerateAutoReply(string userMessage)
        {
            var text = userMessage.Trim().ToLowerInvariant();

            if (text.Contains("giá") || text.Contains("bao nhiêu") || text.Contains("bảng giá"))
            {
                return "🤖 [Trả lời tự động] Bảng giá Giặt Ủi 2H Đà Nẵng: Giặt và sấy lấy liền 30.000đ/Kg, giặt tay áo quần cao cấp 100.000đ/Kg, giặt giày 50.000đ/Kg và giặt chăn ga gối 30.000đ/Kg. Bạn xem chi tiết tại mục Bảng giá hoặc đặt lịch trực tiếp trên web nhé!";
            }

            if (text.Contains("ship") || text.Contains("giao") || text.Contains("nhận đồ") || text.Contains("tận nơi"))
            {
                return "🤖 [Trả lời tự động] Tiệm hỗ trợ Shipper nhận & giao tận nơi 2 chiều tại Đà Nẵng với phụ phí chỉ 15.000đ/đơn (Miễn phí nếu bạn mang trực tiếp tới tiệm).";
            }

            if (text.Contains("địa chỉ") || text.Contains("ở đâu") || text.Contains("giờ") || text.Contains("mở cửa"))
            {
                return "🤖 [Trả lời tự động] Cơ sở Giặt Ủi 2H ở tại 29 Trần Đức Thảo, TP. Đà Nẵng (Mở cửa 07:00 – 22:00 hàng ngày, nhận giặt lấy liền trong 2 giờ).";
            }

            if (text.Contains("đơn") || text.Contains("kiểm tra") || text.Contains("xong chưa"))
            {
                return "🤖 [Trả lời tự động] Bạn có thể xem tiến độ giặt sấy và ảnh chụp cân ký thực tế tại mục 'Đơn hàng của tôi' trên thanh menu nhé!";
            }

            return "🤖 [Trả lời tự động] Chào bạn! Giặt Ủi 2H Đà Nẵng đã nhận được tin nhắn và sẽ phản hồi trực tiếp cho bạn trong giây lát. Cần hỗ trợ gấp bạn gọi Hotline/Zalo: 0384 577 489 ạ!";
        }

        // 3. Admin lấy danh sách các cuộc hội thoại theo từng khách hàng
        [HttpGet("conversations")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> GetConversations()
        {
            var allMessages = await _context.ChatMessages
                .OrderByDescending(m => m.CreatedAt)
                .ToListAsync();

            var conversations = allMessages
                .GroupBy(m => m.CustomerUsername)
                .Select(g =>
                {
                    var latest = g.First();
                    return new
                    {
                        customerUsername = g.Key,
                        lastMessage = latest.Content,
                        lastSender = latest.SenderRole,
                        lastTime = latest.CreatedAt,
                        unreadCount = g.Count(x => x.SenderRole == "User" && !x.IsRead)
                    };
                })
                .OrderByDescending(c => c.lastTime)
                .ToList();

            return Ok(conversations);
        }

        // 4. Admin mở xem chi tiết tin nhắn với một khách hàng
        [HttpGet("messages/{customerUsername}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> GetCustomerMessages(string customerUsername)
        {
            var messages = await _context.ChatMessages
                .Where(m => m.CustomerUsername == customerUsername)
                .OrderBy(m => m.CreatedAt)
                .ToListAsync();

            var unreadUserMsgs = messages.Where(m => m.SenderRole == "User" && !m.IsRead).ToList();
            if (unreadUserMsgs.Any())
            {
                unreadUserMsgs.ForEach(m => m.IsRead = true);
                await _context.SaveChangesAsync();
            }

            return Ok(messages);
        }
    }

    public class SendChatDto
    {
        public string? CustomerUsername { get; set; }
        public string Content { get; set; } = string.Empty;
    }
}