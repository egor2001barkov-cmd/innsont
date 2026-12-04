import { NextResponse } from "next/server";
import { cardPaymentsEnabled, mockOperation, mockSetOperation } from "@/lib/payments/tochka";
import { requestOrigin } from "@/lib/payments/origin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/billing/mock/pay — страница «оплаты» заглушки. Работает только при
 * PAYMENTS_MOCK=1 и без ключа банка: на боевом сервере отвечает 404.
 * Без параметра result показывает две кнопки, с result — завершает операцию и
 * возвращает покупателя на /oplata, как это делает банк.
 */
export async function GET(req: Request) {
  if (!cardPaymentsEnabled() || process.env.PAYMENTS_MOCK !== "1") {
    return NextResponse.json({ error: "Not Found" }, { status: 404 });
  }
  const url = new URL(req.url);
  const operationId = url.searchParams.get("operationId") || "";
  const op = mockOperation(operationId);
  if (!op) return new Response("Операция заглушки не найдена: процесс перезапускался. Создайте платёж заново.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const origin = requestOrigin(req);
  const back = `${origin}/oplata?payment=${encodeURIComponent(op.paymentLinkId)}`;
  const result = url.searchParams.get("result");
  if (result === "ok") {
    mockSetOperation(operationId, "APPROVED");
    return NextResponse.redirect(back, 303);
  }
  if (result === "fail") {
    return NextResponse.redirect(`${back}&failed=1`, 303);
  }
  if (result === "expire") {
    mockSetOperation(operationId, "EXPIRED");
    return NextResponse.redirect(`${back}&failed=1`, 303);
  }
  const here = `${origin}/api/billing/mock/pay?operationId=${encodeURIComponent(operationId)}`;
  const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Заглушка оплаты</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:420px;margin:60px auto;padding:0 20px;color:#1f2937}a{display:block;margin:12px 0;padding:12px 16px;border:1px solid #d1d5db;border-radius:8px;text-decoration:none;text-align:center}a:first-of-type{background:#111827;color:#fff;border-color:#111827}p{color:#6b7280}</style></head>
<body><h1>Заглушка вместо страницы банка</h1><p>Платёж ${op.paymentLinkId} на ${op.amount.toLocaleString("ru-RU")} ₽. Это локальная проверка: настоящая оплата проходит на странице Точка Банка.</p>
<a href="${here}&result=ok">Оплатить (успех)</a><a href="${here}&result=fail">Отменить (возврат без оплаты)</a><a href="${here}&result=expire">Истёк срок ссылки</a></body></html>`;
  return new Response(html, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
