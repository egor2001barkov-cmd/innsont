import { NextResponse } from "next/server";
import {
  clientIp,
  consumeResetToken,
  destroySessionsOf,
  hashPassword,
  passwordProblem,
  rateLimitOk,
} from "@/lib/auth";
import { setPassword } from "@/lib/store/accounts";

export const runtime = "nodejs";

/** POST /api/auth/reset — новый пароль по ссылке из письма. Токен расходуется одним запросом. */
export async function POST(req: Request) {
  if (!rateLimitOk(clientIp(req), "reset", 10)) {
    return NextResponse.json({ error: "Слишком много попыток. Подождите 10 минут." }, { status: 429 });
  }
  const body = (await req.json().catch(() => ({}))) as { token?: unknown; password?: unknown };
  const token = String(body.token || "");
  const password = String(body.password || "");

  const passErr = passwordProblem(password);
  if (passErr) return NextResponse.json({ error: passErr }, { status: 400 });

  const record = consumeResetToken(token);
  if (!record) {
    return NextResponse.json(
      { error: "Ссылка недействительна или истекла (она живёт 30 минут и работает один раз). Запросите новую." },
      { status: 400 },
    );
  }

  if (!setPassword(record.accountId, hashPassword(password))) {
    return NextResponse.json({ error: "Аккаунт не найден" }, { status: 404 });
  }
  // все прежние сессии закрываются: вход нужно выполнить заново уже с новым паролем
  destroySessionsOf(record.accountId);
  return NextResponse.json({ ok: true });
}
