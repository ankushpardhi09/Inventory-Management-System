import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getUserIdFromRequest } from "@/lib/auth";
import { adjustStock } from "@/lib/store";
import { stockSchema } from "@/lib/validation";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const userId = getUserIdFromRequest(request);
    const { id } = await context.params;
    const payload = stockSchema.parse(await request.json());
    const product = adjustStock({
      productId: Number(id),
      userId,
      ...payload,
    });
    return NextResponse.json({ product });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not adjust stock";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}