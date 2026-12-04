"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PLANS, formatRub } from "@/lib/site";
import { useWorkspace } from "@/components/kabinet/useWorkspace";
import { PAYMENT_NEXT_STEP, PAYMENT_STATUS_LABEL, type PublicPayment } from "@/lib/payments/types";
import type { PlanId } from "@/lib/session";

type Invoice = {
  id: string;
  createdAt: string;
  plan: PlanId;
  period: "month" | "year";
  amount: number;
  status: "новая" | "счёт выставлен" | "оплачен" | "отменена";
  note: string;
  paidUntil?: string;
};

const NEXT_STEP: Record<Invoice["status"], string> = {
  новая: "ждёт выставления счёта",
  "счёт выставлен": "счёт отправлен на почту плательщика",
  оплачен: "тариф активирован",
  отменена: "заявка закрыта",
};

/** Счета и оплаты: настоящие онлайн-платежи и заявки на счёт, оба списка с сервера. */
export default function BillsPage() {
  const { session, plan, ready } = useWorkspace();
  const [invoices, setInvoices] = useState<Invoice[] | null>(null);
  const [payments, setPayments] = useState<PublicPayment[] | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    void fetch("/api/billing/invoice", { cache: "no-store" })
      .then(async (r) => {
        const data = (await r.json().catch(() => ({}))) as { items?: Invoice[]; error?: string };
        if (!r.ok) throw new Error(data.error || `Ошибка ${r.status}`);
        setInvoices(data.items || []);
      })
      .catch((e: unknown) => setErr(e instanceof Error ? e.message : "Не удалось загрузить счета"));
    void fetch("/api/billing/payments", { cache: "no-store" })
      .then(async (r) => {
        const data = (await r.json().catch(() => ({}))) as { items?: PublicPayment[]; error?: string };
        if (!r.ok) throw new Error(data.error || `Ошибка ${r.status}`);
        setPayments(data.items || []);
      })
      .catch((e: unknown) => setErr(e instanceof Error ? e.message : "Не удалось загрузить оплаты"));
  }, []);

  if (!ready || !session) return null;
  const planName = (id: PlanId) => (PLANS.find((p) => p.id === id) ?? PLANS[0]).name;
  const periodName = (period: "month" | "year") => (period === "year" ? "год" : "месяц");

  return (
    <div className="mx-auto max-w-4xl">
      <p className="text-sm text-[#6b7280]">
        {session.paid
          ? `Тариф «${plan.name}» оплачен${session.paidUntil ? ` до ${session.paidUntil.slice(0, 10)}` : ""}. Автопродления нет: продление — новым платежом за месяц или год.`
          : "Бесплатный доступ: 3 статьи, 10 аудитов и 20 генераций текста в месяц. Платежей за тариф пока нет."}
      </p>

      {err && <p className="mt-4 text-sm text-[#b91c1c]">{err}</p>}

      <h2 className="mt-6 text-lg font-semibold">Онлайн-оплаты</h2>
      <div className="ws-card mt-2 min-w-0 overflow-x-auto">
        <table className="ws-table">
          <thead>
            <tr>
              <th>Номер</th>
              <th>Дата</th>
              <th>Назначение</th>
              <th>Сумма</th>
              <th>Статус</th>
            </tr>
          </thead>
          <tbody>
            {payments === null && (
              <tr>
                <td colSpan={5} className="text-[#6b7280]">
                  Загружаем…
                </td>
              </tr>
            )}
            {payments !== null && payments.length === 0 && (
              <tr>
                <td colSpan={5} className="text-[#6b7280]">
                  Онлайн-платежей ещё не было.
                </td>
              </tr>
            )}
            {payments?.map((p) => (
              <tr key={p.id}>
                <td className="font-medium">{p.id}</td>
                <td>{p.createdAt.slice(0, 10)}</td>
                <td>
                  Тариф «{planName(p.plan)}» · {periodName(p.period)}
                  {p.paidUntil && p.status === "succeeded" ? ` · действует до ${p.paidUntil.slice(0, 10)}` : ""}
                </td>
                <td>{formatRub(p.amount)}</td>
                <td>
                  {PAYMENT_STATUS_LABEL[p.status]}
                  <span className="block text-[12px] text-[#9ca3af]">{p.note || PAYMENT_NEXT_STEP[p.status]}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-8 text-lg font-semibold">Заявки на счёт</h2>
      <div className="ws-card mt-2 min-w-0 overflow-x-auto">
        <table className="ws-table">
          <thead>
            <tr>
              <th>Номер</th>
              <th>Дата</th>
              <th>Назначение</th>
              <th>Сумма</th>
              <th>Статус</th>
            </tr>
          </thead>
          <tbody>
            {invoices === null && (
              <tr>
                <td colSpan={5} className="text-[#6b7280]">
                  Загружаем…
                </td>
              </tr>
            )}
            {invoices !== null && invoices.length === 0 && (
              <tr>
                <td colSpan={5} className="text-[#6b7280]">
                  Заявок на счёт ещё не было.
                </td>
              </tr>
            )}
            {invoices?.map((i) => (
              <tr key={i.id}>
                <td className="font-medium">{i.id}</td>
                <td>{i.createdAt.slice(0, 10)}</td>
                <td>
                  Тариф «{planName(i.plan)}» · {periodName(i.period)}
                  {i.note ? ` · ${i.note}` : ""}
                </td>
                <td>{formatRub(i.amount)}</td>
                <td>
                  {i.status}
                  <span className="block text-[12px] text-[#9ca3af]">{NEXT_STEP[i.status]}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Link href="/kabinet/tarify" className="ws-btn ws-btn-primary mt-6 inline-flex">
        Оплатить тариф
      </Link>
      <p className="mt-4 text-[13px] text-[#6b7280]">
        Вопросы по счетам и оплате:{" "}
        <a href="mailto:sales@insont.ru" className="text-orange">
          sales@insont.ru
        </a>
      </p>
    </div>
  );
}
