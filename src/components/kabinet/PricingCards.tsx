"use client";

import Link from "next/link";
import { useState } from "react";
import { PLANS, formatRub } from "@/lib/site";
import type { Session } from "@/lib/session";
import { Ico } from "./icons";

/** Карточки тарифов в кабинете: кнопка ведёт на заявку счёта, текущий тариф — с датой окончания. */
export function PricingCards({ session }: { session: Session }) {
  const [period, setPeriod] = useState<"monthly" | "annual">(session.billing === "annual" ? "annual" : "monthly");
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div>
      <div className="ws-plan-period">
        <button type="button" className={period === "monthly" ? "is-on" : ""} onClick={() => setPeriod("monthly")}>
          Ежемесячно
        </button>
        <button type="button" className={period === "annual" ? "is-on" : ""} onClick={() => setPeriod("annual")}>
          Год <span className="ws-plan-off">−10%</span>
        </button>
      </div>

      <div className="mx-auto mt-8 grid max-w-5xl gap-4 md:grid-cols-3">
        {PLANS.map((p) => {
          const price = period === "annual" ? p.priceAnnual : p.priceMonthly;
          const current = session.paid && session.plan === p.id;
          return (
            <div key={p.id} className={`ws-plan ${p.popular ? "is-popular" : ""}`}>
              <div className="flex items-start justify-between">
                <span className="ws-plan-name">{p.name}</span>
                {p.popular && (
                  <span className="ws-plan-popular">
                    <Ico name="spark" className="h-3.5 w-3.5" /> Популярный
                  </span>
                )}
              </div>
              <div className="ws-plan-price">
                <b>{formatRub(price)}</b>
                <span>/мес</span>
              </div>
              {current ? (
                <button type="button" className="ws-plan-btn" disabled>
                  Текущий{session.paidUntil ? ` · до ${session.paidUntil.slice(0, 10)}` : ""}
                </button>
              ) : (
                <Link href={`/oplata?plan=${p.id}&period=${period === "annual" ? "annual" : "monthly"}`} className="ws-plan-btn">
                  Запросить счёт
                </Link>
              )}
              <div className="ws-plan-rows">
                <div className="ws-plan-row">
                  <span>
                    <Ico name="chat" className="h-4 w-4" /> Генерации текста
                  </span>
                  <b>{p.limits.prompts}</b>
                </div>
                <div className="ws-plan-row">
                  <span>
                    <Ico name="folder" className="h-4 w-4" /> Статьи в месяц
                  </span>
                  <b>{p.limits.articles}</b>
                </div>
                <div className="ws-plan-row">
                  <span>
                    <Ico name="zap" className="h-4 w-4" /> Аудиты сайта
                  </span>
                  <b>{p.limits.audits}</b>
                </div>
                <button
                  type="button"
                  className="ws-plan-more"
                  onClick={() => setOpen(open === p.id ? null : p.id)}
                >
                  Все возможности <Ico name="chev" className="h-4 w-4" />
                </button>
                {open === p.id && (
                  <ul className="mt-2 space-y-1 text-[12.5px] text-[#4b5563]">
                    {[...p.visibility, ...p.content, ...p.agents, ...p.team].map((x) => (
                      <li key={x}>· {x}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-8 text-center text-[14px] text-[#4b5563]">
        Оплата по счёту для юрлиц и ИП: заявка → счёт на почту → тариф активируется после оплаты. Автосписания нет.
      </p>
    </div>
  );
}
