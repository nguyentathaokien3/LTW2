using LaundryAPI.Data;
using LaundryAPI.DTOs.Common;
using LaundryAPI.Models;
using Microsoft.EntityFrameworkCore;

namespace LaundryAPI.Repositories
{
    public class LaundryServiceRepository : ILaundryServiceRepository
    {
        private readonly AppDbContext _db;

        public LaundryServiceRepository(AppDbContext db)
        {
            _db = db;
        }

        public async Task<PagedResult<LaundryService>> GetAllAsync(ServiceQueryParameters queryParams)
        {
            var query = _db.LaundryServices.AsNoTracking().AsQueryable();

            if (!string.IsNullOrWhiteSpace(queryParams.SearchTerm))
            {
                var term = queryParams.SearchTerm.Trim().ToLower();
                query = query.Where(s => s.ServiceName.ToLower().Contains(term)
                                      || (s.Description != null && s.Description.ToLower().Contains(term)));
            }

            if (!string.IsNullOrWhiteSpace(queryParams.Unit))
            {
                query = query.Where(s => s.Unit.ToLower() == queryParams.Unit.Trim().ToLower());
            }

            if (queryParams.IsActive.HasValue)
            {
                query = query.Where(s => s.IsActive == queryParams.IsActive.Value);
            }

            query = queryParams.SortBy?.ToLower() switch
            {
                "price" => queryParams.IsDescending
                    ? query.OrderByDescending(s => s.Price)
                    : query.OrderBy(s => s.Price),
                _ => queryParams.IsDescending
                    ? query.OrderByDescending(s => s.ServiceName)
                    : query.OrderBy(s => s.ServiceName)
            };

            var totalCount = await query.CountAsync();

            var items = await query
                .Skip((queryParams.PageNumber - 1) * queryParams.PageSize)
                .Take(queryParams.PageSize)
                .ToListAsync();

            return new PagedResult<LaundryService>(items, totalCount, queryParams.PageNumber, queryParams.PageSize);
        }

        public async Task<LaundryService?> GetByIdAsync(int id)
        {
            return await _db.LaundryServices.FirstOrDefaultAsync(s => s.Id == id);
        }

        public async Task<List<LaundryService>> GetByIdsAsync(List<int> ids)
        {
            return await _db.LaundryServices
                .Where(s => ids.Contains(s.Id))
                .ToListAsync();
        }

        public async Task<bool> ExistsByNameAsync(string serviceName, int? excludeId = null)
        {
            var normalized = serviceName.Trim().ToLower();
            return await _db.LaundryServices.AnyAsync(s =>
                s.ServiceName.ToLower() == normalized &&
                (!excludeId.HasValue || s.Id != excludeId.Value));
        }

        public async Task AddAsync(LaundryService service)
        {
            await _db.LaundryServices.AddAsync(service);
        }

        public void Update(LaundryService service)
        {
            _db.LaundryServices.Update(service);
        }

        public void Delete(LaundryService service)
        {
            _db.LaundryServices.Remove(service);
        }

        public async Task<bool> SaveChangesAsync()
        {
            return await _db.SaveChangesAsync() > 0;
        }
    }
}