"use client";

import { useEffect, useState } from "react";

export type CardPayments = { enabled: boolean; ways: string };

// Значение общее для всех компонентов на странице: спрашиваем сервер один раз
let known: CardPayments | null = null;

/**
 * Можно ли оплатить тариф картой на этом сервере. Сервер отвечает по своей настройке
 * банка, поэтому кнопки и тексты не обещают оплату картой, пока она не подключена.
 * null — ответ ещё не получен (нет входа или сеть занята).
 */
export function useCardPayments() {
  const [state, setState] = useState<CardPayments | null>(known);
  useEffect(() => {
    if (known) return;
    let alive = true;
    fetch("/api/billing/payments", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { enabled?: unknown; ways?: unknown } | null) => {
        if (!alive || !d) return;
        known = { enabled: Boolean(d.enabled), ways: typeof d.ways === "string" ? d.ways : "картой" };
        setState(known);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

/** Текст способов оплаты для карточек тарифов; null пока сервер не ответил. */
export function payWaysText(state: CardPayments | null) {
  if (!state?.enabled) return "Оплата по счёту для юрлиц и ИП. Автопродления нет.";
  return `Оплата ${state.ways} онлайн или по счёту для юрлиц и ИП. Автопродления нет.`;
}
