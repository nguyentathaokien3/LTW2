using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace LaundryAPI.Models
{
    public class LaundryService
    {
        [Key]
        public int Id { get; set; }

        [Required]
        [MaxLength(100)]
        public string ServiceName { get; set; } = string.Empty; // Vd: Giặt sấy theo kg, Giặt hấp áo Vest

        [Required]
        [MaxLength(20)]
        public string Unit { get; set; } = "Kg"; // Kg, Cái, Đôi, Bộ

        [Column(TypeName = "decimal(18,2)")]
        public decimal Price { get; set; }

        [MaxLength(500)]
        public string? Description { get; set; }

        [MaxLength(500)]
        public string? ImageUrl { get; set; }

        public bool IsActive { get; set; } = true;
    }
}