import { createPublicKey, createVerify, randomUUID, type KeyObject } from "node:crypto";
import { Agent, request as httpsRequest } from "node:https";
import { rootCertificates } from "node:tls";
import { RUSSIAN_TRUSTED_ROOT_CA } from "@/lib/payments/russian-ca";
import type { PaymentProvider } from "@/lib/payments/types";

/**
 * Приём онлайн-оплаты тарифов через Точка Банк (04.12.2026).
 *
 * Способ — «платёжные ссылки» интернет-эквайринга: сервер создаёт ссылку на месяц
 * или год, покупатель платит картой на странице банка, данные карты к сервису не
 * поступают. Платёж разовый, автопродления нет — как в оферте.
 *
 * Как подтверждается оплата (оба пути ведут в syncPayment, банк — источник истины):
 *   1. Банк присылает на /api/billing/tochka/webhook подписанную строку JWT
 *      (событие acquiringInternetPayment). Подпись проверяется публичным ключом банка.
 *   2. Банк присылает уведомления только об успешных операциях и не гарантирует
 *      доставку, поэтому при возврате покупателя на /oplata страница опрашивает
 *      /api/billing/payments/<id>, и сервер заново читает операцию через API.
 * Тариф включается только когда банк показывает статус APPROVED, а сумма и номер
 * заказа совпали с нашей записью.
 *
 * Переменные окружения (ключи в логи не выводятся):
 *   TOCHKA_JWT_TOKEN      JWT-ключ из интернет-банка: Сервисы → «Интеграции и API» → «Создать JWT-ключ».
 *                         Нужны разрешения MakeAcquiringOperation, ReadAcquiringData, ReadCustomerData,
 *                         для подписки на уведомления — ManageWebhookData.
 *   TOCHKA_CLIENT_ID      client_id, показывается рядом с ключом; нужен только для уведомлений.
 *   TOCHKA_CUSTOMER_CODE  код клиента, 9 знаков. Если не задан — найдётся через API.
 *   TOCHKA_MERCHANT_ID    торговая точка, 15 цифр. Если не задан — возьмётся единственная активная.
 *   TOCHKA_PAYMENT_MODES  способы оплаты через запятую, по умолчанию card (card, sbp, tinkoff, dolyame).
 *   TOCHKA_RECEIPTS      1 — создавать платёж с кассовым чеком (нужны TOCHKA_TAX_SYSTEM и подключённая
 *                         у банка фискализация), иначе чеки сервис не запрашивает.
 *   TOCHKA_TAX_SYSTEM     система налогообложения для чека: osn, usn_income, usn_income_outcome, esn, patent.
 *   TOCHKA_VAT_TYPE       ставка НДС в чеке, по умолчанию none.
 *   TOCHKA_SANDBOX        1 — песочница банка (ответы шаблонные, оплатить ссылку в ней нельзя).
 *   PAYMENTS_MOCK         1 — заглушка вместо банка для локальной проверки; работает только без JWT-ключа.
 *
 * Документация: developers.tochka.com/docs/tochka-api — «Как интегрировать API интернет-эквайринга»,
 * «Платёжные ссылки», «Вебхуки», «Песочница».
 */

const PROD_BASE = "https://enter.tochka.com/uapi";
const SANDBOX_BASE = "https://enter.tochka.com/sandbox/v2";
const SANDBOX_TOKEN = "sandbox.jwt.token";
const WEBHOOK_KEY_URL = "https://enter.tochka.com/doc/openapi/static/keys/public";
const WEBHOOK_EVENT = "acquiringInternetPayment";

const PAYMENT_MODES = ["card", "sbp", "tinkoff", "dolyame"] as const;
const TAX_SYSTEMS = ["osn", "usn_income", "usn_income_outcome", "esn", "patent"] as const;
export const VAT_TYPES = [
  "none",
  "vat0",
  "vat5",
  "vat7",
  "vat10",
  "vat22",
  "vat105",
  "vat107",
  "vat110",
  "vat122",
] as const;

export type TochkaConfig = {
  jwtToken: string;
  clientId: string;
  customerCode: string;
  merchantId: string;
  paymentModes: string[];
  receipts: boolean;
  taxSystem: string;
  vatType: string;
  sandbox: boolean;
  mock: boolean;
};

