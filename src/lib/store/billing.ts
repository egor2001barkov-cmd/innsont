import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "fs";
import { join } from "path";
import { PLANS } from "@/lib/site";
import type { PlanId } from "@/lib/session";
import { findById, saveAccount, type Account } from "@/lib/store/accounts";

/**
 * Оплата по счёту (H10, аудит 26.11.2026).
 *
 * Платёжного шлюза нет, поэтому движение такое: пользователь оставляет заявку на счёт
 * (тариф, период, реквизиты плательщика) → менеджер выставляет счёт и после оплаты
 * активирует тариф скриптом scripts/account-admin.mjs activate <номер заявки>.
 * Раньше страница «Оплата» просто ставила paid: true в браузере, а «Счета» показывала
 * выдуманные счета — теперь любое «оплачено» меняется только на сервере.
 *
 * Файлы: data/billing/requests/<номер>.json
 */

const REQUESTS_DIR = join(process.cwd(), "data", "billing", "requests");

export const INVOICE_STATUSES = ["новая", "счёт выставлен", "оплачен", "отменена"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export type InvoiceRequest = {
  id: string;
  accountId: string;
  email: string;
  plan: PlanId;
  period: "month" | "year";
  /** Сумма к оплате, ₽: месяц — priceMonthly, год — priceAnnual × 12. */
  amount: number;
  payer: { name: string; inn: string; email: string; contact: string };
  status: InvoiceStatus;
  /** Комментарий менеджера: номер счёта, дата, причина отмены. */
  note: string;
  createdAt: string;
  updatedAt: string;
  /** Дата, до которой тариф действует после активации. */
  paidUntil?: string;
};

const MAX_OPEN_REQUESTS = 3;

function isPlanId(value: unknown): value is PlanId {
  return PLANS.some((p) => p.id === value);
}

export function planAmount(plan: PlanId, period: "month" | "year") {
  const p = PLANS.find((x) => x.id === plan) ?? PLANS[0];
  return period === "year" ? p.priceAnnual * 12 : p.priceMonthly;
}

function requestPath(id: string) {
  return join(REQUESTS_DIR, `${id.replace(/[^a-zA-Z0-9-]/g, "_")}.json`);
}

function readAll(): InvoiceRequest[] {
  try {
    return readdirSync(REQUESTS_DIR)
      .filter((n) => n.endsWith(".json"))
      .map((n) => {
        try {
          return JSON.parse(readFileSync(join(REQUESTS_DIR, n), "utf8")) as InvoiceRequest;
        } catch {
          return null;
        }
      })
      .filter((x): x is InvoiceRequest => Boolean(x))
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  } catch {
    return [];
  }
}

function write(req: InvoiceRequest) {
  mkdirSync(REQUESTS_DIR, { recursive: true });
  writeFileSync(requestPath(req.id), JSON.stringify(req, null, 2), "utf8");
}

function nextId() {
  const now = new Date();
  const stamp = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const sameMonth = readAll().filter((r) => r.id.startsWith(`СЧ-${stamp}-`)).length + 1;
  return `СЧ-${stamp}-${String(sameMonth).padStart(3, "0")}`;
}

export type InvoiceInput = {
  plan: PlanId;
  period: "month" | "year";
  payerName: string;
  inn?: string;
  payerEmail: string;
  contact?: string;
};

export function createInvoiceRequest(acc: Account, input: InvoiceInput): InvoiceRequest | { error: string } {
  if (!isPlanId(input.plan)) return { error: "Неизвестный тариф" };
  if (input.period !== "month" && input.period !== "year") return { error: "Неизвестный период оплаты" };
  const payerName = input.payerName.trim().slice(0, 200);
  const payerEmail = input.payerEmail.trim().toLowerCase();
  const inn = (input.inn || "").replace(/\D/g, "");
  if (payerName.length < 2) return { error: "Укажите название компании или ФИО плательщика" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payerEmail)) return { error: "Укажите почту, на которую прислать счёт" };
  if (inn && inn.length !== 10 && inn.length !== 12) return { error: "ИНН должен содержать 10 или 12 цифр" };

  const mine = listInvoiceRequests(acc.id).filter((r) => r.status === "новая" || r.status === "счёт выставлен");
  if (mine.length >= MAX_OPEN_REQUESTS) {
    return { error: `У вас уже есть открытые заявки на счёт (${mine.length}). Дождитесь счёта или напишите на sales@insont.ru.` };
  }

  const now = new Date().toISOString();
  const req: InvoiceRequest = {
    id: nextId(),
    accountId: acc.id,
    email: acc.email,
    plan: input.plan,
    period: input.period,
    amount: planAmount(input.plan, input.period),
    payer: {
      name: payerName,
      inn,
      email: payerEmail,
      contact: (input.contact || "").trim().slice(0, 200),
    },
    status: "новая",
    note: "",
    createdAt: now,
    updatedAt: now,
  };
  write(req);
  return req;
}

