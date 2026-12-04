"use client";

import Link from "next/link";
import { useState } from "react";
import { SITE } from "@/lib/site";

/** Форма заявки на демо: отправляется на /api/demo, ответ — честный, ушло ли письмо. */
export function DemoForm() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<{ email: string; notified: boolean } | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
    // Скрытое поле заполняет только бот: заявку не отправляем и ошибку не показываем
    if (data.website) return;
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = (await res.json().catch(() => ({}))) as { notified?: boolean; error?: string };
      if (!res.ok) {
        setErr(json.error || `Не удалось отправить заявку (код ${res.status})`);
        return;
      }
      setDone({ email: data.email, notified: Boolean(json.notified) });
    } catch {
      setErr("Сеть недоступна, попробуйте ещё раз");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card self-start p-6" onSubmit={(e) => void submit(e)}>
      {done ? (
        <div>
          <h2 className="text-2xl">Заявка принята</h2>
          {done.notified ? (
            <p className="mt-2 text-muted">Пишем на {done.email} и договариваемся о времени встречи.</p>
          ) : (
            <p className="mt-2 text-muted">
              Заявка сохранена. Если за рабочий день письма нет, напишите в Telegram{" "}
              <a href={SITE.telegram} className="text-orange underline-offset-2 hover:underline" rel="noopener noreferrer">
                {SITE.telegramHandle}
              </a>{" "}
              — так быстрее.
            </p>
          )}
        </div>
      ) : (
        <>
          <h2 className="text-2xl">Записаться на демо</h2>
          <div className="mt-5 space-y-3">
            <input className="input" required placeholder="Имя" name="name" maxLength={100} autoComplete="name" />
            <input className="input" required type="email" placeholder="Рабочая почта" name="email" maxLength={150} autoComplete="email" />
            <input className="input" placeholder="Компания" name="company" maxLength={150} autoComplete="organization" />
            <input className="input" placeholder="Сайт" name="site" maxLength={150} inputMode="url" />
            <select className="input" name="size" defaultValue="">
              <option value="" disabled>
                Размер команды
              </option>
              <option>1–5</option>
              <option>6–20</option>
              <option>21–100</option>
              <option>100+</option>
            </select>
            <textarea className="input min-h-24" placeholder="Что хотите увидеть на демо?" name="note" maxLength={1000} />
            {/* Ловушка для ботов: поле скрыто, люди его не видят и не заполняют */}
            <input className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" />
            {err && <p className="text-sm text-[#b91c1c]">{err}</p>}
            <button className="btn-primary w-full" type="submit" disabled={busy}>
              {busy ? "Отправляем…" : "Заказать демо"}
            </button>
            <p className="text-xs text-muted">
              Нажимая кнопку, вы соглашаетесь с{" "}
              <Link href="/politika" className="underline underline-offset-2 hover:text-ink">
                политикой обработки персональных данных
              </Link>
              .
            </p>
          </div>
        </>
      )}
    </form>
  );
}
