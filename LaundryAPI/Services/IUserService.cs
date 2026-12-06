using LaundryAPI.DTOs;
using LaundryAPI.DTOs.Common;

namespace LaundryAPI.Services
{
    public interface IUserService
    {
        Task<PagedResult<UserResponseDto>> GetAllAsync(UserQueryParameters queryParams);
        Task<UserResponseDto?> GetByIdAsync(int id);
        Task<(bool IsSuccess, string Message, UserResponseDto? Data)> RegisterAsync(UserRegisterDto request);
        Task<(bool IsSuccess, string Message)> UpdateAsync(int id, UserRegisterDto request);
        Task<(bool IsSuccess, string Message)> DeleteAsync(int id);
    }
}