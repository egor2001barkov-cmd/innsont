import Link from "next/link";

/**
 * Честная плашка на странице модуля, которого ещё нет в кабинете.
 * До 04.12.2026 такие страницы продавали модуль как готовый и обещали его «на тарифе Рост»,
 * хотя в тарифах он был помечен «готовится». Плашка стоит сразу под хлебными крошками.
 */
export function ModuleNotice({
  name,
  what,
  now,
}: {
  /** Название модуля — как в заголовке страницы. */
  name: string;
  /** Что задумано — одна фраза без обещаний срока. */
  what: string;
  /** Что работает уже сейчас: текст и ссылки. */
  now: { text: string; links: { href: string; title: string }[] };
}) {
  return (
    <aside className="mt-6 rounded-[var(--radius-lg)] border border-line bg-paper p-5 shadow-[var(--shadow-sm)] sm:p-6" role="note">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-orange-ink">В разработке</span>
        <span className="text-[13px] text-muted">обновлено 4 декабря 2026</span>
      </div>
      <p className="mt-2 text-[17px] font-semibold leading-snug">{name} пока не работает</p>
      <p className="mt-1.5 max-w-[720px] text-[15px] leading-relaxed text-ink-soft">
        {what} Модуль не готов и ни в один тариф не входит — доплачивать за него не нужно. Когда он появится, условия
        будут указаны на этой странице и в тарифах.
      </p>
      <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{now.text}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {now.links.map((l) => (
          <Link key={l.href} href={l.href} className="btn-outline px-4 py-2 text-[14px]">
            {l.title}
          </Link>
        ))}
      </div>
    </aside>
  );
}
