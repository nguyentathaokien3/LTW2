using LaundryAPI.Data;
using LaundryAPI.DTOs.Common;
using LaundryAPI.Models;
using Microsoft.EntityFrameworkCore;

namespace LaundryAPI.Repositories
{
    public class OrderRepository : IOrderRepository
    {
        private readonly AppDbContext _db;

        public OrderRepository(AppDbContext db)
        {
            _db = db;
        }

        public async Task<PagedResult<Order>> GetAllAsync(OrderQueryParameters queryParams)
        {
            return await GetPagedOrdersAsync(CreateOrderQuery(), queryParams);
        }

        public async Task<PagedResult<Order>> GetByStaffUserIdAsync(
            OrderQueryParameters queryParams, int staffUserId)
        {
            var query = CreateOrderQuery().Where(o => o.StaffUserId == staffUserId);
            return await GetPagedOrdersAsync(query, queryParams);
        }

        private IQueryable<Order> CreateOrderQuery()
        {
            return _db.Orders
                .AsNoTracking()
                .Include(o => o.Customer)
                .Include(o => o.OrderDetails)
                    .ThenInclude(od => od.LaundryService);
        }

        private static async Task<PagedResult<Order>> GetPagedOrdersAsync(
            IQueryable<Order> query, OrderQueryParameters queryParams)
        {
            if (!string.IsNullOrWhiteSpace(queryParams.SearchTerm))
            {
                var term = queryParams.SearchTerm.Trim().ToLower();
                query = query.Where(o =>
                    o.OrderCode.ToLower().Contains(term) ||
                    (o.Customer != null && (
                        o.Customer.FullName.ToLower().Contains(term) ||
                        o.Customer.PhoneNumber.Contains(term))));
            }

            if (!string.IsNullOrWhiteSpace(queryParams.Status))
            {
                query = query.Where(o => o.Status.ToLower() == queryParams.Status.Trim().ToLower());
            }

            if (queryParams.IsPaid.HasValue)
            {
                query = query.Where(o => o.IsPaid == queryParams.IsPaid.Value);
            }

            query = queryParams.SortBy?.ToLower() switch
            {
                "totalamount" => queryParams.IsDescending
                    ? query.OrderByDescending(o => o.TotalAmount)
                    : query.OrderBy(o => o.TotalAmount),
                _ => queryParams.IsDescending
                    ? query.OrderByDescending(o => o.CreatedAt)
                    : query.OrderBy(o => o.CreatedAt)
            };

            var totalCount = await query.CountAsync();

            var items = await query
                .Skip((queryParams.PageNumber - 1) * queryParams.PageSize)
                .Take(queryParams.PageSize)
                .ToListAsync();

            return new PagedResult<Order>(items, totalCount, queryParams.PageNumber, queryParams.PageSize);
        }

        public async Task<Order?> GetByIdWithDetailsAsync(int id, CancellationToken cancellationToken = default)
        {
            return await _db.Orders
                .Include(o => o.Customer)
                .Include(o => o.OrderDetails)
                    .ThenInclude(od => od.LaundryService)
                .FirstOrDefaultAsync(o => o.Id == id, cancellationToken);
        }

        public async Task<bool> CustomerExistsAsync(int customerId)
        {
            return await _db.Customers.AnyAsync(c => c.Id == customerId);
        }

        public async Task AddAsync(Order order)
        {
            await _db.Orders.AddAsync(order);
        }

        public void Update(Order order)
        {
            _db.Orders.Update(order);
        }

        public async Task<bool> SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            return await _db.SaveChangesAsync(cancellationToken) > 0;
        }
    }
}