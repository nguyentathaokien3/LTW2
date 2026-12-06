using LaundryAPI.DTOs;
using LaundryAPI.DTOs.Common;
using LaundryAPI.Exceptions;
using LaundryAPI.Models;
using LaundryAPI.Repositories;

namespace LaundryAPI.Services
{
    public class OrderService : IOrderService
    {
        private readonly IOrderRepository _orderRepo;
        private readonly ILaundryServiceRepository _serviceRepo;

        private const decimal ShipperFee = 15000m;
        private static readonly string[] ValidStatuses =
            ["Pending", "Washing", "Ready", "Completed", "Cancelled"];

        public OrderService(IOrderRepository orderRepo, ILaundryServiceRepository serviceRepo)
        {
            _orderRepo = orderRepo;
            _serviceRepo = serviceRepo;
        }

        public async Task<PagedResult<OrderResponseDto>> GetAllAsync(OrderQueryParameters queryParams)
        {
            var paged = await _orderRepo.GetAllAsync(queryParams);
            return MapPagedResult(paged);
        }

        public async Task<PagedResult<OrderResponseDto>> GetMyOrdersAsync(
            OrderQueryParameters queryParams, int userId)
        {
            var paged = await _orderRepo.GetByStaffUserIdAsync(queryParams, userId);
            return MapPagedResult(paged);
        }

        private static PagedResult<OrderResponseDto> MapPagedResult(PagedResult<Order> paged)
        {
            var mapped = paged.Items.Select(MapToDto).ToList();
            return new PagedResult<OrderResponseDto>(
                mapped, paged.TotalCount, paged.PageNumber, paged.PageSize);
        }

        public async Task<OrderResponseDto> GetByIdAsync(int id)
        {
            var order = await _orderRepo.GetByIdWithDetailsAsync(id);
            if (order == null)
                throw new NotFoundException($"Không tìm thấy đơn hàng có Id = {id}.");

            return MapToDto(order);
        }

        public async Task<OrderResponseDto> CreateOrderAsync(OrderCreateDto request, int? staffUserId)
        {
            if (request.Items == null || request.Items.Count == 0)
                throw new BadRequestException("Đơn hàng phải có ít nhất một dịch vụ giặt.");

            if (request.ShippingFee < 0)
                throw new BadRequestException("Phí giao hàng không thể nhỏ hơn 0.");

            var expectedShippingFee = request.DeliveryMethod == "Shipper" ? ShipperFee : 0m;
            if (request.ShippingFee != expectedShippingFee)
                throw new BadRequestException($"Phí giao nhận không hợp lệ. Phí áp dụng hiện tại là {expectedShippingFee:N0}đ.");

            if (!await _orderRepo.CustomerExistsAsync(request.CustomerId))
                throw new NotFoundException($"Không tìm thấy khách hàng có Id = {request.CustomerId}.");

            // Gom nhóm nếu client gửi trùng LaundryServiceId nhiều dòng
            var groupedItems = request.Items
                .GroupBy(i => i.LaundryServiceId)
                .Select(g => new
                {
                    LaundryServiceId = g.Key,
                    Quantity = g.Sum(x => x.Quantity)
                })
                .ToList();

            var serviceIds = groupedItems.Select(x => x.LaundryServiceId).ToList();
            var dbServices = await _serviceRepo.GetByIdsAsync(serviceIds);

            if (dbServices.Count != serviceIds.Count)
                throw new BadRequestException("Một hoặc nhiều dịch vụ được chọn không tồn tại trong hệ thống.");

            var inactiveService = dbServices.FirstOrDefault(s => !s.IsActive);
            if (inactiveService != null)
                throw new BadRequestException($"Dịch vụ '{inactiveService.ServiceName}' hiện đã ngừng phục vụ.");

            // Tự động tính SubTotal từng món và TotalAmount toàn đơn từ bảng giá DB
            var orderDetails = new List<OrderDetail>();

            foreach (var item in groupedItems)
            {
                var service = dbServices.First(s => s.Id == item.LaundryServiceId);
                var subTotal = Math.Round(service.Price * item.Quantity, 0);

                orderDetails.Add(new OrderDetail
                {
                    LaundryServiceId = service.Id,
                    Quantity = item.Quantity,
                    UnitPrice = service.Price,
                    SubTotal = subTotal
                });
            }

            var totalAmount = orderDetails.Sum(item => item.SubTotal) + request.ShippingFee;

            var newOrder = new Order
            {
                OrderCode = $"ORD-{DateTime.UtcNow:yyyyMMdd}-{Random.Shared.Next(1000, 9999)}",
                CustomerId = request.CustomerId,
                StaffUserId = staffUserId,
                DeliveryMethod = request.DeliveryMethod,
                ShippingFee = request.ShippingFee,
                TotalAmount = totalAmount,
                Status = "Pending",
                IsPaid = false,
                Note = request.Note?.Trim(),
                CreatedAt = DateTime.UtcNow,
                OrderDetails = orderDetails
            };

            await _orderRepo.AddAsync(newOrder);
            await _orderRepo.SaveChangesAsync();

            var createdOrder = await _orderRepo.GetByIdWithDetailsAsync(newOrder.Id);
            return MapToDto(createdOrder!);
        }

