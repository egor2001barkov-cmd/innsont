import { findById, type Account } from "@/lib/store/accounts";
import { applyPaidPlan, planName } from "@/lib/store/billing";
import { sendMail, supportEmail } from "@/lib/mail";
import {
  activeProvider,
  cardPaymentsEnabled,
  createTochkaPayment,
  extractWebhookToken,
  forgetWebhookKey,
  getTochkaOperation,
  mockCreatePayment,
  mockOperation,
  readWebhookPayload,
  registerTochkaWebhook,
  resolveMerchantIds,
  tochkaWebhookKey,
  verifyTochkaWebhook,
  type CallDeps,
  type TochkaOperation,
} from "@/lib/payments/tochka";
import type { PaymentPeriod, PaymentStatus } from "@/lib/payments/types";
import {
  attachProvider,
  createPayment,
  findPaymentByProviderId,
  getPayment,
  hasOpenSlots,
  isPlanId,
  listPayments,
  markPayment,
  publicPayment,
  type Payment,
} from "@/lib/store/payments";
import type { PlanId } from "@/lib/session";

/**
 * Связка платежа, банка и тарифа (04.12.2026).
 *
 * Правило одно: тариф включается только в applyOperation, когда банк показал статус
 * APPROVED, а сумма и номер заказа совпали с записью. Ни уведомление банка, ни ответ
 * страницы оплаты сами по себе ничего не включают — уведомление лишь повод переспросить банк.
 */

export const ONLINE_PAY_DISABLED = "Онлайн-оплата картой пока не подключена. Тариф можно оплатить по счёту.";
export const BANK_UNAVAILABLE = "Банк сейчас не отвечает. Платёж не создан, деньги не списаны — попробуйте ещё раз через пару минут.";
export const BANK_REJECTED = "Банк не принял платёж. Деньги не списаны. Напишите на support@insont.ru, разберёмся.";
const MISMATCH_NOTE = "Операция в банке не сошла с тарифом. Деньги, если они списались, вернём — напишите на support@insont.ru";
const EXPIRED_NOTE = "Время на оплату вышло. Создайте новый платёж — это займёт полминуты.";
const REFUND_NOTE = "Платёж возвращён до активации тарифа.";

/** Ссылка действует 7 дней: незавершённый платёж старше не предлагаем заново. */
const LINK_LIFETIME_MS = 7 * 24 * 3600 * 1000;
/**
 * Одновременные запросы по одному платежу (две вкладки, опрос плюс повтор создания ссылки)
 * сходятся в один вызов банка. Пауза короче интервала опроса страницы (3 секунды):
 * при 4 секундах каждый второй опрос был холостым, и после возврата из банка
 * покупатель лишние несколько секунд видел «ждём подтверждение».
 */
const SYNC_INTERVAL_MS = 1500;

export type StartResult =
  | { ok: true; payment: Payment; url: string; reused: boolean }
  | { ok: false; status: 400 | 403 | 429 | 502 | 503; error: string };
export type SyncResult = { ok: true; payment: Payment } | { ok: false; error: string };

/** Назначение платежа: его видит покупатель на странице банка и в выписке. */
export function paymentPurpose(p: Pick<Payment, "plan" | "period" | "id">) {
  return `Тариф «${planName(p.plan)}» INSONT на ${p.period === "year" ? "год" : "1 месяц"} (заказ ${p.id})`;
}

async function providerOperation(p: Payment, deps: CallDeps): Promise<{ ok: true; operation: TochkaOperation } | { ok: false; detail: string }> {
  if (p.provider === "mock") {
    const op = mockOperation(p.providerPaymentId);
    return op ? { ok: true, operation: op } : { ok: false, detail: "заглушка не помнит операцию: процесс перезапускался" };
  }
  return getTochkaOperation(p.providerPaymentId, deps);
}

/**
 * Сверяет запись с состоянием операции в банке и при необходимости меняет статус.
 * Синхронная часть после ответа банка выполняется без ожиданий: два одновременных
 * подтверждения не включат тариф дважды — второе увидит уже завершённый платёж.
 */
