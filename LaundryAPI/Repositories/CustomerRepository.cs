using LaundryAPI.Data;
using LaundryAPI.DTOs.Common;
using LaundryAPI.Models;
using Microsoft.EntityFrameworkCore;

namespace LaundryAPI.Repositories
{
    public class CustomerRepository : ICustomerRepository
    {
        private readonly AppDbContext _db;

        public CustomerRepository(AppDbContext db)
        {
            _db = db;
        }

        public async Task<PagedResult<Customer>> GetAllAsync(CustomerQueryParameters queryParams)
        {
            var query = _db.Customers
                .AsNoTracking()
                .Include(c => c.Orders)
                .AsQueryable();

            // 1. Search
            if (!string.IsNullOrWhiteSpace(queryParams.SearchTerm))
            {
                var term = queryParams.SearchTerm.Trim().ToLower();
                query = query.Where(c =>
                    c.FullName.ToLower().Contains(term) ||
                    c.PhoneNumber.Contains(term) ||
                    (c.Address != null && c.Address.ToLower().Contains(term)));
            }

            // 2. Sorting
            query = queryParams.SortBy?.ToLower() switch
            {
                "fullname" => queryParams.IsDescending
                    ? query.OrderByDescending(c => c.FullName)
                    : query.OrderBy(c => c.FullName),
                "totalorders" => queryParams.IsDescending
                    ? query.OrderByDescending(c => c.Orders.Count)
                    : query.OrderBy(c => c.Orders.Count),
                _ => queryParams.IsDescending
                    ? query.OrderByDescending(c => c.CreatedAt)
                    : query.OrderBy(c => c.CreatedAt)
            };

            // 3. Count
            var totalCount = await query.CountAsync();

            // 4. Pagination
            var items = await query
                .Skip((queryParams.PageNumber - 1) * queryParams.PageSize)
                .Take(queryParams.PageSize)
                .ToListAsync();

            return new PagedResult<Customer>(items, totalCount, queryParams.PageNumber, queryParams.PageSize);
        }

        public async Task<Customer?> GetByIdAsync(int id)
        {
            return await _db.Customers
                .Include(c => c.Orders)
                .FirstOrDefaultAsync(c => c.Id == id);
        }

        public async Task<bool> ExistsByPhoneAsync(string phoneNumber, int? excludeId = null)
        {
            var normalized = phoneNumber.Trim();
            return await _db.Customers.AnyAsync(c =>
                c.PhoneNumber == normalized &&
                (!excludeId.HasValue || c.Id != excludeId.Value));
        }

        public async Task<bool> HasOrdersAsync(int customerId)
        {
            return await _db.Orders.AnyAsync(o => o.CustomerId == customerId);
        }

        public async Task AddAsync(Customer customer)
        {
            await _db.Customers.AddAsync(customer);
        }

        public void Update(Customer customer)
        {
            _db.Customers.Update(customer);
        }

        public void Delete(Customer customer)
        {
            _db.Customers.Remove(customer);
        }

        public async Task<bool> SaveChangesAsync()
        {
            return await _db.SaveChangesAsync() > 0;
        }
    }
}