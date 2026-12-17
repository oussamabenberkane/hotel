import { NextResponse } from "next/server";
import { createStayInquiry } from "@/lib/data/hotels";
import type { StayInquiry } from "@/lib/discovery/contracts";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const size = Number(request.headers.get("content-length") ?? 0);
  if (size > 4096) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 413 });
  let input: StayInquiry;
  try {
    const raw = await request.text();
    if (raw.length > 4096) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 413 });
    input = JSON.parse(raw) as StayInquiry;
  } catch { return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 }); }
  const result = await createStayInquiry(input);
  return NextResponse.json(result, { status: result.error === null ? 201 : result.error === "INVALID_INPUT" ? 400 : result.error === "NOT_FOUND" ? 404 : 503 });
}
