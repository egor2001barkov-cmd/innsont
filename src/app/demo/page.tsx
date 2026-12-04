import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { DemoForm } from "@/components/DemoForm";
import { Icon } from "@/components/Icons";
import { JsonLd } from "@/components/SiteChrome";
import { FaqList } from "@/components/FaqList";
import { cardPaymentsEnabled } from "@/lib/payments/tochka";
import { mailConfigured } from "@/lib/mail";
import { resourceMeta } from "@/lib/resources";
import { SITE } from "@/lib/site";

export const metadata = resourceMeta(
  "Демо INSONT: кого советуют нейросети вместо вас",
  "Демонстрация кабинета INSONT на вашем сайте: замер в «Исследователе брендов», аудит, статья по ключу, перелинковка. 30 минут, без доступа к сайту.",
  "/demo"
);

// Способы оплаты и то, уходит ли заявка письмом, зависят от настроек сервера: страница рендерится на запрос
export const dynamic = "force-dynamic";

const SHOW = [
  {
    title: "Замер в «Исследователе брендов»",
    text: "Вопросы по вашей сфере: кого модели советуют клиентам. DeepSeek и YandexGPT отвечают автоматически, по каждой модели считается доля ответов с названием бренда. По GigaChat, ChatGPT и Алисе ответы в таблицу вносит человек: автоматического опроса этих моделей в кабинете нет.",
  },
  {
    title: "Аудит сайта",
    text: "Закрытый для роботов доступ, ошибки в заголовках и разметке, тонкие и повторяющиеся тексты. Каждая находка — с пояснением, как чинить.",
  },
  {
    title: "Статья по ключу",
    text: "От плана и черновика до правки в редакторе. Показываем публикацию в WordPress черновиком: опубликовать статью на сайте можете только вы.",
  },
  {
    title: "Перелинковка",
    text: "Какие страницы остались без входящих ссылок и с каких страниц на них сослаться. На вашем сайте, если он открыт для обхода.",
  },
];

const NOT = [
  ["Обещаний позиций", "Работу поисковиков и моделей нельзя заказать. Сервис показывает текущую картину и подсказывает, какие шаги её меняют."],
  ["Модулей, которых ещё нет", "Тональность упоминаний, Центр действий и общие команды готовятся и в тарифы не входят."],
  ["Доступа к сайту", "Для демонстрации не нужны пароли и права администратора: читаются открытые страницы."],
] as const;

const PREPARE = [
  ["Адрес сайта и два-три конкурента", "Так замер и сравнение пойдут по вашему рынку, а не по условному примеру."],
  ["Три-пять вопросов, с которыми к вам приходят клиенты", "По ним видно, что отвечает модель и называет ли она вашу компанию."],
  ["Коллег, если решение принимаете вместе", "Ссылку на встречу можно переслать."],
] as const;

const FAQ = [
  {
    q: "Сколько длится демонстрация?",
    a: "30 минут. Основное время — кабинет на вашем примере, вопросы можно задавать по ходу.",
  },
  {
    q: "Нужен ли доступ к сайту?",
    a: "Нет. Читаются открытые страницы, пароли и права администратора не нужны.",
  },
  {
    q: "Что будет, если кабинет не подойдёт?",
    a: "Ничего не подключается и не списывается. Тариф оплачивают отдельно, когда решите, что бесплатных лимитов мало.",
  },
  {
    q: "Можно ли прийти командой?",
    a: "Да, пришлите ссылку на встречу коллегам.",
  },
];

export default function DemoPage() {
  const card = cardPaymentsEnabled();
  const mail = mailConfigured();
  return (
    <div className="rays mx-auto max-w-[1100px] px-5 py-14">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQ.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }}
      />
      <Breadcrumbs path="/demo" />
      <div className="grid gap-10 md:grid-cols-2">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-orange">Демо</p>
          <h1 className="mt-3 text-4xl md:text-5xl">Увидите, в каких ответах ИИ рекомендует конкурентов. Не вас.</h1>
          <p className="mt-5 text-lg leading-relaxed text-[#3a3632]">
            Встреча на 30 минут: показываем кабинет INSONT на вашем сайте и ваших конкурентах, без слайдов. Вопросы
            задавайте по ходу. В конце решаете, нужен ли кабинет, — давления нет.
          </p>
          <ul className="mt-8 space-y-4">
            {[
              "Замер по вашим вопросам: кого советуют нейросети и называют ли они вашу компанию.",
              "Аудит сайта: что мешает роботам и какие страницы слишком тонкие.",
              "Статья по ключу — от плана до черновика в WordPress.",
            ].map((t) => (
              <li key={t} className="flex gap-3">
                <span className="text-orange" aria-hidden="true">
                  <Icon name="check" />
                </span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>
        <DemoForm />
      </div>

      <section className="mt-16">
        <h2 className="text-2xl md:text-[28px]">Что показываем на встрече</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {SHOW.map((s, i) => (
            <div key={s.title} className="card p-6">
              <span className="text-sm font-bold text-orange">{i + 1}</span>
              <h3 className="mt-1 text-lg font-semibold">{s.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[#3a3632]">{s.text}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
          Откуда берётся цифра доли и почему единичный ответ ничего не доказывает — на странице{" "}
          <Link href="/platforma/issledovatel-brendov" className="font-semibold text-orange">
            «Исследователя брендов»
          </Link>
          . Что попадает в отчёт по одной странице — в{" "}
          <Link href="/instrumenty/audit-stranitsy" className="font-semibold text-orange">
            аудите страницы
          </Link>
          .
        </p>
      </section>

      <section className="mt-16">
        <h2 className="text-2xl md:text-[28px]">Чего на демонстрации не будет</h2>
        <ul className="mt-6 max-w-3xl divide-y divide-line border-y border-line">
          {NOT.map(([title, text]) => (
            <li key={title} className="py-5">
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="mt-1 text-[16px] leading-relaxed text-[#3a3632]">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-16">
        <h2 className="text-2xl md:text-[28px]">Что подготовить</h2>
        <ul className="mt-6 grid max-w-3xl gap-4 md:grid-cols-3">
          {PREPARE.map(([title, text]) => (
            <li key={title} className="card p-5">
              <h3 className="text-[16px] font-semibold">{title}</h3>
              <p className="mt-1 text-[14px] leading-relaxed text-[#3a3632]">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-16">
        <h2 className="text-2xl md:text-[28px]">Что происходит после заявки</h2>
        <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
          {mail
            ? "Заявка приходит нам на почту, мы отвечаем и договариваемся о времени."
            : "Заявка сохраняется, её разбирает менеджер. Если за рабочий день ответа нет, напишите в Telegram @" +
              SITE.telegramHandle +
              "."}{" "}
          После демонстрации кабинет остаётся у вас с бесплатными лимитами.{" "}
          {card
            ? "Дальше тариф оплачивается картой онлайн или по счёту — как удобнее."
            : "Дальше тариф оплачивается по счёту."}{" "}
          Лимиты бесплатного доступа и каждого тарифа — на странице{" "}
          <Link href="/tseny" className="font-semibold text-orange">
            цен
          </Link>
          .
        </p>
      </section>

      <section className="mt-16">
        <FaqList items={FAQ} />
      </section>
    </div>
  );
}
