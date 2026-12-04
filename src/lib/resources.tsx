import type { Metadata } from "next";
import { Breadcrumbs, CtaBand, JsonLd } from "@/components/SiteChrome";
import { PageAdvantages } from "@/components/Advantages";
import { OG_IMAGE } from "@/lib/site";

export function resourceMeta(
  title: string,
  description: string,
  path: string
): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, locale: "ru_RU", images: OG_IMAGE },
  };
}

/**
 * Каркас текстовых страниц.
 * advantages=false — когда у страницы нет своего блока преимуществ: общий блок повторял
 * бы чужой текст. cta=null убирает призыв, cta=<CtaBand …/> — ставит свой.
 */
export function ResourceShell({
  eyebrow,
  h1,
  lead,
  children,
  path,
  advantages = true,
  cta,
}: {
  eyebrow: string;
  h1: string;
  lead: string;
  children: React.ReactNode;
  path: string;
  advantages?: boolean;
  cta?: React.ReactNode;
}) {
  return (
    <div className="rays">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: h1,
          description: lead,
          url: path,
        }}
      />
      <article className="mx-auto max-w-[900px] px-5 py-14">
        <Breadcrumbs path={path} lastName={h1} />
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-orange">
          {eyebrow}
        </p>
        <h1 className="mt-3 text-4xl md:text-5xl">{h1}</h1>
        <p className="mt-4 text-lg text-muted">{lead}</p>
        <div className="prose-ru mt-8">{children}</div>
        {advantages && <PageAdvantages path={path} />}
      </article>
      {cta === undefined ? <CtaBand /> : cta}
    </div>
  );
}
