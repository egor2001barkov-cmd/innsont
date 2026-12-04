import Link from "next/link";
import { CtaBand } from "@/components/SiteChrome";
import { ResourceShell, resourceMeta } from "@/lib/resources";

export const metadata = resourceMeta(
  "API INSONT: документация методов",
  "Параметры и ответы семи методов API INSONT: перелинковка, технический аудит, Вордстат, Вебмастер, конкуренты, локальный рынок и квота. Коды ошибок и ограничения.",
  "/api-dokumentaciya"
);

type Field = [name: string, about: string];
type Method = {
  method: "GET" | "POST";
  path: string;
  /** Зачем метод — своими словами, без повтора обзорной страницы */
  what: string;
  params: Field[];
  response: Field[];
  limits: string[];
  example: string;
};

const METHODS: Method[] = [
  {
    method: "POST",
    path: "/api/v1/internal-links",
    what: "Обходит сайт и собирает, какие страницы ссылаются друг на друга. Шапка, подвал и меню в расчёт не идут: смотрим только ссылки внутри текста.",
    params: [
      ["url", "адрес сайта, обязательный"],
      ["maxPages", "сколько страниц открыть: от 5 до 300, если не передать — 60"],
    ],
    response: [
      ["score", "оценка структуры ссылок от 0 до 100; null, когда обход неполный и оценку выводить рано"],
      ["complete", "true, если открыты все адреса из карты сайта"],
      ["pagesScanned, pagesFoundInSitemap", "сколько страниц открыто и сколько адресов было в карте"],
      ["contentPages, listPages, servicePages", "число текстовых страниц, страниц-списков и служебных"],
      ["linksFound, contextualLinks", "все найденные ссылки и те из них, что стоят в тексте"],
      ["orphans", "текстовые страницы, на которые из текста не ведёт ни одна ссылка; заполняется при полном обходе"],
      ["possibleOrphans", "то же для неполного обхода: ссылки с открытых страниц нет, но неоткрытые могли бы ссылаться"],
      ["lowIncoming", "страницы с малым числом входящих: адрес и количество"],
      ["topTargets", "адреса, на которые ведёт больше всего ссылок"],
      ["anchors", "тексты ссылок и сколько раз каждый встретился"],
      ["suggestions", "куда поставить ссылку: target — страница без входящих, donor — страница той же темы, reason — почему, overlap — общие слова"],
      ["notes", "замечания обхода, например что карта сайта не найдена"],
    ],
    limits: [
      "Открытие страниц ограничено 45 секундами: на больших сайтах обход может не дойти до конца.",
      "Когда карта сайта не помещается в maxPages, метод открывает страницы начиная с главной и дальше по ссылкам. В таком ответе score равен null, orphans пуст, а кандидаты в сироты лежат в possibleOrphans.",
    ],
    example: '{ "url": "https://example.ru", "maxPages": 60 }',
  },
  {
    method: "POST",
    path: "/api/v1/yandex-seo",
    what: "Проверяет главную страницу сайта и его служебные файлы: robots.txt, карту сайта, заголовки ответа. Техническая часть показывает, как сайт отвечает роботам и поисковикам и какая разметка стоит на странице. Отдельный блок — восемь признаков, по которым Яндекс узнаёт коммерческий сайт.",
    params: [["url", "адрес главной страницы, обязательный"]],
    response: [
      ["url", "адрес, по которому прошла проверка"],
      ["audit.googleScore, audit.yandexScore", "технические оценки для каждого поисковика; null, если блок нечем измерить"],
      ["audit.blocks", "оценки по блокам: название, вес в общей оценке, комментарий"],
      ["audit.findings", "находки с важностью, пояснением, способом исправления и признаком того, что исправление сработало"],
      ["audit.facts", "измеренные факты: robots.txt, карта сайта, переходы на https, ответ 404, скорость, заголовок и описание главной, заголовки безопасности"],
      ["commercial.score", "сумма баллов за найденные коммерческие признаки"],
      ["commercial.signals", "восемь признаков: phone, telLink, email, inn, ogrn, prices, messengers, requisitesBlock"],
      ["commercial.missing", "каких признаков на странице нет"],
      ["commercial.note", "вывод одной строкой"],
    ],
    limits: ["Проверяется главная страница, а не весь сайт: отчёт не заменяет полный аудит."],
    example: '{ "url": "https://example.ru" }',
  },
  {
    method: "POST",
    path: "/api/v1/wordstat",
    what: "Отдаёт по фразе частотность Вордстата, похожие запросы, динамику по датам и распределение по регионам.",
    params: [
      ["phrase", "фраза, обязательная"],
      ["region", "код региона Вордстата, например 213 для Москвы; без поля — все регионы"],
    ],
    response: [
      ["source", "wordstat — есть числа; suggest — токен Вордстата на сервере INSONT не задан, пришли только подсказки"],
      ["phrase, region", "фраза и регион, по которым собран ответ; region — null, если не передавали"],
      ["totalCount", "частотность фразы; при suggest — null"],
      ["top", "фразы с частотностью: phrase и count; при suggest — подсказки с count, равным 0"],
      ["associations", "похожие запросы в том же виде"],
      ["dynamics", "динамика: date, count и доля share"],
      ["regions", "регионы: name, count и доля share"],
      ["note", "пояснение, почему чисел нет"],
    ],
    limits: [
      "Вызов с source равным suggest тоже списывает квоту: если числа для вас обязательны, проверяйте это поле первым.",
      "Если Вордстат недоступен, метод отвечает ошибкой 502 и квоту не трогает.",
    ],
    example: '{ "phrase": "продвижение сайта", "region": 213 }',
  },
  {
    method: "POST",
    path: "/api/v1/webmaster",
    what: "Показывает за последние две недели, сколько страниц сайта в поиске Яндекса и сколько из них робот обошёл.",
    params: [
      ["host", "адрес сайта во Вебмастере, необязательный"],
      ["hostId", "идентификатор сайта, если известен"],
    ],
    response: [
      ["hostId", "сайт, по которому собран отчёт"],
      ["hosts", "сайты аккаунта: host_id, host и verified"],
      ["indexStats", "по дням: date, indexed — страниц в поиске, crawled — обойдено"],
      ["errors", "какие данные получить не удалось"],
    ],
    limits: ["Без host и hostId берётся первый подтверждённый сайт."],
    example: '{ "host": "example.ru" }',
  },
  {
    method: "POST",
    path: "/api/v1/competitors",
    what: "Скачивает главную каждого сайта из списка и меряет их одними и теми же способами: скорость ответа, заголовок, разметку, карту сайта, доступ роботам нейросетей.",
    params: [["sites", "массив адресов, от одного до шести"]],
    response: [
      ["sites", "адреса, которые вошли в проверку, — первые шесть"],
      ["profiles[].ok, statusCode", "ответил ли сайт и с каким кодом"],
      ["profiles[].ttfbMs, htmlKb", "время до первого байта и размер главной"],
      ["profiles[].title, titleLen, descriptionLen, h1Count", "заголовок, длины title и description, число H1"],
      ["profiles[].schemaTypes", "типы schema.org на странице"],
      ["profiles[].sitemapUrls, lastmodNewest", "сколько адресов в карте сайта и дата последнего изменения"],
      ["profiles[].llmsTxt, aiBotsAllowed", "есть ли файл llms.txt и пущены ли роботы нейросетей"],
      ["profiles[].phone, prices, blogPages", "телефон, цены и число страниц блога"],
      ["profiles[].error", "почему сайт проверить не удалось"],
    ],
    limits: ["Адреса сверх шестого игнорируются. Сайт, который не открылся, приходит с ok: false и полем error."],
    example: '{ "sites": ["insont.ru", "competitor.ru"] }',
  },
  {
    method: "POST",
    path: "/api/v1/competitors/local",
    what: "Сравнивает карточки компаний — из Карт или 2ГИС — по вашей выгрузке: у кого какой рейтинг, сколько отзывов, у кого есть сайт. Ничего не скачивает и внешних сервисов не вызывает.",
    params: [
      ["businesses", "массив карточек: name, rating, reviews — обязательные; website, email, address, category, phone — по желанию"],
    ],
    response: [
      ["count, averageRating, medianReviews", "сколько карточек, средний рейтинг и медиана отзывов"],
      ["withWebsite, withEmail", "у скольких карточек заполнены сайт и почта"],
      ["top", "до десяти лидеров: score — рейтинг, умноженный на логарифм числа отзывов"],
      ["vulnerable", "карточки с 50 и больше отзывами и рейтингом ниже 4,0 — до десяти"],
      ["withoutWebsite", "до двадцати названий карточек без сайта"],
      ["categories", "до десяти категорий с числом карточек"],
      ["recommendations", "готовые выводы по рынку"],
    ],
    limits: ["До 500 карточек за вызов."],
    example:
      '{ "businesses": [{ "name": "Клиника", "rating": 4.8, "reviews": 120, "website": "https://example.ru" }] }',
  },
  {
    method: "GET",
    path: "/api/v1/me",
    what: "Рассказывает о самом ключе: чей он, на каком тарифе и сколько вызовов осталось в этом месяце.",
    params: [],
    response: [
      ["account", "почта, тариф plan, его название planName и признак оплаченного периода paid"],
      ["quota", "limit, used, remaining и месяц period, к которому относится счётчик"],
      ["limits", "месячные лимиты тарифа: articles, prompts, audits, projects"],
      ["keys", "действующие ключи: id, name, первые знаки prefix и дата последнего использования"],
    ],
    limits: ["Квоту не расходует."],
    example: 'curl -s https://insont.ru/api/v1/me -H "Authorization: Bearer <ключ>"',
  },
];

