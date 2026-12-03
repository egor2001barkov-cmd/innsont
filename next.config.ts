import type { NextConfig } from "next";

// Каннибализация (аудит 29.10.2026): тонкие маркетинг-гайды склеены с полными статьями блога (301),
// старый кластер «продвижение сайта» — на одну страницу /seo.
const CANIBAL_REDIRECTS: { from: string; to: string }[] = [
  { from: "/seo/robots-txt", to: "/blog/robots-txt-dlya-yandex-i-google-primery" },
  { from: "/seo/vebmaster", to: "/blog/yandex-vebmaster-instrumenty" },
  { from: "/seo/search-console", to: "/blog/search-console-dlya-russkogo-saita" },
  { from: "/seo/kommercheskie-faktory", to: "/blog/kommercheskie-faktory-chek-list" },
  { from: "/seo/tekhnicheskiy-audit", to: "/blog/tehnicheskiy-audit-saita-samostoyatelno" },
  { from: "/seo/mikrorazmetka", to: "/blog/mikrorazmetka-schema-org-2026" },
  { from: "/seo/semantika-wordstat", to: "/blog/wordstat-instrukciya-s-chastotoy" },
  { from: "/seo/skolko-stoit", to: "/blog/skolko-stoit-seo-v-2026" },
  { from: "/seo/posadochnye", to: "/blog/posadochnaya-stranica-anatomiya" },
  { from: "/seo/regionalnoe-prodvizhenie", to: "/blog/geozaprosy-i-regionalnoe-prodvizhenie" },
  { from: "/geo/kak-popast-v-gigachat", to: "/blog/kak-popast-v-otvety-gigachat" },
  { from: "/seo/prodvizhenie", to: "/seo" },
  { from: "/seo/prodvizhenie-sayta", to: "/seo" },
  { from: "/seo/raskrutka-sayta", to: "/seo" },
  // две страницы об одном продукте «Центр действий» (аудит 26.11.2026): дублирующая уходит на основную
  { from: "/priorizirovat", to: "/platforma/tsentr-deystviy" },
  // одна тема — одна страница (аудит 26.11.2026, М12): посадочные с тем же заголовком, что у статей, склеены со статьями
  { from: "/geo/vs-seo", to: "/blog/geo-protiv-seo-chto-meniaetsia-v-2026" },
  { from: "/seo/vs-agentstvo", to: "/blog/insont-ili-agentstvo" },
  // страница сравнения склеена с расширенной статьёй о Keys.so (аудит 26.11.2026, М12)
  { from: "/seo/vs-keys-so", to: "/blog/keys-so-ili-vebmaster" },
];

const nextConfig: NextConfig = {
  output: "standalone",
  // Слэш-канонизация — в src/middleware.ts: существующим путям 308, несуществующим
  // сразу 404 без хопа (фикс мягкой 404, 05.11.2026). Штатную отключаем.
  skipTrailingSlashRedirect: true,
  // Сервер сборки — VPS с 1 ГБ RAM: фаза typecheck получает OOM-Kill.
  // Типы проверяются локально перед каждым пушем (npx tsc --noEmit);
  // линт в next build не выполняется (Next 16 его не запускает).
  typescript: { ignoreBuildErrors: true },
  async redirects() {
    // statusCode: 301 вместо permanent: true (отдаёт 308): в планах склейки записан 301,
    // и 301 одинаково понимают Яндекс и Google
    return [
      ...CANIBAL_REDIRECTS.map(({ from, to }) => ({
        source: from,
        destination: to,
        statusCode: 301,
      })),
      {
        source: "/seo/minusinsk-baden-baden",
        destination: "/seo/pravila-poiska",
        statusCode: 301,
      },
      {
        source: "/seo/glossariy",
        destination: "/slovar",
        statusCode: 301,
      },
      {
        source: "/pochemu-innsont",
        destination: "/pochemu-insont",
        statusCode: 301,
      },
    ];
  },
};

export default nextConfig;
