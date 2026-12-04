import { NextResponse } from "next/server";
import { currentAccount, unauthorized } from "@/lib/api";
import { paymentStatus } from "@/lib/payments/service";
import { getPayment } from "@/lib/store/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/billing/payments/{id} — состояние платежа. Страница оплаты опрашивает его,
 * пока покупатель ждёт: сервер каждый раз сверяется с банком, поэтому тариф
 * включается и без уведомления — как только банк подтвердил оплату.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acc = currentAccount(req);
  if (!acc) return unauthorized();
  const id = (await params).id;
  const payment = getPayment(id);
  // Чужой платеж не показываем: «не найден» вместо «нет доступа»
  if (!payment || payment.accountId !== acc.id) return NextResponse.json({ error: "Платёж не найден" }, { status: 404 });
  const res = await paymentStatus(id);
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status });
  return NextResponse.json(res);
}
