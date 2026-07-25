import { NextResponse } from "next/server";
import { exportProducts } from "@/lib/store";

function escapeCsv(value: string | number | boolean | null | undefined) {
  const text = String(value ?? "");
  if (/[",\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export async function GET() {
  const rows = exportProducts();
  const csv = [
    ["Name", "SKU", "Category", "Price", "Quantity", "Low Stock Threshold", "Low Stock"],
    ...rows.map((row) => [
      row.name,
      row.sku,
      row.categoryName,
      row.price,
      row.quantity,
      row.lowStockThreshold,
      row.lowStock ? "Yes" : "No",
    ]),
  ]
    .map((row) => row.map(escapeCsv).join(","))
    .join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="inventory-products.csv"',
    },
  });
}