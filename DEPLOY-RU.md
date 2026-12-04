# Как выложить insont.ru

Код: https://github.com/egor2001barkov-cmd/innsont  
Сервер тот же, что у Elizon: `151.248.113.174` (Timeweb VPS, alias `elizon` в ~/.ssh).  
Elizon слушает `:3000`, INSONT — `:3001`. Caddy разводит домены.

## DNS в reg.ru

Панель: Домены → insont.ru → DNS / Управление зоной.

NS должны быть `ns1.reg.ru` и `ns2.reg.ru`.

| Имя | Тип | Значение |
|-----|-----|----------|
| `@` | A | `151.248.113.174` |
| `www` | A | `151.248.113.174` |

Удалите:

- парковку Рег.ру
- A-записи на чужие IP
- CNAME на `www` вроде `parking.reg.ru` или `*.vercel-dns.com`

TTL 300–3600. Обычно 5–30 минут, иногда до суток.

Проверка:

```bash
dig +short insont.ru A
dig +short www.insont.ru A
# должно быть 151.248.113.174
```

Когда A-запись встанет, Caddy сам выпустит HTTPS (Let's Encrypt).

## Не ставьте на Vercel

С российских мобильных сетей Vercel часто не открывается. Elizon из‑за этого уже переезжал на этот VPS.

## Деплой обновлений (через git, без правок на сервере)

Docker на VPS не используется. Сайт запускается systemd-юнитом `innsont-app`:
standalone-сборка лежит в `/opt/innsont-app`, процесс `/opt/node/bin/node server.js`
слушает порт 3001, Caddy проксирует домен.

На VPS:

```bash
export PATH=/opt/node/bin:$PATH
cd /opt/innsont
git pull
npm run build
rsync -a --delete --exclude 'data/' --exclude '.env' --exclude 'public/' .next/standalone/ /opt/innsont-app/
rsync -a --delete .next/static/ /opt/innsont-app/.next/static/
rsync -a public/ /opt/innsont-app/public/
systemctl restart innsont-app
curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3001/   # ждём 200
```

`data/` и `.env` в `/opt/innsont-app` не перезаписываются: они исключены из rsync.
Бэкап перед выкладкой:

```bash
tar -czf /root/innsont-app-backup-$(date +%F-%H%M).tgz -C /opt --exclude=innsont-app/data innsont-app
```

Прямые правки файлов на сервере не делаем: история и откат — только через git.

## Переменные окружения на сервере

В `.env` рядом с `docker-compose.yml` (в контейнер пробрасываются `environment`):

- `YANDEX_WORDSTAT_TOKEN` — сбор ключей (можно без него: работают подсказки)
- `DEEPSEEK_API_KEY` (+ `DEEPSEEK_MODEL`, по умолчанию `deepseek-4.1-flash`) — основной LLM;
- `YANDEXGPT_API_KEY` и `YANDEXGPT_FOLDER_ID` — резервный LLM.
  Получить: console.yandex.cloud → выбрать каталог → скопировать Folder ID →
  Сервисные аккаунты → создать → API-ключ. Без ключей кабинет работает,
  но статьи генерируются в demo-режиме (каркасные шаблоны).

После изменения `.env` перезапустить: `docker compose up -d`.

## Данные кабинета

`data/` монтируется в контейнер volume'ом и переживает рестарты:

- `data/accounts/{id}/account.json` — аккаунты: профиль, scrypt-хэш пароля, счётчики тарифа
- `data/accounts/{id}/articles/` — статьи пользователей
- `data/accounts/{id}/wp/` — пароли приложений WordPress (только на сервере)
- `data/sessions/` — файлы сессий (sha256 токена из httpOnly-куки)
- `data/referrals.json` — реферальная программа

Бэкап на ночь достаточно делать по каталогу `data/`.

## Безопасность

- Пароли хранятся только как scrypt-хэши с солью; восстановлению не подлежат.
- Сессии: httpOnly + SameSite=Lax + Secure (в production) куки, файлы сессий — sha256(токена).
- Вход: rate-limit по IP (20/10 мин), блок почты после 5 неудачных попыток на 15 минут.
- Одинаковое время ответа на существующую и несуществующую почту (защита от перебора).


## Рабочая схема деплоя: systemd (с 27–29.10.2026)

Сайты работают как systemd-сервисы (НЕ docker): `innsont-app.service` и `elizon-app.service`.
Runtime-каталог: `/opt/innsont-app` (standalone-сборка + `.env` + `data/`). Git-клон: `/opt/innsont`.

```bash
ssh elizon
export PATH=/opt/node/bin:$PATH

# 1. сборка на хосте (typecheck отключён в next.config — 1ГБ RAM; типы проверяются локально перед пушем)
cd /opt/innsont && git pull && npm ci --no-audit --no-fund
NODE_OPTIONS='--max-old-space-size=640' npm run build

# 2. синк в runtime-каталог (data/ защищён; ВАЖНО: --exclude=.env — Next кладёт билд-.env в standalone!)
rsync -a --delete /opt/innsont/.next/standalone/ /opt/innsont-app/ --exclude=data --exclude=.env
rsync -a --delete /opt/innsont/.next/static/  /opt/innsont-app/.next/static/
rsync -a /opt/innsont/public/ /opt/innsont-app/public/

# 3. рестарт и проверка
systemctl restart innsont-app && sleep 5
systemctl is-active innsont-app   # active
curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3001/   # 200
```

Runtime-`.env` в /opt/innsont-app (НЕ перезаписывать синком): PORT=3001, HOSTNAME=127.0.0.1,
NODE_ENV=production, NEXT_PUBLIC_SITE_URL, ключи LLM/Wordstat. Инцидент 29.10: rsync без
--exclude=.env затёр runtime-env билд-версией без PORT → сервис падал EADDRINUSE на :3000.
Git-`.env` в /opt/innsont урезан до NEXT_PUBLIC_SITE_URL, чтобы standalone не утаскивал лишнее.

Важно: деплой Elizon не должен затирать `/etc/caddy/Caddyfile` без блока insont.ru — 19.10.2026
это уже случилось (сайт лежал ~16 часов, восстановлен 20.10).

## Права на каталог данных (один раз после клонирования)

Контейнер работает от uid 1001 (nextjs), каталог данных — от root после git clone:

```bash
ssh elizon "chown -R 1001:65533 /opt/innsont/data"
```

Иначе регистрация/вход падают с 500 (нет прав на запись account.json). Проверка:
`curl -s -o /dev/null -w "%{http_code}" -X POST https://insont.ru/api/auth/register ...` → 200/409.

## Диск и память VPS (1 ГБ RAM, инцидент 27.10.2026)

Сборка на сервере (`docker compose build`) на 1-ГБ машине дважды роняла docker-демон
(OOM) и заполняла диск до 98% сборочным кэшем в /var/lib/containerd. Правила:

- После КАЖДОЙ сборки: `docker builder prune --all -f` и раз в месяц `docker system prune -a -f`.
- Контроль: `df -h /` (держать <80%) и `docker system df`.
- Сборки — вне часов пик; при 502 после сборки: `systemctl restart docker && cd /opt/innsont && docker compose up -d`.
- Долгосрочно: собирать образ вне VPS (локально/CI) и доставлять через registry, либо поднять тариф VPS.

## IndexNow и Bing Webmaster (с 15.11.2026)

IndexNow — один POST, после которого Bing, Yandex, Seznam и Naver ставят URL в очередь
переобхода. Ключ лежит открыто: `public/97b8285b4f079f10dfe0f9e8801a4217.txt`
(имя файла = ключ, так требует протокол; содержимое — тот же ключ).

После деплоя проверить ключ и отправить весь sitemap:

```bash
curl -s https://insont.ru/97b8285b4f079f10dfe0f9e8801a4217.txt   # должен вернуть ключ
ssh elizon 'cd /opt/innsont && /opt/node/bin/node scripts/indexnow.mjs --dry-run'
ssh elizon 'cd /opt/innsont && /opt/node/bin/node scripts/indexnow.mjs'
# ждём «Ответ: HTTP 200» или «202»
```

Точечно после статьи: `node scripts/indexnow.mjs --url https://insont.ru/blog/<slug>`.
Из кабинета/крона — `POST /api/indexnow` с заголовком `x-indexnow-secret: $INDEXNOW_SECRET`
и телом `{"urls": [...]}` (пустое тело = весь sitemap). Без `INDEXNOW_SECRET` в `.env`
эндпоинт отвечает 503.

Bing Webmaster Tools: сайт добавляется вручную на bing.com/webmasters (импорт из GSC
не работает — OAuth-клиент мёртв). Проверка файлом: Bing даёт токен вида
`ABCD1234...`, его кладём в `/opt/innsont-app/.env` как `BING_SITE_AUTH=<токен>` и
перезапускаем сервис — `/BingSiteAuth.xml` начнёт отдавать XML без пересборки.
Проверка: `curl -s https://insont.ru/BingSiteAuth.xml`.

## API по подписке (с 15.11.2026)

Ключи создаются в кабинете: `/kabinet/api`. Доступ — тариф «Рост» (у Старта и Базового
в оферте «без API»), квота 2 000 вызовов в месяц (`counters.apiCallsUsed`, сброс по месяцам).

- Полный ключ показывается один раз, в файле аккаунта лежит только sha256:
  `data/accounts/{id}/api-keys.json`, поиск по ключу — `data/api-key-index.json`.
- Бэкапить вместе с остальным `data/`: иначе все интеграции подписчиков отвалятся.
- `api-key-index.json` и `api-keys.json` в git не попадают — только рантайм.
- Документация для клиентов: `/api-dokumentaciya`. Проверка без ключа:
  `curl -s https://insont.ru/api/v1/me` → 401 с кодом `unauthorized`.
- Вебмастер-эндпоинт использует токен из «Интеграций» аккаунта, а не из запроса:
  чужой ключ не должен открывать чужой кабинет Вебмастера.

## Почта, восстановление пароля и оплата по счёту (с 03.12.2026)

**Почта.** В `/opt/innsont-app/.env` добавляются `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`
и, если сервер требует, `SMTP_USER`, `SMTP_PASS` (см. `.env.example`), затем
`systemctl restart innsont-app` — пересборка не нужна. Пока настроек нет, страницы
«Забыли пароль?» и заявки на счёт честно пишут, что письмо не отправлено, и дают адрес
`SUPPORT_EMAIL` (по умолчанию sales@insont.ru). Проверка после настройки:
`curl -s -X POST https://insont.ru/api/auth/forgot -H "Content-Type: application/json" -d '{"email":"<почта аккаунта>"}'`.

**Бесплатный доступ** без карты: 3 статьи, 10 аудитов сайта и 20 генераций текста в месяц,
счётчики отдельные (`src/lib/site.ts`, `FREE_LIMITS`). У лимита сервер отвечает 402
с текстом, что делать дальше.

**Оплата по счёту.** Пользователь оставляет заявку на счёт
(`/oplata`, `data/billing/requests/СЧ-ГГММ-NNN.json`), счёт выставляет менеджер, после
оплаты тариф активируется командой (из папки репозитория, данные берутся из `/opt/innsont-app/data`):

```
cd /opt/innsont && node --experimental-strip-types --import ./scripts/tsalias-register.mjs scripts/account-admin.ts invoices
cd /opt/innsont && node --experimental-strip-types --import ./scripts/tsalias-register.mjs scripts/account-admin.ts activate СЧ-2612-001
```

Тот же скрипт: `reset-password <почта>` (сгенерированный пароль печатается один раз),
`set-paid <почта> <тариф> <дней|ГГГГ-ММ-ДД>`, `account <почта>`, `payments` (последние
онлайн-платежи), `payment <номер>`, `leads` (заявки на демо). Оплаченный период
хранится в `paidUntil` аккаунта и гасится автоматически по истечении.

## Онлайн-оплата картой — Точка Банк (с 04.12.2026)

Платёжные ссылки интернет-эквайринга: сервер создаёт ссылку на месяц или год
(`POST /api/billing/pay`), покупатель платит на странице банка, данные карты к нам
не поступают. Тариф включается только после подтверждения оплаты банком (`APPROVED`,
сумма и номер заказа совпали) — в `src/lib/payments/service.ts`. Автопродления нет.

1. В интернет-банке Точки: «Сервисы» → «Интернет-эквайринг» → заявка; затем
   «Сервисы» → «Интеграции и API» → «Создать JWT-ключ» с разрешениями
   `MakeAcquiringOperation`, `ReadAcquiringData`, `ReadCustomerData`, `ManageWebhookData`.
2. В `/opt/innsont-app/.env` добавить `TOCHKA_JWT_TOKEN` и `TOCHKA_CLIENT_ID`
   (оба показываются в интернет-банке при создании ключа; остальное найдётся само), затем
   `systemctl restart innsont-app` — пересборка не нужна. Ключи в логи не выводятся.
3. Проверить и подписать уведомления (из папки репозитория):

```
cd /opt/innsont && node --env-file=/opt/innsont-app/.env --experimental-strip-types --import ./scripts/tsalias-register.mjs scripts/tochka-setup.ts check
cd /opt/innsont && node --env-file=/opt/innsont-app/.env --experimental-strip-types --import ./scripts/tsalias-register.mjs scripts/tochka-setup.ts webhook
```

4. Банк советует проверить боевой контур оплатой в 1 ₽: `tochka-setup.ts test-link`,
   затем `status <operationId>` и `refund <operationId> 1`.

Два пути подтверждения: уведомление банка (`POST /api/billing/tochka/webhook`, подпись
RS256 проверяется публичным ключом банка, который запрашивается у банка и держится
в памяти час) и сверка операции через API при возврате покупателя на `/oplata`.
Если банк при уведомлении ещё не подтвердил операцию, отвечаем 503 — банк повторит.

Что учесть:

- API Точки подписан сертификатом Минцифры. В стандартном хранилище Node его нет, поэтому
  корень встроен в `src/lib/payments/russian-ca.ts` (файл с gu-st.ru, отпечаток сверен) и
  добавляется только в запросы к банку. `NODE_EXTRA_CA_CERTS` на сервере не нужен.
- `TOCHKA_RECEIPTS=1` просит банк прислать кассовый чек — нужна фискализация, подключённая
  в интернет-банке, и `TOCHKA_TAX_SYSTEM` (`osn`, `usn_income`, …). По умолчанию чек
  не запрашивается. Ставка НДС в чеке — `TOCHKA_VAT_TYPE` (по умолчанию `none`).
- Способы оплаты — `TOCHKA_PAYMENT_MODES`, по умолчанию `card`.
- Записи платежей: `data/billing/payments/PM-ГГММ-NNN.json`.
- Заглушка `PAYMENTS_MOCK=1` (страница «оплаты» с кнопками) работает только без
  `TOCHKA_JWT_TOKEN` — только для локальной проверки.
`data/billing/` и `data/reset-tokens/` бэкапятся вместе с `data/`.
