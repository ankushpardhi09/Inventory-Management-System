import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getUserIdFromRequest } from "@/lib/auth";
import { deleteCategory, updateCategory } from "@/lib/store";
import { categorySchema } from "@/lib/validation";

export async function PUT(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    getUserIdFromRequest(request);
    const { id } = await context.params;
    const payload = categorySchema.parse(await request.json());
    const category = updateCategory(Number(id), payload.name);
    return NextResponse.json({ category });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update category";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    getUserIdFromRequest(request);
    const { id } = await context.params;
    deleteCategory(Number(id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete category";
    const status = message.includes("in use") ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}