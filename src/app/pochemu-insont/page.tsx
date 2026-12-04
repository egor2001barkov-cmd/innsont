import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/SiteChrome";
import { SeeAlso } from "@/components/SeeAlso";

export const metadata: Metadata = {
  title: "Зачем INSONT, если уже есть SEO-сервис",
  description:
    "Обычный SEO-сервис не видит GigaChat. Трекер нейросетей не поднимает сайт в Яндексе и Google. INSONT делает и поиск, и ответы моделей в одном кабинете.",
  alternates: { canonical: "/pochemu-insont" },
};

const QUESTIONS = [
  [
    "Знают ли о нас нейросети?",
    "Исследователь брендов",
    "Доля ответов с названием бренда по DeepSeek и YandexGPT, текст каждого ответа и кого модель назвала вместо вас.",
  ],
  [
    "Что мешает сайту?",
    "Аудит сайта",
    "Технические ошибки, тонкие страницы, повторяющиеся абзацы, доступ роботам нейросетей — с адресом страницы.",
  ],
  [
    "О чём писать?",
    "Ключи и статьи",
    "Подсказки и частотность Вордстата, план статьи, черновик и правка в редакторе.",
  ],
  [
    "Куда поставить ссылки?",
    "Перелинковка",
    "Страницы без входящих ссылок и страницы той же темы, с которых на них стоит сослаться.",
  ],
] as const;

const NOT = [
  [
    "Не покупает ссылки и не накручивает поведение",
    "За покупные ссылки и накрутку поисковики понижают сайты или исключают их из выдачи. В кабинете только работы на самом сайте.",
  ],
  [
    "Не обещает позицию",
    "Результат поисковиков и моделей по договору не заказывают. Кабинет показывает, что происходит сейчас, и очередь работ на неделю.",
  ],
  [
    "Не публикует без согласия",
    "Статьи уходят на сайт черновиком. Выпускает их человек — в админке своего сайта.",
  ],
  [
    "Не выдумывает цифры",
    "Без токена Вордстата показываются подсказки без частотности. Ответы моделей, вставленные вручную, так и подписаны.",
  ],
] as const;

export default function Page() {
  return (
    <div className="mx-auto max-w-[1000px] px-5 py-16">
      <Breadcrumbs path="/pochemu-insont" lastName="Почему INSONT" />
      <div className="text-center">
        <p className="mx-auto inline-block rounded-full border border-orange/40 px-4 py-1 text-xs font-bold uppercase tracking-[0.16em] text-orange">
          Зачем один кабинет
        </p>
        <h1 className="mt-6 text-4xl leading-tight md:text-6xl">
          Поиск и ответы нейросетей{" "}
          <span className="text-orange">в одном кабинете.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-muted">
          SEO-платформа следит за позициями, но не знает, что ассистент ответил
          клиенту. Сервис учёта упоминаний видит ответы моделей, но ничего не
          скажет про сайт. Ни тот ни другой не выдают список работ на неделю.
          INSONT выдаёт: смотрите, что мешает, и делайте.
        </p>
      </div>

      <section className="mt-14">
        <h2 className="text-2xl md:text-[28px]">Четыре вопроса, на которые кабинет отвечает данными</h2>
        <p className="mt-3 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
          Каждый раздел отвечает на один вопрос и показывает, откуда взялась цифра: адрес страницы, текст ответа
          модели, запрос из Вордстата.
        </p>
        <div className="table-wrap card mt-6">
          <table className="data">
            <thead>
              <tr>
                <th className="!text-ink">Вопрос</th>
                <th className="!text-ink">Раздел</th>
                <th className="!text-ink">Что видно</th>
              </tr>
            </thead>
            <tbody>
              {QUESTIONS.map(([q, where, what]) => (
                <tr key={q}>
                  <td className="font-bold">{q}</td>
                  <td className="font-semibold">{where}</td>
                  <td>{what}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl md:text-[28px]">Почему не хватает одного отчёта</h2>
        <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
          Трекер нейросетей отвечает на вопрос «упоминают ли нас», но не подсказывает, что делать дальше. Если
          модели вас не называют, начинать стоит с сайта: есть ли на страницах ответы на вопросы клиентов, факты,
          которые можно процитировать, пускают ли сайт роботы. Поэтому в кабинете за замером идёт аудит, а за
          аудитом — статья или техническая правка. Как считается доля ответов с названием бренда, разобрано на
          странице{" "}
          <Link href="/platforma/issledovatel-brendov" className="font-semibold text-orange">
            «Исследователя брендов»
          </Link>
          .
        </p>
        <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
          SEO-сервис следит за позициями и не заглядывает в ответы ассистентов. При этом вопросы «кого выбрать» и
          «где заказать» задают не только в строке поиска, но и в чате. Ассистент отвечает по тому, что прочитал:
          чтобы он назвал вашу компанию, о ней должно быть написано понятно и с фактами. Такие страницы и
          предлагает очередь работ.
        </p>
        <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
          Иначе команда чинит то, что видно в одном отчёте, и пропускает второе место, откуда уже приходят заявки.
          Один кабинет убирает этот разрыв: в понедельник утром открывается один список работ, а не четыре отчёта.
        </p>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl md:text-[28px]">Чего INSONT не делает</h2>
        <ul className="mt-6 max-w-3xl divide-y divide-line border-y border-line">
          {NOT.map(([title, text]) => (
            <li key={title} className="py-5">
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="mt-1 text-[16px] leading-relaxed text-[#3a3632]">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl md:text-[28px]">Кому это не подходит</h2>
        <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
          INSONT — инструмент, а не подрядчик «под ключ». Работы выполняет ваша команда или агентство: кабинет
          подсказывает, что и в каком порядке делать, но статью за вас не выпустит и сайт не поправит. Если нужен
          исполнитель, который всё возьмёт на себя, кабинет его не заменит — это другая услуга.
        </p>
        <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
          Подход можно проверить на своём сайте бесплатно: после регистрации кабинет открывается с бесплатными
          лимитами, их хватает на первый аудит и на один замер в «Исследователе брендов». Если объёма станет мало —{" "}
          <Link href="/tseny" className="font-semibold text-orange">
            тариф
          </Link>
          .
        </p>
      </section>

      <SeeAlso
        links={[
          { href: "/seo", title: "Как устроено белое SEO" },
          { href: "/platforma/monitoring-vidimosti", title: "Мониторинг видимости" },
          { href: "/dlya-komand", title: "Для кого это" },
          { href: "/tseny", title: "Тарифы" },
        ]}
      />
    </div>
  );
}
