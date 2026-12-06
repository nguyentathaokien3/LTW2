using LaundryAPI.Models;

namespace LaundryAPI.Repositories
{
    public interface IFileRepository
    {
        Task AddAsync(StoredFile file);
        Task<StoredFile?> GetByIdAsync(int id);
        Task<bool> SaveChangesAsync();
    }
}