"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { FEATURED, PLATFORM, RESOURCES, SITE, SOLUTIONS } from "@/lib/site";
import { SITE_SECTIONS } from "@/lib/site-map";
import { loadSession } from "@/lib/session";
import { Icon, LogoMark, MaxMark, TelegramMark } from "./Icons";
import { Wordmark } from "./Wordmark";

function Item({
  href,
  title,
  desc,
  icon,
  highlight,
  soon,
  onClick,
}: {
  href: string;
  title: string;
  desc: string;
  icon: string;
  highlight?: boolean;
  soon?: boolean;
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`group flex gap-3 rounded-[var(--radius-md)] p-3 transition-colors ${highlight ? "bg-orange-soft" : "hover:bg-bg-deep"}`}
    >
      <span className="mt-0.5 text-orange-ink transition-colors group-hover:text-orange">
        <Icon name={icon} className="h-[18px] w-[18px]" />
      </span>
      <span>
        <span className="block text-[15px] font-semibold leading-snug text-ink">
          {title}
          {soon && <span className="ml-2 align-middle font-mono text-[10px] font-medium uppercase tracking-wide text-muted-2">скоро</span>}
        </span>
        <span className="mt-0.5 block text-[13px] leading-snug text-muted">{desc}</span>
      </span>
    </Link>
  );
}

/** Пункт меню с пометкой «в разработке»: ведёт на страницу, где честно сказано о статусе. */
type MenuEntry = { href: string; title: string; desc: string; icon: string; highlight?: boolean; soon?: boolean };

/** Что показываем в выпадающем меню вместо выдуманных экранов: только реальные разделы кабинета. */
const REAL_MODULES = ["Исследователь брендов", "Центр действий", "Автор статей", "Аудит сайта"];

