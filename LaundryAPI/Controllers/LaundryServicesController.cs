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
    public class LaundryServicesController : ControllerBase
    {
        private readonly ILaundryServiceService _serviceManager;

        public LaundryServicesController(ILaundryServiceService serviceManager)
        {
            _serviceManager = serviceManager;
        }

        [AllowAnonymous] // Khách chưa đăng nhập vẫn xem được bảng giá
        [HttpGet]
        public async Task<ActionResult<PagedResult<LaundryServiceResponseDto>>> GetAll(
            [FromQuery] ServiceQueryParameters queryParams)
        {
            var result = await _serviceManager.GetAllAsync(queryParams);
            return Ok(result);
        }

        [AllowAnonymous] // Khách chưa đăng nhập vẫn xem được chi tiết dịch vụ
        [HttpGet("{id:int}")]
        public async Task<ActionResult<LaundryServiceResponseDto>> GetById(int id)
        {
            var result = await _serviceManager.GetByIdAsync(id);
            return Ok(result);
        }

        [Authorize(Roles = "Admin")]
        [HttpPost]
        public async Task<ActionResult<LaundryServiceResponseDto>> Create(
            [FromBody] LaundryServiceRequestDto request)
        {
            var created = await _serviceManager.CreateAsync(request);
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
        }

        [Authorize(Roles = "Admin")]
        [HttpPut("{id:int}")]
        public async Task<ActionResult<LaundryServiceResponseDto>> Update(
            int id, [FromBody] LaundryServiceRequestDto request)
        {
            var updated = await _serviceManager.UpdateAsync(id, request);
            return Ok(updated);
        }

        [Authorize(Roles = "Admin")]
        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id)
        {
            await _serviceManager.DeleteAsync(id);
            return Ok(new { message = $"Đã xóa dịch vụ Id = {id}." });
        }
    }
}