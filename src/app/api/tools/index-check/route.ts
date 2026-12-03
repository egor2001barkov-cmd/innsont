import { NextResponse } from "next/server";
import { clientIp, rateLimitOk } from "@/lib/auth";
import { checkIndexing } from "@/lib/public-tools";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Публичная проверка индексации страницы: без авторизации, IP-лимит 15/10 мин. */
export async function POST(req: Request) {
  if (!rateLimitOk(clientIp(req), "pub-index-check", 15)) {
    return NextResponse.json({ error: "Слишком часто. Подождите 10 минут." }, { status: 429 });
  }
  const body = (await req.json().catch(() => ({}))) as { url?: string };
  const url = String(body.url || "").trim();
  if (!url) return NextResponse.json({ error: "Введите адрес страницы" }, { status: 400 });
  const result = await checkIndexing(url);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json(result);
}