function applyOperation(p: Payment, op: TochkaOperation): Payment {
  const current = getPayment(p.id);
  if (!current || current.status === "succeeded" || current.status === "canceled") return current ?? p;

  if (op.status === "APPROVED") {
    if (op.amount !== current.amount || (op.paymentLinkId && op.paymentLinkId !== current.id)) {
      // Такое возможно только при ошибке интеграции: тариф не включаем и зовём администратора
      return markPayment(current.id, { status: "failed", note: MISMATCH_NOTE, errorDetail: `operationId=${current.providerPaymentId}, сумма ${op.amount}, заказ ${op.paymentLinkId}` }) ?? current;
    }
    const acc = findById(current.accountId);
    if (!acc) return markPayment(current.id, { status: "failed", note: MISMATCH_NOTE, errorDetail: "аккаунт платежа не найден" }) ?? current;
    const paidUntil = applyPaidPlan(acc, current.plan, current.period);
    const saved =
      markPayment(current.id, {
        status: "succeeded",
        paidAt: op.paidAt || new Date().toISOString(),
        paidUntil,
        note: undefined,
        errorDetail: undefined,
      }) ?? current;
    // Сюда попадаем один раз: повторное подтверждение увидит статус succeeded выше
    void notifySucceeded(saved);
    return saved;
  }
  if (op.status === "EXPIRED") return markPayment(current.id, { status: "canceled", note: EXPIRED_NOTE }) ?? current;
  if (op.status === "REFUNDED" || op.status === "REFUNDED_PARTIALLY" || op.status === "ON-REFUND") {
    return markPayment(current.id, { status: "canceled", note: REFUND_NOTE }) ?? current;
  }
  // CREATED — не оплачено; AUTHORIZED и WAIT_FULL_PAYMENT у разового платежа картой не встречаются
  return markPayment(current.id, { lastSyncedAt: new Date().toISOString() }) ?? current;
}

/** Письма об оплате — покупателю и в поддержку. Отправка не задерживает ответ. */
async function notifySucceeded(p: Payment) {
  const acc = findById(p.accountId);
  if (!acc) return;
  const until = (p.paidUntil || "").slice(0, 10);
  const line = `Тариф «${planName(p.plan)}» (${p.period === "year" ? "год" : "месяц"}) оплачен и действует до ${until}.`;
  await sendMail({
    to: acc.email,
    subject: `INSONT: тариф «${planName(p.plan)}» оплачен`,
    text: `${line}\n\nАвтопродления нет: когда период закончится, кабинет вернётся на бесплатный доступ, данные сохранятся.\nВойти в кабинет: https://insont.ru/vhod\n\nВопросы: support@insont.ru`,
  }).catch(() => undefined);
  await sendMail({
    to: supportEmail(),
    subject: `INSONT: оплачен тариф «${planName(p.plan)}» — ${acc.email}`,
    text: `${line}\nПлатёж: ${p.id}, сумма ${p.amount.toLocaleString("ru-RU")} ₽, способ: ${p.provider === "mock" ? "заглушка" : "карта, Точка Банк"}.\nАккаунт: ${acc.email} (${acc.name}${acc.company ? ", " + acc.company : ""}).\nПроверить на сервере: node --experimental-strip-types --import ./scripts/tsalias-register.mjs scripts/account-admin.ts payments`,
  }).catch(() => undefined);
}

export async function syncPayment(p: Payment, deps: CallDeps = {}, force = false): Promise<SyncResult> {
  if (p.status === "succeeded" || p.status === "canceled") return { ok: true, payment: p };
  if (p.status === "failed") return { ok: true, payment: p };
  if (!p.providerPaymentId) return { ok: false, error: "Платёж ещё не создан в банке. Обновите страницу через несколько секунд." };
  // Частоту ограничиваем только для опроса страницы: уведомление банка — новый факт, его сверяем сразу
  if (!force && p.lastSyncedAt && Date.now() - new Date(p.lastSyncedAt).getTime() < SYNC_INTERVAL_MS) return { ok: true, payment: p };

  const res = await providerOperation(p, deps);
  if (!res.ok) return { ok: false, error: BANK_UNAVAILABLE };
  const updated = applyOperation(p, res.operation);
  return { ok: true, payment: updated };
}

/** Создаёт платёж (или возвращает уже созданный на тот же тариф и период) и ссылку на оплату. */
export async function startPayment(
  acc: Account,
  plan: PlanId,
  period: PaymentPeriod,
  origin: string,
  deps: CallDeps = {},
): Promise<StartResult> {
  if (!isPlanId(plan)) return { ok: false, status: 400, error: "Неизвестный тариф" };
  if (period !== "month" && period !== "year") return { ok: false, status: 400, error: "Неизвестный период оплаты" };
  if (!cardPaymentsEnabled()) return { ok: false, status: 503, error: ONLINE_PAY_DISABLED };

  // Повторный запрос с тем же тарифом и периодом не плодит ссылки: возвращаем незавершённый платёж.
  const nowMs = Date.now();
  const open = listPayments(acc.id).filter(
    (p) => p.status === "pending" && p.plan === plan && p.period === period && nowMs - new Date(p.createdAt).getTime() < LINK_LIFETIME_MS,
  );
  for (const prev of open) {
    const synced = await syncPayment(prev, deps);
    if (!synced.ok) return { ok: false, status: 502, error: synced.error };
    if (synced.payment.status === "pending" && synced.payment.paymentLink) {
      return { ok: true, payment: synced.payment, url: synced.payment.paymentLink, reused: true };
    }
  }
  if (!hasOpenSlots(acc.id)) {
    return { ok: false, status: 429, error: "У вас уже несколько незавершённых платежей. Завершите один из них или напишите на support@insont.ru." };
  }

  const created = createPayment(acc, plan, period, activeProvider());
  if ("error" in created) return { ok: false, status: 400, error: created.error };

  const returnTo = `${origin}/oplata?payment=${encodeURIComponent(created.id)}`;
  const input = {
    orderId: created.id,
    amount: created.amount,
    purpose: paymentPurpose(created),
    redirectUrl: returnTo,
    failRedirectUrl: `${returnTo}&failed=1`,
    email: acc.email,
    customerName: acc.company || acc.name || "",
  };
  const res = created.provider === "mock" ? { ok: true as const, ...mockCreatePayment(input, origin) } : await createTochkaPayment(input, deps);
  if (!res.ok) {
    markPayment(created.id, {
      status: "failed",
      note: res.error === "rejected" ? BANK_REJECTED : BANK_UNAVAILABLE,
      errorDetail: res.detail,
    });
    return { ok: false, status: res.error === "rejected" ? 502 : 503, error: res.error === "rejected" ? BANK_REJECTED : BANK_UNAVAILABLE };
  }
  const saved = attachProvider(created.id, res.operationId, res.paymentLink);
  if (!saved) return { ok: false, status: 503, error: BANK_UNAVAILABLE };
  return { ok: true, payment: saved, url: res.paymentLink, reused: false };
}

