import { NextResponse } from "next/server";
import { currentAccount, unauthorized } from "@/lib/api";
import { cardPaymentsEnabled, paymentWaysLabel } from "@/lib/payments/tochka";
import { listPayments, publicPayment } from "@/lib/store/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/billing/payments — онлайн-платежи аккаунта и состояние приёма карт.
 * enabled и ways показывают, что правда работает на этом сервере: от них зависят
 * кнопки и тексты в кабинете, чтобы не обещать оплату картой, пока банк не настроен.
 */
export async function GET(req: Request) {
  const acc = currentAccount(req);
  if (!acc) return unauthorized();
  return NextResponse.json({
    items: listPayments(acc.id).map(publicPayment),
    enabled: cardPaymentsEnabled(),
    ways: paymentWaysLabel(),
  });
}
