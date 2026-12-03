"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";

const CRUMBS = [
  { href: "/", name: "Главная" },
  { href: "/vhod", name: "Вход" },
  { href: "/vosstanovlenie-parolya", name: "Восстановление пароля" },
];

type Notice = { kind: "ok" | "error"; text: string };

async function postJson(url: string, body: unknown) {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) return { ok: false as const, error: String(data.error || `Ошибка ${res.status}`) };
    return { ok: true as const, data };
  } catch {
    return { ok: false as const, error: "Сеть недоступна, попробуйте ещё раз" };
  }
}

/** Шаг 1: почта → письмо со ссылкой. Шаг 2 (со ссылкой из письма): новый пароль. */
function Screen() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [linkState, setLinkState] = useState<"checking" | "valid" | "invalid">("checking");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) return;
    setLinkState("checking");
    void fetch(`/api/auth/reset-check?token=${encodeURIComponent(token)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { valid?: boolean }) => setLinkState(d.valid ? "valid" : "invalid"))
      .catch(() => setLinkState("invalid"));
  }, [token]);

  async function requestLetter(formData: FormData) {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    const res = await postJson("/api/auth/forgot", { email: String(formData.get("email") || "") });
    setBusy(false);
    if (!res.ok) return setNotice({ kind: "error", text: res.error });
    setNotice({ kind: "ok", text: String(res.data.message || "") });
  }

  async function setNewPassword(formData: FormData) {
    if (busy) return;
    const password = String(formData.get("password") || "");
    if (password !== String(formData.get("password2") || "")) {
      return setNotice({ kind: "error", text: "Пароли не совпадают" });
    }
    setBusy(true);
    setNotice(null);
    const res = await postJson("/api/auth/reset", { token, password });
    setBusy(false);
    if (!res.ok) return setNotice({ kind: "error", text: res.error });
    setDone(true);
  }

  return (
    <div className="mx-auto max-w-md px-5 py-16">
      <Breadcrumbs items={CRUMBS} />
      {!token && (
        <>
          <h1 className="text-4xl">Восстановление пароля</h1>
          <p className="mt-2 text-muted">Пришлём ссылку для сброса на почту аккаунта.</p>
          <form className="card mt-8 p-6" onSubmit={(e) => void requestLetter(new FormData(e.currentTarget))} method="post">
            <input className="input" type="email" name="email" required placeholder="Почта" autoComplete="email" />
            {notice && (
              <p className={`mt-3 text-sm ${notice.kind === "error" ? "text-[#b91c1c]" : "text-[#15803d]"}`}>{notice.text}</p>
            )}
            <button className="btn-primary mt-5 w-full" type="submit" disabled={busy}>
              {busy ? "Отправляем…" : "Отправить ссылку"}
            </button>
          </form>
          <p className="mt-4 text-center text-sm text-muted">
            Вспомнили пароль? <Link href="/vhod" className="text-orange">Войти</Link>
          </p>
        </>
      )}

      {token && linkState === "checking" && <p className="mt-8 text-muted">Проверяем ссылку…</p>}

      {token && linkState === "invalid" && (
        <>
          <h1 className="text-4xl">Ссылка недействительна</h1>
          <p className="mt-4 text-muted">Ссылка действует 30 минут и работает один раз. Запросите новую.</p>
          <Link href="/vosstanovlenie-parolya" className="btn-primary mt-6 inline-flex">
            Запросить новую ссылку
          </Link>
        </>
      )}

      {token && linkState === "valid" && !done && (
        <>
          <h1 className="text-4xl">Задайте новый пароль</h1>
          <p className="mt-2 text-muted">Минимум 8 символов. После сохранения нужно будет войти заново.</p>
          <form className="card mt-8 p-6" onSubmit={(e) => void setNewPassword(new FormData(e.currentTarget))} method="post">
            <input className="input" type="password" name="password" required minLength={8} placeholder="Новый пароль" autoComplete="new-password" />
            <input className="input mt-3" type="password" name="password2" required minLength={8} placeholder="Ещё раз" autoComplete="new-password" />
            {notice && <p className="mt-3 text-sm text-[#b91c1c]">{notice.text}</p>}
            <button className="btn-primary mt-5 w-full" type="submit" disabled={busy}>
              {busy ? "Сохраняем…" : "Сохранить пароль"}
            </button>
          </form>
        </>
      )}

      {token && done && (
        <>
          <h1 className="text-4xl">Пароль изменён</h1>
          <p className="mt-4 text-muted">Все прежние входы в кабинет закрыты.</p>
          <Link href="/vhod" className="btn-primary mt-6 inline-flex">
            Войти с новым паролем
          </Link>
        </>
      )}
    </div>
  );
}

export function ResetScreen() {
  return (
    <Suspense>
      <Screen />
    </Suspense>
  );
}
