using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace LaundryAPI.Models
{
    public class Order
    {
        [Key]
        public int Id { get; set; }

        [Required]
        [MaxLength(30)]
        public string OrderCode { get; set; } = string.Empty; // Vd: ORD-20261126-8492

        public int CustomerId { get; set; }
        [ForeignKey(nameof(CustomerId))]
        public Customer? Customer { get; set; }

        public int? StaffUserId { get; set; } // Nhân viên tạo đơn (lấy từ JWT)

        [Required]
        [MaxLength(20)]
        public string DeliveryMethod { get; set; } = "AtStore";

        [Column(TypeName = "decimal(18,2)")]
        public decimal ShippingFee { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal TotalAmount { get; set; }

        [Required]
        [MaxLength(30)]
        public string Status { get; set; } = "Pending"; // Pending, Washing, Ready, Completed, Cancelled

        public bool IsPaid { get; set; } = false;

        [MaxLength(500)]
        public string? Note { get; set; }

        [MaxLength(500)]
        public string? WeightImageUrl { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime? CompletedAt { get; set; }

        public ICollection<OrderDetail> OrderDetails { get; set; } = new List<OrderDetail>();
    }
}