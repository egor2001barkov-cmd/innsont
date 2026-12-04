import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, CtaBand, JsonLd } from "@/components/SiteChrome";
import { SeeAlso } from "@/components/SeeAlso";
import { CompanyPoints } from "@/components/CompanyPlay";
import { SITE, OG_IMAGE } from "@/lib/site";
import { cardPaymentsEnabled } from "@/lib/payments/tochka";

// Формулировка про оплату зависит от настройки банка на сервере: страница рендерится на запрос
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "О компании INSONT: кто мы и как работаем",
  description:
    "Кто делает INSONT, как устроена работа и каких принципов мы держимся: без покупки ссылок и накрутки. Москва, ИНН 773104369017.",
  alternates: { canonical: "/kompaniya" },
  openGraph: {
    images: OG_IMAGE,
    title: "О компании INSONT",
    description: "Московское юрлицо. Поиск и ответы нейросетей в одном кабинете.",
    url: "/kompaniya",
    locale: "ru_RU",
  },
};

const HOW = [
  [
    "Замер, аудит, тексты, снова замер",
    "Сначала видно, называют ли вас нейросети и что мешает сайту. Потом пишутся страницы под реальные вопросы. Через месяц замер повторяется по тому же списку — так понятно, сдвинулось ли.",
  ],
  [
    "Каждая цифра раскладывается до источника",
    "Доля ответов с названием бренда — это конкретные вопросы и тексты ответов. Находки аудита — адреса страниц. Частотность — запрос из Вордстата. Ничего не рисуется «для красоты отчёта».",
  ],
  [
    "На сайт ничего не уходит без согласия",
    "Статья публикуется черновиком, выпускать её — за человеком. Доступы к CMS кабинет не просит «навсегда», пароль приложения отзывается в кабинете.",
  ],
] as const;

export default function Page() {
  const card = cardPaymentsEnabled();
  return (
    <div>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "AboutPage",
          name: "О компании INSONT",
          url: `${SITE.url}/kompaniya`,
          mainEntity: { "@id": `${SITE.url}/#org` },
        }}
      />
      <article className="mx-auto max-w-[800px] px-5 py-14">
        <Breadcrumbs path="/kompaniya" lastName="О компании" />
        <p className="text-sm text-muted">ИНН {SITE.inn}</p>
        <h1 className="mt-3 text-4xl leading-[1.1] md:text-5xl">
          Мы из Москвы. Сайт должен находиться в поиске и в ответах.
        </h1>
        <p className="mt-5 text-lg leading-relaxed">
          Делаем так, чтобы компанию находили в Яндексе и Google и называли в
          GigaChat, когда спрашивают «кого выбрать». Не переводим западный
          сервис. Не продаём пакет ссылок.
        </p>
        <dl className="mt-10 border-y border-line">
          {[
            ["ИНН", SITE.inn],
            ["Адрес", SITE.address],
            ...(SITE.phone ? ([["Телефон", SITE.phone]] as [string, string][]) : []),
            ["Почта", SITE.email],
          ].map(([k, v]) => (
            <div key={k} className="flex flex-col gap-1 border-b border-line py-3 last:border-b-0 sm:flex-row sm:gap-8">
              <dt className="w-28 shrink-0 text-sm text-muted">{k}</dt>
              <dd className="font-medium">
                {k === "Почта" ? (
                  <a href={`mailto:${v}`} className="hover:underline">
                    {v}
                  </a>
                ) : (
                  v
                )}
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-10 space-y-4 text-[17px] leading-[1.7]">
          <p>
            {card
              ? "Оплата в рублях: картой онлайн через Точка Банк или по счёту для юрлиц и ИП."
              : "Оплата в рублях по счёту для юрлиц и ИП."}{" "}
            Персональные данные — по 152-ФЗ, серверы в РФ. Замер в нейросетях идёт
            автоматически по DeepSeek и YandexGPT, ответы GigaChat, ChatGPT и Алисы
            вставляются в таблицу вручную. Рядом — Wordstat и Вебмастер, не «регион:
            Worldwide».
          </p>
          <p>
            Кабинет предлагает, что чинить. Публикацию подтверждаете вы. Если
            картинка грустная, сначала{" "}
            <Link href="/seo" className="font-semibold hover:underline">
              витрина и поиск
            </Link>
            , не десятая статья «для нейросетей».
          </p>
        </div>

        <h2 className="mt-14 text-2xl md:text-[28px]">Как устроена работа</h2>
        <p className="mt-4 text-[17px] leading-[1.7]">
          INSONT — сервис, а не агентство: кабинет показывает, что происходит с сайтом и брендом, и подсказывает
          очередь работ, а делает её ваша команда. Три правила повторяются во всех разделах.
        </p>
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {HOW.map(([title, text]) => (
            <li key={title} className="py-5">
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="mt-1 text-[16px] leading-relaxed">{text}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[16px] leading-relaxed">
          Как замер считается и почему один ответ модели ничего не доказывает — на странице «Исследователя брендов».
        </p>

        <h2 className="mt-14 text-2xl md:text-[28px]">Где хранятся данные кабинета</h2>
        <p className="mt-4 text-[16px] leading-relaxed">
          Аккаунты, статьи и токены интеграций лежат на сервере в Российской Федерации. Пароли хранятся в виде
          хэша, ключи API — тоже в виде хэша: показать ключ повторно нельзя, только перевыпустить. Токены Метрики
          и Вебмастера в браузер не возвращаются. Что именно мы обрабатываем и сколько храним, написано в{" "}
          <Link href="/politika" className="font-semibold text-orange">
            политике конфиденциальности
          </Link>
          .
        </p>

        <h2 className="mt-14 text-2xl md:text-[28px]">Документы</h2>
        <p className="mt-4 text-[16px] leading-relaxed">
          Условия пользования — в{" "}
          <Link href="/oferta" className="font-semibold text-orange">
            публичной оферте
          </Link>
          : тарифы, порядок оплаты и возврата, обязанности сторон. Для юрлиц по запросу
          заключается двусторонний договор с теми же условиями. Файлы cookie описаны в{" "}
          <Link href="/cookies" className="font-semibold text-orange">
            политике cookies
          </Link>
          . Для партнёров действует партнёрская программа: процент с оплаты приведённого аккаунта.
        </p>

        <h2 className="mt-14 text-2xl md:text-[28px]">Чем мы не похожи на переводной SaaS</h2>
        <CompanyPoints />
        <SeeAlso
          links={[
            { href: "/pochemu-insont", title: "Зачем один кабинет", desc: "Поиск и модели в одной очереди" },
            { href: "/tseny", title: "Тарифы", desc: "Рубли, год −10%, агентствам — свой контур" },
            { href: "/oferta", title: "Оферта", desc: "Те же правила, что на сайте" },
            { href: "/demo", title: "Демо", desc: "Разберём ваш сайт" },
          ]}
        />
      </article>
      <CtaBand
        title="Можно приехать. Можно запросить счёт."
        text="Покажем, как вас сейчас видят Яндекс, Google и GigaChat. Без пакета ссылок."
      />
    </div>
  );
}
