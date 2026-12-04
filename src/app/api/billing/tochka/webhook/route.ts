import { NextResponse } from "next/server";
import { clientIp, rateLimitOk } from "@/lib/auth";
import { handleWebhook } from "@/lib/payments/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/billing/tochka/webhook — уведомление Точка Банка об оплате по платёжной ссылке.
 *
 * Банк присылает «голую» строку JWT (Content-Type: text/plain), подписанную RS256.
 * Содержимому уведомления не верим: проверяем подпись, находим свой платёж и только
 * потом переспрашиваем операцию через API. Код ответа 200 нужен банку, иначе он
 * повторяет отправку 30 раз каждые 10 секунд; 503 просит повторить позже.
 */
export async function POST(req: Request) {
  if (!rateLimitOk(clientIp(req), "tochka-webhook", 300)) {
    return NextResponse.json({ error: "too many requests" }, { status: 429 });
  }
  const body = await req.text();
  if (body.length > 16_384) return NextResponse.json({ error: "Слишком большое уведомление" }, { status: 413 });
  const res = await handleWebhook(body);
  return NextResponse.json(res.body, { status: res.code });
}
