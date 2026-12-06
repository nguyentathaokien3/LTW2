using LaundryAPI.DTOs;
using LaundryAPI.DTOs.Common;

namespace LaundryAPI.Services
{
    public interface ICustomerService
    {
        Task<PagedResult<CustomerResponseDto>> GetAllAsync(CustomerQueryParameters queryParams);
        Task<CustomerResponseDto> GetByIdAsync(int id);
        Task<CustomerResponseDto> CreateAsync(CustomerRequestDto request);
        Task<CustomerResponseDto> UpdateAsync(int id, CustomerRequestDto request);
        Task DeleteAsync(int id);
    }
}