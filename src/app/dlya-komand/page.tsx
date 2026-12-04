import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { SeeAlso } from "@/components/SeeAlso";

export const metadata: Metadata = {
  title: "INSONT для команд: холдинг, агентство, магазин",
  description:
    "Кому подходит кабинет INSONT: штатному специалисту, контент-команде, агентству и разработчику. Что работает в каждом случае и чего пока нет.",
  alternates: { canonical: "/dlya-komand" },
};

const WHO = [
  [
    "Штатный специалист",
    "Один сайт, ограниченное время. Аудит показывает, что чинить, статьи пишутся по ключам, замер в нейросетях — раз в месяц. Старт: 5 статей, 10 аудитов и 50 генераций текста в месяц.",
  ],
  [
    "Контент-команда",
    "Нужно писать постоянно. Генерация пакетом из списка ключей, шаблоны, очеловечиватель и публикация в WordPress черновиком. Базовый: 20 статей, 25 аудитов и 100 генераций в месяц.",
  ],
  [
    "Агентство",
    "На встречу с клиентом можно прийти с готовым замером: какие компании из его ниши называют модели, а какие пропускают. Питч-тариф рассчитан на двадцать таких замеров по брендам, после чего клиент оплачивает обычный тариф.",
  ],
  [
    "Два проекта и разработчик",
    "Второй сайт и ключи API: те же проверки из своих скриптов и CRM, 2 000 вызовов в месяц. Рост: 40 статей, 50 аудитов и 200 генераций в месяц.",
  ],
] as const;

const NOT = [
  ["Общих кабинетов и ролей", "Кабинет рассчитан на один аккаунт. Доступ для команды и роли готовятся."],
  ["Кабинета под брендом агентства", "Клиент видит INSONT, а не личный кабинет агентства. Такая схема готовится."],
  ["Центра действий", "Очередь работ собирается руками: по аудиту, ключам и замеру. Отдельный модуль готовится."],
] as const;

export default function Page() {
  return (
    <div className="mx-auto max-w-[1160px] px-5 py-14">
      <Breadcrumbs path="/dlya-komand" lastName="Для команд" />
      <h1 className="text-center text-4xl md:text-6xl">
        Одна система.
        <br />
        Разный масштаб.
      </h1>
      <p className="mx-auto mt-6 max-w-2xl text-center text-lg leading-relaxed text-muted">
        Кабинет один и тот же, объём работ разный: одному специалисту хватает Старта, команде писателей нужен
        Базовый, агентству — замеры по чужим брендам. Ниже — что именно работает в каждом случае.
      </p>

      <div className="mt-12 grid gap-4 md:grid-cols-2">
        {WHO.map(([title, text]) => (
          <article key={title} className="card p-6">
            <h2 className="text-xl font-semibold text-orange">{title}</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-[#3a3632]">{text}</p>
          </article>
        ))}
      </div>

      <section className="mt-16">
        <h2 className="text-2xl md:text-[28px]">Как один кабинет заменяет несколько сервисов</h2>
        <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
          В типичном стеке позиции и ключи лежат в одном сервисе, тексты — во втором, упоминания в нейросетях — в
          третьем. Данные не связаны: статья пишется без оглядки на замер, а замер делается по вопросам, которых нет
          в контент-плане. В INSONT ключи, аудит, замер и статьи лежат рядом, поэтому тема статьи берётся и из
          запросов Вордстата, и из ответов моделей, где вашей компании не оказалось.
        </p>
        <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
          <Link href="/pochemu-insont" className="font-semibold text-orange">
            Зачем сводить их в один кабинет
          </Link>{" "}
          — отдельный разбор.
        </p>
        <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
          Что при этом остаётся за пределами кабинета: покупка ссылок, реклама, дизайн сайта и выпуск статей.
          INSONT готовит текст и публикует его черновиком в WordPress, а вычитка и публикация — за человеком.
        </p>
      </section>

      <section className="mt-16">
        <h2 className="text-2xl md:text-[28px]">Что получает каждый участник</h2>
        <ul className="mt-6 max-w-3xl divide-y divide-line border-y border-line">
          <li className="py-5">
            <h3 className="text-lg font-semibold">Руководителю</h3>
            <p className="mt-1 text-[16px] leading-relaxed text-[#3a3632]">
              Недельный отчёт по проекту: визиты за 28 дней, источники, топ страниц и замечания — например, что
              за месяц не вышло ни одной статьи или что аудит давно не запускался.
            </p>
          </li>
          <li className="py-5">
            <h3 className="text-lg font-semibold">Специалисту</h3>
            <p className="mt-1 text-[16px] leading-relaxed text-[#3a3632]">
              Список работ на неделю вместо пяти отчётов: аудит с адресами страниц, страницы без входящих ссылок,
              темы статей.{" "}
              <Link href="/instrumenty/perelinkovka" className="font-semibold text-orange">
                Перелинковка
              </Link>{" "}
              показывает, откуда ссылаться, — доноры подбираются по теме.
            </p>
          </li>
          <li className="py-5">
            <h3 className="text-lg font-semibold">Писателю</h3>
            <p className="mt-1 text-[16px] leading-relaxed text-[#3a3632]">
              План и черновик по ключу, правка в редакторе, очеловечиватель против шаблонных оборотов. Всё в одном
              месте, не нужно переносить текст между вкладками.
            </p>
          </li>
        </ul>
      </section>

      <section className="mt-16">
        <h2 className="text-2xl md:text-[28px]">Чего для команд пока нет</h2>
        <p className="mt-3 text-[16px] leading-relaxed text-[#3a3632]">Пока они в разработке и в стоимость тарифов не входят.</p>
        <ul className="mt-4 max-w-3xl divide-y divide-line border-y border-line">
          {NOT.map(([title, text]) => (
            <li key={title} className="py-5">
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="mt-1 text-[16px] leading-relaxed text-[#3a3632]">{text}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
          Пока эти модули не готовы, работа строится просто: один аккаунт на команду, пароль третьим лицам не
          передаётся — этого требует{" "}
          <Link href="/oferta" className="font-semibold text-orange">
            оферта
          </Link>
          .
        </p>
      </section>

      <section className="mt-16">
        <h2 className="text-2xl md:text-[28px]">Сколько это стоит</h2>
        <p className="mt-4 max-w-3xl text-[16px] leading-relaxed text-[#3a3632]">
          Бесплатный объём у команды такой же, как у одиночного специалиста: его хватает, чтобы проверить кабинет на
          одном проекте, карта для этого не нужна. Тарифы — от 4 490 ₽ в месяц при оплате года, автопродления нет.
          Таблица сравнения и условия для агентств — на странице{" "}
          <Link href="/tseny" className="font-semibold text-orange">
            тарифов
          </Link>
          .
        </p>
      </section>

      <SeeAlso
        links={[
          { href: "/pochemu-insont", title: "Зачем один кабинет" },
          { href: "/resursy/integratsii", title: "Интеграции", desc: "Метрика, Вебмастер, WordPress" },
          { href: "/demo", title: "Демо", desc: "Покажем кабинет на вашем сайте" },
          { href: "/registratsiya", title: "Регистрация кабинета" },
        ]}
      />
    </div>
  );
}
