using LaundryAPI.DTOs;
using LaundryAPI.DTOs.Common;

namespace LaundryAPI.Services
{
    public interface ILaundryServiceService
    {
        Task<PagedResult<LaundryServiceResponseDto>> GetAllAsync(ServiceQueryParameters queryParams);
        Task<LaundryServiceResponseDto> GetByIdAsync(int id);
        Task<LaundryServiceResponseDto> CreateAsync(LaundryServiceRequestDto request);
        Task<LaundryServiceResponseDto> UpdateAsync(int id, LaundryServiceRequestDto request);
        Task DeleteAsync(int id);
    }
}