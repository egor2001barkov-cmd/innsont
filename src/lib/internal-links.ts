/**
 * Внутренняя перелинковка по живому сайту: карта сайта → страницы → граф ссылок.
 *
 * Правила (аудит кабинета 26.11.2026, M8):
 * — обходится вся карта сайта (адрес из robots.txt или /sitemap.xml, индекс карт раскрывается);
 *   если адресов в карте больше лимита, обход идёт от главной по ссылкам, пока хватает лимита;
 * — сироты и оценка структуры считаются только по полному обходу. На неполном страница без
 *   ссылок с открытых страниц — лишь кандидат в сироты: на неё может ссылаться неоткрытая;
 * — без карты сайта сирот найти нельзя (обход идёт по ссылкам, у каждой открытой страницы
 *   входящая уже есть) — оценка не выводится;
 * — навигация — только ссылки из шапки, подвала, меню и сайдбара (по разметке), а не «всё,
 *   на что ссылаются 80 % страниц»: иначе настоящие страницы попадали в навигацию;
 * — служебные страницы (политика, контакты, корзина) сиротами не считаются;
 * — доноры — страницы с текстом, той же темы, что цель; списки и разделы донорами не берутся;
 * — анкор — дословное словосочетание из заголовка цели, найденное в тексте донора вне
 *   существующих ссылок, с предложением, в которое оно встаёт.
 */
import { fetchChain, fetchText, parseRobots } from "./public-tools";

export type PageKind = "content" | "list" | "service";

type Link = { to: string; anchor: string; nav: boolean };

type Page = {
  /** адрес, по которому пришли (из карты сайта) */
  requested: string;
  /** конечный адрес после редиректов */
  url: string;
  title: string;
  h1: string;
  headings: string[];
  /** текст без шапки, подвала, меню, скриптов и стилей */
  body: string;
  /** тот же текст без текста существующих ссылок — здесь ищем место для нового анкора */
  bodyNoLinks: string;
  words: number;
  /** доля слов, лежащих внутри ссылок, в основном тексте */
  linkDensity: number;
  kind: PageKind;
  /** найден ли на странице структурный блок шапки, подвала или меню */
  navFound: boolean;
  links: Link[];
};

export type InternalLinkEdge = { from: string; to: string; anchor: string; nav: boolean };

export type InternalLinksAudit = {
  site: string;
  /** Оценка структуры /100 по методике скилла internal-linking; null — обход неполный, оценку не выводим */
  score: number | null;
  /** все адреса карты сайта открыты: сироты точные, оценка показывается */
  complete: boolean;
  pagesScanned: number;
  pagesFoundInSitemap: number;
  contentPages: number;
  listPages: number;
  servicePages: number;
  linksFound: number;
  navigationLinks: number;
  contextualLinks: number;
  navPages: number;
  genericAnchors: number;
  /** текстовые страницы без единой ссылки из текста; заполняется только при полном обходе */
  orphans: string[];
  /** то же на неполном обходе: ссылки с открытых страниц нет, но неоткрытые могут ссылаться */
  possibleOrphans: string[];
  lowIncoming: { url: string; incoming: number }[];
  topTargets: { url: string; incoming: number }[];
  anchors: { anchor: string; count: number }[];
  suggestions: { target: string; donor: string; reason: string; overlap: string[] }[];
  listsWithoutTextLinks: number;
  notes: string[];
};

export type CrawlOptions = { maxPages?: number; timeBudgetMs?: number; focusTargets?: string[] };

export type Crawl = {
  origin: string;
  hosts: Set<string>;
  pages: Page[];
  sitemapUrls: number;
  /** адреса карты сайта (нормализованные, того же хоста) */
  sitemap: string[];
  fromSitemap: boolean;
  planned: number;
  failed: number;
  redirected: number;
  /** адреса, которые не открылись или отдали не HTML */
  broken: string[];
  stopped: "done" | "pages" | "time";
  /** карта сайта есть и каждый её адрес открыт (или не открылся, но ссылки на него известны) */
  complete: boolean;
  notes: string[];
};

// ─── Разметка ────────────────────────────────────────────────────────────────

const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
const RAW_TEXT_RX = /<(script|style|noscript|template|svg|iframe)\b[^>]*>[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->/gi;
const TAG_RX = /<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
const NAV_TAGS = new Set(["header", "footer", "nav", "aside"]);
const NAV_ROLES = new Set(["navigation", "banner", "contentinfo"]);
/** класс или идентификатор блока, который является меню: main-menu, topnav, site-sidebar, breadcrumbs, pagination */
const NAV_ATTR_RX = /(?:^|[\s_-])(?:[\w-]*menu[\w-]*|[\w-]*nav[\w-]*|side-?bar|[\w-]*breadcrumb[\w-]*|[\w-]*pager|pagination|header|footer|top-?bar|burger)(?:$|[\s_-])/i;
const HEADING_TAGS = new Set(["title", "h1", "h2", "h3"]);
/** закрытие такого тега — конец предложения в тексте */
const BLOCK_END = new Set(["p", "li", "div", "h1", "h2", "h3", "h4", "h5", "h6", "tr", "section", "article", "blockquote", "td", "th", "dd", "dt", "figcaption", "summary", "main"]);
/** открывающий тег закрывает незакрытый такой же элемент: <p>текст<p>текст */
const AUTO_CLOSE: Record<string, string[]> = {
  p: ["p"],
  li: ["li"],
  td: ["td", "th"],
  th: ["td", "th"],
  tr: ["td", "th", "tr"],
  option: ["option"],
  dt: ["dt", "dd"],
  dd: ["dt", "dd"],
};
const PAGINATION_ANCHOR_RX = /^(?:\d{1,4}|[›»‹«→←…]+|страница\s*\d+|стр\.\s*\d+|next|prev|previous|далее|назад|вперед|вперёд|следующ\w*|предыдущ\w*|показать\s+(?:еще|ещё|больше|все|всё))$/i;
/** анкор, который ничего не говорит о странице-цели */
const GENERIC_ANCHOR_RX = /^(?:подробн\w*|читать\s|читайте\s|далее|здесь|тут|ссылк\w*|по ссылке|нажм\w*|перейт\w*|смотреть|показать|все\s|всё\s|больше|купить|заказать|оформить|записаться|запишитесь|оставить заявку|оставьте заявку|обратитесь|связаться|свяжитесь|позвонить|позвоните|написать|напишите|в корзину|наверх|назад|read more|learn more|click here|more|details?|next|prev|previous|back|home)(?![а-яёa-z])/i;
const MAX_TEXT = 200_000;

const decodeText = (s: string) =>
  s
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&laquo;/g, "«")
    .replace(/&raquo;/g, "»")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x([0-9a-f]+);/gi, (m, h: string) => codePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (m, n: string) => codePoint(Number(n)))
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");

