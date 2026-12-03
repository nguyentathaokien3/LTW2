using System.Security.Claims;
using LaundryAPI.DTOs;
using LaundryAPI.DTOs.Common;
using LaundryAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LaundryAPI.Controllers
{
    [Authorize]
    [ApiController]
    [Route("api/[controller]")]
    public class OrdersController : ControllerBase
    {
        private readonly IOrderService _orderService;

        public OrdersController(IOrderService orderService)
        {
            _orderService = orderService;
        }

        [HttpGet]
        public async Task<ActionResult<PagedResult<OrderResponseDto>>> GetAll(
            [FromQuery] OrderQueryParameters queryParams)
        {
            var result = await _orderService.GetAllAsync(queryParams);
            return Ok(result);
        }

        [HttpGet("mine")]
        public async Task<ActionResult<PagedResult<OrderResponseDto>>> GetMyOrders(
            [FromQuery] OrderQueryParameters queryParams)
        {
            var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!int.TryParse(userIdClaim, out var userId))
                return Unauthorized(new { message = "Không xác định được tài khoản hiện tại." });

            var result = await _orderService.GetMyOrdersAsync(queryParams, userId);
            return Ok(result);
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<OrderResponseDto>> GetById(int id)
        {
            var result = await _orderService.GetByIdAsync(id);
            return Ok(result);
        }

        [HttpPost]
        public async Task<ActionResult<OrderResponseDto>> Create([FromBody] OrderCreateDto request)
        {
            var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
            int? staffUserId = int.TryParse(userIdClaim, out var parsedId) ? parsedId : null;

            var created = await _orderService.CreateOrderAsync(request, staffUserId);
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
        }

        [HttpPatch("{id:int}/status")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult<OrderResponseDto>> UpdateStatus(
            int id, [FromBody] OrderStatusUpdateDto request)
        {
            var updated = await _orderService.UpdateStatusAsync(id, request);
            return Ok(updated);
        }

        [HttpPatch("{id:int}/payment")]
        [Authorize(Roles = "Admin")]
        [ProducesResponseType(typeof(OrderResponseDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<ActionResult<OrderResponseDto>> ConfirmPayment(
            int id, CancellationToken cancellationToken)
        {
            var updated = await _orderService.MarkAsPaidAsync(id, cancellationToken);
            return Ok(updated);
        }

        [HttpPatch("{id:int}/weighing")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> UpdateWeighing(int id, [FromBody] OrderWeighingDto request)
        {
            var updated = await _orderService.UpdateWeighingAsync(id, request);
            return Ok(new
            {
                message = "Đã lưu số ký thực tế và ảnh cân đồ!",
                totalAmount = updated.TotalAmount,
                weightImageUrl = updated.WeightImageUrl,
                status = updated.Status
            });
        }
    }
}