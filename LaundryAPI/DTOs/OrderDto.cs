using System.ComponentModel.DataAnnotations;

namespace LaundryAPI.DTOs
{
    public class OrderItemRequestDto
    {
        [Required]
        public int LaundryServiceId { get; set; }

        [Range(0.1, 1000, ErrorMessage = "Số lượng hoặc số kg phải lớn hơn 0.")]
        public decimal Quantity { get; set; }
    }

    public class OrderCreateDto
    {
        [Required]
        public int CustomerId { get; set; }

        [Required]
        [RegularExpression("^(AtStore|Shipper)$", ErrorMessage = "DeliveryMethod chỉ nhận AtStore hoặc Shipper.")]
        public string DeliveryMethod { get; set; } = "AtStore";

        public decimal ShippingFee { get; set; } = 0;

        [MaxLength(500)]
        public string? Note { get; set; }

        [MinLength(1, ErrorMessage = "Đơn hàng phải có ít nhất 1 dịch vụ.")]
        public List<OrderItemRequestDto> Items { get; set; } = new();
    }

    public class OrderStatusUpdateDto
    {
        [Required]
        public string Status { get; set; } = string.Empty; // Pending, Washing, Ready, Completed, Cancelled

    }

    public class OrderWeighingDto
    {
        [MaxLength(500)]
        public string? WeightImageUrl { get; set; }

        public decimal? ShippingFee { get; set; }

        public bool SetWashingStatus { get; set; } = true;

        public List<WeighingItemDto>? Items { get; set; }
    }

    public class WeighingItemDto
    {
        public int OrderItemId { get; set; }

        public decimal Quantity { get; set; }
    }

    public class OrderDetailResponseDto
    {
        public int Id { get; set; }
        public int LaundryServiceId { get; set; }
        public string ServiceName { get; set; } = string.Empty;
        public string Unit { get; set; } = string.Empty;
        public decimal Quantity { get; set; }
        public decimal UnitPrice { get; set; }
        public decimal SubTotal { get; set; }
    }

    public class OrderResponseDto
    {
        public int Id { get; set; }
        public string OrderCode { get; set; } = string.Empty;
        public int CustomerId { get; set; }
        public string CustomerName { get; set; } = string.Empty;
        public string CustomerPhone { get; set; } = string.Empty;
        public string DeliveryMethod { get; set; } = "AtStore";
        public decimal ShippingFee { get; set; }
        public decimal TotalAmount { get; set; }
        public string? WeightImageUrl { get; set; }
        public string Status { get; set; } = string.Empty;
        public bool IsPaid { get; set; }
        public string? Note { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? CompletedAt { get; set; }
        public List<OrderDetailResponseDto> Items { get; set; } = new();
    }
}