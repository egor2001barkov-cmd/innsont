import { NextResponse } from "next/server";
import { clientIp, rateLimitOk } from "@/lib/auth";
import { auditInternalLinks } from "@/lib/internal-links";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Публичный аудит перелинковки: до 40 страниц из карты сайта, равномерно по карте.
 * Без авторизации; IP-лимит 2 проверки за 10 минут (каждая — до 40 запросов к чужому сайту).
 */
export async function POST(req: Request) {
  if (!rateLimitOk(clientIp(req), "pub-internal-links", 2)) {
    return NextResponse.json({ error: "Слишком часто. Подождите 10 минут." }, { status: 429 });
  }
  const body = (await req.json().catch(() => ({}))) as { siteUrl?: unknown };
  const siteUrl = String(body.siteUrl || "").trim();
  if (!siteUrl) return NextResponse.json({ error: "Введите адрес сайта" }, { status: 400 });
  const result = await auditInternalLinks(siteUrl, { maxPages: 40, timeBudgetMs: 45_000 });
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json(result);
}
