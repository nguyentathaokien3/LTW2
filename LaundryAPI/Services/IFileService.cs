using LaundryAPI.DTOs;
using Microsoft.AspNetCore.Http;

namespace LaundryAPI.Services
{
    public interface IFileService
    {
        Task<FileResponseDto> UploadFileAsync(IFormFile file);
        Task<FileDownloadDto?> GetFileForDownloadAsync(int id);
    }
}