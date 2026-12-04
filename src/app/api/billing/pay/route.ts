import { NextResponse } from "next/server";
import { badRequest, currentAccount, unauthorized } from "@/lib/api";
import { clientIp, rateLimitOk } from "@/lib/auth";
import { isDevEmail } from "@/lib/store/accounts";
import { startPayment } from "@/lib/payments/service";
import { requestOrigin } from "@/lib/payments/origin";
import { publicPayment } from "@/lib/store/payments";
import type { PlanId } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/billing/pay — создать онлайн-платёж за тариф.
 * Тело: { plan, period }. Ответ: { payment, url } — url это страница оплаты банка,
 * на неё уходит браузер покупателя.
 */
export async function POST(req: Request) {
  const acc = currentAccount(req);
  if (!acc) return unauthorized();
  if (isDevEmail(acc.email)) return badRequest("Для аккаунта разработчика лимиты не действуют, тариф не нужен");
  if (!rateLimitOk(clientIp(req), "billing-pay", 10)) {
    return NextResponse.json({ error: "Слишком много попыток оплаты. Подождите пару минут." }, { status: 429 });
  }
  const body = (await req.json().catch(() => ({}))) as { plan?: unknown; period?: unknown };
  const plan = (typeof body.plan === "string" ? body.plan : "starter") as PlanId;
  const period = body.period === "year" ? "year" : "month";
  const res = await startPayment(acc, plan, period, requestOrigin(req));
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status });
  return NextResponse.json({ ok: true, payment: publicPayment(res.payment), url: res.url, reused: res.reused });
}