function codePoint(n: number): string {
  try {
    return String.fromCodePoint(n);
  } catch {
    return " ";
  }
}

const countWords = (s: string) => (s.match(/[\p{L}\p{N}]+/gu) || []).length;

function attr(attrs: string, name: string): string {
  const m = attrs.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i"));
  return m ? (m[1] ?? m[2] ?? m[3] ?? "") : "";
}

export function normalizeUrl(raw: string, base: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim().replace(/&amp;/g, "&"), base);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol)) return null;
  url.hash = "";
  url.search = "";
  let path = url.pathname.replace(/\/+$/, "");
  if (path === "") path = "/";
  return url.origin + path;
}

const bareHost = (h: string) => h.toLowerCase().replace(/^www\./, "");

function hostOf(u: string): string {
  try {
    return bareHost(new URL(u).hostname);
  } catch {
    return "";
  }
}

const sectionOf = (u: string) =>
  u
    .replace(/^https?:\/\/[^/]+/i, "")
    .split("/")
    .filter(Boolean)[0] || "";

/**
 * Разбор одной страницы стеком тегов: каждая ссылка знает, лежит ли она в шапке, подвале,
 * меню или сайдбаре; текст копится отдельно от навигационных блоков и отдельно от
 * текста ссылок.
 */
export function parsePage(html: string, pageUrl: string): Omit<Page, "requested"> {
  const src = html
    .replace(/<!DOCTYPE[^>]*>|<!\[CDATA\[[\s\S]*?\]\]>|<![^>]*>/gi, " ")
    .replace(RAW_TEXT_RX, " ");
  const stack: { tag: string; nav: boolean }[] = [];
  const links: Link[] = [];
  const headings: string[] = [];
  let body = "";
  let bodyNoLinks = "";
  let linkWords = 0;
  let title = "";
  let h1 = "";
  let navFound = false;
  let log = "";
  let a: { href: string; nav: boolean; start: number } | null = null;
  let cap: { tag: string; start: number } | null = null;

  const inNav = () => stack.some((s) => s.nav);
  const closeA = () => {
    if (!a) return;
    const anchor = log.slice(a.start).replace(/\s+/g, " ").trim().slice(0, 120);
    const to = normalizeUrl(a.href, pageUrl);
    if (to) links.push({ to, anchor, nav: a.nav || PAGINATION_ANCHOR_RX.test(anchor) });
    a = null;
  };
  const finishCap = () => {
    if (!cap) return;
    const t = log.slice(cap.start).replace(/\s+/g, " ").trim();
    if (cap.tag === "title") title = t.slice(0, 300);
    else {
      if (cap.tag === "h1" && !h1) h1 = t.slice(0, 200);
      if (t) headings.push(t.slice(0, 200));
    }
    cap = null;
  };

  // Текст между тегами берём срезами от одного тега до следующего.
  let last = 0;
  const pushText = (raw: string) => {
    const t = decodeText(raw);
    if (!t.trim()) return;
    log += t;
    const nav = inNav();
    const link = stack.some((s) => s.tag === "a");
    // текст внутри <head> — служебный: в тело страницы не идёт
    if (stack.some((s) => s.tag === "head")) return;
    if (link && !nav) linkWords += countWords(t);
    if (!nav) {
      if (body && !/\s$/.test(body) && !/^[\s,.;:!?)]/.test(t)) body += " ";
      body += t;
      if (!link) {
        if (bodyNoLinks && !/\s$/.test(bodyNoLinks) && !/^[\s,.;:!?)]/.test(t)) bodyNoLinks += " ";
        bodyNoLinks += t;
      }
    }
  };
  /** конец блока — граница предложения: иначе заголовок и абзац склеиваются */
  const sentenceBreak = () => {
    if (inNav()) return;
    body = withBreak(body);
    if (!stack.some((s) => s.tag === "a")) bodyNoLinks = withBreak(bodyNoLinks);
  };
  for (const m of src.matchAll(TAG_RX)) {
    const index = m.index ?? 0;
    if (index > last) pushText(src.slice(last, index));
    last = index + m[0].length;
    const closing = m[1] === "/";
    const tag = m[2].toLowerCase();
    const attrs = m[3] || "";
    if (closing) {
      if (tag === "a") closeA();
      if (cap && cap.tag === tag) finishCap();
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].tag === tag) {
          stack.length = i;
          break;
        }
      }
      if (BLOCK_END.has(tag)) sentenceBreak();
      continue;
    }
    const selfClosed = /\/\s*$/.test(attrs) || VOID_TAGS.has(tag);
    if (tag === "br") {
      sentenceBreak();
      continue;
    }
    if (tag === "a") {
      closeA();
      const href = attr(attrs, "href");
      const nav = inNav();
      a = href ? { href, nav, start: log.length } : null;
      stack.push({ tag, nav });
      if (selfClosed) {
        closeA();
        stack.pop();
      }
      continue;
    }
    if (HEADING_TAGS.has(tag)) cap = { tag, start: log.length };
    if (selfClosed) continue;
    const autoclose = AUTO_CLOSE[tag];
    if (autoclose) {
      while (stack.length && autoclose.includes(stack[stack.length - 1].tag)) stack.pop();
    }
    const role = attr(attrs, "role").toLowerCase();
    const structural = NAV_TAGS.has(tag);
    const nav = inNav() || structural || NAV_ROLES.has(role) || NAV_ATTR_RX.test(`${attr(attrs, "class")} ${attr(attrs, "id")}`);
    if (structural) navFound = true;
    stack.push({ tag, nav });
  }
  if (last < src.length) pushText(src.slice(last));
  closeA();

  body = body.replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);
  bodyNoLinks = bodyNoLinks.replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);
  const words = countWords(body);
  return {
    url: pageUrl,
    title,
    h1,
    headings,
    body,
    bodyNoLinks,
    words,
    linkDensity: words ? linkWords / words : 0,
    kind: pageKindOf(pageUrl, words, words ? linkWords / words : 0),
    navFound,
    links,
  };
}

