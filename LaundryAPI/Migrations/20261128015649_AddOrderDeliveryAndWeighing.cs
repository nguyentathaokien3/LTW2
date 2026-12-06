using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LaundryAPI.Migrations;

/// <inheritdoc />
public partial class _20261128015649_AddOrderDeliveryAndWeighing : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "DeliveryMethod",
            table: "Orders",
            type: "nvarchar(20)",
            maxLength: 20,
            nullable: false,
            defaultValue: "AtStore");

        migrationBuilder.AddColumn<decimal>(
            name: "ShippingFee",
            table: "Orders",
            type: "decimal(18,2)",
            nullable: false,
            defaultValue: 0m);

        migrationBuilder.AddColumn<string>(
            name: "WeightImageUrl",
            table: "Orders",
            type: "nvarchar(500)",
            maxLength: 500,
            nullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "DeliveryMethod",
            table: "Orders");

        migrationBuilder.DropColumn(
            name: "ShippingFee",
            table: "Orders");

        migrationBuilder.DropColumn(
            name: "WeightImageUrl",
            table: "Orders");
    }
}
