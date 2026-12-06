using LaundryAPI.Data;
using LaundryAPI.Models;
using Microsoft.EntityFrameworkCore;

namespace LaundryAPI.Repositories
{
    public class FileRepository : IFileRepository
    {
        private readonly AppDbContext _db;

        public FileRepository(AppDbContext db)
        {
            _db = db;
        }

        public async Task AddAsync(StoredFile file)
        {
            await _db.StoredFiles.AddAsync(file);
        }

        public async Task<StoredFile?> GetByIdAsync(int id)
        {
            return await _db.StoredFiles.FirstOrDefaultAsync(f => f.Id == id);
        }

        public async Task<bool> SaveChangesAsync()
        {
            return await _db.SaveChangesAsync() > 0;
        }
    }
}