function Promo({
  badge,
  title,
  desc,
  href,
  kind,
}: {
  badge: string;
  title: string;
  desc: string;
  href: string;
  kind: "hub" | "study";
}) {
  const modules = PLATFORM.flatMap((g) => g.items).filter((i) => REAL_MODULES.includes(i.title));
  return (
    <Link href={href} className="block rounded-[var(--radius-lg)] bg-bg-deep p-4 transition-colors hover:bg-orange-soft">
      <div className="overflow-hidden rounded-[var(--radius-md)] bg-contrast text-contrast-ink">
        {kind === "hub" ? (
          <div className="p-5">
            <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-contrast-ink/55">Кабинет INSONT</div>
            <ul className="mt-3 space-y-1.5 text-[13px]">
              {modules.map((m) => (
                <li key={m.href} className="flex items-center gap-2">
                  <span className="text-orange">✓</span>
                  {m.title}
                </li>
              ))}
            </ul>
            <div className="mt-3 text-[12px] text-contrast-ink/55">Одна очередь работ: измерить, понять, сделать</div>
          </div>
        ) : (
          <div className="p-5">
            <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-orange">{badge}</div>
            <div className="mt-2 text-[18px] font-semibold leading-snug">{title}</div>
          </div>
        )}
      </div>
      {kind === "hub" && (
        <>
          <div className="mt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-orange-ink">{badge}</div>
          <div className="mt-2 text-[17px] font-semibold leading-snug">{title}</div>
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{desc}</p>
        </>
      )}
      {kind === "study" && <p className="mt-3 text-[13.5px] leading-relaxed text-muted">{desc}</p>}
    </Link>
  );
}

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState<null | "platform" | "solutions" | "resources">(
    null,
  );
  const [mobile, setMobile] = useState(false);
  const [acc, setAcc] = useState<string | null>("Платформа");
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    setAuthed(!!loadSession());
  }, []);

  useEffect(() => {
    setMobile(false);
    setOpen(null);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = mobile ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobile]);

  if (pathname.startsWith("/kabinet")) return null;

  const mobileSections = SITE_SECTIONS.filter(
    (s) => s.title !== "Главное" && s.items.length > 0,
  );

  const navBtn = (name: "platform" | "solutions" | "resources", label: string) => (
    <button
      type="button"
      className={`flex items-center gap-1 rounded-full px-3 py-2 text-[14.5px] font-medium transition-colors ${
        open === name ? "bg-paper text-ink shadow-[var(--shadow-sm)]" : "text-ink-soft hover:bg-paper/70 hover:text-ink"
      }`}
      onMouseEnter={() => setOpen(name)}
      onFocus={() => setOpen(name)}
      aria-expanded={open === name}
    >
      {label}
      <Icon name="chevron" className={`h-4 w-4 transition-transform ${open === name ? "rotate-180" : ""}`} />
    </button>
  );

  const plainLink = (href: string, label: string) => (
    <Link
      href={href}
      className="rounded-full px-3 py-2 text-[14.5px] font-medium text-ink-soft transition-colors hover:bg-paper/70 hover:text-ink"
      onMouseEnter={() => setOpen(null)}
    >
      {label}
    </Link>
  );

  return (
    <header className="site-header sticky top-0 z-50 border-b border-line/70 bg-bg/80 text-ink backdrop-blur-xl" onMouseLeave={() => setOpen(null)}>
      <div className="mx-auto flex h-[72px] max-w-[1200px] items-center justify-between gap-4 px-5">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5 text-ink" aria-label="INSONT — на главную">
            <LogoMark className="h-8 w-8" />
            <Wordmark className="text-[15px] text-ink sm:text-[16px]" />
          </Link>
          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Основное меню">
            {navBtn("platform", "Платформа")}
            {navBtn("solutions", "Решения")}
            {navBtn("resources", "Ресурсы")}
            {plainLink("/seo", "SEO")}
            {plainLink("/geo", "Нейросети")}
            {plainLink("/tseny", "Тарифы")}
          </nav>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <a
            href={SITE.telegram}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden shrink-0 rounded-full opacity-80 transition-opacity hover:opacity-100 sm:block"
            aria-label={`Telegram ${SITE.telegramHandle}`}
          >
            <TelegramMark className="h-8 w-8" />
          </a>
          <a
            href={SITE.max}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden shrink-0 rounded-full opacity-80 transition-opacity hover:opacity-100 sm:block"
            aria-label="MAX"
          >
            <MaxMark className="h-8 w-8" />
          </a>
          <div className="hidden items-center gap-2 lg:flex">
            {authed ? (
              <Link href="/kabinet" className="btn-primary whitespace-nowrap py-2.5 text-[14px]">
                Личный кабинет
              </Link>
            ) : (
              <>
                <Link href="/vhod" className="btn-ghost whitespace-nowrap px-3 py-2 text-[14px]">
                  Войти
                </Link>
                <Link href="/demo" className="btn-outline whitespace-nowrap px-4 py-2.5 text-[14px]">
                  Заказать демо
                </Link>
                <Link href="/registratsiya" className="btn-primary whitespace-nowrap px-4 py-2.5 text-[14px]">
                  Создать аккаунт
                </Link>
              </>
            )}
          </div>
          <button
            className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-paper/70 lg:hidden"
            onClick={() => setMobile((v) => !v)}
            aria-label={mobile ? "Закрыть меню" : "Открыть меню"}
            aria-expanded={mobile}
          >
            <Icon name={mobile ? "x" : "menu"} className="h-6 w-6" />
          </button>
        </div>
      </div>

      {open && (
        <div className="absolute left-1/2 hidden w-[min(1120px,calc(100vw-32px))] -translate-x-1/2 pb-4 lg:block">
          <div className="mega card overflow-hidden">
            {open === "platform" && (
              <div className="grid grid-cols-[1fr_340px]">
                <div className="grid grid-cols-2 gap-2 p-5">
                  <div>
                    {PLATFORM.filter((g) => ["Измерить"].includes(g.label)).map((g) => (
                      <div key={g.label} className="mb-4">
                        <div className="ws-nav-label px-3 pb-1">{g.label}</div>
                        {g.items.map((it) => (
                          <Item key={it.href} {...it} onClick={() => setOpen(null)} />
                        ))}
                      </div>
                    ))}
                  </div>
                  <div>
                    {PLATFORM.filter((g) => ["Понять", "Сделать", "Скоро"].includes(g.label)).map((g) => (
                      <div key={g.label} className="mb-4">
                        <div className="ws-nav-label px-3 pb-1">{g.label}</div>
                        {g.items.map((it) => (
                          <Item key={it.href} {...it} onClick={() => setOpen(null)} />
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="border-l border-line bg-bg-deep p-4">
                  <Promo {...FEATURED.platform} kind="hub" />
                </div>
              </div>
            )}
            {open === "solutions" && (
              <div className="grid grid-cols-2 gap-2 p-5 xl:grid-cols-3">
                {SOLUTIONS.map((it) => (
                  <Item key={it.href} {...it} onClick={() => setOpen(null)} />
                ))}
              </div>
            )}
            {open === "resources" && (
              <div className="grid grid-cols-[1fr_340px]">
                <div className="grid grid-cols-2 gap-2 p-5">
                  <div>
                    {RESOURCES.filter((g) => ["Учиться", "Бесплатные инструменты", "Подключать"].includes(g.label)).map((g) => (
                      <div key={g.label} className="mb-4">
                        <div className="ws-nav-label px-3 pb-1">{g.label}</div>
                        {g.items.map((it) => (
                          <Item key={it.href} {...it} onClick={() => setOpen(null)} />
                        ))}
                      </div>
                    ))}
                  </div>
                  <div>
                    {RESOURCES.filter((g) => ["Разрабатывать", "Доказывать", "Партнёрам"].includes(g.label)).map((g) => (
                      <div key={g.label} className="mb-4">
                        <div className="ws-nav-label px-3 pb-1">{g.label}</div>
                        {g.items.map((it) => (
                          <Item key={it.href} {...it} onClick={() => setOpen(null)} />
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="border-l border-line bg-bg-deep p-4">
                  <Promo {...FEATURED.resources} kind="study" />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {mobile && (
        <div className="fixed inset-x-0 bottom-0 top-[72px] z-40 overflow-y-auto border-t border-line bg-bg px-5 py-4 text-ink lg:hidden">
          <div className="mx-auto flex max-w-[640px] flex-col pb-24">
            {mobileSections.map((sec) => {
              const opened = acc === sec.title;
              return (
                <div key={sec.title} className="border-b border-line">
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-3 py-3 text-left"
                    onClick={() => setAcc(opened ? null : sec.title)}
                    aria-expanded={opened}
                  >
                    <span className="text-[16px] font-semibold">{sec.title}</span>
                    <span className={`shrink-0 text-muted transition-transform ${opened ? "rotate-180" : ""}`}>
                      <Icon name="chevron" className="h-4 w-4" />
                    </span>
                  </button>
                  {opened && (
                    <div className="flex flex-col gap-1 pb-4">
                      {sec.href && (
                        <Link href={sec.href} className="rounded-[var(--radius-sm)] px-3 py-2 text-[14px] font-semibold text-orange-ink">
                          Все страницы раздела
                        </Link>
                      )}
                      {sec.items.map((it) => (
                        <Link key={it.href} href={it.href} className="rounded-[var(--radius-sm)] px-3 py-2.5 hover:bg-bg-deep">
                          <span className="block text-[15px] font-medium">{it.name}</span>
                          {it.desc && (
                            <span className="mt-0.5 block text-[13px] leading-snug text-muted">{it.desc}</span>
                          )}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            <div className="mt-3 flex flex-col gap-1 text-[15px]">
              <Link href="/tseny" className="rounded-[var(--radius-sm)] px-3 py-2.5 font-medium">Тарифы</Link>
              <Link href="/strategiya" className="rounded-[var(--radius-sm)] px-3 py-2.5 font-medium">Стратегии</Link>
              <Link href="/pochemu-insont" className="rounded-[var(--radius-sm)] px-3 py-2.5 font-medium">Почему INSONT</Link>
              <Link href="/dlya-komand" className="rounded-[var(--radius-sm)] px-3 py-2.5 font-medium">Для команд</Link>
              <Link href="/karta-sayta" className="rounded-[var(--radius-sm)] px-3 py-2.5 font-medium">Карта сайта</Link>
            </div>
            <div className="mt-5 flex flex-col gap-2">
              <a href={SITE.telegram} target="_blank" rel="noopener noreferrer" className="btn-outline">
                Telegram {SITE.telegramHandle}
              </a>
              <a href={SITE.max} target="_blank" rel="noopener noreferrer" className="btn-outline">
                Написать в MAX
              </a>
              {authed ? (
                <Link href="/kabinet" className="btn-primary">
                  Личный кабинет
                </Link>
              ) : (
                <>
                  <Link href="/registratsiya" className="btn-primary">
                    Создать аккаунт
                  </Link>
                  <Link href="/demo" className="btn-outline">
                    Заказать демо
                  </Link>
                  <Link href="/vhod" className="btn-ghost">
                    Войти
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