export function paymentsConfig(): TochkaConfig {
  const jwtToken = (process.env.TOCHKA_JWT_TOKEN || "").trim();
  const modes = (process.env.TOCHKA_PAYMENT_MODES || "card")
    .split(",")
    .map((m) => m.trim())
    .filter((m) => (PAYMENT_MODES as readonly string[]).includes(m));
  return {
    jwtToken,
    clientId: (process.env.TOCHKA_CLIENT_ID || "").trim(),
    customerCode: (process.env.TOCHKA_CUSTOMER_CODE || "").trim(),
    merchantId: (process.env.TOCHKA_MERCHANT_ID || "").trim(),
    paymentModes: modes.length ? modes : ["card"],
    receipts: process.env.TOCHKA_RECEIPTS === "1",
    taxSystem: (process.env.TOCHKA_TAX_SYSTEM || "").trim(),
    vatType: (process.env.TOCHKA_VAT_TYPE || "none").trim(),
    sandbox: process.env.TOCHKA_SANDBOX === "1",
    // Заглушку включаем только явным флагом и только без настоящего ключа: на боевом сервере её быть не должно.
    mock: process.env.PAYMENTS_MOCK === "1" && !jwtToken,
  };
}

/** Можно ли принять оплату картой прямо сейчас: настроен банк или включена заглушка. */
export function cardPaymentsEnabled() {
  const c = paymentsConfig();
  return c.mock || Boolean(c.jwtToken);
}

export function activeProvider(): PaymentProvider {
  return paymentsConfig().mock ? "mock" : "tochka";
}

/** Банк принимает только карту или ещё и СБП: от этого зависит подпись на кнопке. */
export function paymentWaysLabel() {
  const modes = paymentsConfig().paymentModes;
  return modes.includes("sbp") ? "картой или через СБП" : "картой";
}

/** Честное описание настройки для администратора: перечисляем имена, значения ключей не показываем. */
export function paymentsSetupSummary(config = paymentsConfig()) {
  const problems: string[] = [];
  if (!config.mock && !config.jwtToken) problems.push("TOCHKA_JWT_TOKEN не задан");
  if (config.receipts && !(TAX_SYSTEMS as readonly string[]).includes(config.taxSystem)) problems.push("TOCHKA_RECEIPTS=1, но TOCHKA_TAX_SYSTEM не задан");
  if (config.receipts && !(VAT_TYPES as readonly string[]).includes(config.vatType)) problems.push("TOCHKA_VAT_TYPE не из списка банка");
  if (!config.clientId) problems.push("TOCHKA_CLIENT_ID не задан: уведомления банка работать не будут, оплата подтвердится при возврате покупателя");
  return problems;
}

// --- Транспорт ---------------------------------------------------------------------

/** Ответ HTTP без попыток разбора: тесты подставляют свою функцию вместо сети. */
export type HttpResult = { ok: true; status: number; text: string } | { ok: false; detail: string };
export type Transport = (
  method: "GET" | "POST" | "PUT",
  url: string,
  headers: Record<string, string>,
  body?: unknown,
) => Promise<HttpResult>;

export type CallDeps = { transport?: Transport; config?: TochkaConfig };

let agent: Agent | null = null;

// API Точки подписан сертификатом Минцифры, которого нет в хранилище Node. Доверяем этому корню
// только в запросах к банку: стандартный набор остаётся, чужим соединениям корень не добавляем.
function tochkaAgent() {
  if (!agent) agent = new Agent({ ca: [...rootCertificates, RUSSIAN_TRUSTED_ROOT_CA], keepAlive: true });
  return agent;
}

const httpsTransport: Transport = (method, url, headers, body) =>
  new Promise<HttpResult>((resolve) => {
    let target: URL;
    try {
      target = new URL(url);
    } catch {
      return resolve({ ok: false, detail: "некорректный адрес запроса" });
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const req = httpsRequest(
      {
        protocol: target.protocol,
        hostname: target.hostname,
        port: target.port || 443,
        method,
        path: target.pathname + target.search,
        headers: {
          Accept: "application/json",
          ...(payload ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) } : {}),
          ...headers,
        },
        agent: tochkaAgent(),
        timeout: 20_000,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("error", () => resolve({ ok: false, detail: "соединение оборвалось при чтении ответа" }));
        res.on("end", () => resolve({ ok: true, status: res.statusCode || 0, text: Buffer.concat(chunks).toString("utf8") }));
      },
    );
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", (e: Error) =>
      resolve({ ok: false, detail: e.message === "timeout" ? "банк не ответил за 20 секунд" : "нет соединения с банком" }),
    );
    if (payload) req.write(payload);
    req.end();
  });

