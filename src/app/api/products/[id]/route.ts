import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getUserIdFromRequest } from "@/lib/auth";
import { deleteProduct, updateProduct } from "@/lib/store";
import { productSchema } from "@/lib/validation";

export async function PUT(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    getUserIdFromRequest(request);
    const { id } = await context.params;
    const payload = productSchema.parse(await request.json());
    const product = updateProduct(Number(id), payload);
    return NextResponse.json({ product });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update product";
    const status = message.includes("UNIQUE") ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    getUserIdFromRequest(request);
    const { id } = await context.params;
    deleteProduct(Number(id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete product";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}