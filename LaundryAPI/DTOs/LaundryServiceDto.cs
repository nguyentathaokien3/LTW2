using System.ComponentModel.DataAnnotations;

namespace LaundryAPI.DTOs
{
    public class LaundryServiceRequestDto
    {
        [Required(ErrorMessage = "Tên dịch vụ không được để trống.")]
        [MaxLength(100)]
        public string ServiceName { get; set; } = string.Empty;

        [Required(ErrorMessage = "Đơn vị tính không được để trống (vd: Kg, Cái, Đôi, Bộ).")]
        [MaxLength(20)]
        public string Unit { get; set; } = string.Empty;

        [Range(1000, 10000000, ErrorMessage = "Đơn giá phải từ 1.000 VNĐ trở lên.")]
        public decimal Price { get; set; }

        [MaxLength(500)]
        public string? Description { get; set; }

        [MaxLength(500)]
        public string? ImageUrl { get; set; }

        public bool IsActive { get; set; } = true;
    }

    public class LaundryServiceResponseDto
    {
        public int Id { get; set; }
        public string ServiceName { get; set; } = string.Empty;
        public string Unit { get; set; } = string.Empty;
        public decimal Price { get; set; }
        public string? Description { get; set; }
        public string? ImageUrl { get; set; }
        public bool IsActive { get; set; }
    }
}