const SERVICE_LAST_EXACT = new Set([
  "vhod", "login", "signin", "korzina", "cart", "checkout", "dostavka", "delivery", "shipping", "oplata", "payment", "pay",
  "faq", "voprosy", "vopros-otvet", "poisk", "search", "sitemap", "karta-sayta", "karta-saita", "o-kompanii", "o-nas", "about",
  "privacy", "consent", "cookies", "terms", "usloviya", "profile", "kabinet", "wishlist", "my-account", "sravnenie", "compare",
  "kontakty", "contact", "contacts", "svyaz", "politika", "oferta", "dogovor", "soglasie", "rekvizity", "garantii", "vozvrat",
]);
const SERVICE_LAST_PREFIX = ["politika", "oferta", "dogovor", "soglasie", "rekvizit", "vozvrat", "korzin", "wishlist", "izbrann", "registrac", "vosstanovlen", "lichnyj-kabinet"];
const LIST_LAST = new Set([
  "catalog", "katalog", "shop", "magazin", "price", "prices", "ceny", "tseny", "produkciya", "products", "news", "novosti", "blog",
  "stati", "articles", "archive", "photo", "gallery", "video", "karta-sayta", "karta-saita", "sitemap", "poisk", "search",
]);
const LIST_ANY = new Set(["category", "categories", "tag", "tags", "product-category", "page", "author", "authors", "filter"]);

/** Тип страницы, который виден по одному адресу; null — адрес обычный, тип решит текст страницы */
function kindByUrl(url: string): PageKind | null {
  let path = "/";
  try {
    path = new URL(url).pathname.replace(/\/+$/, "") || "/";
  } catch {
    /* оставляем корень */
  }
  const segs = path.toLowerCase().split("/").filter(Boolean);
  const last = segs[segs.length - 1] || "";
  const short = segs.length <= 2;
  if (short && (SERVICE_LAST_EXACT.has(last) || SERVICE_LAST_PREFIX.some((p) => last.startsWith(p)))) return "service";
  if (segs.some((s) => LIST_ANY.has(s)) || (short && LIST_LAST.has(last))) return "list";
  return null;
}

/** Тип страницы по адресу, объёму текста и плотности ссылок */
export function pageKindOf(url: string, words: number, linkDensity: number): PageKind {
  const byUrl = kindByUrl(url);
  if (byUrl) return byUrl;
  return linkDensity > 0.5 || words < 120 ? "list" : "content";
}

// ─── Тема страницы ───────────────────────────────────────────────────────────

const RU_SUFFIXES = ["иями", "ями", "иях", "ами", "ого", "его", "ому", "ему", "ыми", "ими", "ать", "ять", "ить", "еть", "ых", "их", "ах", "ях", "ов", "ев", "ей", "ой", "ый", "ий", "ая", "яя", "ое", "ые", "ую", "юю", "ом", "ем", "ам", "ям", "ие", "ся", "сь", "и", "ы", "а", "я", "о", "е", "у", "ю", "ь", "й"];

/** Грубая основа слова: одно окончание, чтобы «страницы» и «страница» совпали */
function stem(word: string): string {
  if (/^[a-z]+$/.test(word)) {
    for (const [suf, min] of [["ing", 5], ["ed", 5], ["es", 4], ["s", 4]] as const) {
      if (word.endsWith(suf) && word.length - suf.length >= min) return word.slice(0, -suf.length);
    }
    return word;
  }
  for (const suf of RU_SUFFIXES) {
    if (word.endsWith(suf) && word.length - suf.length >= 4) return word.slice(0, -suf.length);
  }
  return word;
}

/** Основы слов, которые ничего не говорят о теме страницы (запись — словарной формой) */
const TOPIC_STOP = new Set(
  (
    "какой какое которая которые который зачем почему когда только самый самый лучший простой основной главный быстрый " +
    "правило способ пример итог вывод важный полезный возможно возможность нужно стоит делает делают помогает помогают позволяет позволяют " +
    "работает работают означает значит например среди другой также поэтому иногда очень более менее каждый любой чтобы через " +
    "после сегодня сейчас заключение результат особенность функция возможность преимущество рекомендация совет ответ вопрос " +
    "ошибка помощь сайт страница ссылка ссылки ссылка инструмент сервис платформа приложение программа анализ обзор отзыв " +
    "сравнение отличие разница компания россия бизнес услуга руководство инструкция новость статья блог выбрать заказ купить " +
    "стоимость сколько регистрация вход кабинет бесплатно онлайн материал данные версия форма должен наш ваш ваши свои весь " +
    "слово слова числа число время такое таким такими именно просто совсем почти слишком всегда никогда обычно часто сначала " +
    "затем потом ведь между кроме включая относится относятся касается касаются требуется подходят выглядит происходят называется " +
    "называют используется используют приходится остается остаются находится находятся включает включают считается считают " +
    "выступает получить получите наличие вместо вместе работа работу работы работ отличается отличаются отличает отличают " +
    "входит входят входящие нужно важно важно главное основное просто сложно достаточно действительно реально обычно " +
    "полный полная основные быстрый простой важный главный полезный большой " +
    "большая большое небольшой новый новая новое первый первая первое последний последние любой любое само самое сами " +
    "this that with from your have will what when where which should about best free guide more read full complete need know here"
  )
    .split(" ")
    .map(stem),
);

/** Аббревиатуры (SEO, GEO, API, ИКС) тематику задают, хотя короче четырёх букв */
const ACRONYM_RX = /^[A-ZА-ЯЁ]{2,5}$/;

