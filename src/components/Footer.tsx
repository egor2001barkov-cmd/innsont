"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PLATFORM, RESOURCES, SITE, SOLUTIONS } from "@/lib/site";
import { LogoMark, MaxMark, TelegramMark } from "./Icons";
import { Wordmark } from "./Wordmark";

const COLUMNS = [
  { title: "Платформа", items: PLATFORM.flatMap((g) => g.items) },
  { title: "Решения", items: SOLUTIONS },
  { title: "Ресурсы", items: RESOURCES.flatMap((g) => g.items) },
];

/** Подвал тёмный в обеих темах: внизу длинной страницы он закрывает её спокойным контрастным блоком. */
export function Footer() {
  const pathname = usePathname();
  if (pathname.startsWith("/kabinet")) return null;
  return (
    <footer className="mt-20 bg-contrast text-contrast-ink">
      <div className="mx-auto max-w-[1200px] px-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 py-8">
          <p className="max-w-[640px] text-[18px] font-semibold leading-snug tracking-tight">
            Узнайте, называют ли вас нейросети, — на своём сайте и без оплаты.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href="/registratsiya" className="btn-primary py-2.5 text-[14px]">
              Создать аккаунт
            </Link>
            <Link href="/demo" className="btn-outline border-white/25 bg-transparent text-contrast-ink hover:border-white/60">
              Заказать демо
            </Link>
          </div>
        </div>

        <div className="grid gap-10 py-12 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Link href="/" className="flex items-center gap-2 text-contrast-ink" aria-label="INSONT — на главную">
              <LogoMark className="h-8 w-8" />
              <Wordmark className="text-[14px]" />
            </Link>
            <p className="mt-4 max-w-[360px] text-[14px] leading-relaxed text-contrast-ink/65">
              {SITE.tagline}. Москва. ИНН {SITE.inn}. 152-ФЗ, Wordstat и Яндекс рядом с Google.
            </p>
            <p className="mt-4 text-[14px] leading-relaxed text-contrast-ink/65">
              {SITE.address}
              {SITE.phone && (
                <>
                  <br />
                  <a href={`tel:${SITE.phone.replace(/[^+\d]/g, "")}`} className="hover:text-contrast-ink">
                    {SITE.phone}
                  </a>
                </>
              )}
              <br />
              <a href={`mailto:${SITE.email}`} className="font-medium text-contrast-ink hover:underline">
                {SITE.email}
              </a>
            </p>
            <p className="mt-4 flex items-center gap-2">
              <a
                href={SITE.telegram}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full opacity-85 transition-opacity hover:opacity-100"
                aria-label={`Telegram ${SITE.telegramHandle}`}
              >
                <TelegramMark className="h-8 w-8" />
              </a>
              <a
                href={SITE.max}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full opacity-85 transition-opacity hover:opacity-100"
                aria-label="MAX"
              >
                <MaxMark className="h-8 w-8" />
              </a>
            </p>
          </div>

          {COLUMNS.map((col) => (
            <div key={col.title}>
              <div className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-contrast-ink/50">{col.title}</div>
              <ul className="mt-4 space-y-2.5 text-[14px] text-contrast-ink/70">
                {col.items.map((i) => (
                  <li key={i.href}>
                    <Link href={i.href} className="transition-colors hover:text-contrast-ink">
                      {i.title}
                      {i.soon && <span className="ml-1.5 font-mono text-[10px] uppercase tracking-wide text-contrast-ink/35">скоро</span>}
                    </Link>
                  </li>
                ))}
                {col.title === "Решения" && (
                  <>
                    <li>
                      <Link href="/tseny" className="transition-colors hover:text-contrast-ink">
                        Тарифы
                      </Link>
                    </li>
                    <li>
                      <Link href="/demo" className="transition-colors hover:text-contrast-ink">
                        Демо
                      </Link>
                    </li>
                    <li>
                      <Link href="/seo" className="transition-colors hover:text-contrast-ink">
                        Продвижение в поиске
                      </Link>
                    </li>
                    <li>
                      <Link href="/geo" className="transition-colors hover:text-contrast-ink">
                        Продвижение в нейросетях
                      </Link>
                    </li>
                    <li>
                      <Link href="/seo/moskva" className="transition-colors hover:text-contrast-ink">
                        SEO в Москве
                      </Link>
                    </li>
                  </>
                )}
              </ul>
            </div>
          ))}
        </div>

        <div className="grid gap-10 border-t border-white/10 py-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <div className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-contrast-ink/50">Компания</div>
            <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5 text-[14px] text-contrast-ink/70 lg:col-span-2">
              {[
                ["/kompaniya", "О компании"],
                ["/resursy/pomoshch", "Помощь"],
                ["/keysy", "Кейсы"],
                ["/politika", "Политика конфиденциальности"],
                ["/oferta", "Публичная оферта"],
                ["/cookies", "Политика cookies"],
                ["/karta-sayta", "Карта сайта"],
              ].map(([href, title]) => (
                <li key={href}>
                  <Link href={href} className="transition-colors hover:text-contrast-ink">
                    {title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-[13px] leading-relaxed text-contrast-ink/55 lg:col-span-3">
            Бесплатный доступ без карты: 3 статьи, 10 аудитов сайта и 20 генераций текста в месяц. Дальше — тариф за месяц
            или год, без автопродления. Мы не покупаем ссылки и не накручиваем поведение: кабинет показывает, что
            происходит, и подсказывает очередь работ, а делает её ваша команда.
          </p>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-2 px-5 py-5 text-[12px] text-contrast-ink/55 md:flex-row md:justify-between">
          <span>
            © {new Date().getFullYear()} INSONT. ИНН {SITE.inn}
          </span>
          <span className="flex flex-wrap gap-x-4 gap-y-1">
            <Link href="/politika" className="hover:text-contrast-ink">
              Конфиденциальность
            </Link>
            <Link href="/oferta" className="hover:text-contrast-ink">
              Оферта
            </Link>
            <Link href="/cookies" className="hover:text-contrast-ink">
              Cookies
            </Link>
            <span>152-ФЗ · оплата в рублях</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
