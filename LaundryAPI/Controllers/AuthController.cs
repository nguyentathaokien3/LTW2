using LaundryAPI.DTOs;
using LaundryAPI.Data;
using LaundryAPI.Models;
using LaundryAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LaundryAPI.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly IAuthService _authService;
        private readonly IUserService _userService;
        private readonly AppDbContext _context;

        public AuthController(IAuthService authService, IUserService userService, AppDbContext context)
        {
            _authService = authService;
            _userService = userService;
            _context = context;
        }

        [AllowAnonymous]
        [HttpPost("register")]
        public async Task<ActionResult<UserResponseDto>> Register([FromBody] UserRegisterDto request)
        {
            var result = await _userService.RegisterAsync(request);
            if (!result.IsSuccess)
            {
                return BadRequest(new { message = result.Message });
            }

            return Ok(result.Data);
        }

        [AllowAnonymous]
        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] UserLoginDto dto)
        {
            var token = await _authService.LoginAsync(dto);
            if (string.IsNullOrEmpty(token))
            {
                return Unauthorized(new { message = "Tên đăng nhập hoặc mật khẩu không chính xác." });
            }

            return Ok(new { token });
        }

        [Authorize]
        [HttpGet("profile")]
        public async Task<IActionResult> GetProfile()
        {
            var username = User.Identity?.Name;
            var user = await _context.Users.FirstOrDefaultAsync(u => u.Username == username);
            if (user == null)
            {
                return NotFound(new { message = "Không tìm thấy tài khoản." });
            }

            return Ok(new
            {
                id = user.Id,
                username = user.Username,
                role = user.Role,
                fullName = user.FullName ?? user.Username,
                phoneNumber = user.PhoneNumber ?? "",
                address = user.Address ?? "",
                avatarUrl = user.AvatarUrl ?? ""
            });
        }

        [Authorize]
        [HttpPut("profile")]
        public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileDto dto)
        {
            var username = User.Identity?.Name;
            var user = await _context.Users.FirstOrDefaultAsync(u => u.Username == username);
            if (user == null)
            {
                return NotFound(new { message = "Không tìm thấy tài khoản." });
            }

            user.FullName = dto.FullName?.Trim();
            user.PhoneNumber = dto.PhoneNumber?.Trim();
            user.Address = dto.Address?.Trim();
            if (!string.IsNullOrWhiteSpace(dto.AvatarUrl))
            {
                user.AvatarUrl = dto.AvatarUrl.Trim();
            }

            if (!string.IsNullOrWhiteSpace(user.PhoneNumber))
            {
                var customer = await _context.Customers
                    .FirstOrDefaultAsync(c => c.PhoneNumber == user.PhoneNumber);
                customer ??= await _context.Customers
                    .FirstOrDefaultAsync(c => c.FullName == user.Username);

                if (customer == null)
                {
                    _context.Customers.Add(new Customer
                    {
                        FullName = user.FullName ?? user.Username,
                        PhoneNumber = user.PhoneNumber,
                        Address = user.Address ?? ""
                    });
                }
                else
                {
                    if (!string.IsNullOrWhiteSpace(user.FullName))
                    {
                        customer.FullName = user.FullName;
                    }

                    customer.PhoneNumber = user.PhoneNumber;
                    if (!string.IsNullOrWhiteSpace(user.Address))
                    {
                        customer.Address = user.Address;
                    }
                }
            }

            await _context.SaveChangesAsync();

            return Ok(new
            {
                message = "Đã cập nhật hồ sơ thành công!",
                user = new
                {
                    id = user.Id,
                    username = user.Username,
                    role = user.Role,
                    fullName = user.FullName ?? user.Username,
                    phoneNumber = user.PhoneNumber ?? "",
                    address = user.Address ?? "",
                    avatarUrl = user.AvatarUrl ?? ""
                }
            });
        }
    }
}