        public async Task<OrderResponseDto> UpdateStatusAsync(int id, OrderStatusUpdateDto request)
        {
            var order = await _orderRepo.GetByIdWithDetailsAsync(id);
            if (order == null)
                throw new NotFoundException($"Không tìm thấy đơn hàng có Id = {id}.");

            var matchedStatus = ValidStatuses.FirstOrDefault(s =>
                s.Equals(request.Status.Trim(), StringComparison.OrdinalIgnoreCase));

            if (matchedStatus == null)
                throw new BadRequestException($"Trạng thái không hợp lệ. Chỉ chấp nhận: {string.Join(", ", ValidStatuses)}.");

            if (order.Status == "Cancelled")
                throw new BadRequestException("Đơn hàng đã hủy, không thể cập nhật trạng thái.");

            order.Status = matchedStatus;

            if (matchedStatus == "Completed")
                order.CompletedAt = DateTime.UtcNow;

            _orderRepo.Update(order);
            await _orderRepo.SaveChangesAsync();

            return MapToDto(order);
        }

        public async Task<OrderResponseDto> MarkAsPaidAsync(int id, CancellationToken cancellationToken)
        {
            var order = await _orderRepo.GetByIdWithDetailsAsync(id, cancellationToken);
            if (order == null)
                throw new NotFoundException($"Không tìm thấy đơn hàng có Id = {id}.");

            if (order.Status == "Cancelled")
                throw new BadRequestException("Đơn hàng đã hủy, không thể xác nhận thanh toán.");

            if (order.IsPaid)
                return MapToDto(order);

            order.IsPaid = true;
            _orderRepo.Update(order);
            await _orderRepo.SaveChangesAsync(cancellationToken);

            return MapToDto(order);
        }

        public async Task<OrderResponseDto> UpdateWeighingAsync(int id, OrderWeighingDto request)
        {
            var order = await _orderRepo.GetByIdWithDetailsAsync(id);
            if (order == null)
                throw new NotFoundException("Không tìm thấy đơn hàng.");

            if (!string.IsNullOrWhiteSpace(request.WeightImageUrl))
                order.WeightImageUrl = request.WeightImageUrl.Trim();

            if (request.Items is { Count: > 0 })
            {
                if (request.Items.Any(item => item.Quantity <= 0 || item.Quantity > 1000))
                    throw new BadRequestException("Số lượng cân thực tế phải lớn hơn 0 và không vượt quá 1000.");

                if (request.Items.Select(item => item.OrderItemId).Distinct().Count() != request.Items.Count)
                    throw new BadRequestException("Danh sách cân có mã chi tiết đơn hàng bị trùng.");

                foreach (var item in request.Items)
                {
                    var existingItem = order.OrderDetails.FirstOrDefault(detail => detail.Id == item.OrderItemId);
                    if (existingItem == null)
                        throw new BadRequestException($"Không tìm thấy chi tiết đơn hàng có Id = {item.OrderItemId}.");

                    existingItem.Quantity = item.Quantity;
                    existingItem.SubTotal = Math.Round(existingItem.UnitPrice * item.Quantity, 0);
                }

                var shippingFee = request.ShippingFee ?? order.ShippingFee;
                if (shippingFee < 0)
                    throw new BadRequestException("Phí giao hàng không thể nhỏ hơn 0.");

                order.ShippingFee = shippingFee;
                order.TotalAmount = order.OrderDetails.Sum(detail => detail.SubTotal) + shippingFee;
            }

            if (request.SetWashingStatus && order.Status == "Pending")
                order.Status = "Washing";

            _orderRepo.Update(order);
            await _orderRepo.SaveChangesAsync();

            return MapToDto(order);
        }

        private static OrderResponseDto MapToDto(Order o) => new()
        {
            Id = o.Id,
            OrderCode = o.OrderCode,
            CustomerId = o.CustomerId,
            CustomerName = o.Customer?.FullName ?? string.Empty,
            CustomerPhone = o.Customer?.PhoneNumber ?? string.Empty,
            DeliveryMethod = o.DeliveryMethod,
            ShippingFee = o.ShippingFee,
            TotalAmount = o.TotalAmount,
            WeightImageUrl = o.WeightImageUrl,
            Status = o.Status,
            IsPaid = o.IsPaid,
            Note = o.Note,
            CreatedAt = o.CreatedAt,
            CompletedAt = o.CompletedAt,
            Items = o.OrderDetails.Select(d => new OrderDetailResponseDto
            {
                Id = d.Id,
                LaundryServiceId = d.LaundryServiceId,
                ServiceName = d.LaundryService?.ServiceName ?? string.Empty,
                Unit = d.LaundryService?.Unit ?? string.Empty,
                Quantity = d.Quantity,
                UnitPrice = d.UnitPrice,
                SubTotal = d.SubTotal
            }).ToList()
        };
    }
}