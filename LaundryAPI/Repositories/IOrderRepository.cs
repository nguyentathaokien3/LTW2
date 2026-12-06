using LaundryAPI.DTOs.Common;
using LaundryAPI.Models;

namespace LaundryAPI.Repositories
{
    public interface IOrderRepository
    {
        Task<PagedResult<Order>> GetAllAsync(OrderQueryParameters queryParams);
        Task<PagedResult<Order>> GetByStaffUserIdAsync(OrderQueryParameters queryParams, int staffUserId);
        Task<Order?> GetByIdWithDetailsAsync(int id, CancellationToken cancellationToken = default);
        Task<bool> CustomerExistsAsync(int customerId);
        Task AddAsync(Order order);
        void Update(Order order);
        Task<bool> SaveChangesAsync(CancellationToken cancellationToken = default);
    }
}