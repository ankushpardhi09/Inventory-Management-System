import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getUserIdFromRequest } from "@/lib/auth";
import { createCategory, listCategories } from "@/lib/store";
import { categorySchema } from "@/lib/validation";

export async function GET() {
  return NextResponse.json({ categories: listCategories() });
}

export async function POST(request: NextRequest) {
  try {
    getUserIdFromRequest(request);
    const payload = categorySchema.parse(await request.json());
    const category = createCategory(payload.name);

    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid category data";
    const status = message.includes("in use") ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}