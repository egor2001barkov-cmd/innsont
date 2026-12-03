"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { PLANS, formatRub } from "@/lib/site";
import { useWorkspace } from "@/components/kabinet/useWorkspace";
import type { PlanId } from "@/lib/session";

type Created = {
  id: string;
  plan: PlanId;
  period: "month" | "year";
  amount: number;
  status: string;
};

/**
 * Заявка на счёт (H10). Платёжного шлюза нет: пользователь оставляет реквизиты,
 * счёт выставляет менеджер, после оплаты тариф активируется на сервере.
 */
function Checkout() {
  const params = useSearchParams();
  const { session, ready } = useWorkspace();
  const planId = (params.get("plan") as PlanId) || "starter";
  const annual = params.get("period") === "annual";
  const plan = useMemo(() => PLANS.find((p) => p.id === planId) || PLANS[0], [planId]);
  const [period, setPeriod] = useState<"month" | "year">(annual ? "year" : "month");
  const [payerName, setPayerName] = useState(session?.company || "");
  const [inn, setInn] = useState(session?.inn || "");
  const [payerEmail, setPayerEmail] = useState(session?.email || "");
  const [contact, setContact] = useState(session?.name || "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);

  const amount = period === "year" ? plan.priceAnnual * 12 : plan.priceMonthly;
  const periodLabel = period === "year" ? "год" : "месяц";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/billing/invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: plan.id,
          period,
          payerName,
          inn,
          payerEmail,
          contact,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as (Created & { notified?: boolean }) & { error?: string };
      if (!res.ok) {
        setErr(data.error || `Не удалось создать заявку (код ${res.status})`);
        return;
      }
      setCreated(data);
    } catch {
      setErr("Сеть недоступна, попробуйте ещё раз");
    } finally {
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <div className="mx-auto max-w-lg px-5 py-14">
        <h1 className="text-4xl">Запрос счёта на тариф</h1>
        <p className="mt-2 text-muted">Заявку оставляют из кабинета: так счёт привязывается к вашему аккаунту.</p>
        <div className="card mt-8 space-y-3 p-6">
          <Link href="/vhod" className="btn-primary block w-full text-center">
            Войти
          </Link>
          <Link href="/registratsiya" className="block w-full text-center text-sm text-orange">
            Создать аккаунт: 3 статьи и 10 аудитов в месяц бесплатно
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-5 py-14">
      <h1 className="text-4xl">Запрос счёта на тариф</h1>
      <p className="mt-2 text-muted">
        {plan.name} · {periodLabel} · {formatRub(amount)}
        {period === "year" ? ` (${formatRub(plan.priceAnnual)} в месяц)` : ""}
      </p>

      {created ? (
        <div className="card mt-8 p-6">
          <h2 className="text-2xl">Заявка принята</h2>
          <p className="mt-2 text-sm text-muted">
            Номер заявки {created.id}. Менеджер выставит счёт на {payerEmail} и пришлёт его в течение рабочего дня.
            После оплаты тариф «{plan.name}» активируется в кабинете, лимиты обновятся автоматически.
          </p>
          <p className="mt-3 text-sm text-muted">
            Статус заявки — в разделе «Счета». Вопросы по оплате: sales@insont.ru.
          </p>
          <Link href="/kabinet/scheta" className="btn-primary mt-5 inline-flex">
            Перейти в счета
          </Link>
        </div>
      ) : (
        <>
          <form className="card mt-8 space-y-3 p-6" onSubmit={(e) => void submit(e)}>
            <div className="ws-plan-period">
              <button type="button" className={period === "month" ? "is-on" : ""} onClick={() => setPeriod("month")}>
                Ежемесячно
              </button>
              <button type="button" className={period === "year" ? "is-on" : ""} onClick={() => setPeriod("year")}>
                Год <span className="ws-plan-off">−10%</span>
              </button>
            </div>
            <input
              className="input"
              required
              placeholder="Название компании, ИП или ФИО плательщика"
              value={payerName}
              onChange={(e) => setPayerName(e.target.value)}
              maxLength={200}
            />
            <input
              className="input"
              placeholder="ИНН (для юрлиц и ИП, 10 или 12 цифр)"
              value={inn}
              onChange={(e) => setInn(e.target.value)}
              inputMode="numeric"
              maxLength={12}
            />
            <input
              className="input"
              type="email"
              required
              placeholder="Email, на который прислать счёт"
              value={payerEmail}
              onChange={(e) => setPayerEmail(e.target.value)}
              autoComplete="email"
            />
            <input
              className="input"
              placeholder="Контактное лицо и телефон (необязательно)"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              maxLength={200}
            />
            {err && <p className="text-sm text-[#b91c1c]">{err}</p>}
            <button className="btn-primary w-full" type="submit" disabled={busy}>
              {busy ? "Отправляем…" : `Запросить счёт на ${formatRub(amount)}`}
            </button>
            <p className="text-[13px] text-muted">
              Оплата по счёту (безналичный расчёт). Онлайн-оплата картой и СБП пока не подключена.
            </p>
          </form>
          <p className="mt-5 text-center text-sm">
            <Link href="/kabinet/tarify" className="text-orange">
              Вернуться к тарифам
            </Link>
          </p>
        </>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Checkout />
    </Suspense>
  );
}
