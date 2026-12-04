import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "fs";
import { join } from "path";
import { PLANS } from "@/lib/site";
import type { PlanId } from "@/lib/session";
import type { PaymentPeriod, PaymentProvider, PaymentStatus, PublicPayment } from "@/lib/payments/types";
import type { Account } from "@/lib/store/accounts";
import { planAmount } from "@/lib/store/billing";

/**
 * Записи онлайн-платежей (Точка Банк, 04.12.2026).
 *
 * Одна запись — один платёж за месяц или год. Сумму и тариф задаёт сервер, покупатель
 * выбирает только тариф и период: в банке не может пройти сумма, которой мы не ждали.
 * Файлы: data/billing/payments/<номер>.json
 *
 * Статусы:
 *   pending   ссылка создана, оплаты ещё нет
 *   succeeded банк подтвердил оплату, тариф включён (только через syncPayment)
 *   canceled  истекла или возвращена до активации
 *   failed    банк не создал ссылку или операция не сошлась с записью (тариф не включаем)
 */

const PAYMENTS_DIR = join(process.cwd(), "data", "billing", "payments");

export type Payment = {
  id: string;
  accountId: string;
  email: string;
  plan: PlanId;
  period: PaymentPeriod;
  /** Сумма, ₽: месяц — priceMonthly, год — priceAnnual × 12. */
  amount: number;
  provider: PaymentProvider;
  /** operationId у банка. */
  providerPaymentId: string;
  /** Страница оплаты: возвращаем её при повторном запросе, пока платёж не завершён. */
  paymentLink: string;
  status: PaymentStatus;
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
  /** Дата, до которой тариф действует после оплаты. */
  paidUntil?: string;
  /** Причина для покупателя — своими словами. */
  note?: string;
  /** Техническая причина сбоя для администратора: текст ответа банка без ключей. */
  errorDetail?: string;
  /** Когда последний раз сверяли состояние с банком. */
  lastSyncedAt?: string;
};

export function isPlanId(value: unknown): value is PlanId {
  return PLANS.some((p) => p.id === value);
}

function paymentPath(id: string) {
  return join(PAYMENTS_DIR, `${id.replace(/[^a-zA-Z0-9-]/g, "_")}.json`);
}

function readAll(): Payment[] {
  try {
    return readdirSync(PAYMENTS_DIR)
      .filter((n) => n.endsWith(".json"))
      .map((n) => {
        try {
          return JSON.parse(readFileSync(join(PAYMENTS_DIR, n), "utf8")) as Payment;
        } catch {
          return null;
        }
      })
      .filter((x): x is Payment => Boolean(x))
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  } catch {
    return [];
  }
}

function write(p: Payment) {
  mkdirSync(PAYMENTS_DIR, { recursive: true });
  writeFileSync(paymentPath(p.id), JSON.stringify(p, null, 2), "utf8");
}

/** Номер платежа: PM-ГГММ-NNN. Он же номер заказа в банке (paymentLinkId). */
function nextId() {
  const now = new Date();
  const stamp = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const sameMonth = readAll().filter((p) => p.id.startsWith(`PM-${stamp}-`)).length + 1;
  return `PM-${stamp}-${String(sameMonth).padStart(3, "0")}`;
}

export function createPayment(acc: Account, plan: PlanId, period: PaymentPeriod, provider: PaymentProvider): Payment | { error: string } {
  if (!isPlanId(plan)) return { error: "Неизвестный тариф" };
  if (period !== "month" && period !== "year") return { error: "Неизвестный период оплаты" };
  const now = new Date().toISOString();
  const p: Payment = {
    id: nextId(),
    accountId: acc.id,
    email: acc.email,
    plan,
    period,
    amount: planAmount(plan, period),
    provider,
    providerPaymentId: "",
    paymentLink: "",
    status: "pending",
    createdAt: now,
    updatedAt: now,
  };
  write(p);
  return p;
}

export const getPayment = (id: string) => readAll().find((p) => p.id === id) || null;

export const findPaymentByProviderId = (providerPaymentId: string) =>
  readAll().find((p) => p.providerPaymentId && p.providerPaymentId === providerPaymentId) || null;

export const listPayments = (accountId: string) => readAll().filter((p) => p.accountId === accountId);

/** Последние платежи всех аккаунтов — для администратора сервера. */
export const recentPayments = (limit = 30) => readAll().slice(0, limit);

/** Ограничение от потока ссылок: у одного аккаунта не больше столько незавершённых платежей. */
const MAX_OPEN = 5;

export function hasOpenSlots(accountId: string) {
  return listPayments(accountId).filter((p) => p.status === "pending").length < MAX_OPEN;
}

export function attachProvider(id: string, providerPaymentId: string, paymentLink: string): Payment | null {
  const p = getPayment(id);
  if (!p) return null;
  return markPayment(id, { providerPaymentId, paymentLink });
}

export function markPayment(id: string, patch: Partial<Payment>): Payment | null {
  const p = getPayment(id);
  if (!p) return null;
  const next: Payment = { ...p, ...patch, updatedAt: new Date().toISOString() };
  write(next);
  return next;
}

/** Публичный вид для кабинета: без идентификаторов аккаунта и банка и без технических подробностей. */
export function publicPayment(p: Payment): PublicPayment {
  const { accountId: _a, providerPaymentId: _op, paymentLink: _l, errorDetail: _e, lastSyncedAt: _s, ...rest } = p;
  return rest;
}
