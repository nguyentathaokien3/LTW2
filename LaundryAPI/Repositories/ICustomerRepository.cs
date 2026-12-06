using LaundryAPI.DTOs.Common;
using LaundryAPI.Models;

namespace LaundryAPI.Repositories
{
    public interface ICustomerRepository
    {
        Task<PagedResult<Customer>> GetAllAsync(CustomerQueryParameters queryParams);
        Task<Customer?> GetByIdAsync(int id);
        Task<bool> ExistsByPhoneAsync(string phoneNumber, int? excludeId = null);
        Task<bool> HasOrdersAsync(int customerId);
        Task AddAsync(Customer customer);
        void Update(Customer customer);
        void Delete(Customer customer);
        Task<bool> SaveChangesAsync();
    }
}