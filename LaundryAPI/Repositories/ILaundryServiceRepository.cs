using LaundryAPI.DTOs.Common;
using LaundryAPI.Models;

namespace LaundryAPI.Repositories
{
    public interface ILaundryServiceRepository
    {
        Task<PagedResult<LaundryService>> GetAllAsync(ServiceQueryParameters queryParams);
        Task<LaundryService?> GetByIdAsync(int id);
        Task<List<LaundryService>> GetByIdsAsync(List<int> ids);
        Task<bool> ExistsByNameAsync(string serviceName, int? excludeId = null);
        Task AddAsync(LaundryService service);
        void Update(LaundryService service);
        void Delete(LaundryService service);
        Task<bool> SaveChangesAsync();
    }
}