export function listInvoiceRequests(accountId: string): InvoiceRequest[] {
  return readAll().filter((r) => r.accountId === accountId);
}

export function getInvoiceRequest(id: string): InvoiceRequest | null {
  return readAll().find((r) => r.id === id) || null;
}

export function openInvoiceRequests(): InvoiceRequest[] {
  return readAll().filter((r) => r.status === "новая" || r.status === "счёт выставлен");
}

export function markInvoiceRequest(id: string, status: InvoiceStatus, note = ""): InvoiceRequest | { error: string } {
  const req = getInvoiceRequest(id);
  if (!req) return { error: "Заявка не найдена" };
  req.status = status;
  req.note = note.slice(0, 500);
  req.updatedAt = new Date().toISOString();
  write(req);
  return req;
}

export function planName(plan: PlanId) {
  return (PLANS.find((p) => p.id === plan) ?? PLANS[0]).name;
}

/** Дата окончания оплаченного периода: месяц или год от точки старта. */
export function paidUntilFrom(start: Date, period: "month" | "year") {
  const end = new Date(start.getTime());
  if (period === "year") end.setFullYear(end.getFullYear() + 1);
  else end.setMonth(end.getMonth() + 1);
  return end.toISOString();
}

/**
 * Включает тариф на месяц или год. Оплаченный период начинает считать от более поздней
 * из дат: сейчас или конец действующего тарифа, чтобы продление не съедало уже
 * оплаченные дни. Возвращает дату окончания периода. Один путь для счёта и для
 * онлайн-оплаты: любое «оплачено» меняется только здесь.
 */
export function applyPaidPlan(acc: Account, plan: PlanId, period: "month" | "year"): string {
  const now = new Date();
  const current = acc.paid && acc.paidUntil ? new Date(acc.paidUntil) : null;
  const start = current && current.getTime() > now.getTime() ? current : now;
  const paidUntil = paidUntilFrom(start, period);

  acc.plan = plan;
  acc.billing = period === "year" ? "annual" : "monthly";
  acc.paid = true;
  acc.paidUntil = paidUntil;
  acc.paymentFailed = false;
  acc.failedAmount = 0;
  saveAccount(acc);
  return paidUntil;
}

/** Активирует тариф по заявке на счёт (менеджер подтвердил оплату). */
export function activatePlanForInvoice(id: string): InvoiceRequest | { error: string } {
  const req = getInvoiceRequest(id);
  if (!req) return { error: "Заявка не найдена" };
  const acc = findById(req.accountId);
  if (!acc) return { error: "Аккаунт заявки не найден" };

  const paidUntil = applyPaidPlan(acc, req.plan, req.period);

  req.status = "оплачен";
  req.paidUntil = paidUntil;
  req.updatedAt = new Date().toISOString();
  write(req);
  return req;
}

/** Публичный вид заявки для кабинета: без внутреннего идентификатора аккаунта. */
export function publicInvoice(r: InvoiceRequest) {
  const { accountId: _a, ...rest } = r;
  return rest;
}
