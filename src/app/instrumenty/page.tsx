import Link from "next/link";
import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/SiteChrome";
import { FaqList } from "@/components/FaqList";
import { PageAdvantages } from "@/components/Advantages";
import { SITE } from "@/lib/site";
import { SITE_TOOLS } from "@/lib/tools-registry";

export const metadata: Metadata = {
  title: "Бесплатные инструменты вебмастера: SEO и GEO-проверки",
  description:
    "Одиннадцать проверок без регистрации: индексация и аудит страницы, robots.txt, редиректы, IndexNow, каннибализация, перелинковка, очеловечиватель, llms.txt.",
  alternates: { canonical: "/instrumenty" },
  openGraph: {
    images: [{ url: "/og/og-default.png", width: 1200, height: 630 }],
    title: "Бесплатные инструменты вебмастера — INSONT",
    description:
      "Одиннадцать проверок без регистрации: индексация, аудит страницы, robots.txt, редиректы, IndexNow, каннибализация, перелинковка, тексты и llms.txt.",
    url: "/instrumenty",
    locale: "ru_RU",
    type: "website",
  },
};

const FAQ = [
  {
    q: "Нужна ли регистрация?",
    a: "Нет. Все одиннадцать инструментов работают без кабинета и без почты. Есть только защита от перегрузки: от 2 до 20 проверок за 10 минут с одного адреса в зависимости от инструмента.",
  },
  {
    q: "Что из этого относится к SEO, а что — к GEO?",
    a: "Индексация, аудит страницы, robots.txt, редиректы, IndexNow, каннибализация и перелинковка — про классический поиск: какие страницы за какие запросы отвечают и видит ли их робот. Проверка обхода и генератор llms.txt помогают тем, кто читает сайт моделями: роботам GPTBot, GigaChat и YandexGPT нужен доступ и ориентир по сайту. Два инструмента про текст — про читабельность: они находят обороты, по которым текст выглядит сгенерированным.",
  },
  {
    q: "Инструменты что-то меняют на моём сайте?",
    a: "Нет. Все проверки только читают открытые страницы, как обычный браузер. Единственное действие наружу — отправка в IndexNow: запрос уходит на адрес протокола и только после нажатия кнопки, с вашим ключом.",
  },
  {
    q: "Куда положить готовый llms.txt?",
    a: "В корень сайта по адресу /llms.txt — так же, как robots.txt. Файл дополняет карту сайта и не заменяет её: поисковики sitemap читают по-своему.",
  },
  {
    q: "Что делать с текстом после автоочистки?",
    a: "Перечитать. Автоочистка убирает только шаблонные связки и хвосты, но не решает, всё ли в тексте верно. Факты, цифры и ссылки остаются вашими.",
  },
];

export default function ToolsPage() {
  const json = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Бесплатные инструменты вебмастера",
    description: metadata.description,
    url: `${SITE.url}/instrumenty`,
    inLanguage: "ru-RU",
    isPartOf: { "@type": "WebSite", name: SITE.name, url: SITE.url },
    hasPart: SITE_TOOLS.map((t) => ({
      "@type": "WebApplication",
      name: t.title,
      url: `${SITE.url}${t.path}`,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Web",
      offers: { "@type": "Offer", price: "0", priceCurrency: "RUB" },
    })),
  };
  return (
    <div className="mx-auto max-w-[900px] px-5 py-14">
      <JsonLd data={json} />
      <Breadcrumbs path="/instrumenty" />
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-orange">Бесплатно</p>
      <h1 className="mt-3 text-4xl md:text-5xl">Инструменты вебмастера без регистрации</h1>
      <p className="mt-4 text-lg text-muted">
        Одиннадцать проверок для тех, кто сам ведёт сайт: понять, почему страница не в индексе,
        разобрать robots.txt и редиректы, найти страницы-двойники, проверить внутренние ссылки,
        собрать llms.txt и убрать машинные обороты из статьи.
      </p>
      <div className="mt-8 space-y-6">
        {SITE_TOOLS.map((t) => (
          <section key={t.path} className="card p-6">
            <h2 className="text-2xl">
              <Link href={t.path} className="hover:text-orange">
                {t.name}
              </Link>
            </h2>
            <p className="mt-1 text-sm text-muted">{t.short}</p>
            {t.about.map((p) => (
              <p key={p.slice(0, 40)} className="mt-3 text-[15px] leading-relaxed">
                {p}
              </p>
            ))}
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
              {t.points.map((p) => (
                <li key={p}>• {p}</li>
              ))}
            </ul>
            <Link href={t.path} className="btn-outline mt-4 inline-flex">
              Открыть инструмент
            </Link>
          </section>
        ))}
      </div>
      <PageAdvantages path="/instrumenty" />
      <FaqList items={FAQ} />
      <p className="mt-10 max-w-2xl text-[15px] leading-relaxed text-muted">
        Аудит всего сайта, каннибализация по sitemap и перелинковка с планом ссылок — в{" "}
        <Link href="/platforma" className="font-semibold text-orange">
          кабинете INSONT
        </Link>
        . Условия — на странице{" "}
        <Link href="/tseny" className="font-semibold text-orange">
          тарифов
        </Link>
        .
      </p>
    </div>
  );
}