/** Ошибки сгруппированы по тому, кто может их исправить. */
const ERRORS: { title: string; items: Field[] }[] = [
  {
    title: "Поправьте запрос",
    items: [
      ["400 bad_request", "нет обязательного поля или адрес записан неправильно; в message — пример тела"],
      ["413 payload_too_large", "в конкурентах по локальному рынку больше 500 карточек"],
      ["429 quota_exceeded", "в этом месяце вызовы закончились; в теле ответа — used и limit"],
    ],
  },
  {
    title: "Проверьте ключ и тариф",
    items: [
      ["401 unauthorized", "заголовка нет, либо ключ отозван или записан с ошибкой"],
      ["402 payment_failed", "оплаченный период закончился, доступ к API закрыт до нового платежа"],
      ["403 plan_required", "API открыт только на «Росте»; в теле ответа поле upgrade ведёт на страницу тарифов"],
    ],
  },
  {
    title: "Подключите внешний сервис",
    items: [
      ["409 integration_required", "в кабинете владельца ключа не подключён Яндекс.Вебмастер"],
      ["502 provider_error", "Вордстат, Вебмастер или сайты конкурентов не ответили; квота не списана"],
    ],
  },
  {
    title: "Сайт не открылся",
    items: [["422 audit_failed", "адрес не отвечает или вернул ошибку вместо страницы; квота не списана"]],
  },
];