function topicWords(text: string): Set<string> {
  const out = new Set<string>();
  for (const raw of text.replace(/ё/g, "е").split(/[^\p{L}\p{N}]+/u)) {
    if (ACRONYM_RX.test(raw)) {
      if (!TOPIC_STOP.has(raw)) out.add(raw);
      continue;
    }
    const w = raw.toLowerCase();
    if (w.length < 4) continue;
    const s = stem(w);
    if (s.length >= 4 && !TOPIC_STOP.has(s)) out.add(s);
  }
  return out;
}

/** Тема-слово, на которое можно опереться в анкоре: длинная основа или аббревиатура */
const strongWord = (s: string) => s.length >= 5 || ACRONYM_RX.test(s);

/** Заголовок без имени сайта: часть до «|», тире или точки-разделителя */
function cleanTitle(raw: string): string {
  const t = raw.replace(/\s+/g, " ").trim();
  const parts = t.split(/\s[|]\s|\s·\s|\s—\s|\s–\s/);
  return (parts[0] || t).slice(0, 200);
}

/** Последний сегмент адреса словами — только кириллица: транслит тему не раскрывает */
function slugText(url: string): string {
  let last = "";
  try {
    last = decodeURIComponent(url.split("?")[0].replace(/\/+$/, "").split("/").pop() || "");
  } catch {
    last = "";
  }
  return last
    .split(/[-_]+/)
    .filter((w) => /\p{Script=Cyrillic}/u.test(w))
    .join(" ");
}

function topicOf(p: Pick<Page, "title" | "h1" | "url" | "headings">, headings: boolean): Set<string> {
  return topicWords(`${cleanTitle(p.title)} ${p.h1} ${slugText(p.url)} ${headings ? p.headings.join(" ") : ""}`);
}

/** Главная страница в сироты и цели не попадает: на неё всегда есть ссылка из шапки */
const isRoot = (u: string) => /^https?:\/\/[^/]+\/?$/i.test(u);

// ─── Карта сайта и обход ─────────────────────────────────────────────────────

async function readSitemap(origin: string): Promise<{ urls: string[]; declared: boolean; files: number }> {
  const own = (u: string) => hostOf(u) === hostOf(origin);
  const queue: string[] = [];
  let declared = false;
  const robotsTxt = await fetchText(`${origin}/robots.txt`).catch(() => null);
  if (robotsTxt) {
    const listed = parseRobots(robotsTxt).sitemaps.filter(own);
    if (listed.length) {
      declared = true;
      queue.push(...listed.slice(0, 5));
    }
  }
  if (!queue.length) queue.push(`${origin}/sitemap.xml`);
  const seenFiles = new Set<string>();
  const urls: string[] = [];
  while (queue.length && seenFiles.size < 60) {
    const file = queue.shift()!;
    if (seenFiles.has(file)) continue;
    seenFiles.add(file);
    const xml = await fetchText(file).catch(() => null);
    if (!xml) continue;
    const locs = [...xml.matchAll(/<loc>\s*([\s\S]*?)\s*<\/loc>/gi)].map((m) => m[1].trim().replace(/&amp;/g, "&"));
    if (/<sitemapindex/i.test(xml)) {
      queue.push(...locs.filter((l) => /^https?:/i.test(l)).slice(0, 30));
      continue;
    }
    urls.push(...locs);
  }
  return { urls, declared, files: seenFiles.size };
}

/** Из длинного списка — равномерно по всему списку, чтобы попали и последние разделы */
function pickEvenly(items: string[], limit: number): string[] {
  if (items.length <= limit) return items;
  const out: string[] = [];
  const used = new Set<number>();
  for (let i = 0; i < limit; i++) {
    const idx = Math.floor((i * items.length) / limit);
    if (!used.has(idx)) {
      used.add(idx);
      out.push(items[idx]);
    }
  }
  return out;
}

/** Текст с границей предложения на конце: точка ставится, только если её там ещё нет */
const withBreak = (s: string) => {
  if (!s) return s;
  const t = s.replace(/\s+$/, "");
  return /[.!?…:,;]$/.test(t) ? `${t} ` : `${t}. `;
};

async function fetchPage(url: string): Promise<Page | null> {
  const r = await fetchChain(url);
  if (r.error || r.status !== 200) return null;
  const type = r.headers["content-type"] || "";
  if (type && !/html|xml|text/i.test(type)) return null;
  const final = normalizeUrl(r.finalUrl, url) || url;
  return { requested: url, ...parsePage(r.html, final) };
}

const FILE_RX = /\.(pdf|jpg|jpeg|png|gif|webp|svg|zip|docx?|xlsx?|mp4|xml|json)$/i;

/**
 * Обход сайта: вся карта сайта, если она помещается в лимит; если карта больше лимита —
 * от главной по внутренним ссылкам, а остатком лимита — адреса карты, до которых по ссылкам
 * добраться нельзя. Без карты — от главной по ссылкам.
 */
