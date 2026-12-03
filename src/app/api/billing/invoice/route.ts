import { NextResponse } from "next/server";
import { badRequest, currentAccount, unauthorized } from "@/lib/api";
import { isDevEmail } from "@/lib/store/accounts";
import { sendMail, supportEmail } from "@/lib/mail";
import {
  createInvoiceRequest,
  listInvoiceRequests,
  planName,
  publicInvoice,
  type InvoiceRequest,
} from "@/lib/store/billing";

export const runtime = "nodejs";

/**
 * GET  /api/billing/invoices — заявки на счёт этого аккаунта (настоящие, с сервера).
 * POST /api/billing/invoice    — новая заявка: тариф, период, реквизиты плательщика.
 */
export async function GET(req: Request) {
  const acc = currentAccount(req);
  if (!acc) return unauthorized();
  const items = listInvoiceRequests(acc.id).map(publicInvoice);
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const acc = currentAccount(req);
  if (!acc) return unauthorized();
  if (isDevEmail(acc.email)) return badRequest("Для аккаунта разработчика лимиты не действуют, тариф не нужен");
  const body = (await req.json().catch(() => ({}))) as {
    plan?: unknown;
    period?: unknown;
    payerName?: unknown;
    inn?: unknown;
    payerEmail?: unknown;
    contact?: unknown;
  };

  const created = createInvoiceRequest(acc, {
    plan: (typeof body.plan === "string" ? body.plan : "starter") as InvoiceRequest["plan"],
    period: body.period === "year" ? "year" : "month",
    payerName: typeof body.payerName === "string" ? body.payerName : "",
    inn: typeof body.inn === "string" ? body.inn : "",
    payerEmail: typeof body.payerEmail === "string" ? body.payerEmail : "",
    contact: typeof body.contact === "string" ? body.contact : "",
  });
  if ("error" in created) return badRequest(created.error);

  // Уведомление продажам — если почта настроена; иначе заявка просто лежит в data/billing,
  // и её видно командой scripts/account-admin.mjs invoices
  const periodLabel = created.period === "year" ? "год" : "месяц";
  const mail = await sendMail({
    to: supportEmail(),
    subject: `Заявка на счёт ${created.id}: тариф «${planName(created.plan)}»`,
    text:
      `Новая заявка на счёт в INSONT.\n\n` +
      `Номер: ${created.id}\n` +
      `Аккаунт: ${acc.email} (${acc.name}${acc.company ? ", " + acc.company : ""})\n` +
      `Тариф: ${planName(created.plan)}, период: ${periodLabel}\n` +
      `Сумма: ${created.amount.toLocaleString("ru-RU")} ₽\n` +
      `Плательщик: ${created.payer.name}${created.payer.inn ? ", ИНН " + created.payer.inn : ""}\n` +
      `Почта для счёта: ${created.payer.email}\n` +
      (created.payer.contact ? `Контакт: ${created.payer.contact}\n` : "") +
      `\nАктивировать после оплаты (на сервере, из папки репозитория):\n` +
      `node --experimental-strip-types --import ./scripts/tsalias-register.mjs scripts/account-admin.ts activate ${created.id}`,
  });

  return NextResponse.json({
    ok: true,
    item: publicInvoice(created),
    // честно говорим, ушло ли уведомление: от этого зависит, как быстро выставят счёт
    notified: mail.ok,
  });
}