export type CallResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: "not_configured" | "unavailable" | "rejected" | "bad_response"; detail: string };

/** Текст ошибки банка для администратора: JWT-ключ в него попасть не должен. */
function scrub(text: string, secret: string) {
  return secret && text.includes(secret) ? text.split(secret).join("***") : text;
}

async function call<T>(
  method: "GET" | "POST" | "PUT",
  path: string,
  body: unknown,
  deps: CallDeps = {},
): Promise<CallResult<T>> {
  const config = deps.config || paymentsConfig();
  const token = config.sandbox ? SANDBOX_TOKEN : config.jwtToken;
  if (!token) return { ok: false, error: "not_configured", detail: "" };
  const transport = deps.transport || httpsTransport;
  const res = await transport(method, (config.sandbox ? SANDBOX_BASE : PROD_BASE) + path, { Authorization: `Bearer ${token}` }, body);
  if (!res.ok) return { ok: false, error: "unavailable", detail: res.detail };
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(res.text) as Record<string, unknown>;
  } catch {
    /* не JSON — ниже разберём по коду ответа */
  }
  if (res.status < 200 || res.status >= 300) {
    const errors = Array.isArray(json?.Errors) ? (json.Errors as { message?: string }[]) : [];
    const message = String(json?.message || errors[0]?.message || "").slice(0, 300);
    return {
      ok: false,
      error: res.status === 401 || res.status === 403 ? "rejected" : "unavailable",
      detail: scrub(`банк ответил кодом ${res.status}${message ? `: ${message}` : ""}`, token),
    };
  }
  if (!json || typeof json !== "object") return { ok: false, error: "bad_response", detail: "банк прислал ответ не в формате JSON" };
  return { ok: true, data: json as T };
}

// --- Идентификаторы мерчанта -----------------------------------------------------------

type MerchantIds = { customerCode: string; merchantId: string };

let idsCache: { ids: MerchantIds; at: number; sandbox: boolean; envCustomerCode: string; envMerchantId: string } | null = null;

/**
 * Код клиента и торговая точка. Явные переменные окружения важнее; иначе берём из API:
 * customerCode — у клиента с типом Business, merchantId — у активной точки в статусе REG.
 * Результат держим в памяти час, чтобы не спрашивать банк перед каждым платежом.
 */
export async function resolveMerchantIds(
  deps: CallDeps = {},
): Promise<{ ok: true; ids: MerchantIds } | { ok: false; detail: string }> {
  const config = deps.config || paymentsConfig();
  const fromEnv: MerchantIds = {
    customerCode: /^\w{9}$/.test(config.customerCode) ? config.customerCode : "",
    merchantId: /^\d{15}$/.test(config.merchantId) ? config.merchantId : "",
  };
  if (fromEnv.customerCode && fromEnv.merchantId) return { ok: true, ids: fromEnv };
  // Кэш годится только для той же среды и тех же явных идентификаторов
  if (
    idsCache &&
    Date.now() - idsCache.at < 3600_000 &&
    idsCache.sandbox === config.sandbox &&
    idsCache.envCustomerCode === fromEnv.customerCode &&
    idsCache.envMerchantId === fromEnv.merchantId
  ) {
    return { ok: true, ids: idsCache.ids };
  }

  let customerCode = fromEnv.customerCode;
  if (!customerCode) {
    const customers = await call<{ Data?: { Customer?: { customerCode?: string; customerType?: string }[] } }>(
      "GET",
      "/open-banking/v1.0/customers",
      undefined,
      deps,
    );
    if (!customers.ok) return { ok: false, detail: `Не удалось получить код клиента: ${customers.detail}` };
    const business = (customers.data.Data?.Customer || []).find((c) => c.customerType === "Business");
    if (!business?.customerCode) return { ok: false, detail: "В ответе банка нет клиента с типом Business — задайте TOCHKA_CUSTOMER_CODE вручную" };
    customerCode = business.customerCode;
  }

  let merchantId = fromEnv.merchantId;
  if (!merchantId) {
    const retailers = await call<{ Data?: { Retailer?: { status?: string; isActive?: boolean; merchantId?: string }[] } }>(
      "GET",
      "/acquiring/v1.0/retailers",
      undefined,
      deps,
    );
    if (!retailers.ok) return { ok: false, detail: `Не удалось получить торговые точки: ${retailers.detail}` };
    const active = (retailers.data.Data?.Retailer || []).filter((r) => r.status === "REG" && r.isActive && r.merchantId);
    if (active.length !== 1) {
      return {
        ok: false,
        detail:
          active.length === 0
            ? "Нет активной торговой точки в статусе REG — интернет-эквайринг в интернет-банке ещё не подключён"
            : "Несколько активных торговых точек — задайте нужную в TOCHKA_MERCHANT_ID",
      };
    }
    merchantId = String(active[0].merchantId);
  }

  const ids = { customerCode, merchantId };
  idsCache = { ids, at: Date.now(), sandbox: config.sandbox, envCustomerCode: fromEnv.customerCode, envMerchantId: fromEnv.merchantId };
  return { ok: true, ids };
}

