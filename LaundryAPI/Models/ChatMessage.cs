using System.ComponentModel.DataAnnotations;

namespace LaundryAPI.Models
{
    public class ChatMessage
    {
        public int Id { get; set; }

        [Required]
        [MaxLength(100)]
        public string CustomerUsername { get; set; } = string.Empty;

        [Required]
        [MaxLength(20)]
        public string SenderRole { get; set; } = "User"; // "User" hoặc "Admin"

        [Required]
        [MaxLength(1000)]
        public string Content { get; set; } = string.Empty;

        public bool IsRead { get; set; } = false;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}