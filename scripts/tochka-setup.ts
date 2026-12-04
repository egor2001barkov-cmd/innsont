#!/usr/bin/env node
/**
 * Настройка и проверка приёма оплаты через Точка Банк (04.12.2026).
 *
 * Запуск на сервере из папки репозитория, с окружением приложения:
 *   cd /opt/innsont && node --env-file=/opt/innsont-app/.env \
 *     --experimental-strip-types --import ./scripts/tsalias-register.mjs scripts/tochka-setup.ts <команда>
 *
 * Команды:
 *   check                     что настроено (ключи не печатаются), код клиента и торговая точка из API банка
 *   webhook                   подписать адрес сайта на уведомления банка об оплате
 *   test-link                 ссылка на оплату 1 ₽ — банк советует проверить ей боевой контур
 *   status <operationId>      состояние операции в банке
 *   refund <operationId> [сумма]  вернуть платёж (для операций в статусе APPROVED)
 *
 * Ничего не списывает и не меняет в аккаунтах: создание тестовой ссылки и подписка
 * на уведомления — единственные действия, и обе требуют настоящего ключа банка.
 */
import type { CallDeps } from "../src/lib/payments/tochka";

const args = process.argv.slice(2);
const [command, ...rest] = args;

if (!command || !["check", "webhook", "test-link", "status", "refund"].includes(command)) {
  console.log("Команды: check | webhook | test-link | status <operationId> | refund <operationId> [сумма]. Подробнее — в начале файла.");
  process.exit(1);
}

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://insont.ru").replace(/\/+$/, "");
const tochka = await import("@/lib/payments/tochka");
const service = await import("@/lib/payments/service");
const deps: CallDeps = {};

const config = tochka.paymentsConfig();
console.log(`Режим: ${config.mock ? "заглушка (PAYMENTS_MOCK)" : config.sandbox ? "песочница банка" : config.jwtToken ? "боевой контур Точка Банка" : "банк не настроен"}`);
if (config.jwtToken) console.log(`JWT-ключ: задан (${config.jwtToken.length} знаков, не выводится)`);
else console.log("JWT-ключ: TOCHKA_JWT_TOKEN не задан");
console.log(`client_id для уведомлений: ${config.clientId ? "задан" : "не задан"}`);
console.log(`Способы оплаты: ${config.paymentModes.join(", ")}`);
console.log(`Чеки: ${config.receipts ? `запрашиваем у банка, налоговая система ${config.taxSystem || "не задана"}, НДС ${config.vatType}` : "не запрашиваем (оплата между юрлицами и ИП по счёту, фискализацию делает бухгалтерия)"}`);
const problems = tochka.paymentsSetupSummary(config);
if (problems.length) console.log(`Что настроить:\n  ${problems.map((p) => "· " + p).join("\n  ")}`);

switch (command) {
  case "check": {
    if (!config.jwtToken) break;
    const ids = await service.checkMerchantIds(deps);
    if (!ids.ok) {
      console.log(`Идентификаторы не получены: ${ids.detail}`);
      process.exit(1);
    }
    console.log(`Код клиента: ${ids.ids.customerCode}`);
    console.log(`Торговая точка: ${ids.ids.merchantId}`);
    console.log(`Адрес для возврата после оплаты: ${siteUrl}/oplata`);
    if (!config.clientId) console.log("Уведомления банка не подписать: нет TOCHKA_CLIENT_ID. Оплата всё равно подтвердится, когда покупатель вернётся на сайт.");
    break;
  }
  case "webhook": {
    const res = await service.setupWebhook(siteUrl, deps);
    if (!res.ok) {
      console.log(`Уведомления не подписаны: ${res.detail}`);
      process.exit(1);
    }
    console.log(`Уведомления банка об оплате приходят на ${res.url}`);
    break;
  }
  case "test-link": {
    const ids = await service.checkMerchantIds(deps);
    if (!ids.ok) {
      console.log(`Ссылка не создана: ${ids.detail}`);
      process.exit(1);
    }
    const created = await tochka.createTochkaPayment(
      {
        orderId: `TEST-${Date.now().toString(36)}`,
        amount: 1,
        purpose: "Проверка приёма оплаты INSONT, 1 ₽",
        redirectUrl: `${siteUrl}/oplata?test=1`,
        failRedirectUrl: `${siteUrl}/oplata?test=1&failed=1`,
      },
      deps,
    );
    if (!created.ok) {
      console.log(`Ссылка не создана: ${created.detail}`);
      process.exit(1);
    }
    console.log(`Оплатите 1 ₽ по ссылке: ${created.paymentLink}`);
    console.log(`После оплаты: scripts/tochka-setup.ts status ${created.operationId}`);
    console.log(`Вернуть рубль: scripts/tochka-setup.ts refund ${created.operationId} 1`);
    break;
  }
  case "status": {
    const res = await tochka.getTochkaOperation(rest[0] || "", deps);
    if (!res.ok) {
      console.log(`Операция не прочитана: ${res.detail}`);
      process.exit(1);
    }
    console.log(JSON.stringify(res.operation, null, 2));
    break;
  }
  case "refund": {
    const status = await tochka.getTochkaOperation(rest[0] || "", deps);
    if (!status.ok) {
      console.log(`Операция не прочитана: ${status.detail}`);
      process.exit(1);
    }
    const amount = rest[1] ? Number(rest[1]) : status.operation.amount;
    const res = await tochka.refundTochkaPayment(rest[0] || "", amount, deps);
    if (!res.ok) {
      console.log(`Возврат не выполнен: ${res.detail}`);
      process.exit(1);
    }
    console.log(`Возврат оформлен: операция ${rest[0]}, сумма ${res.data.amount} ₽, дата ${res.data.date || "—"}.`);
    console.log("Деньги возвращаются на карту обычно 3–7 календарных дней.");
    break;
  }
}
