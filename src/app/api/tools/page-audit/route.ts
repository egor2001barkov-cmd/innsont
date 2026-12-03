import { NextResponse } from "next/server";
import { clientIp, rateLimitOk } from "@/lib/auth";
import { auditPage } from "@/lib/page-audit";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Публичный аудит страницы (тот же движок, что в кабинете): без авторизации, IP-лимит 15/10 мин. */
export async function POST(req: Request) {
  if (!rateLimitOk(clientIp(req), "pub-page-audit", 15)) {
    return NextResponse.json({ error: "Слишком часто. Подождите 10 минут." }, { status: 429 });
  }
  const body = (await req.json().catch(() => ({}))) as { url?: string; key?: string };
  const url = String(body.url || "").trim();
  if (!url) return NextResponse.json({ error: "Введите адрес страницы" }, { status: 400 });
  const audit = await auditPage(url, String(body.key || "").trim().slice(0, 100) || undefined);
  if ("error" in audit) return NextResponse.json({ error: audit.error }, { status: 400 });
  return NextResponse.json({ audit });
}
