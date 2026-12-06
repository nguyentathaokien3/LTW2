using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LaundryAPI.Migrations;

/// <inheritdoc />
public partial class _20261126064238_AddLaundryServicesAndOrders : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropForeignKey(
            name: "FK_Orders_Users_UserId",
            table: "Orders");

        migrationBuilder.DropIndex(
            name: "IX_Orders_UserId",
            table: "Orders");

        migrationBuilder.DropColumn(
            name: "UserId",
            table: "Orders");

        migrationBuilder.RenameColumn(
            name: "ReturnDate",
            table: "Orders",
            newName: "CompletedAt");

        migrationBuilder.RenameColumn(
            name: "OrderDate",
            table: "Orders",
            newName: "CreatedAt");

        migrationBuilder.AlterColumn<string>(
            name: "Status",
            table: "Orders",
            type: "nvarchar(30)",
            maxLength: 30,
            nullable: false,
            oldClrType: typeof(string),
            oldType: "nvarchar(50)",
            oldMaxLength: 50);

        migrationBuilder.AddColumn<bool>(
            name: "IsPaid",
            table: "Orders",
            type: "bit",
            nullable: false,
            defaultValue: false);

        migrationBuilder.AddColumn<string>(
            name: "Note",
            table: "Orders",
            type: "nvarchar(500)",
            maxLength: 500,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "OrderCode",
            table: "Orders",
            type: "nvarchar(30)",
            maxLength: 30,
            nullable: false,
            defaultValue: "");

        migrationBuilder.AddColumn<int>(
            name: "StaffUserId",
            table: "Orders",
            type: "int",
            nullable: true);

        migrationBuilder.AlterColumn<decimal>(
            name: "Quantity",
            table: "OrderDetails",
            type: "decimal(10,2)",
            nullable: false,
            oldClrType: typeof(double),
            oldType: "float");

        migrationBuilder.AddColumn<string>(
            name: "Description",
            table: "LaundryServices",
            type: "nvarchar(500)",
            maxLength: 500,
            nullable: true);

        migrationBuilder.AddColumn<bool>(
            name: "IsActive",
            table: "LaundryServices",
            type: "bit",
            nullable: false,
            defaultValue: false);

        migrationBuilder.AddColumn<DateTime>(
            name: "CreatedAt",
            table: "Customers",
            type: "datetime2",
            nullable: false,
            defaultValue: new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified));
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "IsPaid",
            table: "Orders");

        migrationBuilder.DropColumn(
            name: "Note",
            table: "Orders");

        migrationBuilder.DropColumn(
            name: "OrderCode",
            table: "Orders");

        migrationBuilder.DropColumn(
            name: "StaffUserId",
            table: "Orders");

        migrationBuilder.DropColumn(
            name: "Description",
            table: "LaundryServices");

        migrationBuilder.DropColumn(
            name: "IsActive",
            table: "LaundryServices");

        migrationBuilder.DropColumn(
            name: "CreatedAt",
            table: "Customers");

        migrationBuilder.RenameColumn(
            name: "CreatedAt",
            table: "Orders",
            newName: "OrderDate");

        migrationBuilder.RenameColumn(
            name: "CompletedAt",
            table: "Orders",
            newName: "ReturnDate");

        migrationBuilder.AlterColumn<string>(
            name: "Status",
            table: "Orders",
            type: "nvarchar(50)",
            maxLength: 50,
            nullable: false,
            oldClrType: typeof(string),
            oldType: "nvarchar(30)",
            oldMaxLength: 30);

        migrationBuilder.AddColumn<int>(
            name: "UserId",
            table: "Orders",
            type: "int",
            nullable: false,
            defaultValue: 0);

        migrationBuilder.AlterColumn<double>(
            name: "Quantity",
            table: "OrderDetails",
            type: "float",
            nullable: false,
            oldClrType: typeof(decimal),
            oldType: "decimal(10,2)");

        migrationBuilder.CreateIndex(
            name: "IX_Orders_UserId",
            table: "Orders",
            column: "UserId");

        migrationBuilder.AddForeignKey(
            name: "FK_Orders_Users_UserId",
            table: "Orders",
            column: "UserId",
            principalTable: "Users",
            principalColumn: "Id",
            onDelete: ReferentialAction.Cascade);
    }
}