// --- Платёжная ссылка --------------------------------------------------------------

export type NewPaymentInput = {
  /** Номер заказа: номер нашего платежа, до 45 знаков. */
  orderId: string;
  amount: number;
  purpose: string;
  redirectUrl: string;
  failRedirectUrl: string;
  /** Почта покупателя: нужна банку, только если он фискализирует чек. */
  email?: string;
  customerName?: string;
};

export type CreatedOperation =
  | { ok: true; operationId: string; paymentLink: string }
  | { ok: false; error: "not_configured" | "unavailable" | "rejected" | "bad_response"; detail: string };

const money = (n: number) => Number(n.toFixed(2));

/** Тело запроса к банку одним видом: удобно проверить тестом до выхода в бой. */
export function buildPaymentRequest(input: NewPaymentInput, ids: MerchantIds, config: TochkaConfig) {
  const Data: Record<string, unknown> = {
    customerCode: ids.customerCode,
    amount: money(input.amount),
    purpose: input.purpose.slice(0, 140),
    paymentMode: config.paymentModes,
    redirectUrl: input.redirectUrl,
    failRedirectUrl: input.failRedirectUrl,
    merchantId: ids.merchantId,
    paymentLinkId: input.orderId.slice(0, 45),
  };
  if (config.receipts) {
    Data.taxSystemCode = config.taxSystem;
    Data.Client = { email: input.email, ...(input.customerName ? { name: input.customerName.slice(0, 200) } : {}) };
    Data.Items = [
      {
        name: `Доступ к сервису INSONT: ${input.purpose}`.slice(0, 256),
        amount: money(input.amount),
        quantity: 1,
        vatType: config.vatType,
        paymentMethod: "full_payment",
        paymentObject: "service",
        measure: "шт.",
      },
    ];
  }
  return { Data };
}

export async function createTochkaPayment(input: NewPaymentInput, deps: CallDeps = {}): Promise<CreatedOperation> {
  const config = deps.config || paymentsConfig();
  const ids = await resolveMerchantIds(deps);
  if (!ids.ok) return { ok: false, error: "not_configured", detail: ids.detail };
  // Чек просим только когда он настроен и есть почта — банк отправляет чек именно на неё.
  const receipt = config.receipts && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.email || "");
  const res = await call<{ Data?: { operationId?: string; paymentLink?: string } }>(
    "POST",
    receipt ? "/acquiring/v1.0/payments/with-receipt" : "/acquiring/v1.0/payments",
    buildPaymentRequest(input, ids.ids, { ...config, receipts: Boolean(receipt) }),
    { ...deps, config },
  );
  if (!res.ok) return res;
  if (!res.data.Data?.operationId || !res.data.Data.paymentLink) {
    return { ok: false, error: "bad_response", detail: "В ответе банка нет operationId или paymentLink" };
  }
  return { ok: true, operationId: String(res.data.Data.operationId), paymentLink: String(res.data.Data.paymentLink) };
}

// --- Состояние операции -------------------------------------------------------------

