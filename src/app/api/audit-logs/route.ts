import { NextResponse } from "next/server";
import { listAuditLogs } from "@/lib/store";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const limit = Number(url.searchParams.get("limit") ?? "50");
  return NextResponse.json({ auditLogs: listAuditLogs(Number.isFinite(limit) ? limit : 50) });
}