import { NextResponse } from "next/server";
import { peekResetToken } from "@/lib/auth";

export const runtime = "nodejs";

/** GET /api/auth/reset-check?token=… — жива ли ссылка сброса (не расходует её). */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  return NextResponse.json({ valid: Boolean(peekResetToken(token)) });
}
