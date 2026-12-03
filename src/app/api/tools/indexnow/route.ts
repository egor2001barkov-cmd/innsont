import { NextResponse } from "next/server";
import { clientIp, rateLimitOk } from "@/lib/auth";
import { sendIndexNow } from "@/lib/public-tools";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * Публичная отправка в IndexNow со своим ключом посетителя. Запрос уходит только на
 * api.indexnow.org; ключ и файл ключа должны принадлежать хосту отправляемых адресов.
 * IP-лимит 5 запросов за 10 минут.
 */
export async function POST(req: Request) {
  if (!rateLimitOk(clientIp(req), "pub-indexnow", 5)) {
    return NextResponse.json({ error: "Слишком часто. Подождите 10 минут." }, { status: 429 });
  }
  const body = (await req.json().catch(() => ({}))) as { key?: string; keyLocation?: string; urls?: string[] };
  const urls = Array.isArray(body.urls) ? body.urls.map((u) => String(u)) : [];
  if (urls.length > 100) return NextResponse.json({ error: "Не больше 100 адресов за раз" }, { status: 400 });
  const result = await sendIndexNow({ key: String(body.key || ""), keyLocation: body.keyLocation, urls });
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json(result);
}
