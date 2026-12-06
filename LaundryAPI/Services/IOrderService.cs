using LaundryAPI.DTOs;
using LaundryAPI.DTOs.Common;

namespace LaundryAPI.Services
{
    public interface IOrderService
    {
        Task<PagedResult<OrderResponseDto>> GetAllAsync(OrderQueryParameters queryParams);
        Task<PagedResult<OrderResponseDto>> GetMyOrdersAsync(OrderQueryParameters queryParams, int userId);
        Task<OrderResponseDto> GetByIdAsync(int id);
        Task<OrderResponseDto> CreateOrderAsync(OrderCreateDto request, int? staffUserId);
        Task<OrderResponseDto> UpdateStatusAsync(int id, OrderStatusUpdateDto request);
        Task<OrderResponseDto> MarkAsPaidAsync(int id, CancellationToken cancellationToken);
        Task<OrderResponseDto> UpdateWeighingAsync(int id, OrderWeighingDto request);
    }
}