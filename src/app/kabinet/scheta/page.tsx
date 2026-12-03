"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PLANS, formatRub } from "@/lib/site";
import { useWorkspace } from "@/components/kabinet/useWorkspace";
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

/** Счета и оплаты: настоящие заявки на счёт с сервера. */
export default function BillsPage() {
  const { session, plan, ready } = useWorkspace();
  const [items, setItems] = useState<Invoice[] | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    void fetch("/api/billing/invoice", { cache: "no-store" })
      .then(async (r) => {
        const data = (await r.json().catch(() => ({}))) as { items?: Invoice[]; error?: string };
        if (!r.ok) throw new Error(data.error || `Ошибка ${r.status}`);
        setItems(data.items || []);
      })
      .catch((e: unknown) => setErr(e instanceof Error ? e.message : "Не удалось загрузить счета"));
  }, []);

  if (!ready || !session) return null;
  const planName = (id: PlanId) => (PLANS.find((p) => p.id === id) ?? PLANS[0]).name;

  return (
    <div className="mx-auto max-w-4xl">
      <p className="text-sm text-[#6b7280]">
        {session.paid
          ? `Тариф «${plan.name}» оплачен${session.paidUntil ? ` до ${session.paidUntil.slice(0, 10)}` : ""}. Автопродления нет: продление — по новому счёту.`
          : "Бесплатный доступ: 3 статьи, 10 аудитов и 20 генераций текста в месяц. Счетов для оплаты тарифа пока нет."}
      </p>

      {err && <p className="mt-4 text-sm text-[#b91c1c]">{err}</p>}

      <div className="ws-card mt-4 min-w-0 overflow-x-auto">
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
            {items === null && (
              <tr>
                <td colSpan={5} className="text-[#6b7280]">
                  Загружаем…
                </td>
              </tr>
            )}
            {items !== null && items.length === 0 && (
              <tr>
                <td colSpan={5} className="text-[#6b7280]">
                  Заявок на счёт ещё не было.
                </td>
              </tr>
            )}
            {items?.map((i) => (
              <tr key={i.id}>
                <td className="font-medium">{i.id}</td>
                <td>{i.createdAt.slice(0, 10)}</td>
                <td>
                  Тариф «{planName(i.plan)}» · {i.period === "year" ? "год" : "месяц"}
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

      {!session.paid && (
        <Link href="/kabinet/tarify" className="ws-btn ws-btn-primary mt-5 inline-flex">
          Запросить счёт на тариф
        </Link>
      )}
      <p className="mt-4 text-[13px] text-[#6b7280]">
        Вопросы по счетам и оплате:{" "}
        <a href="mailto:sales@insont.ru" className="text-orange">
          sales@insont.ru
        </a>
      </p>
    </div>
  );
}
