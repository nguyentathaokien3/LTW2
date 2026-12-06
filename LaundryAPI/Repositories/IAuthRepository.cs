using LaundryAPI.Models;

namespace LaundryAPI.Repositories
{
    public interface IAuthRepository
    {
        Task<User?> GetUserByUsernameAsync(string username);
    }
}