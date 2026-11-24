using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace LaundryAPI.Models
{
    public class OrderDetail
    {
        [Key]
        public int Id { get; set; }

        public int OrderId { get; set; }
        [ForeignKey(nameof(OrderId))]
        public Order? Order { get; set; }

        public int LaundryServiceId { get; set; }
        [ForeignKey(nameof(LaundryServiceId))]
        public LaundryService? LaundryService { get; set; }

        [Column(TypeName = "decimal(10,2)")]
        public decimal Quantity { get; set; } // Số kg hoặc số cái (hỗ trợ số lẻ như 2.5 kg)

        [Column(TypeName = "decimal(18,2)")]
        public decimal UnitPrice { get; set; } // Lưu lại giá tại thời điểm đặt đơn

        [Column(TypeName = "decimal(18,2)")]
        public decimal SubTotal { get; set; } // = Quantity * UnitPrice
    }
}