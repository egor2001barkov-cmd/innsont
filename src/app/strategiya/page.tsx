import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, CtaBand } from "@/components/SiteChrome";
import { SeeAlso } from "@/components/SeeAlso";

export const metadata: Metadata = {
  title: "Стратегия роста сайта: SEO и контент",
  description:
    "Две стратегии в одном кабинете: как расти в Яндексе и Google и какие тексты писать. Без покупки ссылок и без календаря «статей ради статей».",
  alternates: { canonical: "/strategiya" },
};

const WEEK = [
  [
    "Спрос",
    "Сначала видно, что ищут: подсказки Яндекса, а при подключённом токене — частотность и регионы Вордстата. Список ключей лежит в основе: статьи пишутся под запросы, которые реально задают, а не под то, что хочется написать.",
  ],
  [
    "Сайт",
    "Аудит перечисляет, что мешает: страницы, закрытые от роботов, короткие и повторяющиеся тексты, ошибки в технической части. Сначала чинится то, что обесценит новые тексты: страницу, которую робот не может прочитать, не прочитает и модель.",
  ],
  [
    "Модели",
    "Замер в «Исследователе брендов» показывает, на каких вопросах вас не называют. Каждый такой вопрос — готовая тема: на него нужна страница с прямым ответом и фактами.",
  ],
  [
    "Тексты",
    "Тема превращается в статью: план, черновик, правка в редакторе. Очеловечиватель убирает обороты, по которым текст читается как машинный. Готовая статья уходит в WordPress черновиком и выпускается после вычитки.",
  ],
  [
    "Повтор замера",
    "Через месяц вопросы задаются моделям снова, по тому же списку. Один ответ ничего не доказывает: сравнивать можно только ряды замеров, сделанных одинаково.",
  ],
] as const;

export default function Page() {
  return (
    <div className="rays">
      <article className="mx-auto max-w-[1000px] px-5 py-14">
        <Breadcrumbs path="/strategiya" lastName="Стратегии" />
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-orange">
          Рост сайта
        </p>
        <h1 className="mt-3 text-4xl leading-tight md:text-5xl">
          Стратегия поиска и стратегия текстов. Одна очередь на неделю.
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[#3a3632]">
          Поиск без витрины не кормит. Тексты без спроса не читают. Мы не
          держим два отдела, которые спорят. Есть два плана и общий список
          работ.
        </p>
        <ul className="mt-10 max-w-[720px] border-t border-line">
          <li className="border-b border-line py-6">
            <Link href="/strategiya/seo" className="group block">
              <div className="text-sm text-muted">Поиск</div>
              <h2 className="mt-1 text-xl group-hover:underline">SEO-стратегия</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">
                Wordstat, витрина, регион, Яндекс и Google, техника, замер на 14
                и 28 день.
              </p>
            </Link>
          </li>
          <li className="border-b border-line py-6">
            <Link href="/strategiya/kontent" className="group block">
              <div className="text-sm text-muted">Тексты</div>
              <h2 className="mt-1 text-xl group-hover:underline">Контент-стратегия</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">
                Что писать, что снять, каким голосом. Чтобы человек записался, а
                модель могла взять абзац.
              </p>
            </Link>
          </li>
        </ul>

        <section className="mt-14">
          <h2 className="text-2xl md:text-[28px]">Из чего складывается план на неделю</h2>
          <p className="mt-3 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
            Оба плана опираются на одни и те же данные кабинета. Очередь работ собирается в пять шагов, каждый
            виден в своём разделе.
          </p>
          <ol className="mt-6 max-w-3xl divide-y divide-line border-y border-line">
            {WEEK.map(([title, text], i) => (
              <li key={title} className="flex gap-5 py-5">
                <span className="mt-0.5 text-sm font-bold text-orange">{i + 1}</span>
                <div>
                  <h3 className="text-lg font-semibold">{title}</h3>
                  <p className="mt-1 text-[16px] leading-relaxed text-[#3a3632]">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-14">
          <h2 className="text-2xl md:text-[28px]">Что считается результатом</h2>
          <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
            Не «первая строка за месяц», а измеримые сдвиги: страниц в поиске стало больше; статьи отвечают на
            запросы из списка; доля ответов с названием бренда выросла по конкретным вопросам; визиты из поиска
            растут от месяца к месяцу. Первое проверяется индексацией, второе остаётся на совести редактора,
            третье считает{" "}
            <Link href="/platforma/issledovatel-brendov" className="font-semibold text-orange">
              исследователь
            </Link>
            , четвёртое показывает{" "}
            <Link href="/resursy/integratsii" className="font-semibold text-orange">
              подключённая Метрика
            </Link>
            .
          </p>
        </section>

        <section className="mt-14">
          <h2 className="text-2xl md:text-[28px]">Чего в стратегии нет</h2>
          <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
            Купленных ссылок и накрутки — за них поисковики понижают сайты. Календаря «статья ради статьи»: тема
            берётся из ключей и из вопросов, на которых модели вас не называют. Обещаний по позициям: выдачу не
            заказывают по договору. И самостоятельных публикаций:{" "}
            <Link href="/platforma/avtor-statey" className="font-semibold text-orange">
              статьи
            </Link>{" "}
            уходят на сайт черновиком, выпускать их — за человеком.
          </p>
        </section>

        <section className="mt-14">
          <h2 className="text-2xl md:text-[28px]">Кто выполняет план</h2>
        <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
          Штатный специалист или агентство: кабинет показывает порядок и даёт инструменты, но не заменяет
          исполнителя. Первую неделю план собирается на бесплатных лимитах кабинета: их хватает на аудит, список
          ключей и один замер в нейросетях. Когда объёма станет мало, размеры тарифов есть на странице тарифов.
        </p>
        </section>

        <SeeAlso
          links={[
            { href: "/seo", title: "Продвижение в поиске", desc: "Яндекс, Google, Вебмастер" },
            { href: "/platforma/avtor-statey", title: "Автор статей", desc: "Кто пишет длинные страницы" },
            { href: "/keysy", title: "Кейсы", desc: "Как это выглядело на живых сайтах" },
            { href: "/tseny", title: "Тарифы" },
          ]}
        />
      </article>
      <CtaBand
        title="Сначала план, потом статьи."
        text="Разберём ваш сайт: что чинить в поиске и какие тексты вообще нужны."
      />
    </div>
  );
}
