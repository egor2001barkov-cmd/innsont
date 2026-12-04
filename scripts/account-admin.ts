#!/usr/bin/env node
/**
 * Администрирование аккаунтов INSONT на сервере (M7 — сброс пароля, H10 — оплата по счёту).
 *
 * Запуск на сервере из папки репозитория (данные приложения лежат в /opt/innsont-app/data):
 *   cd /opt/innsont && node --experimental-strip-types --import ./scripts/tsalias-register.mjs scripts/account-admin.ts <команда>
 * Локально папку данных можно указать флагом --app-dir <путь>.
 *
 * Команды:
 *   reset-password <почта> [пароль]        задать пароль; без пароля — сгенерировать и один раз напечатать
 *   set-paid <почта> <тариф> <дней|ГГГГ-ММ-ДД>   включить тариф вручную (starter | basic | growth)
 *   invoices                               открытые заявки на счёт
 *   invoice <номер> <статус> [комментарий] сменить статус: новая | счёт выставлен | оплачен | отменена
 *   activate <номер>                       заявка оплачена — активировать тариф аккаунту
 *   account <почта>                        состояние аккаунта без хэша пароля
 *   payments                               последние 30 онлайн-платежей (Точка Банк)
 *   payment <номер>                        запись одного онлайн-платежа
 *   leads                                  последние 50 заявок на демо с сайта
 *
 * Скрипт меняет данные напрямую, в обход кабинета: только для администратора сервера.
 * Пароли и токены в логи не пишутся (сгенерированный пароль печатается один раз тому, кто запустил).
 * Настройка самого банка — отдельный scripts/tochka-setup.ts.
 */

import { randomInt } from "node:crypto";
import type { InvoiceStatus } from "../src/lib/store/billing";
import type { PlanId } from "../src/lib/session";

const args = process.argv.slice(2);
const appDirIdx = args.indexOf("--app-dir");
const appDir = appDirIdx >= 0 ? args.splice(appDirIdx, 2)[1] : "/opt/innsont-app";
const [command, ...rest] = args;

if (!command) {
  console.log("Команды: reset-password | set-paid | invoices | invoice | activate | account | payments | payment | leads. Подробнее — в начале файла.");
  process.exit(1);
}

// Папки data/ считаются от текущего каталога при импорте хранилища — сначала переходим в каталог приложения.
try {
  process.chdir(appDir);
} catch {
  console.error(`Не найден каталог приложения: ${appDir}. Укажите --app-dir <путь>, где лежит папка data/.`);
  process.exit(1);
}

const accounts = await import("@/lib/store/accounts");
const billing = await import("@/lib/store/billing");
const auth = await import("@/lib/auth");

const find = (email: string) => {
  const acc = accounts.findByEmail(email);
  if (!acc) {
    console.error(`Аккаунт ${email} не найден.`);
    process.exit(1);
  }
  return acc;
};

function generatedPassword() {
  const alphabet = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 14 }, () => alphabet[randomInt(0, alphabet.length)]).join("");
}

