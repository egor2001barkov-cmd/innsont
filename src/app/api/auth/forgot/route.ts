import { NextResponse } from "next/server";
import { clientIp, createResetToken, emailProblem, rateLimitOk } from "@/lib/auth";
import { mailConfigured, sendMail, supportEmail } from "@/lib/mail";
import { findByEmail } from "@/lib/store/accounts";

export const runtime = "nodejs";

/** Адрес сайта для ссылки в письме: тот же, что видит пользователь. */
function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://insont.ru").replace(/\/$/, "");
}

/**
 * POST /api/auth/forgot — «Забыли пароль?».
 *
 * Ответ одинаков для существующей и несуществующей почты, чтобы нельзя было
 * перебором узнать, у кого есть аккаунт. Если почта не настроена, пользователь
 * получает честный запасной путь вместо ложного «письмо отправлено».
 */
export async function POST(req: Request) {
  if (!rateLimitOk(clientIp(req), "forgot", 5)) {
    return NextResponse.json({ error: "Слишком много попыток. Подождите 10 минут." }, { status: 429 });
  }
  const body = (await req.json().catch(() => ({}))) as { email?: unknown };
  const email = String(body.email || "").trim().toLowerCase();
  if (emailProblem(email)) return NextResponse.json({ error: "Укажите почту, на которую регистрировался аккаунт" }, { status: 400 });

  const generic = {
    ok: true as const,
    message:
      "Если аккаунт с такой почтой есть, мы отправили на неё письмо со ссылкой для сброса пароля. Ссылка действует 30 минут.",
  };

  const acc = findByEmail(email);
  if (!acc) return NextResponse.json(generic);

  const token = createResetToken(acc.id);
  const link = `${siteUrl()}/vosstanovlenie-parolya?token=${token}`;
  const mail = await sendMail({
    to: acc.email,
    subject: "Восстановление пароля INSONT",
    text:
      `Здравствуйте, ${acc.name}!\n\n` +
      `Кто-то запросил сброс пароля для кабинета INSONT на этой почте. Если это были вы, задайте новый пароль по ссылке:\n` +
      `${link}\n\n` +
      `Ссылка действует 30 минут и работает один раз. Если вы не запрашивали сброс, просто удалите это письмо: пароль останется прежним.\n\n` +
      `INSONT — ${siteUrl()}`,
  });

  if (mail.ok) return NextResponse.json(generic);
  return NextResponse.json({
    ok: true,
    message:
      mail.reason === "not_configured"
        ? `Отправка писем пока не настроена, поэтому письмо не ушло. Напишите на ${supportEmail()} с почты, указанной при регистрации, — мы восстановим доступ.`
        : `Письмо не удалось отправить (ошибка почтового сервера). Попробуйте через 10 минут или напишите на ${supportEmail()} с почты, указанной при регистрации.`,
    mailSent: false,
  });
}
