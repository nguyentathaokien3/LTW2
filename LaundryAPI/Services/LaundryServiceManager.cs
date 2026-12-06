using LaundryAPI.DTOs;
using LaundryAPI.DTOs.Common;
using LaundryAPI.Exceptions;
using LaundryAPI.Models;
using LaundryAPI.Repositories;

namespace LaundryAPI.Services
{
    public class LaundryServiceService : ILaundryServiceService
    {
        private readonly ILaundryServiceRepository _serviceRepo;

        public LaundryServiceService(ILaundryServiceRepository serviceRepo)
        {
            _serviceRepo = serviceRepo;
        }

        public async Task<PagedResult<LaundryServiceResponseDto>> GetAllAsync(ServiceQueryParameters queryParams)
        {
            var paged = await _serviceRepo.GetAllAsync(queryParams);
            var mapped = paged.Items.Select(MapToDto).ToList();
            return new PagedResult<LaundryServiceResponseDto>(mapped, paged.TotalCount, paged.PageNumber, paged.PageSize);
        }

        public async Task<LaundryServiceResponseDto> GetByIdAsync(int id)
        {
            var service = await _serviceRepo.GetByIdAsync(id);
            if (service == null)
                throw new NotFoundException($"Không tìm thấy dịch vụ giặt có Id = {id}.");
            return MapToDto(service);
        }

        public async Task<LaundryServiceResponseDto> CreateAsync(LaundryServiceRequestDto request)
        {
            if (await _serviceRepo.ExistsByNameAsync(request.ServiceName))
                throw new BadRequestException($"Dịch vụ '{request.ServiceName}' đã tồn tại.");

            var entity = new LaundryService
            {
                ServiceName = request.ServiceName.Trim(),
                Unit = request.Unit.Trim(),
                Price = request.Price,
                Description = request.Description?.Trim(),
                ImageUrl = request.ImageUrl?.Trim(),
                IsActive = request.IsActive
            };

            await _serviceRepo.AddAsync(entity);
            await _serviceRepo.SaveChangesAsync();
            return MapToDto(entity);
        }

        public async Task<LaundryServiceResponseDto> UpdateAsync(int id, LaundryServiceRequestDto request)
        {
            var entity = await _serviceRepo.GetByIdAsync(id);
            if (entity == null)
                throw new NotFoundException($"Không tìm thấy dịch vụ giặt có Id = {id}.");

            if (await _serviceRepo.ExistsByNameAsync(request.ServiceName, excludeId: id))
                throw new BadRequestException($"Tên dịch vụ '{request.ServiceName}' đã được sử dụng.");

            entity.ServiceName = request.ServiceName.Trim();
            entity.Unit = request.Unit.Trim();
            entity.Price = request.Price;
            entity.Description = request.Description?.Trim();
            entity.ImageUrl = request.ImageUrl?.Trim();
            entity.IsActive = request.IsActive;

            _serviceRepo.Update(entity);
            await _serviceRepo.SaveChangesAsync();
            return MapToDto(entity);
        }

        public async Task DeleteAsync(int id)
        {
            var entity = await _serviceRepo.GetByIdAsync(id);
            if (entity == null)
                throw new NotFoundException($"Không tìm thấy dịch vụ giặt có Id = {id}.");

            _serviceRepo.Delete(entity);
            await _serviceRepo.SaveChangesAsync();
        }

        private static LaundryServiceResponseDto MapToDto(LaundryService s) => new()
        {
            Id = s.Id,
            ServiceName = s.ServiceName,
            Unit = s.Unit,
            Price = s.Price,
            Description = s.Description,
            ImageUrl = s.ImageUrl,
            IsActive = s.IsActive
        };
    }
}