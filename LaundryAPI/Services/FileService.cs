using LaundryAPI.DTOs;
using LaundryAPI.Models;
using LaundryAPI.Repositories;
using Microsoft.AspNetCore.Http;

namespace LaundryAPI.Services
{
    public class FileService : IFileService
    {
        private readonly IFileRepository _fileRepo;
        private const long MaxFileSize = 5 * 1024 * 1024; // Giới hạn tối đa 5MB

        public FileService(IFileRepository fileRepo)
        {
            _fileRepo = fileRepo;
        }

        public async Task<FileResponseDto> UploadFileAsync(IFormFile file)
        {
            if (file == null || file.Length == 0)
            {
                throw new ArgumentException("Vui lòng chọn file hợp lệ (không được để trống).");
            }

            if (file.Length > MaxFileSize)
            {
                throw new InvalidOperationException("Kích thước file vượt quá giới hạn cho phép (tối đa 5MB).");
            }

            // Đọc toàn bộ dữ liệu nhị phân của file vào mảng byte[]
            using var memoryStream = new MemoryStream();
            await file.CopyToAsync(memoryStream);

            var storedFile = new StoredFile
            {
                FileName = Path.GetFileName(file.FileName),
                ContentType = file.ContentType,
                Content = memoryStream.ToArray(),
                Length = file.Length,
                UploadedAt = DateTime.UtcNow
            };

            await _fileRepo.AddAsync(storedFile);
            await _fileRepo.SaveChangesAsync();

            return new FileResponseDto
            {
                Id = storedFile.Id,
                FileName = storedFile.FileName,
                Size = storedFile.Length,
                UploadedAt = storedFile.UploadedAt
            };
        }

        public async Task<FileDownloadDto?> GetFileForDownloadAsync(int id)
        {
            var file = await _fileRepo.GetByIdAsync(id);
            if (file == null) return null;

            return new FileDownloadDto
            {
                Content = file.Content,
                ContentType = file.ContentType,
                FileName = file.FileName
            };
        }
    }
}