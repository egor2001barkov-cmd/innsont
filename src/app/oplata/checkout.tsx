"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { PLANS, formatRub } from "@/lib/site";
import { apiMe } from "@/lib/client-auth";
import { useWorkspace } from "@/components/kabinet/useWorkspace";
import type { PaymentPeriod, PublicPayment } from "@/lib/payments/types";
import type { PlanId } from "@/lib/session";

const PERIOD_LABEL: Record<PaymentPeriod, string> = { month: "месяц", year: "год" };
const planById = (id: PlanId) => PLANS.find((p) => p.id === id) ?? PLANS[0];
// Месяц — priceMonthly, год — priceAnnual × 12. Ту же сумму считает сервер (store/payments)
const planPrice = (id: PlanId, period: PaymentPeriod) => {
  const plan = planById(id);
  return period === "year" ? plan.priceAnnual * 12 : plan.priceMonthly;
};
const dateRu = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }) : "";
const retryHref = (p: PublicPayment) => `/oplata?plan=${p.plan}&period=${p.period === "year" ? "annual" : "monthly"}`;

type CreatedInvoice = { id: string; plan: PlanId; period: PaymentPeriod; amount: number; status: string; notified?: boolean };

/**
 * Состояние платежа после возврата с сайта банка: страница опрашивает сервер,
 * а сервер сверяется с банком. failed — банк вернул покупателя без подтверждения оплаты.
 */
function PaymentResult({ id, failed }: { id: string; failed: boolean }) {
  const [payment, setPayment] = useState<PublicPayment | null>(null);
  const [error, setError] = useState("");
  const [stale, setStale] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [stopped, setStopped] = useState(false);

  useEffect(() => {
    if (stopped) return;
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch(`/api/billing/payments/${encodeURIComponent(id)}`, { cache: "no-store" });
        const data = (await res.json().catch(() => ({}))) as { payment?: PublicPayment; stale?: boolean; error?: string };
        if (!alive) return;
        if (!res.ok || !data.payment) {
          setError(data.error || `Не удалось получить состояние платежа (код ${res.status})`);
          setStopped(true);
          return;
        }
        setPayment(data.payment);
        setStale(data.stale ? data.error || "" : "");
        if (data.payment.status === "succeeded") {
          // Тариф уже включён на сервере: обновляем кабинет, чтобы лимиты применились сразу
          void apiMe();
          setStopped(true);
        } else if (data.payment.status !== "pending" || failed) {
          // Оплачено, отменено или банк вернул без оплаты: дальше ждать нечего
          setStopped(true);
        }
      } catch {
        if (alive) setStale("Сеть недоступна — проверяем состояние позже");
      }
    };
    void load();
    const timer = setInterval(() => void load(), 3000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [id, stopped, attempts, failed]);

  useEffect(() => {
    if (stopped) return;
    // Банк подтверждает оплату за секунды; через две минуты ожидания останавливаемся и предлагаем проверять вручную
    const limit = setTimeout(() => setStopped(true), 120_000);
    return () => clearTimeout(limit);
  }, [stopped, attempts]);

  return (
    <div className="mx-auto max-w-lg px-5 py-14">
      {!payment && !error && (
        <div className="card p-6">
          <h1 className="text-2xl">Проверяем оплату…</h1>
          <p className="mt-2 text-sm text-muted">Запрашиваем состояние платежа в банке.</p>
        </div>
      )}
      {error && (
        <div className="card p-6">
          <h1 className="text-2xl">Платёж не найден</h1>
          <p className="mt-2 text-sm text-muted">{error}</p>
          <Link href="/kabinet/tarify" className="btn-primary mt-5 inline-flex">
            Вернуться к тарифам
          </Link>
        </div>
      )}
      {payment?.status === "succeeded" && (
        <div className="card border-[#bbe5c9] bg-[#f3faf5] p-7">
          <h1 className="text-3xl">Оплата прошла</h1>
          <p className="mt-3 text-[16px] leading-relaxed text-[#1f2937]">
            Тариф «{planById(payment.plan).name}» на {PERIOD_LABEL[payment.period]} оплачен
            {payment.paidUntil ? ` и действует до ${dateRu(payment.paidUntil)} Лимиты кабинета уже обновились.` : ". Лимиты кабинета уже обновились."}
          </p>
          <p className="mt-2 text-sm text-muted">Автопродления нет: когда период закончится, кабинет вернётся на бесплатный доступ, данные сохранятся.</p>
          <Link href="/kabinet" className="btn-primary mt-6 inline-flex">
            Открыть кабинет
          </Link>
        </div>
      )}
      {payment?.status === "canceled" && (
        <div className="card p-7">
          <h1 className="text-2xl">Платёж не прошёл</h1>
          <p className="mt-3 text-[16px] leading-relaxed">{payment.note || "Банк не подтвердил оплату."}</p>
          <p className="mt-2 text-sm text-muted">Тариф не изменился.</p>
          <Link href={retryHref(payment)} className="btn-primary mt-6 inline-flex">
            Попробовать ещё раз
          </Link>
        </div>
      )}
      {payment?.status === "failed" && (
        <div className="card p-7">
          <h1 className="text-2xl">Платёж не создан</h1>
          <p className="mt-3 text-[16px] leading-relaxed">{payment.note || "Платёжный сервис не принял платёж."}</p>
          <Link href={retryHref(payment)} className="btn-primary mt-6 inline-flex">
            Попробовать ещё раз
          </Link>
          <p className="mt-4 text-sm text-muted">
            Если ошибка повторяется, напишите на{" "}
            <a href="mailto:support@insont.ru" className="text-orange">
              support@insont.ru
            </a>
          </p>
        </div>
      )}
      {payment?.status === "pending" && (
        <div className="card p-7">
          <h1 className="text-2xl">
            {failed ? "Оплата не завершена" : stopped ? "Оплата пока не подтверждена" : "Ждём подтверждение оплаты…"}
          </h1>
          <p className="mt-3 text-[16px] leading-relaxed">
            Тариф «{planById(payment.plan).name}» на {PERIOD_LABEL[payment.period]}, {formatRub(payment.amount)}.{" "}
            {failed
              ? "Банк вернул на сайт без подтверждения оплаты. Тариф не изменился."
              : stopped
                ? "Банк ещё не сообщил об оплате. Если вы оплачивали, подтверждение приходит в течение нескольких минут — проверьте позже или напишите нам."
                : "Обычно это занимает до минуты. Если вы ещё не оплачивали, вернитесь на страницу оплаты."}
          </p>
          {stale && <p className="mt-2 text-sm text-[#b45309]">{stale}</p>}
          <p className="mt-2 text-sm text-muted">Ссылка на оплату действует 7 дней с момента создания.</p>
          {failed ? (
            <Link href={retryHref(payment)} className="btn-primary mt-6 inline-flex">
              Попробовать ещё раз
            </Link>
          ) : (
            <button type="button" className="btn-outline mt-6" onClick={() => (setAttempts((n) => n + 1), setStopped(false))}>
              Проверить ещё раз
            </button>
          )}
        </div>
      )}
    </div>
  );
}

