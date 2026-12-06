using LaundryAPI.DTOs;
using LaundryAPI.DTOs.Common;
using LaundryAPI.Exceptions;
using LaundryAPI.Models;
using LaundryAPI.Repositories;

namespace LaundryAPI.Services
{
    public class CustomerService : ICustomerService
    {
        private readonly ICustomerRepository _customerRepo;

        public CustomerService(ICustomerRepository customerRepo)
        {
            _customerRepo = customerRepo;
        }

        public async Task<PagedResult<CustomerResponseDto>> GetAllAsync(CustomerQueryParameters queryParams)
        {
            var paged = await _customerRepo.GetAllAsync(queryParams);
            var mapped = paged.Items.Select(MapToDto).ToList();

            return new PagedResult<CustomerResponseDto>(
                mapped, paged.TotalCount, paged.PageNumber, paged.PageSize);
        }

        public async Task<CustomerResponseDto> GetByIdAsync(int id)
        {
            var customer = await _customerRepo.GetByIdAsync(id);
            if (customer == null)
                throw new NotFoundException($"Không tìm thấy khách hàng có Id = {id}.");

            return MapToDto(customer);
        }

        public async Task<CustomerResponseDto> CreateAsync(CustomerRequestDto request)
        {
            var phone = request.PhoneNumber.Trim();
            if (await _customerRepo.ExistsByPhoneAsync(phone))
                throw new BadRequestException($"Số điện thoại '{phone}' đã được đăng ký cho khách hàng khác.");

            var entity = new Customer
            {
                FullName = request.FullName.Trim(),
                PhoneNumber = phone,
                Address = request.Address?.Trim(),
                CreatedAt = DateTime.UtcNow
            };

            await _customerRepo.AddAsync(entity);
            await _customerRepo.SaveChangesAsync();

            return MapToDto(entity);
        }

        public async Task<CustomerResponseDto> UpdateAsync(int id, CustomerRequestDto request)
        {
            var entity = await _customerRepo.GetByIdAsync(id);
            if (entity == null)
                throw new NotFoundException($"Không tìm thấy khách hàng có Id = {id}.");

            var phone = request.PhoneNumber.Trim();
            if (await _customerRepo.ExistsByPhoneAsync(phone, excludeId: id))
                throw new BadRequestException($"Số điện thoại '{phone}' đã thuộc về khách hàng khác.");

            entity.FullName = request.FullName.Trim();
            entity.PhoneNumber = phone;
            entity.Address = request.Address?.Trim();

            _customerRepo.Update(entity);
            await _customerRepo.SaveChangesAsync();

            return MapToDto(entity);
        }

        public async Task DeleteAsync(int id)
        {
            var entity = await _customerRepo.GetByIdAsync(id);
            if (entity == null)
                throw new NotFoundException($"Không tìm thấy khách hàng có Id = {id}.");

            if (await _customerRepo.HasOrdersAsync(id))
                throw new BadRequestException("Khách hàng này đã có lịch sử đơn hàng, không thể xóa.");

            _customerRepo.Delete(entity);
            await _customerRepo.SaveChangesAsync();
        }

        private static CustomerResponseDto MapToDto(Customer c) => new()
        {
            Id = c.Id,
            FullName = c.FullName,
            PhoneNumber = c.PhoneNumber,
            Address = c.Address,
            CreatedAt = c.CreatedAt,
            TotalOrders = c.Orders?.Count ?? 0
        };
    }
}