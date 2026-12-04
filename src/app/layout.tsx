import type { Metadata } from "next";
import { SiteChrome } from "@/components/SiteChrome";
import { UrlBarLoad } from "@/components/UrlBarLoad";
import { YandexMetrika } from "@/components/YandexMetrika";
import { SITE } from "@/lib/site";
import { THEME_BOOT } from "@/lib/theme";
import "./globals.css";

// Шрифты лежат в public/fonts и объявлены в globals.css. Основные два файла
// кириллицы и латиницы грузим заранее: так текст почти не успевает показаться запасным шрифтом
const PRELOAD_FONTS = [
  "/fonts/Inter-cyrillic.woff2",
  "/fonts/Inter-latin.woff2",
  "/fonts/Inter-currency.woff2",
];

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: `${SITE.name} | Продвижение в Яндексе, Google и нейросетях`,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  keywords: [
    "продвижение сайта",
    "SEO продвижение",
    "продвижение в Яндексе",
    "продвижение сайта в Google",
    "продвижение в Google",
    "продвижение в Bing",
    "Яндекс Вебмастер",
    "Google Search Console",
    "Google Профиль компании",
    "продвижение в Google Maps",
    "вывод сайта в топ",
    "технический аудит сайта",
    "GEO оптимизация",
    "микроразметка schema.org",
  ],
  other: {
    "geo.region": "RU-MOW",
    "geo.placename": "Москва",
    ICBM: "55.8217, 37.6114",
    "geo.position": "55.8217;37.6114",
  },
  // Каноническую ссылку каждая страница задаёт сама. Дефолт «на главную» здесь не ставим:
  // иначе страница 404 и закрытые разделы отдают canonical на главную (аудит 26.11.2026, T2).
  authors: [{ name: SITE.name }],
  openGraph: {
    type: "website",
    locale: "ru_RU",
    siteName: SITE.name,
    title: `${SITE.name} | ${SITE.tagline}`,
    description: SITE.description,
    url: SITE.url,
    // Дефолтное превью 1200×630 для всех страниц без собственной og-картинки
    // (статьи блога задают свою через обложки). PNG — Telegram/WhatsApp не рендерят SVG.
    images: [{ url: "/og/og-default.png", width: 1200, height: 630, alt: `${SITE.name} — ${SITE.tagline}` }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE.name} | ${SITE.tagline}`,
    description: SITE.description,
    images: ["/og/og-default.png"],
  },
  // robots не задаём: по умолчанию страница индексируемая, а Next для ответа 404
  // подставляет noindex. Явное «index, follow» здесь давало на 404 два противоречащих тега.
  verification: {
    yandex: "eab405796df2103e",
    google: "ntD5B_pgxmT-8UGQs5Y6L8tcPZ9Zj6CpY83ySM1wBuk",
  },
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-48x48.png", type: "image/png", sizes: "48x48" },
      { url: "/favicon-120x120.png", type: "image/png", sizes: "120x120" },
    ],
    apple: { url: "/apple-touch-icon.png", sizes: "180x180" },
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ru"
      data-theme="light"
      suppressHydrationWarning
      className="h-full antialiased"
    >
      <head>
        {PRELOAD_FONTS.map((href) => (
          <link key={href} rel="preload" href={href} as="font" type="font/woff2" crossOrigin="anonymous" />
        ))}
      </head>
      <body className="flex min-h-full min-w-0 max-w-full flex-col overflow-x-clip bg-bg text-ink">
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
        <UrlBarLoad />
        <YandexMetrika />
        <SiteChrome>{children}</SiteChrome>
      </body>
    </html>
  );
}