type CheckoutProps = { card: boolean; ways: string };

/**
 * Оплата тарифа: картой онлайн (Точка Банк) или счётом для юрлиц и ИП.
 * card и ways считает сервер по настройке банка: пока ключей нет, кнопки карты нет,
 * и текст честно говорит, что онлайн-оплата подключается.
 */
export function Checkout({ card, ways }: CheckoutProps) {
  const params = useSearchParams();
  const { session, ready } = useWorkspace();
  const paymentId = params.get("payment");
  const failed = params.get("failed") === "1";
  const requested = params.get("plan");
  const [planId, setPlanId] = useState<PlanId>(PLANS.some((p) => p.id === requested) ? (requested as PlanId) : "basic");
  const plan = planById(planId);
  const [period, setPeriod] = useState<PaymentPeriod>(params.get("period") === "annual" ? "year" : "month");
  const [mode, setMode] = useState<"card" | "invoice">(card && params.get("invoice") !== "1" ? "card" : "invoice");
  const [payerName, setPayerName] = useState(session?.company || "");
  const [inn, setInn] = useState(session?.inn || "");
  const [payerEmail, setPayerEmail] = useState(session?.email || "");
  const [contact, setContact] = useState(session?.name || "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<CreatedInvoice | null>(null);
  // Пока кабинета в хранилище браузера нет, пробуем восстановить его по cookie — и только потом просим войти
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (ready) return;
    void apiMe().finally(() => setChecking(false));
  }, [ready]);

  useEffect(() => {
    if (!session) return;
    setPayerName(session.company || "");
    setInn(session.inn || "");
    setPayerEmail(session.email || "");
    setContact(session.name || "");
  }, [session?.email]);

  const amount = planPrice(plan.id, period);

  async function pay() {
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/billing/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: plan.id, period }),
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setErr(data.error || `Не удалось создать платёж (код ${res.status})`);
        return;
      }
      window.location.assign(data.url);
    } catch {
      setErr("Сеть недоступна, попробуйте ещё раз");
    } finally {
      setBusy(false);
    }
  }

  async function submitInvoice(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/billing/invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: plan.id, period, payerName, inn, payerEmail, contact }),
      });
      const data = (await res.json().catch(() => ({}))) as CreatedInvoice & { error?: string };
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

  if (paymentId) return <PaymentResult id={paymentId} failed={failed} />;

  if (!ready && checking) {
    return (
      <div className="mx-auto max-w-lg px-5 py-14">
        <h1 className="text-4xl">Оплата тарифа</h1>
        <p className="mt-2 text-muted">Проверяем кабинет…</p>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="mx-auto max-w-lg px-5 py-14">
        <h1 className="text-4xl">Оплата тарифа</h1>
        <p className="mt-2 text-muted">Тариф оплачивают из кабинета: так платёж привязывается к вашему аккаунту.</p>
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
      <h1 className="text-4xl">Оплата тарифа</h1>
      <p className="mt-2 text-muted">
        Разовый платёж, автопродления нет. Когда период закончится, кабинет вернётся на бесплатный доступ, данные сохранятся.
      </p>

      {created ? (
        <div className="card mt-8 p-6">
          <h2 className="text-2xl">Заявка на счёт принята</h2>
          {created.notified ? (
            <p className="mt-2 text-sm text-muted">
              Номер заявки {created.id}. Менеджер выставит счёт на {payerEmail} и пришлёт его в течение рабочего дня. После
              оплаты тариф «{plan.name}» активируется в кабинете, лимиты обновятся автоматически.
            </p>
          ) : (
            <p className="mt-2 text-sm text-muted">
              Номер заявки {created.id}. Уведомление менеджеру отправить не удалось, поэтому чтобы не ждать, напишите нам и
              назовите номер:{" "}
              <a href="mailto:sales@insont.ru" className="text-orange">
                sales@insont.ru
              </a>
            </p>
          )}
          <p className="mt-3 text-sm text-muted">Статус заявки — в разделе «Счета». Вопросы по оплате: sales@insont.ru.</p>
          <Link href="/kabinet/scheta" className="btn-primary mt-5 inline-flex">
            Перейти в счета
          </Link>
        </div>
      ) : (
        <>
          <div className="card mt-8 space-y-4 p-6">
            <div className="grid grid-cols-3 gap-2">
              {PLANS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPlanId(p.id)}
                  className={`rounded-lg border px-3 py-2 text-sm font-semibold ${p.id === plan.id ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}
                >
                  {p.name}
                </button>
              ))}
            </div>
            <div className="ws-plan-period">
              <button type="button" className={period === "month" ? "is-on" : ""} onClick={() => setPeriod("month")}>
                Ежемесячно
              </button>
              <button type="button" className={period === "year" ? "is-on" : ""} onClick={() => setPeriod("year")}>
                Год <span className="ws-plan-off">−10%</span>
              </button>
            </div>
            <div>
              <p className="text-3xl font-semibold tracking-tight">{formatRub(amount)}</p>
              <p className="mt-1 text-sm text-muted">
                Тариф «{plan.name}» · {period === "year" ? `год (${formatRub(plan.priceAnnual)} в месяц)` : "месяц"}
              </p>
            </div>
            {card && (
              <>
                <button type="button" className="btn-primary w-full" disabled={busy} onClick={() => void pay()}>
                  {busy ? "Создаём платёж…" : `Оплатить ${ways} ${formatRub(amount)}`}
                </button>
                <p className="text-[13px] text-muted">
                  Оплата проходит на странице Точка Банка: данные карты вводятся там и к нам не поступают. Тариф включится
                  автоматически после подтверждения оплаты.
                </p>
              </>
            )}
            {!card && (
              <p className="text-[13px] text-muted">Онлайн-оплата {ways} подключается. Сейчас тариф можно оплатить по счёту.</p>
            )}
            {err && <p className="text-sm text-[#b91c1c]">{err}</p>}
            {card && (
              <button
                type="button"
                className="w-full text-center text-sm text-orange underline-offset-2 hover:underline"
                onClick={() => setMode(mode === "card" ? "invoice" : "card")}
              >
                {mode === "card" ? "Юрлицу или ИП — оплата по счёту" : "Вернуться к оплате картой"}
              </button>
            )}
          </div>

          {mode === "invoice" && (
            <form className="card mt-4 space-y-3 p-6" onSubmit={(e) => void submitInvoice(e)}>
              <h2 className="text-lg font-semibold">Заявка на счёт</h2>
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
              <button className="btn-outline w-full" type="submit" disabled={busy}>
                {busy ? "Отправляем…" : `Запросить счёт на ${formatRub(amount)}`}
              </button>
              <p className="text-[13px] text-muted">Безналичный расчёт: счёт приходит на почту, тариф активируется после оплаты.</p>
            </form>
          )}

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
