import { NextResponse } from "next/server";
import { listMovements } from "@/lib/store";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const limit = Number(url.searchParams.get("limit") ?? "50");
  return NextResponse.json({ movements: listMovements(Number.isFinite(limit) ? limit : 50) });
}