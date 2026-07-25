import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getUserIdFromRequest } from "@/lib/auth";
import { createProduct, listProducts } from "@/lib/store";
import { productFilterSchema, productSchema } from "@/lib/validation";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const parsed = productFilterSchema.safeParse({
    search: url.searchParams.get("search") ?? undefined,
    categoryId: url.searchParams.get("categoryId") ?? undefined,
    status: url.searchParams.get("status") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid product filters" }, { status: 400 });
  }

  return NextResponse.json({ products: listProducts(parsed.data) });
}

export async function POST(request: NextRequest) {
  try {
    getUserIdFromRequest(request);
    const payload = productSchema.parse(await request.json());
    const product = createProduct(payload);
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create product";
    const status = message.includes("UNIQUE") ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}