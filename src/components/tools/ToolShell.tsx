import Link from "next/link";
import { Breadcrumbs, JsonLd } from "@/components/SiteChrome";
import { FaqList } from "@/components/FaqList";
import { PageAdvantages } from "@/components/Advantages";
import { SITE } from "@/lib/site";
import { SITE_TOOLS } from "@/lib/tools-registry";

export type ToolSection = { title: string; text: string; points?: string[]; table?: { head: string[]; rows: string[][] } };

/**
 * Каркас страницы бесплатного инструмента: заголовок, сам инструмент, разборы по теме,
 * вопросы и ответы, ссылки на соседние инструменты и статьи.
 */
export function ToolShell({
  path,
  h1,
  lead,
  tool,
  sections = [],
  faq,
  related,
  cta,
}: {
  path: string;
  h1: string;
  lead: string;
  tool: React.ReactNode;
  sections?: ToolSection[];
  faq: { q: string; a: string }[];
  related: { href: string; title: string }[];
  cta?: string;
}) {
  const current = SITE_TOOLS.find((t) => t.path === path);
  const url = `${SITE.url}${path}`;
  const json = [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: current?.name || h1,
      url,
      inLanguage: "ru-RU",
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Web",
      isPartOf: { "@type": "WebSite", name: SITE.name, url: SITE.url },
      offers: { "@type": "Offer", price: "0", priceCurrency: "RUB" },
      description: lead,
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ];
  return (
    <div className="mx-auto max-w-[900px] px-5 py-14">
      <JsonLd data={json} />
      <Breadcrumbs path={path} />
      <p className="mt-4 text-sm font-semibold uppercase tracking-[0.14em] text-orange">Инструменты</p>
      <h1 className="mt-3 text-4xl leading-tight md:text-5xl">{h1}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">{lead}</p>

      <div className="mt-6 flex flex-wrap gap-2 text-sm">
        <Link href="/instrumenty" className="rounded-full border border-line px-3 py-1 text-muted hover:border-orange hover:text-orange">
          Все инструменты
        </Link>
        {SITE_TOOLS.filter((t) => t.path !== path && t.path !== "/instrumenty").map((t) => (
          <Link key={t.path} href={t.path} className="rounded-full border border-line px-3 py-1 text-muted hover:border-orange hover:text-orange">
            {t.name}
          </Link>
        ))}
      </div>

      <div className="mt-8">{tool}</div>

      {sections.map((s) => (
        <section key={s.title} className="mt-12 border-t border-line pt-10">
          <h2 className="text-2xl font-semibold">{s.title}</h2>
          {s.text.split(/\n\n+/).map((p) => (
            <p key={p.slice(0, 40)} className="mt-4 max-w-3xl text-[16px] leading-[1.75] text-[#3a3632]">
              {p}
            </p>
          ))}
          {s.points && (
            <ul className="mt-4 max-w-3xl list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-[#3a3632]">
              {s.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
          {s.table && (
            <div className="table-wrap mt-5 max-w-3xl">
              <table className="sheet">
                <thead>
                  <tr>
                    {s.table.head.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {s.table.rows.map((r) => (
                    <tr key={r[0]}>
                      {r.map((c) => (
                        <td key={c}>{c}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}

      <FaqList items={faq} />

      {related.length > 0 && (
        <div className="mt-12 rounded-2xl bg-bg p-6">
          <h3 className="text-lg font-semibold">Почитать по теме</h3>
          <ul className="mt-3 space-y-2 text-[15px]">
            {related.map((r) => (
              <li key={r.href}>
                <Link href={r.href} className="text-orange hover:underline">
                  {r.title} →
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-8 rounded-2xl border-2 border-orange bg-gradient-to-br from-orange-50 to-white p-6 text-center">
        <p className="text-lg font-semibold">{cta || "Нужны те же проверки по расписанию и для всего сайта?"}</p>
        <p className="mt-1 text-sm text-muted">
          В кабинете INSONT есть аудит всего сайта, каннибализация, перелинковка и статьи по ключу.
        </p>
        <Link href="/registratsiya" className="btn-primary mt-4">
          Попробовать бесплатно →
        </Link>
      </div>

      <PageAdvantages path={path} />
    </div>
  );
}