switch (command) {
  case "reset-password": {
    const acc = find(rest[0] || "");
    const problem = rest[1] ? auth.passwordProblem(rest[1]) : null;
    if (problem) {
      console.error(problem);
      process.exit(1);
    }
    const password = rest[1] || generatedPassword();
    accounts.setPassword(acc.id, auth.hashPassword(password));
    auth.destroySessionsOf(acc.id);
    console.log(`Пароль для ${acc.email} изменён, прежние сессии закрыты.`);
    if (!rest[1]) console.log(`Новый пароль (показывается один раз): ${password}`);
    break;
  }
  case "set-paid": {
    const acc = find(rest[0] || "");
    const plan = rest[1];
    if (!["starter", "basic", "growth"].includes(plan || "")) {
      console.error("Тариф: starter | basic | growth");
      process.exit(1);
    }
    const until = /^\d{4}-\d{2}-\d{2}$/.test(rest[2] || "")
      ? new Date(`${rest[2]}T23:59:59Z`)
      : new Date(Date.now() + Number(rest[2] || 30) * 24 * 3600 * 1000);
    if (Number.isNaN(until.getTime())) {
      console.error("Срок: число дней или дата ГГГГ-ММ-ДД");
      process.exit(1);
    }
    acc.plan = plan as PlanId;
    acc.paid = true;
    acc.paidUntil = until.toISOString();
    acc.paymentFailed = false;
    acc.failedAmount = 0;
    accounts.saveAccount(acc);
    console.log(`${acc.email}: тариф ${billing.planName(acc.plan)} до ${acc.paidUntil.slice(0, 10)}.`);
    break;
  }
  case "invoices": {
    const open = billing.openInvoiceRequests();
    if (!open.length) console.log("Открытых заявок на счёт нет.");
    for (const r of open) {
      console.log(
        `${r.id}  ${r.status}  ${billing.planName(r.plan)} ${r.period === "year" ? "год" : "месяц"}  ${r.amount.toLocaleString("ru-RU")} ₽  ${r.email}  плательщик: ${r.payer.name}${r.payer.inn ? ", ИНН " + r.payer.inn : ""}  счёт на ${r.payer.email}  от ${r.createdAt.slice(0, 10)}${r.note ? "  примечание: " + r.note : ""}`,
      );
    }
    break;
  }
  case "invoice": {
    const res = billing.markInvoiceRequest(rest[0] || "", rest[1] as InvoiceStatus, rest.slice(2).join(" "));
    if ("error" in res) {
      console.error(res.error);
      process.exit(1);
    }
    console.log(`${res.id}: ${res.status}${res.note ? ", примечание: " + res.note : ""}`);
    break;
  }
  case "activate": {
    const res = billing.activatePlanForInvoice(rest[0] || "");
    if ("error" in res) {
      console.error(res.error);
      process.exit(1);
    }
    console.log(`${res.id} оплачен: ${res.email} — тариф ${billing.planName(res.plan)} до ${(res.paidUntil || "").slice(0, 10)}.`);
    break;
  }
  case "account": {
    const acc = find(rest[0] || "");
    const { password: _pw, ...restAcc } = acc;
    console.log(JSON.stringify({ ...restAcc, usage: accounts.usageOf(acc) }, null, 2));
    break;
  }
  case "payments": {
    // Онлайн-платежи всех аккаунтов; идентификатор операции банка нужен для сверки или возврата
    const payments = await import("@/lib/store/payments");
    const items = payments.recentPayments(30);
    if (!items.length) console.log("Онлайн-платежей ещё не было.");
    for (const p of items) {
      console.log(
        `${p.id}  ${p.status}  ${billing.planName(p.plan)} ${p.period === "year" ? "год" : "месяц"}  ${p.amount.toLocaleString("ru-RU")} ₽  ${p.email}  операция: ${p.providerPaymentId || "—"}${p.paidUntil ? "  тариф до " + p.paidUntil.slice(0, 10) : ""}${p.note ? "  примечание: " + p.note : ""}${p.errorDetail ? "  ошибка: " + p.errorDetail : ""}`,
      );
    }
    break;
  }
  case "payment": {
    const payments = await import("@/lib/store/payments");
    const p = payments.getPayment(rest[0] || "");
    if (!p) {
      console.error(`Платёж ${rest[0] || ""} не найден.`);
      process.exit(1);
    }
    console.log(JSON.stringify(p, null, 2));
    break;
  }
  case "leads": {
    // Заявки на демо с сайта; «письмо ушло» означает, что поддержка получила уведомление
    const leads = await import("@/lib/store/leads");
    const items = leads.listDemoLeads(50);
    if (!items.length) console.log("Заявок на демо ещё не было.");
    for (const l of items) {
      console.log(`${l.id}  ${l.createdAt.slice(0, 10)}  ${l.name}  ${l.email}${l.company ? "  " + l.company : ""}${l.site ? "  " + l.site : ""}${l.size ? "  команда " + l.size : ""}  письмо: ${l.notified ? "ушло" : "НЕ ушло"}${l.note ? "  пожелание: " + l.note : ""}`);
    }
    break;
  }
  default:
    console.error(`Неизвестная команда: ${command}`);
    process.exit(1);
}