/** Состояние платежа для страницы оплаты: сначала сверяемся с банком. */
export async function paymentStatus(id: string, deps: CallDeps = {}) {
  const p = getPayment(id);
  if (!p) return { ok: false as const, status: 404 as const, error: "Платёж не найден" };
  const synced = await syncPayment(p, deps);
  if (!synced.ok) {
    // Банк недоступен: показываем последнее известное состояние и честно говорим, что не проверили
    return { ok: true as const, payment: publicPayment(p), stale: true, error: synced.error };
  }
  return { ok: true as const, payment: publicPayment(synced.payment), stale: false };
}

/**
 * Обрабатывает уведомление банка. Тело — «голая» строка JWT, подписанная RS256.
 * Коды ответа: 200 — принято (банк прекращает повторы), 503 — подтвердить не смогли
 * (операция ещё не готова или банк не отвечает) — банк повторит через 10 секунд,
 * 401 — подпись не подтвердилась. Тело без подписанной строки (тестовая проверка при
 * подписке на уведомления, чужой запрос) — 200 без действий: платёж меняет только
 * уведомление с верной подписью.
 */
export async function handleWebhook(body: string, deps: CallDeps = {}): Promise<{ code: number; body: unknown }> {
  const token = extractWebhookToken(body);
  if (!token) return { code: 200, body: { ok: true, ignored: true } };
  let key = await tochkaWebhookKey(deps);
  let data = key ? verifyTochkaWebhook(token, key) : null;
  if (!data && key) {
    // Ключ банка мог обновиться: перечитываем один раз и проверяем заново
    forgetWebhookKey();
    key = await tochkaWebhookKey(deps);
    data = key ? verifyTochkaWebhook(token, key) : null;
  }
  if (!key) return { code: 503, body: { error: "Ключ банка недоступен" } };
  if (!data) return { code: 401, body: { error: "Подпись уведомления не подтвердилась" } };

  const payload = readWebhookPayload(data);
  // Чужое событие или тестовое уведомление при подписке: операцию мы не создавали — просто принимаем
  if (!payload) return { code: 200, body: { ok: true, ignored: true } };
  const payment = findPaymentByProviderId(payload.operationId) || (payload.paymentLinkId ? getPayment(payload.paymentLinkId) : null);
  if (!payment) return { code: 200, body: { ok: true, ignored: true } };
  if (payload.status !== "APPROVED") return { code: 200, body: { ok: true, status: payment.status } };

  const res = await syncPayment(payment, deps, true);
  if (!res.ok) return { code: 503, body: { error: "Не удалось сверить операцию с банком" } };
  if (res.payment.status === "pending") {
    // Уведомление уже пришло, а операция в банке ещё не подтверждена: просим банк повторить,
    // иначе при закрытой вкладке покупателя тариф так и не включился бы
    return { code: 503, body: { error: "Операция в банке ещё не подтверждена" } };
  }
  return { code: 200, body: { ok: true, status: res.payment.status } };
}

/** Подписывает адрес сайта на уведомления банка. Вызывает скрипт настройки, не кабинет. */
export async function setupWebhook(origin: string, deps: CallDeps = {}) {
  const url = `${origin}/api/billing/tochka/webhook`;
  const res = await registerTochkaWebhook(url, deps);
  return res.ok ? { ok: true as const, url } : { ok: false as const, detail: res.detail };
}

/** Диагностика для скрипта настройки: находятся ли код клиента и торговая точка. */
export async function checkMerchantIds(deps: CallDeps = {}) {
  return resolveMerchantIds(deps);
}

export type { Payment, PaymentStatus };