/** Статусы операции банка: APPROVED — деньги списаны, CREATED — ещё не оплачена. */
export type TochkaOperation = {
  status: string;
  amount: number;
  /** Номер заказа, который мы передали при создании ссылки. */
  paymentLinkId: string;
  paidAt?: string;
  paymentType?: string;
};

export function readOperation(payload: unknown): TochkaOperation | null {
  const list = (payload as { Data?: { Operation?: unknown } })?.Data?.Operation;
  if (!Array.isArray(list) || !list[0] || typeof list[0] !== "object") return null;
  const first = list[0] as Record<string, unknown>;
  const amount = Number(first.amount);
  if (typeof first.status !== "string" || !Number.isFinite(amount)) return null;
  return {
    status: first.status,
    amount: money(amount),
    paymentLinkId: typeof first.paymentLinkId === "string" ? first.paymentLinkId : "",
    paidAt: typeof first.paidAt === "string" ? first.paidAt : undefined,
    paymentType: typeof first.paymentType === "string" ? first.paymentType : undefined,
  };
}

export async function getTochkaOperation(
  operationId: string,
  deps: CallDeps = {},
): Promise<{ ok: true; operation: TochkaOperation } | { ok: false; detail: string }> {
  if (!/^[\w-]{1,64}$/.test(operationId)) return { ok: false, detail: "некорректный идентификатор операции" };
  const res = await call<unknown>("GET", `/acquiring/v1.0/payments/${encodeURIComponent(operationId)}`, undefined, deps);
  if (!res.ok) return { ok: false, detail: res.detail };
  const operation = readOperation(res.data);
  return operation ? { ok: true, operation } : { ok: false, detail: "банк прислал операцию в неожиданном виде" };
}

// --- Возврат ---------------------------------------------------------------------------

/** Возврат возможен только для операции в статусе APPROVED; сумма — не больше оплаты. */
export async function refundTochkaPayment(operationId: string, amount: number, deps: CallDeps = {}) {
  if (!/^[\w-]{1,64}$/.test(operationId)) return { ok: false as const, error: "bad_response" as const, detail: "некорректный идентификатор операции" };
  const res = await call<{ Data?: { isRefund?: boolean; amount?: number; date?: string; orderId?: string } }>(
    "POST",
    `/acquiring/v1.0/payments/${encodeURIComponent(operationId)}/refund`,
    { Data: { amount: money(amount) } },
    deps,
  );
  if (!res.ok) return res;
  if (!res.data.Data?.isRefund) return { ok: false as const, error: "bad_response" as const, detail: "банк не подтвердил возврат" };
  return { ok: true as const, data: res.data.Data };
}

// --- Уведомления банка ------------------------------------------------------------------

type Jwk = { kty?: string; n?: string; e?: string };

let keyCache: { key: KeyObject; at: number } | null = null;
let keyInflight: Promise<KeyObject | null> | null = null;

/**
 * Публичный ключ банка для проверки уведомлений. Банк советует запрашивать ключ по ссылке,
 * а не хранить в коде: он может обновиться. Держим в памяти час; одновременные запросы
 * ждут один ответ, а не ходят в банк каждый сам.
 */
export async function tochkaWebhookKey(deps: CallDeps = {}): Promise<KeyObject | null> {
  const transport = deps.transport || httpsTransport;
  if (keyCache && Date.now() - keyCache.at < 3600_000) return keyCache.key;
  if (!keyInflight) {
    keyInflight = transport("GET", WEBHOOK_KEY_URL, { Accept: "application/json" })
      .then(
        (res) => {
          if (!res.ok || res.status !== 200) return null;
          return jwkToPublicKey(JSON.parse(res.text) as Jwk);
        },
        () => null,
      )
      .then((key) => {
        if (key) keyCache = { key, at: Date.now() };
        keyInflight = null;
        return key;
      });
  }
  return keyInflight;
}

/** Ключ устарел прямо в работе: при неверной подписи запрашиваем его заново. */
export function forgetWebhookKey() {
  keyCache = null;
}

/** JWK банка (kty, n, e) → открытый ключ Node. */
export function jwkToPublicKey(jwk: Jwk): KeyObject | null {
  if (jwk.kty !== "RSA" || !jwk.n || !jwk.e) return null;
  try {
    return createPublicKey({ key: { kty: "RSA", n: jwk.n, e: jwk.e }, format: "jwk" });
  } catch {
    return null;
  }
}

