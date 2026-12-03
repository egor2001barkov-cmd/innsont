import Link from "next/link";
import { ResourceShell, resourceMeta } from "@/lib/resources";

export const metadata = resourceMeta(
  "API INSONT для разработчиков: доступ по ключу",
  "API INSONT по ключу из кабинета: аудит страниц, внутренние ссылки, сравнение с конкурентами, Вордстат и Вебмастер. Для своих сервисов.",
  "/resursy/api"
);

const METHODS = [
  ["POST /api/v1/internal-links", "Граф внутренних ссылок, сироты, распределение анкоров, кандидаты на усиление", "Перелинковка: кому не хватает входящих ссылок"],
  ["POST /api/v1/yandex-seo", "Технический аудит сайта и коммерческие факторы Яндекса: телефон, реквизиты, цены, мессенджеры", "Проверка витрины перед запуском рекламы"],
  ["POST /api/v1/wordstat", "Частотность, динамика и регионы Вордстата; без токена — подсказки Яндекса без выдуманных цифр", "Сбор семантики в свою таблицу или CRM"],
  ["POST /api/v1/webmaster", "Индексация из Яндекс.Вебмастера по токену, подключённому в кабинете", "Дашборд по своему сайту без входа в Вебмастер"],
  ["POST /api/v1/competitors", "Профили конкурентов: витрина, блог, цены, скорость — до 6 сайтов", "Сравнение с конкурентами в отчёте клиента"],
  ["POST /api/v1/competitors/local", "Анализ локального рынка по выгрузке карточек: рейтинги, отзывы, разрывы", "Оценка локальной выдачи для филиалов"],
  ["GET /api/v1/me", "Тариф, квота, лимиты и список активных ключей", "Контроль расходов в биллинге"],
];

const ERRORS = [
  ["401", "unauthorized", "Нет заголовка Authorization или ключ неверный"],
  ["402", "payment_failed", "Платёж не прошёл, API приостановлен до оплаты"],
  ["403", "plan_required", "Тариф без API: нужен «Рост» или корпоративный"],
  ["409", "integration_required", "Для Вебмастера не подключён токен в кабинете"],
  ["422", "audit_failed", "Сайт не отвечает или отдал ошибку"],
  ["429", "quota_exceeded", "Месячная квота исчерпана"],
];

export default function Page() {
  return (
    <ResourceShell
      eyebrow="Разрабатывать"
      h1="API для своих сервисов"
      lead="Стройте свои продукты поверх тех же данных, что видит кабинет."
      path="/resursy/api"
    >
      <p>
        Семь методов закрывают три задачи: посмотреть на сайт глазами проверки INSONT, забрать
        числа Вордстата и Вебмастера в свою систему, собрать сравнение с конкурентами. Ответ
        приходит JSON-ом, авторизация — одним заголовком.
      </p>

      <h2>Как подключить API за десять минут</h2>
      <ol>
        <li>
          Создайте ключ в <Link href="/kabinet/api" className="font-semibold text-orange">кабинете</Link>.
          Ключ показывается один раз: в файле аккаунта лежит только его хэш, восстановить ключ
          нельзя, только перевыпустить.
        </li>
        <li>
          Сделайте первый запрос из терминала или из своего кода. Адрес сайта передаётся полем{" "}
          <code>url</code>:
          <pre className="card mt-2 overflow-auto p-4 text-sm">{`curl -X POST https://insont.ru/api/v1/internal-links \\
  -H "Authorization: Bearer $INSONT_API_KEY" -H "Content-Type: application/json" \\
  -d '{"url": "https://example.ru", "maxPages": 40}'`}</pre>
        </li>
        <li>
          Прочитайте квоту в заголовках ответа: <code>X-Api-Quota-Limit</code>,{" "}
          <code>X-Api-Quota-Used</code> и <code>X-Api-Quota-Remaining</code>. Те же числа возвращает{" "}
          <code>GET /api/v1/me</code>.
        </li>
        <li>
          Обработайте коды ошибок до выхода в прод: все ответы об ошибке приходят в одном формате,{" "}
          <code>{"{ \"error\": { \"code\": \"…\", \"message\": \"…\" } }"}</code>.
        </li>
      </ol>

      <h2>Что возвращают методы</h2>
      <div className="table-wrap">
        <table className="sheet">
          <thead>
            <tr>
              <th>Метод</th>
              <th>Что возвращает</th>
              <th>Куда применить</th>
            </tr>
          </thead>
          <tbody>
            {METHODS.map(([m, what, use]) => (
              <tr key={m}>
                <td>
                  <code>{m}</code>
                </td>
                <td>{what}</td>
                <td>{use}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Коды ошибок</h2>
      <div className="table-wrap">
        <table className="sheet">
          <thead>
            <tr>
              <th>Код</th>
              <th>Значение</th>
              <th>Что делать</th>
            </tr>
          </thead>
          <tbody>
            {ERRORS.map(([code, name, what]) => (
              <tr key={code}>
                <td>{code}</td>
                <td>
                  <code>{name}</code>
                </td>
                <td>{what}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Ограничения</h2>
      <ul>
        <li>Квота — 2 000 вызовов в месяц. Вызов списывается после успешной работы: запрос с ошибкой валидации квоту не тратит.</li>
        <li>Проверяются только публичные адреса: внутренние сети и адреса за авторизацией API не запрашивает.</li>
        <li>Страницы читаются без выполнения скриптов: текст, который появляется после загрузки, методам не виден.</li>
        <li>Перелинковка обходит от 5 до 100 страниц, по умолчанию 40; поле <code>maxPages</code> задаёт лимит.</li>
        <li>Ключ, который попал не в те руки, отзывается в кабинете: старый перестаёт работать сразу.</li>
      </ul>

      <p>
        Полный список параметров запросов и примеры тел — в{" "}
        <Link href="/api-dokumentaciya" className="font-semibold text-orange">
          документации методов
        </Link>
        . Тарифы и условия — на странице{" "}
        <Link href="/tseny" className="font-semibold text-orange">
          цен
        </Link>
        .
      </p>
    </ResourceShell>
  );
}
