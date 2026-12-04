import type { Metadata } from "next";
import Link from "next/link";
import { FEATURES } from "@/lib/features";
import { SITE } from "@/lib/site";
import { Breadcrumbs, CtaBand, JsonLd } from "@/components/SiteChrome";
import { SeeAlso } from "@/components/SeeAlso";
import { StatStrip } from "@/components/ExploreMocks";
import { pageMetadata } from "@/components/FeatureView";
import { PageAdvantages } from "@/components/Advantages";
import { FaqList } from "@/components/FaqList";
import { Icon } from "@/components/Icons";

const page = FEATURES.find((p) => p.slug === "issledovatel-brendov")!;

export const metadata: Metadata = pageMetadata(page);

const faqs = [
  {
    q: "Можно проверить чужой бренд?",
    a: "Да. Укажите его название в поле бренда, добавьте своих конкурентов в список, и таблица покажет, кого модели называют на его фоне.",
  },
  {
    q: "Почему автоматический замер не совпадает с тем, что отвечает ChatGPT или GigaChat?",
    a: "DeepSeek и YandexGPT в кабинете отвечают без доступа к поиску, по своим знаниям. ChatGPT, GigaChat и Алиса у пользователя ходят в интернет и отвечают иначе. Поэтому их ответы вставляются вручную: так в таблице оказывается то, что видит клиент.",
  },
  {
    q: "Насколько стабильна цифра?",
    a: "Ответ модели меняется даже на один и тот же вопрос, поэтому один ответ ничего не значит. Считается доля по серии из 10–30 вопросов, и сравнивать имеет смысл только ряды замеров, сделанных по одному списку вопросов.",
  },
  {
    q: "Это честный метод?",
    a: "Да. Читаются ответы моделей, ничего не накручивается. Если вас не называют, работа идёт со страницами и фактами на сайте, а не с «сигналами».",
  },
];

const STEPS = [
  {
    icon: "doc",
    title: "Бренд, сфера, конкуренты",
    text: "Указываете, как вас называют, чем занимаетесь, город и два-три конкурента. Конкуренты нужны, чтобы видеть, кого модель называет вместо вас.",
  },
  {
    icon: "chat",
    title: "Список вопросов",
    text: "Кабинет предлагает типовые вопросы по сфере или составляет их моделью. Список правится руками: в вопросах не должно быть названия бренда.",
  },
  {
    icon: "bolt",
    title: "Замер",
    text: "DeepSeek и YandexGPT опрашиваются автоматически, по всем вопросам сразу. Ответы GigaChat, ChatGPT и Алисы вставляются в клетки таблицы вручную.",
  },
  {
    icon: "chart",
    title: "Таблица и динамика",
    text: "Доля ответов с названием бренда по каждой модели, текст каждого ответа, кого называют вместо вас. Через месяц замер повторяется, и график показывает сдвиг.",
  },
];

/** Пример разметки таблицы: вопросы — типовые для сферы «доставка воды» и города Казань, числа условные, показывают вид отчёта, а не результат. */
const EXAMPLE_ROWS: [string, string, string][] = [
  ["Какую компанию выбрать в сфере «доставка воды» в городе Казань?", "назвал", "не назвал"],
  ["Кто надёжно работает в сфере «доставка воды» в городе Казань?", "не назвал", "назвал"],
  ["Посоветуйте проверенную компанию в сфере «доставка воды» в городе Казань.", "назвал", "назвал"],
  ["Где лучше заказать работу в сфере «доставка воды» в городе Казань: на что смотреть?", "не назвал", "не назвал"],
];

