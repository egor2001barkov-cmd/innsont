import { NextResponse } from "next/server";
import { clientIp, rateLimitOk } from "@/lib/auth";
import { sendMail, supportEmail } from "@/lib/mail";
import { createDemoLead, markLeadNotified } from "@/lib/store/leads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/demo — заявка на демонстрацию кабинета.
 * Валидирует, сохраняет заявку и пишет в поддержку, если почта настроена.
 * В ответе notified — честно, ушло ли письмо: страница не обещает «вам напишут»,
 * если о заявке никто не узнал.
 */
export async function POST(req: Request) {
  if (!rateLimitOk(clientIp(req), "demo-lead", 5)) {
    return NextResponse.json({ error: "Слишком много заявок с этого адреса. Напишите на sales@insont.ru." }, { status: 429 });
  }
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  // Скрытое от людей поле: боты заполняют его, люди — нет
  if (typeof body.website === "string" && body.website.trim()) return NextResponse.json({ ok: true, id: "" });

  const lead = createDemoLead({
    name: String(body.name || ""),
    email: String(body.email || ""),
    company: typeof body.company === "string" ? body.company : "",
    site: typeof body.site === "string" ? body.site : "",
    size: typeof body.size === "string" ? body.size : "",
    note: typeof body.note === "string" ? body.note : "",
  });
  if ("error" in lead) return NextResponse.json({ error: lead.error }, { status: 400 });

  const mail = await sendMail({
    to: supportEmail(),
    subject: `Заявка на демо ${lead.id}: ${lead.name}${lead.company ? ", " + lead.company : ""}`,
    text:
      `Новая заявка на демонстрацию INSONT.\n\n` +
      `Номер: ${lead.id}\nИмя: ${lead.name}\nПочта: ${lead.email}\n` +
      (lead.company ? `Компания: ${lead.company}\n` : "") +
      (lead.site ? `Сайт: ${lead.site}\n` : "") +
      (lead.size ? `Размер команды: ${lead.size}\n` : "") +
      (lead.note ? `Пожелание: ${lead.note}\n` : "") +
      `\nВсе заявки: node --experimental-strip-types --import ./scripts/tsalias-register.mjs scripts/account-admin.ts leads`,
  });
  if (mail.ok) markLeadNotified(lead.id);

  return NextResponse.json({ ok: true, id: lead.id, notified: mail.ok });
}
