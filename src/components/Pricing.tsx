"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PLANS, SITE, formatRub } from "@/lib/site";
import { Icon } from "./Icons";
import { Ico } from "./kabinet/icons";

export function PricingCards({
  cta = "trial",
  card = false,
  ways = "картой",
}: {
  cta?: "trial" | "checkout";
  /** Подключена ли на сервере оплата картой: от этого зависит подпись кнопки и текст под карточками. */
  card?: boolean;
  ways?: string;
}) {
  const [annual, setAnnual] = useState(true);
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div>
      <div className="ws-plan-period">
        <button type="button" className={!annual ? "is-on" : ""} onClick={() => setAnnual(false)}>
          Ежемесячно
        </button>
        <button type="button" className={annual ? "is-on" : ""} onClick={() => setAnnual(true)}>
          Год <span className="ws-plan-off">−10%</span>
        </button>
      </div>

      <div className="mx-auto mt-8 grid max-w-5xl gap-4 lg:grid-cols-3">
        {PLANS.map((p) => {
          const price = annual ? p.priceAnnual : p.priceMonthly;
          const href =
            cta === "checkout"
              ? `/oplata?plan=${p.id}&period=${annual ? "annual" : "monthly"}`
              : `/registratsiya?plan=${p.id}&period=${annual ? "annual" : "monthly"}`;
          return (
            <article key={p.id} className={`ws-plan ${p.popular ? "is-popular" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <span className="ws-plan-name">{p.name}</span>
                {p.popular && (
                  <span className="ws-plan-popular">
                    <Ico name="spark" className="h-3.5 w-3.5" /> Популярный
                  </span>
                )}
              </div>
              <div className="ws-plan-price">
                <b>{formatRub(price)}</b>
                <span>/мес</span>
              </div>
              <Link href={href} className="ws-plan-btn">
                {cta === "checkout" ? (card ? "Оплатить" : "Запросить счёт") : "Выбрать"}
              </Link>
              <div className="ws-plan-rows">
                <div className="ws-plan-row">
                  <span>
                    <Ico name="chat" className="h-4 w-4" /> Генерации текста
                  </span>
                  <b>{p.limits.prompts}</b>
                </div>
                <div className="ws-plan-row">
                  <span>
                    <Ico name="folder" className="h-4 w-4" /> Статьи в месяц
                  </span>
                  <b>{p.limits.articles}</b>
                </div>
                <div className="ws-plan-row">
                  <span>
                    <Ico name="zap" className="h-4 w-4" /> Аудиты сайта
                  </span>
                  <b>{p.limits.audits}</b>
                </div>
                <div className="ws-plan-row">
                  <span>
                    <Ico name="zap" className="h-4 w-4" /> API
                  </span>
                  <b>{p.limits.apiCalls ? `${p.limits.apiCalls.toLocaleString("ru-RU")} вызовов` : "—"}</b>
                </div>
                <button
                  type="button"
                  className="ws-plan-more"
                  onClick={() => setOpen(open === p.id ? null : p.id)}
                >
                  Все возможности <Ico name="chev" className="h-4 w-4" />
                </button>
                {open === p.id && (
                  <ul className="mt-2 space-y-1 text-[13px] text-[#4b5563]">
                    {[...p.visibility, ...p.content, ...p.agents, ...p.team, ...p.notIncluded.map((x) => `${x}`)].map((x) => (
                      <li key={x}>· {x}</li>
                    ))}
                  </ul>
                )}
              </div>
            </article>
          );
        })}
      </div>
      <p className="mt-6 text-center text-sm text-muted">
        {card ? `Оплата ${ways} онлайн или по счёту для юрлиц и ИП.` : "Оплата по счёту для юрлиц и ИП."} Без карты
        доступны 3 статьи, 10 аудитов и 20 генераций текста в месяц.
      </p>
      <p className="mt-4 text-center text-sm text-orange">
        Нужно больше?{" "}
        <Link href="/demo" className="font-medium underline-offset-2 hover:underline">
          Написать в продажи
        </Link>{" "}
        или письмом на{" "}
        <a href={`mailto:${SITE.salesEmail}`} className="font-medium underline-offset-2 hover:underline">
          {SITE.salesEmail}
        </a>
      </p>
    </div>
  );
}

export function AgencyPlans() {
  return (
    <div id="agentstva" className="scroll-mt-24">
      <h2 className="text-2xl md:text-[28px]">Для агентств</h2>
      <p className="mt-3 max-w-2xl text-[16px] leading-relaxed">
        Замер по бренду потенциального клиента за одну встречу: вопросы по нише, ответы моделей, таблица
        «назвал / не назвал». Дальше клиент переводится на обычный тариф.
      </p>
      <div className="mt-8 grid overflow-hidden border border-line lg:grid-cols-2">
        <article className="bg-paper p-7 md:p-10">
          <p className="text-sm text-muted">Агентство · питч</p>
          <p className="mt-1 text-sm font-semibold text-orange">Замеры по потенциальным клиентам</p>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <span className="text-5xl font-bold tracking-tight">{formatRub(8910)}</span>
            <span className="mb-1 rounded-full border border-orange/40 px-2 py-0.5 text-[12px] font-semibold text-orange">
              −{formatRub(11880)} за год
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">в месяц при оплате года · иначе 9 900 ₽</p>
          <p className="mt-4 text-[15px] leading-relaxed">
            До 20 исследований в аккаунте. На встречу приходите с таблицей: кого модели называют, а кого нет.
          </p>
          <Link href="/demo" className="btn-primary mt-6 inline-flex w-full">
            Заказать демо
          </Link>
          <Block
            title="Что входит"
            items={[
              "До 20 исследований по брендам",
              "Автоматический замер: DeepSeek и YandexGPT",
              "GigaChat, ChatGPT и Алиса: ответы вставляются вручную",
            ]}
          />
          <Block
            title="Как это выглядит для клиента"
            items={[
              "Таблица «вопрос × модель» с текстом каждого ответа",
              "Доля ответов с названием бренда и динамика по датам",
              "Кого называют вместо клиента",
            ]}
          />
          <Block
            title="Дальше"
            items={[
              "Клиент переходит на обычный тариф, от 4 490 ₽ в месяц",
              "Условия для агентств — по письму на sales@insont.ru",
            ]}
          />
        </article>
        <article className="agency-dark p-7 md:p-10">
          <p className="text-sm text-white/55">Корпоративный</p>
          <p className="mt-1 text-sm font-semibold text-orange">Несколько сайтов и команда · по счёту</p>
          <div className="mt-4">
            <span className="text-5xl font-bold tracking-tight">от {formatRub(59900)}</span>
          </div>
          <p className="mt-1 text-sm text-white/55">в месяц · договор, счёт для юрлиц</p>
          <p className="mt-4 text-[15px] leading-relaxed text-white/85">
            Для холдинга или агентской сети. Условия под задачу фиксируем после демо: объём статей и аудитов, число
            проектов, доступ к API.
          </p>
          <Link href="/demo" className="btn-primary mt-6 inline-flex w-full">
            Обсудить условия
          </Link>
          <div className="agency-dark-list">
            <Block
              title="Работает сегодня"
              items={[
                "Статьи, аудит сайта, замеры брендов",
                "Ключи API и выгрузки",
                "Счёт для юрлиц, оплата по безналу",
              ]}
            />
            <Block
              title="Готовится"
              items={[
                "Кабинеты клиентов под брендом агентства",
                "Общие команды, роли и доступы",
                "Один счёт на несколько проектов",
              ]}
            />
            <Block
              title="Сопровождение"
              items={["Письмо на sales@insont.ru: соберём условия под задачу"]}
            />
          </div>
        </article>
      </div>
    </div>
  );
}

function Block({
  title,
  items,
  muted,
}: {
  title: string;
  items: readonly string[];
  muted?: boolean;
}) {
  return (
    <div className="mt-6">
      <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink">
        {title}
      </div>
      <ul className="mt-2 space-y-2">
        {items.map((it) => (
          <li
            key={it}
            className={`flex gap-2 text-[13.5px] font-semibold leading-snug ${muted ? "text-muted" : "text-ink"}`}
          >
            <span className={`mt-0.5 ${muted ? "text-muted" : "text-orange"}`}>
              <Icon name={muted ? "x" : "check"} className="h-4 w-4" />
            </span>
            {it}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CompareTable({ card = false }: { card?: boolean }) {
  const rows = useMemo(
    () => [
      ["Для кого", "Один специалист: первый замер и первые статьи", "Штатный SEO и контент-команда", "Два проекта и доступ к API"],
      ["Главная задача", "Узнать, называют ли вас нейросети", "Регулярно писать и проверять страницы", "Вести несколько сайтов и работать через API"],
      ["Исследователь брендов", "Да", "Да", "Да"],
      ["Автоматический замер", "DeepSeek, YandexGPT", "DeepSeek, YandexGPT", "DeepSeek, YandexGPT"],
      ["Ответы GigaChat, ChatGPT, Алисы", "Вставка вручную", "Вставка вручную", "Вставка вручную"],
      ["Генерации текста в месяц", "50", "100", "200"],
      ["Статьи в месяц", "5", "20", "40"],
      ["Аудиты сайта в месяц", "10", "25", "50"],
      ["Проекты", "1", "1", "2"],
      ["Аудит страницы, ключи, каннибализация, перелинковка", "Да", "Да", "Да"],
      ["Очеловечиватель текста", "Да", "Да", "Да"],
      ["Метрика и Вебмастер: визиты и индексация", "Да", "Да", "Да"],
      ["Недельный отчёт по проекту", "Да", "Да", "Да"],
      ["Центр действий: очередь задач из аудита, ссылок и замера", "Да", "Да", "Да"],
      ["Публикация в WordPress, экспорт", "Да", "Да", "Да"],
      ["API", "—", "—", "2 000 вызовов в месяц"],
      ["Тональность упоминаний, команда", "готовятся", "готовятся", "готовятся"],
      ["Оплата", card ? "Карта онлайн или счёт" : "Счёт для юрлиц и ИП", card ? "Карта онлайн или счёт" : "Счёт для юрлиц и ИП", card ? "Карта онлайн или счёт" : "Счёт для юрлиц и ИП"],
    ],
    [card]
  );
  return (
    <div className="table-wrap card mt-16">
      <table className="data">
        <thead>
          <tr>
            <th className="!text-ink">Что входит</th>
            <th className="!text-ink">Старт · 4 490 ₽</th>
            <th className="!text-ink">Базовый · 10 790 ₽</th>
            <th className="!text-ink">Рост · 22 490 ₽</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]}>
              {r.map((c, i) => (
                <td key={i} className={i === 0 ? "font-bold" : "font-semibold"}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