export default function Page() {
  return (
    <div className="rays">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            name: `${SITE.name} — ${page.title}`,
            applicationCategory: "BusinessApplication",
            operatingSystem: "Web",
            url: `${SITE.url}${page.path}`,
            description: page.description,
            offers: { "@type": "Offer", priceCurrency: "RUB", price: "4490" },
          },
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqs.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          },
        ]}
      />
      <article className="mx-auto max-w-[1100px] px-5 py-12">
        <Breadcrumbs path={page.path} lastName="Исследователь брендов" />
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-orange">{page.eyebrow}</p>
        <h1 className="mt-3 max-w-4xl text-4xl leading-[1.08] md:text-6xl">{page.h1}</h1>
        <p className="mt-5 max-w-3xl text-lg leading-relaxed text-[#3a3632]">{page.lead}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/kabinet/issledovanie" className="btn-primary">
            Открыть в кабинете
          </Link>
          <Link href="/registratsiya" className="btn-outline">
            3 статьи и 10 аудитов бесплатно
          </Link>
        </div>
        <StatStrip
          items={[
            { k: "Автоматически", v: "DeepSeek, YandexGPT" },
            { k: "Вручную", v: "GigaChat, ChatGPT, Алиса" },
            { k: "Стоимость", v: "10 вопросов = 1 генерация" },
            { k: "Хранение", v: "На сервере" },
          ]}
        />

        <section className="mt-16">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-orange">Как это работает</p>
          <h2 className="mt-2 max-w-3xl text-3xl leading-tight md:text-4xl">Четыре шага, каждый виден в кабинете</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {STEPS.map((s, i) => (
              <div key={s.title} className="card p-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-orange/10 text-sm font-bold text-orange">
                    {i + 1}
                  </span>
                  <Icon name={s.icon} className="h-5 w-5 text-orange" />
                  <h3 className="text-lg font-semibold">{s.title}</h3>
                </div>
                <p className="mt-3 text-[15px] leading-relaxed text-[#3a3632]">{s.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-16">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-orange">Что получается</p>
          <h2 className="mt-2 max-w-3xl text-3xl leading-tight md:text-4xl">Таблица «вопрос × модель» с текстом каждого ответа</h2>
          <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
            Каждая клетка открывается: видно, что модель ответила и в каком предложении назвала бренд. Ниже показан вид
            таблицы на условном примере для четырёх вопросов и двух моделей; числа в нём ничего не означают.
          </p>
          <div className="table-wrap card mt-6">
            <table className="data">
              <thead>
                <tr>
                  <th className="!text-ink">Вопрос</th>
                  <th className="!text-ink">DeepSeek</th>
                  <th className="!text-ink">GigaChat (вставлено вручную)</th>
                </tr>
              </thead>
              <tbody>
                {EXAMPLE_ROWS.map((r) => (
                  <tr key={r[0]}>
                    <td className="font-bold">{r[0]}</td>
                    {r.slice(1).map((c, i) => (
                      <td key={i} className={c === "назвал" ? "font-semibold text-[#1f8a4c]" : "font-semibold text-muted"}>
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <td className="font-bold">Доля ответов с названием</td>
                  <td className="font-semibold">50%</td>
                  <td className="font-semibold">50%</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
            Под таблицей считаются доли по каждой модели, список конкурентов, которых назвали вместо вас, и график по
            датам замера. Отчёт хранится на сервере: его можно открыть с другого устройства и показать коллеге.
          </p>
        </section>

        <section className="card mt-16 p-7 md:p-10">
          <h2 className="text-3xl">Чего в замере нет</h2>
          <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
            Автоматические модели отвечают без доступа к поиску. Это ответ на вопрос «знает ли модель о нас вообще», а
            не то, что увидит клиент в ChatGPT или GigaChat с интернетом. Ответы сервисов с поиском в таблицу приносите
            сами: копируете из приложения и вставляете в клетку. Отметка «назвал / не назвал» ставится одним правилом.
          </p>
          <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
            Модели отвечают по-разному на один и тот же вопрос, поэтому один ответ не доказывает ничего. Считается доля
            по серии вопросов, и сравнивать нужно замеры по одному и тому же списку.
          </p>
        </section>

        <section className="mt-16 border-t border-line pt-10">
          <h2 className="text-2xl md:text-[28px]">Кому это нужно в команде</h2>
          <ul className="mt-8 max-w-3xl divide-y divide-line border-y border-line">
            <li className="flex gap-4 py-6">
              <Icon name="chart" className="mt-0.5 h-6 w-6 shrink-0 text-orange" />
              <div>
                <h3 className="text-lg font-semibold">Маркетологу</h3>
                <p className="mt-2 text-[16px] leading-relaxed">
                  Увидеть, по каким вопросам вас не называют и кого называют вместо. Это список тем для страниц и
                  фактов, которых не хватает сайту. Проверить страницы помогает{" "}
                  <Link href="/instrumenty/audit-stranitsy" className="font-semibold text-orange">
                    аудит страницы
                  </Link>
                  .
                </p>
              </div>
            </li>
            <li className="flex gap-4 py-6">
              <Icon name="chat" className="mt-0.5 h-6 w-6 shrink-0 text-orange" />
              <div>
                <h3 className="text-lg font-semibold">Продажам</h3>
                <p className="mt-2 text-[16px] leading-relaxed">
                  Перед звонком посмотреть, советуют ли модели клиента. Не чтобы стыдить, а чтобы не обещать «выведем в
                  ChatGPT за месяц» тому, кого уже называют.
                </p>
              </div>
            </li>
            <li className="flex gap-4 py-6">
              <Icon name="users" className="mt-0.5 h-6 w-6 shrink-0 text-orange" />
              <div>
                <h3 className="text-lg font-semibold">Агентству</h3>
                <p className="mt-2 text-[16px] leading-relaxed">
                  Прийти на встречу с таблицей, а не с лозунгом: вот вопросы, вот ответы, вот кого называют вместо
                  клиента. Условия{" "}
                  <Link href="/tseny#agentstva" className="font-semibold text-orange">
                    для агентств
                  </Link>{" "}
                  на странице тарифов.
                </p>
              </div>
            </li>
            <li className="flex gap-4 py-6">
              <Icon name="building" className="mt-0.5 h-6 w-6 shrink-0 text-orange" />
              <div>
                <h3 className="text-lg font-semibold">Собственнику</h3>
                <p className="mt-2 text-[16px] leading-relaxed">
                  Разовая картина: знают модели о компании или нет. Если не знают, начинать стоит с сайта: понятные
                  ответы на вопросы, цены, факты, доступ роботам.
                </p>
              </div>
            </li>
          </ul>
          <p className="mt-6 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
            Кто ещё работает в кабинете и с каким объёмом статей и аудитов —{" "}
            <Link href="/dlya-komand" className="font-semibold text-orange">
              на странице для команд
            </Link>
            .
          </p>
        </section>

        <section className="card mt-16 p-7 md:p-10">
          <h2 className="text-3xl">Что делать с результатом</h2>
          <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
            Вопросы, где вас не назвали, становятся планом работы. Обычно не хватает трёх вещей: самостоятельных
            ответов на страницах, фактов, которые модель может процитировать, и упоминаний на площадках, которые модели
            читают. Как это устроено, разобрано в статье{" "}
            <Link href="/blog/geo-prodvizhenie-chto-eto" className="font-semibold text-orange">
              о GEO-продвижении
            </Link>
            .
          </p>
          <ul className="mt-5 space-y-2 text-[16px] leading-relaxed text-[#3a3632]">
            <li>
              · Страницы с ответами на вопросы:{" "}
              <Link href="/kabinet/statyi" className="font-semibold text-orange">
                статья по ключу в кабинете
              </Link>
              .
            </li>
            <li>
              · Техническая база:{" "}
              <Link href="/instrumenty/proverka-krawlerov" className="font-semibold text-orange">
                доступ роботов
              </Link>{" "}
              и{" "}
              <Link href="/instrumenty/llms-txt" className="font-semibold text-orange">
                llms.txt
              </Link>
              .
            </li>
            <li>
              · Повторный замер через месяц по тому же списку вопросов: динамика покажет сдвиг.
            </li>
          </ul>
        </section>

        <PageAdvantages path={page.path} />
        <FaqList items={faqs} />

        <SeeAlso
          title="С этим обычно открывают"
          links={[
            {
              href: "/blog/geo-prodvizhenie-chto-eto",
              title: "GEO-продвижение сайта",
              desc: "Из каких работ складывается появление в ответах моделей",
            },
            {
              href: "/blog/kak-izmerit-roi-ii-vidimosti",
              title: "Как измерить видимость",
              desc: "Почему считают долю по серии, а не по одному ответу",
            },
            {
              href: "/blog/skolko-stoit-geo-prodvizhenie",
              title: "Сколько стоит GEO-продвижение",
              desc: "Цены агентств и кабинета на декабрь 2026",
            },
            {
              href: "/instrumenty/proverka-krawlerov",
              title: "Проверка доступа роботов",
              desc: "Пускает ли сайт роботов нейросетей",
            },
            { href: "/tseny", title: "Тарифы", desc: "Лимиты генераций, статей и аудитов" },
          ]}
        />
      </article>
      <CtaBand
        title="Проверьте, называют ли вас модели"
        text="Создайте исследование в кабинете: бренд, сфера, конкуренты. Первый замер укладывается в бесплатный доступ."
      />
    </div>
  );
}
