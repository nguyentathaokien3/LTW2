using LaundryAPI.DTOs;

namespace LaundryAPI.Services
{
    public interface IAuthService
    {
        Task<string?> LoginAsync(UserLoginDto dto);
    }
}