export async function crawlSite(rawSite: string, opts: CrawlOptions = {}): Promise<Crawl | { error: string }> {
  let origin: string;
  try {
    const u = new URL(rawSite.trim().match(/^https?:\/\//i) ? rawSite.trim() : `https://${rawSite.trim()}`);
    if (!/^https?:$/.test(u.protocol)) throw new Error("scheme");
    origin = u.origin;
  } catch {
    return { error: "Некорректный адрес сайта" };
  }
  const budget = Math.min(Math.max(opts.maxPages ?? 150, 5), 1000);
  const deadline = Date.now() + (opts.timeBudgetMs ?? 150_000);
  const notes: string[] = [];
  const hosts = new Set([hostOf(origin)]);
  const internal = (u: string) => hosts.has(hostOf(u));

  const map = await readSitemap(origin);
  const focus = (opts.focusTargets || []).map((t) => normalizeUrl(t, origin)).filter((t): t is string => Boolean(t));
  const fromSitemap = map.urls.length > 0;
  let sitemap: string[] = [];
  if (fromSitemap) {
    for (const u of map.urls) {
      const h = hostOf(u);
      if (h) hosts.add(h);
    }
    sitemap = [...new Set(map.urls.map((u) => normalizeUrl(u, origin)).filter((u): u is string => Boolean(u) && internal(u!)))];
  } else {
    notes.push(
      map.declared
        ? "Карта сайта из robots.txt не открылась — обход начат с главной страницы по ссылкам"
        : "robots.txt и sitemap.xml не дали адресов — обход начат с главной страницы по ссылкам"
    );
  }
  const sitemapUrls = sitemap.length;
  const seeds = [...new Set([...focus, `${origin}/`])];
  let planned = fromSitemap ? sitemapUrls : 0;

  const pages: Page[] = [];
  const broken: string[] = [];
  let redirected = 0;
  let stopped: Crawl["stopped"] = "done";
  const seen = new Set<string>();
  /** адреса, которые уже запрашивали: открыты или не открылись */
  const tried = new Set<string>();
  const accept = (page: Page, requested: string) => {
    if (page.url !== requested) redirected++;
    if (seen.has(page.url)) return;
    seen.add(page.url);
    pages.push(page);
  };
  const overTime = () => {
    if (Date.now() <= deadline) return false;
    stopped = "time";
    return true;
  };
  /** остановка меняется внутри вложенных функций, поэтому читаем её через вызов */
  const state = (): Crawl["stopped"] => stopped;

  /** Готовый список адресов (вся карта или её остаток) — параллельно по 6 */
  async function openList(list: string[]) {
    let cursor = 0;
    await Promise.all(
      Array.from({ length: Math.min(6, list.length) }, async () => {
        while (cursor < list.length) {
          if (overTime()) return;
          const url = list[cursor++];
          tried.add(url);
          const page = await fetchPage(url);
          if (!page) {
            broken.push(url);
            continue;
          }
          accept(page, url);
        }
      })
    );
  }

  /** От затравочных адресов по внутренним ссылкам, уровень за уровнем, пока есть лимит.
   *  Внутри уровня первыми открываются страницы, на которые ведут ссылки из текста, затем найденные
   *  через меню, последними — адреса с параметрами: так в лимит попадает основная часть ссылок из текста */
  async function followLinks(): Promise<boolean> {
    let level: { to: string; nav: boolean; query: boolean }[] = seeds.map((to) => ({ to, nav: false, query: false }));
    let next: { to: string; nav: boolean; query: boolean }[] = [];
    const enqueued = new Set(seeds);
    const rest = () => level.length + next.length;
    const byKind = (a: { nav: boolean; query: boolean }, b: { nav: boolean; query: boolean }) =>
      Number(a.query) - Number(b.query) || Number(a.nav) - Number(b.nav);
    while (rest() > 0 && pages.length < budget) {
      if (overTime()) break;
      if (!level.length) {
        level = next.sort(byKind);
        next = [];
      }
      const batch = level.splice(0, Math.min(6, budget - pages.length));
      const got = await Promise.all(batch.map((x) => fetchPage(x.to)));
      got.forEach((page, i) => {
        tried.add(batch[i].to);
        if (!page) {
          broken.push(batch[i].to);
          return;
        }
        accept(page, batch[i].to);
        for (const l of page.links) {
          if (!internal(l.to) || FILE_RX.test(l.to) || enqueued.has(l.to) || tried.has(l.to)) continue;
          enqueued.add(l.to);
          next.push({ to: l.to, nav: l.nav, query: l.to.includes("?") });
        }
      });
    }
    // true — ссылки кончились раньше лимита: всё, что достижимо с затравок, открыто
    if (rest() > 0 && state() === "done") stopped = "pages";
    return rest() === 0;
  }

  if (fromSitemap && sitemapUrls <= budget) {
    await openList(sitemap);
  } else {
    const exhausted = await followLinks();
    if (fromSitemap && exhausted && state() === "done") {
      // до части адресов карты по ссылкам с главной не добраться: открываем их остатком лимита
      const rest = sitemap.filter((u) => !tried.has(u));
      if (rest.length) await openList(pickEvenly(rest, Math.max(0, budget - pages.length)));
    } else if (fromSitemap) {
      planned = sitemapUrls;
    }
  }

  if (!pages.length) return { error: "Не удалось загрузить ни одной страницы сайта" };

  const failed = broken.length;
  const kinds = { content: 0, list: 0, service: 0 };
  for (const p of pages) kinds[p.kind]++;
  const notTried = () => sitemap.filter((u) => !tried.has(u)).length;
  const complete = fromSitemap && state() === "done" && notTried() === 0;
  if (fromSitemap) {
    const src = map.declared ? "robots.txt" : "sitemap.xml";
    notes.push(`В карте сайта (${src}) ${sitemapUrls} адресов, открыто ${pages.length}`);
    if (!complete && state() === "done") {
      notes.push(
        `Карта сайта больше лимита: открыто всё, что достижимо с главной по ссылкам, и ещё часть адресов карты. ` +
          `Не проверено ${notTried()}: у кандидатов в сироты могут быть ссылки с них. ` +
          `Для точного результата нужен полный обход: число страниц не меньше ${sitemapUrls} (в кабинете)`
      );
    } else if (!complete) {
      notes.push(
        `Карта сайта больше лимита: обход шёл от главной по ссылкам и прерван. Сирот и оценки нет: на страницы могут ссылаться неоткрытые. ` +
          `Для точного результата нужен полный обход: число страниц не меньше ${sitemapUrls} (в кабинете)`
      );
    }
  }
  if (state() === "time") {
    notes.push(`Обход остановлен по времени: открыто ${pages.length} страниц. Увеличьте лимит страниц или повторите позже`);
  }
  if (!fromSitemap) {
    notes.push(
      "Без карты сайта сирот найти нельзя: обход идёт по ссылкам, и у каждой открытой страницы входящая уже есть. Оценка не выводится. Добавьте sitemap.xml и укажите его в robots.txt"
    );
  }
  if (failed) {
    const shown = broken.slice(0, 3).map((u) => u.replace(/^https?:\/\/[^/]+/, "")).join(", ");
    notes.push(`${failed} адресов не открылись или отдали не HTML: ${shown}${failed > 3 ? "…" : ""}`);
  }
  if (redirected) notes.push(`${redirected} адресов отдают редирект: в карте сайта должен стоять конечный адрес`);
  if (!pages.some((p) => p.navFound) && pages.length >= 3) notes.push("Шапка, подвал и меню не распознаны ни на одной странице: навигационные ссылки могли попасть в ссылки из текста");
  notes.push(`Страниц: текстовых ${kinds.content}, разделов и подборок ${kinds.list}, служебных ${kinds.service} (политика, контакты, корзина — сиротами не считаются)`);

  return { origin, hosts, pages, sitemapUrls, sitemap, fromSitemap, planned, failed, redirected, broken, stopped, complete, notes };
}

// ─── Аудит ───────────────────────────────────────────────────────────────────

function graphOf(crawl: Crawl) {
  const nav: InternalLinkEdge[] = [];
  const ctx: InternalLinkEdge[] = [];
  for (const p of crawl.pages) {
    const navSeen = new Set<string>();
    const ctxSeen = new Set<string>();
    for (const l of p.links) {
      if (!crawl.hosts.has(hostOf(l.to)) || l.to === p.url) continue;
      if (l.nav) {
        if (!navSeen.has(l.to)) {
          navSeen.add(l.to);
          nav.push({ from: p.url, to: l.to, anchor: l.anchor, nav: true });
        }
      } else if (!ctxSeen.has(l.to)) {
        ctxSeen.add(l.to);
        ctx.push({ from: p.url, to: l.to, anchor: l.anchor, nav: false });
      }
    }
  }
  const incoming = new Map<string, number>();
  /** кто уже ссылается на цель из текста (навигационные ссылки не в счёт) */
  const linkedFrom = new Map<string, Set<string>>();
  for (const e of ctx) {
    incoming.set(e.to, (incoming.get(e.to) || 0) + 1);
    if (!linkedFrom.has(e.to)) linkedFrom.set(e.to, new Set());
    linkedFrom.get(e.to)!.add(e.from);
  }
  return { nav, ctx, incoming, linkedFrom };
}

export function auditFromCrawl(crawl: Crawl): InternalLinksAudit {
  const { ctx, nav, incoming, linkedFrom } = graphOf(crawl);
  const pages = crawl.pages;
  const scanned = new Set(pages.map((p) => p.url));
  const content = pages.filter((p) => p.kind === "content" && !isRoot(p.url));
  const unlinked = content.filter((p) => !incoming.has(p.url)).map((p) => p.url);
  // адреса карты, которые не открывались: тип виден по адресу, ссылки с открытых страниц известны
  const broken = new Set(crawl.broken);
  const notOpened = crawl.sitemap.filter((u) => !scanned.has(u) && !isRoot(u) && !broken.has(u) && kindByUrl(u) === null);
  const candidates = [...unlinked, ...notOpened.filter((u) => !incoming.has(u))];
  // точный вывод — только по полному обходу; на неполном страницы без ссылок с открытых — кандидаты
  const orphans = crawl.complete ? candidates : [];
  const possibleOrphans = crawl.complete ? [] : candidates;
  const lowIncoming = content
    .filter((p) => incoming.get(p.url) === 1)
    .map((p) => ({ url: p.url, incoming: 1 }));
  const listsWithoutTextLinks = pages.filter((p) => p.kind === "list" && !incoming.has(p.url) && scanned.has(p.url)).length;
  const topTargets = [...incoming.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([url, n]) => ({ url, incoming: n }));
  const anchorsMap = new Map<string, number>();
  let genericAnchors = 0;
  for (const e of ctx) {
    const key = e.anchor.toLowerCase().trim();
    if (!key) continue;
    if (GENERIC_ANCHOR_RX.test(key)) genericAnchors++;
    anchorsMap.set(key, (anchorsMap.get(key) || 0) + 1);
  }
  const anchors = [...anchorsMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([anchor, count]) => ({ anchor, count }));

  const topicByPage = new Map(pages.map((p) => [p.url, topicOf(p, true)]));
  const wide = siteWideWords(pages, topicByPage);
  const suggestions: InternalLinksAudit["suggestions"] = [];
  for (const target of [...orphans, ...possibleOrphans].slice(0, 15)) {
    const targetPage = pages.find((p) => p.url === target);
    // у неоткрытого адреса заголовков нет — тему даёт только сам адрес
    const tw = targetPage ? topicByPage.get(target) || new Set<string>() : topicWords(slugText(target));
    const section = sectionOf(target);
    const best = tw.size
      ? relevantDonors(pages, target, tw, topicByPage, linkedFrom.get(target) || new Set(), wide)
          .sort((a, b) => b.overlap.length - a.overlap.length || Number(sectionOf(b.page.url) === section) - Number(sectionOf(a.page.url) === section) || b.page.words - a.page.words)[0]
      : undefined;
    suggestions.push(
      best
        ? {
            target,
            donor: best.page.url,
            overlap: best.overlap,
            reason: `Та же тема: общие слова в заголовках — ${best.overlap.slice(0, 4).map((w) => `«${w}»`).join(", ")}. ${sectionOf(best.page.url) === section ? "Донор из того же раздела, " : "Донор "}ещё не ссылается на цель`,
          }
        : {
            target,
            donor: "",
            overlap: [],
            reason: targetPage
              ? "Страницы той же темы с текстом не нашлись: добавить ссылку можно только вручную"
              : "Адрес из карты сайта не открыт и тема по нему не видна: донора подберёт полный обход",
          }
    );
  }

  // Оценка структуры /100 (скилл internal-linking): −10 за сироту, −10 за раздел-остров; пол 0.
  // Выводится только по полному обходу: на неполном число сирот неизвестно
  let penalty = orphans.length * 10;
  const sections = new Map<string, Set<string>>();
  for (const p of pages) {
    const key = sectionOf(p.url) || "/";
    if (!sections.has(key)) sections.set(key, new Set());
    sections.get(key)!.add(p.url);
  }
  for (const [sec, set] of sections) {
    if (set.size < 2 || sec === "/") continue;
    const linkedInside = ctx.some((e) => (sectionOf(e.from) || "/") === sec && (sectionOf(e.to) || "/") === sec);
    if (!linkedInside) penalty += 10;
  }
  const score = crawl.complete ? Math.max(0, Math.min(100, 100 - penalty)) : null;

  return {
    site: crawl.origin,
    score,
    complete: crawl.complete,
    pagesScanned: pages.length,
    pagesFoundInSitemap: crawl.sitemapUrls,
    contentPages: content.length,
    listPages: pages.filter((p) => p.kind === "list").length,
    servicePages: pages.filter((p) => p.kind === "service").length,
    linksFound: nav.length + ctx.length,
    navigationLinks: nav.length,
    contextualLinks: ctx.length,
    navPages: pages.filter((p) => p.navFound).length,
    genericAnchors,
    orphans,
    possibleOrphans,
    lowIncoming,
    topTargets,
    anchors,
    suggestions,
    listsWithoutTextLinks,
    notes: crawl.notes,
  };
}

/** Слова из заголовков половины текстовых страниц сайта: тему не различают («продвижение» на сайте про продвижение) */
function siteWideWords(pages: Page[], topicByPage: Map<string, Set<string>>): Set<string> {
  const count = new Map<string, number>();
  let n = 0;
  for (const p of pages) {
    if (p.kind !== "content" || isRoot(p.url)) continue;
    n++;
    for (const w of topicByPage.get(p.url) || []) count.set(w, (count.get(w) || 0) + 1);
  }
  const out = new Set<string>();
  if (n < 5) return out;
  for (const [w, c] of count) if (c / n >= 0.5) out.add(w);
  return out;
}

/** Доноры для цели: текстовые страницы той же темы, которые ещё не ссылаются на цель из текста */
function relevantDonors(
  pages: Page[],
  target: Page | string,
  targetWords: Set<string>,
  topicByPage: Map<string, Set<string>>,
  linkedFrom: Set<string>,
  siteWide: Set<string>
): { page: Page; overlap: string[] }[] {
  const targetUrl = typeof target === "string" ? target : target.url;
  const words = [...targetWords].filter((w) => !siteWide.has(w));
  const out: { page: Page; overlap: string[] }[] = [];
  for (const p of pages) {
    if (p.kind !== "content" || p.words < 250 || p.url === targetUrl || linkedFrom.has(p.url)) continue;
    const overlap = words.filter((w) => topicByPage.get(p.url)?.has(w));
    const relevant = overlap.length >= 1 && (words.length <= 2 || overlap.length / words.length >= 0.3);
    if (relevant) out.push({ page: p, overlap });
  }
  return out;
}

export async function auditInternalLinks(rawSite: string, opts: CrawlOptions = {}): Promise<InternalLinksAudit | { error: string }> {
  const crawl = await crawlSite(rawSite, opts);
  if ("error" in crawl) return crawl;
  return auditFromCrawl(crawl);
}

// ─── Кампания по скиллу internal-linking ────────────────────────────────────
// Анкор = ДОСЛОВНАЯ подстрока текста донора вне существующих ссылок, гейт валидации:
// донор той же темы и ещё не ссылается на цель; ≤3 ссылок с донора; ≤3 входящих
// предложений на цель; один анкор ≤2 раз на кампанию; анкор не общий («подробнее»).

export type CampaignLink = {
  donor: string;
  anchor: string;
  target: string;
  targetTitle: string;
  reason: string;
  /** предложение донора, в которое встаёт анкор */
  context: string;
  overlap: string[];
};

export type LinkCampaign = {
  site: string;
  targetsConsidered: number;
  links: CampaignLink[];
  rejected: { target: string; reason: string }[];
  anchorsUsed: { anchor: string; count: number }[];
  notes: string[];
};

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const SEP = "(?:[\\s\\u00A0]+|[,;:\\-–—][\\s\\u00A0]*)";

/** Первое вхождение словосочетания в тексте: без флага g, иначе match() не вернёт индекс */
function phraseRx(phrase: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${phrase.split(" ").map(esc).join(SEP)})(?![\\p{L}\\p{N}])`, "iu");
}

/** Слово, которым анкор может начинаться и заканчиваться: длинная основа или аббревиатура, не общее и не сквозное */
function strongContent(word: string, siteWide: Set<string>): boolean {
  if (ACRONYM_RX.test(word)) return !TOPIC_STOP.has(word) && !siteWide.has(word);
  const s = stem(word.toLowerCase().replace(/ё/g, "е"));
  return s.length >= 5 && !TOPIC_STOP.has(s) && !siteWide.has(s);
}

/** Словосочетания 2–5 слов из title и H1 цели: начинаются и заканчиваются тема-словом, не общие («подробнее»).
 *  Подзаголовки цели источником не служат: фраза из них говорит о части страницы, а не о ней самой. */
function anchorCandidates(target: Page, siteWide: Set<string>): string[] {
  const sources = [cleanTitle(target.title), target.title.split(/[:|—–]/)[0], target.h1].filter(Boolean);
  const seen = new Set<string>();
  const out: { phrase: string; topics: number; len: number }[] = [];
  for (const src of sources) {
    const words = src
      .split(/\s+/)
      .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
      .filter((w) => /\p{L}|\p{N}/u.test(w));
    for (let n = 5; n >= 2; n--) {
      for (let i = 0; i + n <= words.length; i++) {
        const phrase = words.slice(i, i + n).join(" ");
        if (seen.has(phrase.toLowerCase())) continue;
        seen.add(phrase.toLowerCase());
        if (!strongContent(words[i], siteWide) || !strongContent(words[i + n - 1], siteWide)) continue;
        const topics = [...topicWords(phrase)].filter((w) => strongWord(w) && !siteWide.has(w)).length;
        if (!topics || GENERIC_ANCHOR_RX.test(phrase) || /^\d/.test(phrase)) continue;
        out.push({ phrase, topics, len: n });
      }
    }
  }
  return out.sort((a, b) => b.topics - a.topics || Math.abs(a.len - 3) - Math.abs(b.len - 3) || a.len - b.len).map((x) => x.phrase);
}

/** Предложение, в которое попадает найденное словосочетание */
function sentenceAround(text: string, index: number, length: number): string {
  let start = index;
  let steps = 0;
  while (start > 0 && !/[.!?…]\s/.test(text.slice(start - 1, start + 1)) && steps++ < 220) start--;
  let end = index + length;
  steps = 0;
  while (end < text.length && !/[.!?…](?:\s|$)/.test(text.slice(end, end + 2)) && steps++ < 220) end++;
  return text.slice(start, end).trim().slice(0, 260);
}

export function campaignFromCrawl(crawl: Crawl, focusTargets: string[] = []): LinkCampaign {
  const pages = crawl.pages;
  const audit = auditFromCrawl(crawl);
  const { incoming, linkedFrom } = graphOf(crawl);
  const topicByPage = new Map(pages.map((p) => [p.url, topicOf(p, true)]));
  const siteWide = siteWideWords(pages, topicByPage);
  const byUrl = new Map(pages.map((p) => [p.url, p]));
  const focus = focusTargets.map((t) => normalizeUrl(t, crawl.origin)).filter((t): t is string => Boolean(t) && byUrl.has(t!));
  const orphanList = audit.orphans;
  // кандидаты в сироты на неполном обходе — тоже цели: ссылка с донора той же темы полезна в любом случае
  const candidateTargets = audit.possibleOrphans.filter((u) => byUrl.has(u));
  const lowList = audit.lowIncoming.map((x) => x.url);
  const listOrphans = pages.filter((p) => p.kind === "list" && !incoming.has(p.url) && !isRoot(p.url)).map((p) => p.url);
  const targetQueue = [...new Set([...focus, ...orphanList, ...candidateTargets, ...lowList, ...listOrphans])].slice(0, 20);

  const links: CampaignLink[] = [];
  const rejected: { target: string; reason: string }[] = [];
  const perDonor = new Map<string, number>();
  const perTarget = new Map<string, number>();
  const anchorUsage = new Map<string, number>();

  for (const targetUrl of targetQueue) {
    const target = byUrl.get(targetUrl)!;
    if ((perTarget.get(targetUrl) || 0) >= 3) continue;
    const targetWords = topicOf(target, false);
    const section = sectionOf(targetUrl);
    const alreadyLinked = linkedFrom.get(targetUrl) || new Set<string>();
    const topicDonors = relevantDonors(pages, target, targetWords, topicByPage, new Set(), siteWide);
    const allLinked = topicDonors.length > 0 && topicDonors.every((d) => alreadyLinked.has(d.page.url));
    const donors = topicDonors
      .filter((d) => !alreadyLinked.has(d.page.url))
      .sort(
        (a, b) =>
          b.overlap.length / Math.max(1, targetWords.size) - a.overlap.length / Math.max(1, targetWords.size) ||
          Number(sectionOf(b.page.url) === section) - Number(sectionOf(a.page.url) === section) ||
          (perDonor.get(a.page.url) || 0) - (perDonor.get(b.page.url) || 0)
      );
    let placed = 0;
    let anchorBusy = false;
    let donorBusy = false;
    const candidates = anchorCandidates(target, siteWide);
    for (const { page: donor, overlap } of donors) {
      if (placed >= 3 || (perTarget.get(targetUrl) || 0) >= 3) break;
      if ((perDonor.get(donor.url) || 0) >= 3) {
        donorBusy = true;
        continue;
      }
      for (const phrase of candidates) {
        if ((anchorUsage.get(phrase.toLowerCase()) || 0) >= 2) {
          anchorBusy = true;
          continue;
        }
        const rx = phraseRx(phrase);
        const m = donor.bodyNoLinks.match(rx);
        if (!m) continue;
        anchorUsage.set(phrase.toLowerCase(), (anchorUsage.get(phrase.toLowerCase()) || 0) + 1);
        links.push({
          donor: donor.url,
          anchor: m[0].replace(/\s+/g, " "),
          target: targetUrl,
          targetTitle: cleanTitle(target.title) || targetUrl,
          reason: `${incoming.has(targetUrl) ? `входящих из текста: ${incoming.get(targetUrl)}` : crawl.complete ? "сирота" : "ссылок из текста с открытых страниц нет"}; общие слова: ${overlap.slice(0, 3).map((w) => `«${w}»`).join(", ")}${sectionOf(donor.url) === section ? "; тот же раздел" : ""}`,
          context: sentenceAround(donor.bodyNoLinks, m.index ?? 0, m[0].length),
          overlap,
        });
        perDonor.set(donor.url, (perDonor.get(donor.url) || 0) + 1);
        perTarget.set(targetUrl, (perTarget.get(targetUrl) || 0) + 1);
        placed++;
        break;
      }
    }
    if (!placed) {
      rejected.push({
        target: targetUrl,
        reason:
          donors.length === 0
            ? allLinked
              ? "текстовые страницы той же темы уже ссылаются на цель из текста"
              : "нет текстовых страниц той же темы"
            : donorBusy && !anchorBusy
              ? "у тематических доноров уже по три ссылки в этой кампании"
              : anchorBusy
                ? "подходящие анкоры уже использованы дважды, остальных словосочетаний из заголовка цели в текстах доноров нет"
                : "на тематических страницах нет дословных словосочетаний из заголовка цели вне существующих ссылок",
      });
    }
  }

  return {
    site: crawl.origin,
    targetsConsidered: targetQueue.length,
    links,
    rejected,
    anchorsUsed: [...anchorUsage.entries()].map(([anchor, count]) => ({ anchor, count })),
    notes: crawl.notes,
  };
}

export async function buildLinkCampaign(
  rawSite: string,
  opts: CrawlOptions = {}
): Promise<(LinkCampaign & { audit: InternalLinksAudit }) | { error: string }> {
  const crawl = await crawlSite(rawSite, opts);
  if ("error" in crawl) return crawl;
  return { ...campaignFromCrawl(crawl, opts.focusTargets), audit: auditFromCrawl(crawl) };
}
