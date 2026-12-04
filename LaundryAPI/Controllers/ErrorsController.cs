using LaundryAPI.Exceptions;
using Microsoft.AspNetCore.Mvc;

namespace LaundryAPI.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ErrorsController : ControllerBase
    {
        [HttpGet("not-found")]
        public IActionResult GetNotFound()
        {
            throw new NotFoundException("Không tìm thấy dữ liệu yêu cầu.");
        }

        [HttpGet("bad-request")]
        public IActionResult GetBadRequest()
        {
            throw new BadRequestException("Dữ liệu gửi lên không hợp lệ.");
        }

        [HttpGet("unauthorized")]
        public IActionResult GetUnauthorized()
        {
            throw new UnauthorizedException("Bạn không có quyền thực hiện thao tác này.");
        }

        [HttpGet("server-error")]
        public IActionResult GetServerError()
        {
            throw new Exception("Lỗi hệ thống giả lập ngoài ý muốn!");
        }
    }
}