using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace LaundryAPI.Models
{
    public class StoredFile
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int Id { get; set; }

        [Required]
        [MaxLength(255)]
        public required string FileName { get; set; }      // Tên file gốc (vd: ao-vest.png)

        [Required]
        [MaxLength(100)]
        public required string ContentType { get; set; }   // Kiểu MIME (vd: image/png, application/pdf)

        [Required]
        public required byte[] Content { get; set; }       // Dữ liệu nhị phân của file

        public long Length { get; set; }                   // Kích thước (bytes)

        public DateTime UploadedAt { get; set; } = DateTime.UtcNow;
    }
}