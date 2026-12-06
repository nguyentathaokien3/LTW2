using LaundryAPI.DTOs;
using LaundryAPI.DTOs.Common;
using LaundryAPI.Data;
using LaundryAPI.Models;
using LaundryAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LaundryAPI.Controllers
{
    [Authorize]
    [ApiController]
    [Route("api/[controller]")]
    public class CustomersController : ControllerBase
    {
        private readonly ICustomerService _customerService;
        private readonly AppDbContext _context;

        public CustomersController(ICustomerService customerService, AppDbContext context)
        {
            _customerService = customerService;
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<PagedResult<CustomerResponseDto>>> GetAll(
            [FromQuery] CustomerQueryParameters queryParams)
        {
            var result = await _customerService.GetAllAsync(queryParams);
            return Ok(result);
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<CustomerResponseDto>> GetById(int id)
        {
            var result = await _customerService.GetByIdAsync(id);
            return Ok(result);
        }

        [HttpPost]
        public async Task<ActionResult<CustomerResponseDto>> Create(
            [FromBody] CustomerRequestDto request)
        {
            var created = await _customerService.CreateAsync(request);
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
        }

        [HttpPut("{id:int}")]
        public async Task<ActionResult<CustomerResponseDto>> Update(
            int id, [FromBody] CustomerRequestDto request)
        {
            var updated = await _customerService.UpdateAsync(id, request);
            return Ok(updated);
        }

        [Authorize(Roles = "Admin")]
        [HttpGet("admin-all")]
        public async Task<IActionResult> GetAllForAdmin()
        {
            var users = await _context.Users
                .AsNoTracking()
                .Where(user => user.Role == "User")
                .ToListAsync();
            var customers = await _context.Customers
                .AsNoTracking()
                .ToListAsync();
            var orders = await _context.Orders
                .AsNoTracking()
                .Select(order => new
                {
                    order.CustomerId,
                    CustomerName = order.Customer == null ? "" : order.Customer.FullName,
                    CustomerPhone = order.Customer == null ? "" : order.Customer.PhoneNumber,
                    order.TotalAmount,
                    order.Status
                })
                .ToListAsync();

            var result = users.Select(user =>
            {
                var matchedCustomer = string.IsNullOrEmpty(user.PhoneNumber)
                    ? null
                    : customers.FirstOrDefault(customer => customer.PhoneNumber == user.PhoneNumber);
                matchedCustomer ??= customers.FirstOrDefault(customer =>
                    customer.FullName == user.FullName ||
                    customer.FullName == user.Username);

                var userOrders = orders.Where(order =>
                    (matchedCustomer != null && order.CustomerId == matchedCustomer.Id) ||
                    (!string.IsNullOrEmpty(user.PhoneNumber) && order.CustomerPhone == user.PhoneNumber) ||
                    order.CustomerName == user.FullName ||
                    order.CustomerName == user.Username);

                return new
                {
                    userId = user.Id,
                    customerId = matchedCustomer?.Id ?? 0,
                    username = user.Username,
                    fullName = !string.IsNullOrWhiteSpace(user.FullName)
                        ? user.FullName
                        : (matchedCustomer?.FullName ?? user.Username),
                    phoneNumber = !string.IsNullOrWhiteSpace(user.PhoneNumber)
                        ? user.PhoneNumber
                        : (matchedCustomer?.PhoneNumber ?? ""),
                    address = !string.IsNullOrWhiteSpace(user.Address)
                        ? user.Address
                        : (matchedCustomer?.Address ?? ""),
                    avatarUrl = user.AvatarUrl ?? "",
                    totalOrders = userOrders.Count(),
                    totalSpent = userOrders
                        .Where(order => order.Status != "Cancelled")
                        .Sum(order => order.TotalAmount)
                };
            }).ToList();

            return Ok(result);
        }

        [Authorize(Roles = "Admin")]
        [HttpPut("admin-update/{userId:int}")]
        public async Task<IActionResult> AdminUpdateUser(
            int userId, [FromBody] AdminUpdateCustomerDto dto)
        {
            var user = await _context.Users.FindAsync(userId);
            if (user == null || user.Role != "User")
            {
                return NotFound(new { message = "Không tìm thấy tài khoản khách hàng." });
            }

            var oldPhone = user.PhoneNumber;
            var newPhone = dto.PhoneNumber.Trim();
            var customerByOldPhone = string.IsNullOrWhiteSpace(oldPhone)
                ? null
                : await _context.Customers.FirstOrDefaultAsync(customer => customer.PhoneNumber == oldPhone);
            var customerByNewPhone = await _context.Customers
                .FirstOrDefaultAsync(customer => customer.PhoneNumber == newPhone);

            if (customerByOldPhone != null &&
                customerByNewPhone != null &&
                customerByOldPhone.Id != customerByNewPhone.Id)
            {
                return Conflict(new { message = "Số điện thoại này đã được gán cho khách hàng khác." });
            }

            user.FullName = dto.FullName.Trim();
            user.PhoneNumber = newPhone;
            user.Address = dto.Address?.Trim();

            var customer = customerByOldPhone ?? customerByNewPhone;
            if (customer == null)
            {
                _context.Customers.Add(new Customer
                {
                    FullName = user.FullName,
                    PhoneNumber = newPhone,
                    Address = user.Address ?? ""
                });
            }
            else
            {
                customer.FullName = user.FullName;
                customer.PhoneNumber = newPhone;
                customer.Address = user.Address ?? "";
            }

            await _context.SaveChangesAsync();
            return Ok(new { message = "Đã cập nhật đầy đủ hồ sơ khách hàng!" });
        }

        [Authorize(Roles = "Admin")]
        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id)
        {
            await _customerService.DeleteAsync(id);
            return Ok(new { message = $"Đã xóa khách hàng Id = {id}." });
        }
    }
}