export default function Page() {
  return (
    <ResourceShell
      eyebrow="Разрабатывать"
      h1="Документация API"
      lead="Справочник для разработчика: у каждого метода — параметры, поля ответа и границы применения."
      path="/api-dokumentaciya"
      advantages={false}
      cta={
        <CtaBand
          title="Ключ создаётся в кабинете за минуту"
          text="API входит в тариф «Рост». Пока ключа нет, работу методов можно посмотреть в бесплатных инструментах сайта."
        />
      }
    >
      <p>
        Здесь описано, что именно приходит из API и как это читать. Зачем нужен ключ и какие задачи закрывают методы —
        коротко на странице{" "}
        <Link href="/resursy/api" className="font-semibold text-orange">
          обзора API
        </Link>
        .
      </p>

      <h2>Вызов и ответ</h2>
      <p>
        Все методы живут по адресу <code>https://insont.ru/api/v1</code>. POST-методы принимают JSON, GET — ничего,
        кроме строки запроса. Ключ передаётся заголовком <code>Authorization: Bearer</code> — тот, что вы создали в{" "}
        <Link href="/kabinet/api" className="font-semibold text-orange">
          кабинете
        </Link>
        . Тело ответа — готовый объект без обёртки, заголовки <code>X-Api-Quota-Used</code> и{" "}
        <code>X-Api-Quota-Remaining</code> показывают, сколько вызовов списано и осталось.
      </p>
      <pre className="card overflow-auto p-4 text-sm">{`const res = await fetch("https://insont.ru/api/v1/wordstat", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.INSONT_API_KEY}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ phrase: "продвижение сайта", region: 213 }),
});
if (!res.ok) {
  // { error: { code: "…", message: "…" } }
}
const data = await res.json();`}</pre>

      <h2>Что расходует квоту</h2>
      <p>
        Вызов засчитывается в тот момент, когда метод отработал и вернул данные. Ответ с ошибкой ничего не списывает
        — будь то неверный запрос, закрытый доступ, исчерпанная квота или недоступный сайт. Исключение одно, оно
        описано у метода Вордстата: ответ без частотности тоже считается рабочим. Норма на «Росте» — две тысячи
        вызовов в месяц, счётчик обнуляется вместе с календарным месяцем, а приведённые по партнёрской программе
        аккаунты её увеличивают.
      </p>

      <h2>Методы</h2>
      {METHODS.map((m) => (
        <section key={m.path} className="not-prose card mb-5 p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-ink px-2 py-0.5 font-mono text-[11px] font-semibold text-white">{m.method}</span>
            <code className="font-mono text-[14px]">{m.path}</code>
          </div>
          <p className="mt-2 text-[15px] leading-relaxed">{m.what}</p>
          {m.params.length > 0 && (
            <>
              <p className="mt-3 text-[13px] font-semibold uppercase tracking-wide text-muted">Параметры</p>
              <dl className="grid gap-x-6 text-sm sm:grid-cols-[auto_1fr]">
                {m.params.map(([name, desc]) => (
                  <div key={name} className="contents">
                    <dt>
                      <code className="font-semibold">{name}</code>
                    </dt>
                    <dd className="text-muted">{desc}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
          <p className="mt-5 text-[13px] font-semibold uppercase tracking-wide text-muted">Ответ</p>
          <dl className="mt-1 grid gap-x-6 text-sm sm:grid-cols-[auto_1fr]">
            {m.response.map(([name, desc]) => (
              <div key={name} className="contents">
                <dt>
                  <code className="font-semibold">{name}</code>
                </dt>
                <dd className="text-muted">{desc}</dd>
              </div>
            ))}
          </dl>
          <ul className="mt-3 space-y-1 text-sm leading-relaxed text-muted">
            {m.limits.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <pre className="mt-3 overflow-auto rounded bg-[#fafafa] p-3 text-[12px]">{m.example}</pre>
        </section>
      ))}

      <h2>Ошибки</h2>
      <p>
        Неудачный ответ всегда устроен одинаково: объект <code>error</code> с полями <code>code</code> и{" "}
        <code>message</code>, иногда с подсказкой — примером тела или адресом страницы тарифов. Разбор по группам:
      </p>
      {ERRORS.map((group) => (
        <div key={group.title}>
          <h3>{group.title}</h3>
          <ul>
            {group.items.map(([name, desc]) => (
              <li key={name}>
                <code>{name}</code> — {desc}
              </li>
            ))}
          </ul>
        </div>
      ))}

      <h2>Границы методов</h2>
      <ul>
        <li>Открываются только общедоступные сайты: адреса локальных сетей и страницы за паролем не запрашиваются.</li>
        <li>Скрипты на странице не выполняются: то, что появляется после загрузки, в ответ не попадает.</li>
        <li>Вебмастер отвечает только по сайтам того аккаунта, чей ключ вызвал метод: токен чужого кабинета не подойдёт.</li>
        <li>
          Условия использования — в{" "}
          <Link href="/oferta" className="font-semibold text-orange">
            оферте
          </Link>
          , перепродажа сырых выгрузок без партнёрского договора запрещена.
        </li>
      </ul>

      <h2>Как отозвать ключ</h2>
      <p>
        Ключ отзывается в разделе «API» кабинета: старый перестаёт работать сразу, вместо него создаётся новый.
        Держите ключ в переменных окружения, а не в коде репозитория: целиком ключ показывается только при создании,
        восстановить его из кабинета нельзя. Стоимость и лимиты тарифов — на странице цен.
      </p>
    </ResourceShell>
  );
}