function b64url(part: string) {
  return Buffer.from(part.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

/**
 * Проверяет подпись уведомления (RS256) и возвращает его содержимое.
 * null — подпись неверная или формат чужой: такому уведомлению верить нельзя.
 */
export function verifyTochkaWebhook(token: string, key: KeyObject): Record<string, unknown> | null {
  const parts = token.trim().split(".");
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  try {
    if (JSON.parse(b64url(header).toString("utf8")).alg !== "RS256") return null;
    const valid = createVerify("RSA-SHA256").update(`${header}.${payload}`).verify(key, b64url(signature));
    if (!valid) return null;
    const data = JSON.parse(b64url(payload).toString("utf8")) as Record<string, unknown>;
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

export type WebhookPayload = { operationId: string; paymentLinkId: string; status: string };

const JWT_SHAPE = /^[A-Za-z0-9_=-]+\.[A-Za-z0-9_=-]+\.[A-Za-z0-9_=-]+$/;

/**
 * Подписанная строка из тела запроса. Уведомление об оплате — «голый» JWT; тестовая
 * проверка при подписке на уведомления может прийти другим телом — тогда возвращаем null,
 * и вызывающий код лишь подтверждает получение, ничего не меняя в платежах.
 */
export function extractWebhookToken(body: string): string | null {
  const trimmed = body.trim();
  if (JWT_SHAPE.test(trimmed)) return trimmed;
  if (trimmed.startsWith("{")) {
    try {
      const data = JSON.parse(trimmed) as Record<string, unknown>;
      for (const value of Object.values(data)) {
        if (typeof value === "string" && JWT_SHAPE.test(value)) return value;
      }
    } catch {
      /* не JSON */
    }
  }
  return null;
}

/** Из содержимого уведомления — только то, по чему его можно сопоставить с нашим платежом. */
export function readWebhookPayload(data: Record<string, unknown>): WebhookPayload | null {
  if (data.webhookType !== WEBHOOK_EVENT || typeof data.operationId !== "string") return null;
  return {
    operationId: data.operationId,
    paymentLinkId: typeof data.paymentLinkId === "string" ? data.paymentLinkId : "",
    status: String(data.status || ""),
  };
}

/** Подписывает наш адрес на событие об оплате по платёжной ссылке. */
export async function registerTochkaWebhook(url: string, deps: CallDeps = {}): Promise<CallResult<unknown>> {
  const config = deps.config || paymentsConfig();
  if (!/^[\w-]+$/.test(config.clientId)) {
    return { ok: false, error: "not_configured", detail: "не задан TOCHKA_CLIENT_ID — без него уведомления не подписать" };
  }
  return call("PUT", `/webhook/v1.0/${encodeURIComponent(config.clientId)}`, { webhooksList: [WEBHOOK_EVENT], url }, { ...deps, config });
}

// --- Заглушка вместо банка ---------------------------------------------------------------
// Включается только PAYMENTS_MOCK=1 и только без JWT-ключа. Хранит операции в памяти процесса:
// после перезапуска они пропадают — для проверки сценария этого достаточно.

type MockOperation = TochkaOperation;

const mockOperations = new Map<string, MockOperation>();

/** Ссылка заглушки ведёт на нашу страницу «оплаты», где платёж завершается одной кнопкой. */
export function mockCreatePayment(input: NewPaymentInput, origin: string) {
  const operationId = `mock-${randomUUID()}`;
  mockOperations.set(operationId, { status: "CREATED", amount: money(input.amount), paymentLinkId: input.orderId });
  return { operationId, paymentLink: `${origin}/api/billing/mock/pay?operationId=${encodeURIComponent(operationId)}` };
}

export function mockSetOperation(operationId: string, status: "APPROVED" | "EXPIRED") {
  const op = mockOperations.get(operationId);
  if (!op) return false;
  mockOperations.set(operationId, {
    ...op,
    status,
    ...(status === "APPROVED" ? { paidAt: new Date().toISOString(), paymentType: "card" } : {}),
  });
  return true;
}

export const mockOperation = (operationId: string) => mockOperations.get(operationId) || null;

export const mockOperationsCount = () => mockOperations.size;
