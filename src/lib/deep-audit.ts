import { analyze } from "./humanizer";
import { parsePage } from "./internal-links";
import { fetchChain } from "./public-tools";

export type DeepPage = {
  url: string;
  status: number;
  ms: number;
  /** слова основного текста — без шапки, подвала и меню */
  words: number;
  h1: number;
  h2: number;
  questions: number;
  tables: number;
  noindex: boolean;
  canonical: string;
  schema: string[];
  humanHits: number;
  firstParagraphWords: number;
  titleLen: number;
  descLen: number;
  title: string;
  h1Text: string;
  kind: "content" | "list" | "service";
};

export type DeepAction = {
  priority: "P0" | "P1" | "P2";
  title: string;
  evidence: string;
  action: string;
  verify: string;
};

export type DeepAudit = {
  pages: DeepPage[];
  summary: {
    pages: number;
    avgWords: number;
    thinPages: number;
    withoutH1: number;
    noindexPages: number;
    canonicalMismatch: number;
    humanHits: number;
    questionsPages: number;
    tablesPages: number;
    llms: { status: number; bytes: number };
    slowPages: number;
    avgMs: number;
    missingTitle: number;
    missingDesc: number;
    pagesWithSchema: number;
  };
  schema: { found: string[]; missing: string[] };
  cannibalization: { a: string; b: string; overlap: number }[];
  geo: { score: number; aiBots: { bot: string; allowed: boolean | null }[]; llmsStatus: number; llmsBytes: number; questionsPages: number; tablesPages: number; schema: string[] };
  indexing: { sitemapUrls: number; checked: number; noindex: number; canonicalMismatch: number; indexable: number; note: string };
  /** Толщина и повторы текста: считается по текстовым страницам, без меню и подвала */
  content: {
    contentPages: number;
    listPages: number;
    servicePages: number;
    thinPages: number;
    thinShare: number;
    thinList: { url: string; words: number }[];
    /** повторяющиеся отрывки (по два соседних предложения) на разных страницах, без шаблонных */
    repeatedPassages: number;
    pagesWithRepeats: number;
    repeatShare: number;
    repeatExamples: { text: string; pages: number; urls: string[] }[];
    templatePassages: number;
    /** страницы-дубли: больше половины отрывков совпадает */
    duplicatePairs: { a: string; b: string; similarity: number }[];
    duplicateTitles: { title: string; pages: number; urls: string[] }[];
    duplicateH1: number;
  };
  businessCase: { available: boolean; needs: string[]; note: string };
  actions: DeepAction[];
};

const clean = (html: string) => html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const heads = (html: string, t: string) => [...html.matchAll(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`, "gi"))].map((m) => clean(m[1])).filter(Boolean);
const ldTypes = (html: string) => {
  const found = new Set<string>();
  const walk = (v: unknown) => {
    if (!v) return;
    if (Array.isArray(v)) return v.forEach(walk);
    if (typeof v === "object") {
      const o = v as Record<string, unknown>;
      if (typeof o["@type"] === "string") found.add(o["@type"] as string);
      Object.values(o).forEach(walk);
    }
  };
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(m[1])); } catch { /* ignore */ }
  }
  return [...found];
};

/** Запрос идёт через общую цепочку: внутренние адреса не запрашиваются, каждый переход проверяется */
async function get(url: string) {
  const t0 = performance.now();
  try {
    const r = await fetchChain(url);
    if (r.error) return { url, status: 0, body: "", ms: Math.round(performance.now() - t0) };
    return { url, status: r.status, body: r.html, ms: Math.round(performance.now() - t0) };
  } catch {
    return { url, status: 0, body: "", ms: Math.round(performance.now() - t0) };
  }
}

async function sitemapUrls(origin: string): Promise<string[]> {
  for (const path of ["/sitemap.xml", "/wp-sitemap.xml", "/sitemap_index.xml"]) {
    const r = await get(origin + path);
    if (r.status !== 200 || !r.body.includes("<loc>")) continue;
    const locs = [...r.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
    const isIndex = r.body.includes("<sitemapindex");
    if (!isIndex) return locs;
    const out: string[] = [];
    for (const sm of locs.slice(0, 4)) {
      const sub = await get(sm);
      out.push(...[...sub.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim()));
      await new Promise((res) => setTimeout(res, 120));
    }
    if (out.length) return out;
  }
  return [];
}

const tokens = (s: string) => new Set(s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).filter((w) => w.length > 3));

const normText = (s: string) => s.toLowerCase().replace(/ё/g, "е").replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim();

/** Русская форма слова по числу: 1 страница, 2 страницы, 5 страниц. */
function plural(n: number, one: string, few: string, many: string) {
  const a = n % 10;
  const b = n % 100;
  if (a === 1 && b !== 11) return one;
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
  return many;
}

const nWord = (n: number, one: string, few: string, many: string) => `${n} ${plural(n, one, few, many)}`;
const pagesGen = (n: number) => plural(n, "страницы", "страниц", "страниц");

/**
 * Толщина и повторы текста — только по текстовым страницам и основному тексту.
 * Отрывок — два соседних предложения: по одному предложению совпадения случайны.
 * Текст, который повторяется на половине страниц и больше, — шаблон (подпись, дисклеймер), а не дубль.
 */
export function analyzeContent(ok: DeepPage[], sentencesOf: Map<string, string[]>): DeepAudit["content"] {
  const contentPages = ok.filter((p) => p.kind === "content");
  const thinList = contentPages
    .filter((p) => p.words < 300)
    .map((p) => ({ url: p.url, words: p.words }))
    .sort((a, b) => a.words - b.words);
  const thinShare = contentPages.length ? thinList.length / contentPages.length : 0;

  const pagesByPassage = new Map<string, Set<string>>();
  const passagesOf = new Map<string, Set<string>>();
  /** как отрывок выглядит в тексте страницы — для показа пользователю (ключ — нормализованный) */
  const rawOf = new Map<string, string>();
  for (const p of contentPages) {
    const pairs = (sentencesOf.get(p.url) || []).map((s) => ({ norm: normText(s), raw: s.trim() })).filter((x) => x.norm);
    const own = new Set<string>();
    for (let i = 0; i + 1 < pairs.length; i++) {
      const key = `${pairs[i].norm} ${pairs[i + 1].norm}`.slice(0, 400);
      if (key.length < 80) continue;
      own.add(key);
      if (!rawOf.has(key)) rawOf.set(key, `${pairs[i].raw} ${pairs[i + 1].raw}`);
      if (!pagesByPassage.has(key)) pagesByPassage.set(key, new Set());
      pagesByPassage.get(key)!.add(p.url);
    }
    passagesOf.set(p.url, own);
  }
  const isTemplate = (set: Set<string>) => set.size >= 5 && set.size >= contentPages.length * 0.5;
  const repeated = new Set<string>();
  const repeatsOnPage = new Map<string, number>();
  let templatePassages = 0;
  for (const [key, set] of pagesByPassage) {
    if (isTemplate(set)) {
      templatePassages++;
      continue;
    }
    if (set.size < 2) continue;
    repeated.add(key);
    for (const u of set) repeatsOnPage.set(u, (repeatsOnPage.get(u) || 0) + 1);
  }
  // страница «с повторами», если на ней повторяются минимум три предложения подряд
  const pagesWithRepeats = [...repeatsOnPage.values()].filter((n) => n >= 2).length;
  const repeatShare = contentPages.length ? pagesWithRepeats / contentPages.length : 0;
  const repeatExamples = [...repeated]
    .map((key) => ({ text: rawOf.get(key) || key, pages: pagesByPassage.get(key)!.size, urls: [...pagesByPassage.get(key)!].slice(0, 2) }))
    .sort((a, b) => b.pages - a.pages)
    .slice(0, 5)
    .map((e) => ({ text: e.text.slice(0, 220), pages: e.pages, urls: e.urls }));

  // страницы-дубли: больше половины отрывков одной страницы лежит и на другой
  const duplicatePairs: DeepAudit["content"]["duplicatePairs"] = [];
  for (let i = 0; i < contentPages.length && duplicatePairs.length < 20; i++) {
    for (let j = i + 1; j < contentPages.length && duplicatePairs.length < 20; j++) {
      const a = passagesOf.get(contentPages[i].url) || new Set<string>();
      const b = passagesOf.get(contentPages[j].url) || new Set<string>();
      if (Math.min(a.size, b.size) < 5) continue;
      const shared = [...a].filter((k) => b.has(k)).length;
      const similarity = shared / Math.min(a.size, b.size);
      if (similarity >= 0.5) duplicatePairs.push({ a: contentPages[i].url, b: contentPages[j].url, similarity: Math.round(similarity * 100) });
    }
  }
  const byTitle = new Map<string, string[]>();
  const byH1 = new Map<string, string[]>();
  for (const p of ok) {
    const t = normText(p.title);
    const h = normText(p.h1Text);
    if (t) byTitle.set(t, [...(byTitle.get(t) || []), p.url]);
    if (h) byH1.set(h, [...(byH1.get(h) || []), p.url]);
  }
  const duplicateTitles = [...byTitle.entries()]
    .filter(([, urls]) => urls.length > 1)
    .map(([title, urls]) => ({ title, pages: urls.length, urls: urls.slice(0, 3) }))
    .sort((a, b) => b.pages - a.pages)
    .slice(0, 10);

  return {
    contentPages: contentPages.length,
    listPages: ok.filter((p) => p.kind === "list").length,
    servicePages: ok.filter((p) => p.kind === "service").length,
    thinPages: thinList.length,
    thinShare,
    thinList: thinList.slice(0, 30),
    repeatedPassages: repeated.size,
    pagesWithRepeats,
    repeatShare,
    repeatExamples,
    templatePassages,
    duplicatePairs,
    duplicateTitles,
    duplicateH1: [...byH1.values()].filter((urls) => urls.length > 1).length,
  };
}

/** Из длинного списка — равномерно по всему списку */
function spreadEvenly(items: string[], limit: number): string[] {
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

/** Полный аудит: контент, humanizer, каннибализация, schema, AEO. Только измеренное. */
export async function deepAudit(rawSite: string, opts: { maxPages?: number; onPage?: (page: DeepPage, index: number, total: number) => void } = {}): Promise<DeepAudit> {
  const origin = new URL(rawSite.match(/^https?:\/\//i) ? rawSite : `https://${rawSite}`).origin;
  const maxPages = Math.min(Math.max(opts.maxPages ?? 5000, 3), 5000);

  const sitemap = await sitemapUrls(origin);
  const pool = [...new Set(sitemap)].filter((u) => !/\.(jpg|jpeg|png|webp|svg|pdf|xml|zip)$/i.test(u));
  const rest = pool.filter((u) => u.replace(/\/$/, "") !== origin);
  // когда адресов больше лимита — равномерно по всей карте, а не первые подряд: иначе выборка из одного раздела
  const sample = [origin + "/", ...(rest.length > maxPages - 1 ? spreadEvenly(rest, maxPages - 1) : rest)];

  const pages: DeepPage[] = [];
  /** предложения основного текста по страницам — для поиска повторов */
  const sentencesOf = new Map<string, string[]>();
  const emptyPage = (url: string, status: number, ms: number): DeepPage => ({ url, status, ms, words: 0, h1: 0, h2: 0, questions: 0, tables: 0, noindex: false, canonical: "", schema: [], humanHits: 0, firstParagraphWords: 0, titleLen: 0, descLen: 0, title: "", h1Text: "", kind: "list" });

  async function probe(url: string): Promise<DeepPage> {
    const r = await get(url);
    if (r.status !== 200) return emptyPage(url, r.status, r.ms);
    // основной текст — без шапки, подвала и меню: иначе тонкая страница набирает слова из меню
    const parsed = parsePage(r.body, url);
    const text = parsed.body || clean(r.body);
    const h2 = heads(r.body, "h2");
    const paras = [...r.body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => clean(m[1])).filter((t) => t.length > 40);
    const title = parsed.title || (r.body.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "";
    const desc = (r.body.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)/i) || [])[1] || "";
    sentencesOf.set(
      url,
      text
        .split(/(?<=[.!?…])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 40)
    );
    return {
      url,
      status: r.status,
      ms: r.ms,
      words: parsed.words || text.split(/\s+/).filter(Boolean).length,
      h1: heads(r.body, "h1").length,
      h2: h2.length,
      questions: h2.filter((h) => h.includes("?")).length,
      tables: (r.body.match(/<table/gi) || []).length,
      noindex: /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(r.body),
      canonical: (r.body.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)/i) || [])[1] || "",
      schema: ldTypes(r.body),
      humanHits: analyze(text, false).totalHits,
      firstParagraphWords: (paras[0] || "").split(/\s+/).filter(Boolean).length,
      titleLen: clean(title).length,
      descLen: clean(desc).length,
      title: clean(title),
      h1Text: parsed.h1,
      kind: parsed.kind,
    };
  }

  // Параллельно по 5 страниц: 200 URL укладываются в минуту вместо часа.
  const BATCH = 8;
  for (let i = 0; i < sample.length; i += BATCH) {
    const chunk = await Promise.all(sample.slice(i, i + BATCH).map(probe));
    for (const page of chunk) {
      pages.push(page);
      opts.onPage?.(page, pages.length, sample.length);
    }
    await new Promise((res) => setTimeout(res, 120));
  }

  const ok = pages.filter((p) => p.status === 200);
  const words = ok.map((p) => p.words).sort((a, b) => a - b);
  const avgWords = words.length ? Math.round(words.reduce((s, n) => s + n, 0) / words.length) : 0;

  const cannibalization: DeepAudit["cannibalization"] = [];
  for (let i = 0; i < ok.length; i++) {
    for (let j = i + 1; j < ok.length; j++) {
      const a = tokens(ok[i].url + " " + ok[i].schema.join(" "));
      const b = tokens(ok[j].url + " " + ok[j].schema.join(" "));
      if (!a.size || !b.size) continue;
      const inter = [...a].filter((w) => b.has(w)).length;
      const union = new Set([...a, ...b]).size;
      const overlap = Math.round((inter / union) * 100);
      if (overlap >= 45) cannibalization.push({ a: ok[i].url, b: ok[j].url, overlap });
    }
  }

  const found = [...new Set(ok.flatMap((p) => p.schema))];
  const wanted = ["Organization", "WebSite", "BreadcrumbList", "Article", "Product", "Offer", "FAQPage"];
  const missing = wanted.filter((t) => !found.includes(t));

  const llms = await get(origin + "/llms.txt");
  const robotsRes = await get(origin + "/robots.txt");
  const aiBots = ["GPTBot", "ClaudeBot", "PerplexityBot", "YandexBot", "Googlebot", "Applebot-Extended"].map((bot) => {
    const block = new RegExp(`User-agent:\\s*${bot}[\\s\\S]*?(?=\\nUser-agent:|$)`, "i").exec(robotsRes.body)?.[0] || "";
    if (!block) return { bot, allowed: null };
    return { bot, allowed: !/Disallow:\s*\/\s*$/m.test(block) };
  });
  const humanHits = ok.reduce((s, p) => s + p.humanHits, 0);
  const noH1 = ok.filter((p) => p.h1 !== 1).length;
  const noindex = ok.filter((p) => p.noindex).length;
  const canonMismatch = ok.filter((p) => p.canonical && p.canonical.replace(/\/$/, "") !== p.url.replace(/\/$/, "")).length;

  // ── Толщина и повторы текста ──
  const content = analyzeContent(ok, sentencesOf);
  const { contentPages, thinPages: thin, thinList, pagesWithRepeats, repeatedPassages, duplicatePairs, duplicateTitles } = content;

  const actions: DeepAction[] = [];
  const withQuestions = ok.filter((p) => p.questions > 0).length;
  const noTitle = ok.filter((p) => p.titleLen === 0).length;
  const noDesc = ok.filter((p) => p.descLen === 0).length;

  if (thin > 0) actions.push({ priority: "P1", title: `Тонкие страницы: ${thin}`, evidence: `${thin} из ${contentPages} ${plural(contentPages, "текстовой страницы", "текстовых страниц", "текстовых страниц")} короче 300 слов (без учёта меню и подвала)`, action: "Дополнить фактами, цифрами и таблицей или склеить с релевантной страницей", verify: "Повторный аудит: thinPages = 0" });
  if (pagesWithRepeats > 0) actions.push({ priority: "P1", title: `Повторы текста: ${nWord(pagesWithRepeats, "страница", "страницы", "страниц")}`, evidence: `${pagesWithRepeats} из ${contentPages} ${plural(contentPages, "текстовой страницы", "текстовых страниц", "текстовых страниц")} повторяют отрывки других страниц (${nWord(repeatedPassages, "отрывок", "отрывка", "отрывков")})`, action: "Оставить текст на одной странице, на остальных заменить или сослаться на неё", verify: "Повторный аудит: pagesWithRepeats = 0" });
  if (duplicatePairs.length) actions.push({ priority: "P1", title: `Похожие страницы: ${nWord(duplicatePairs.length, "пара", "пары", "пар")}`, evidence: duplicatePairs.slice(0, 3).map((d) => `${d.a} ↔ ${d.b} (${d.similarity}%)`).join("; "), action: "Оставить одну страницу, на другой — 301 или уникальный текст", verify: "Повторный аудит: duplicatePairs пусто" });
  if (duplicateTitles.length) actions.push({ priority: "P1", title: `Одинаковые title: ${duplicateTitles.length}`, evidence: duplicateTitles.slice(0, 3).map((d) => `«${d.title.slice(0, 60)}» × ${d.pages}`).join("; "), action: "У каждого адреса — свой title с ключом страницы", verify: "Повторный аудит: duplicateTitles пусто" });
  if (noH1 > 0) actions.push({ priority: "P1", title: `H1 не один: ${nWord(noH1, "страница", "страницы", "страниц")}`, evidence: `У ${noH1} ${pagesGen(noH1)} H1 отсутствует или их несколько`, action: "Оставить один H1, остальные понизить до H2", verify: "Повторный аудит: withoutH1 = 0" });
  if (noindex > 0) actions.push({ priority: "P0", title: `noindex на ${noindex} ${plural(noindex, "странице", "страницах", "страницах")}`, evidence: `Мета robots закрывает ${noindex} из ${ok.length} ${pagesGen(ok.length)}`, action: "Снять noindex, если страница должна ранжироваться", verify: "Проверка HTML и «Страницы в поиске»" });
  if (canonMismatch > 0) actions.push({ priority: "P1", title: `Canonical не на себя: ${canonMismatch}`, evidence: `Canonical указывает на другой URL у ${canonMismatch} ${pagesGen(canonMismatch)}`, action: "Проверить, какая версия главная, и выставить самоканоникл", verify: "Повторный аудит: canonicalMismatch = 0" });
  if (humanHits > 0) actions.push({ priority: "P1", title: `ИИ-паттерны: ${humanHits}`, evidence: `Проверка текста нашла ${humanHits} ${plural(humanHits, "шаблон", "шаблона", "шаблонов")} на ${ok.length} ${plural(ok.length, "странице", "страницах", "страницах")}`, action: "Прогнать проверку текста, убрать шаблоны и тире", verify: "Повторный аудит: humanHits = 0" });
  if (missing.includes("FAQPage") && withQuestions > 0) actions.push({ priority: "P2", title: "FAQPage для страниц с вопросами", evidence: `Вопросы в H2 есть у ${withQuestions} ${pagesGen(withQuestions)}, FAQPage нет`, action: "Добавить FAQPage JSON-LD с этими вопросами", verify: "Rich Results Test" });
  if (llms.status !== 200) actions.push({ priority: "P2", title: "llms.txt отсутствует", evidence: `GET /llms.txt → ${llms.status}`, action: "Сгенерировать llms.txt по sitemap", verify: "GET /llms.txt → 200" });
  const slow = ok.filter((p) => p.ms > 800).length;
  if (slow > 0) actions.push({ priority: "P1", title: `Медленные страницы: ${slow}`, evidence: `${slow} из ${ok.length} ${pagesGen(ok.length)} медленнее 800 мс (среднее ${Math.round(ok.reduce((s2, p) => s2 + p.ms, 0) / Math.max(ok.length, 1))} мс)`, action: "Включить кэш и проверить тяжёлые запросы к БД", verify: "Повторный аудит: slowPages = 0" });
  if (noTitle > 0) actions.push({ priority: "P1", title: `Без title: ${noTitle}`, evidence: `У ${noTitle} ${pagesGen(noTitle)} нет title`, action: "Прописать уникальный title с ключом", verify: "Повторный аудит: missingTitle = 0" });
  if (noDesc > 0) actions.push({ priority: "P2", title: `Без description: ${noDesc}`, evidence: `У ${noDesc} ${pagesGen(noDesc)} нет description`, action: "Добавить описание 70–160 символов", verify: "Повторный аудит: missingDesc = 0" });
  if (cannibalization.length) actions.push({ priority: "P0", title: `Каннибализация: ${nWord(cannibalization.length, "пара", "пары", "пар")}`, evidence: cannibalization.slice(0, 3).map((c) => `${c.a} ↔ ${c.b} (${c.overlap}%)`).join("; "), action: "Оставить сильный URL, второй — 301, уникальное перенести", verify: "В Вебмастере по запросу один URL" });

  const geoScore = Math.round((((aiBots.some((b) => b.allowed) ? 1 : 0) + (llms.status === 200 ? 1 : 0) + (found.length ? 1 : 0) + (ok.filter((p) => p.questions > 0).length / Math.max(ok.length, 1)) + (ok.filter((p) => p.tables > 0).length / Math.max(ok.length, 1))) / 5) * 100);

  return {
    pages,
    geo: { score: geoScore, aiBots, llmsStatus: llms.status, llmsBytes: llms.body.length, questionsPages: ok.filter((p) => p.questions > 0).length, tablesPages: ok.filter((p) => p.tables > 0).length, schema: found },
    indexing: { sitemapUrls: sitemap.length, checked: ok.length, noindex, canonicalMismatch: canonMismatch, indexable: ok.length - noindex, note: "Фактическая индексация и позиции проверяются в Вебмастере и GSC — без них не выдумываем" },
    content,
    businessCase: { available: false, needs: ["Вебмастер/GSC: показы, клики, позиции", "Вордстат: частотность по кластерам", "Директ: CPC по кластеру", "Конверсия и средний чек"], note: "Кейс считается по данным кабинетов: без них любая сумма была бы выдуманной" },
    summary: { pages: ok.length, avgWords, thinPages: thin, withoutH1: noH1, noindexPages: noindex, canonicalMismatch: canonMismatch, humanHits, questionsPages: ok.filter((p) => p.questions > 0).length, tablesPages: ok.filter((p) => p.tables > 0).length, llms: { status: llms.status, bytes: llms.body.length }, slowPages: ok.filter((p) => p.ms > 800).length, avgMs: ok.length ? Math.round(ok.reduce((s2, p) => s2 + p.ms, 0) / ok.length) : 0, missingTitle: ok.filter((p) => p.titleLen === 0).length, missingDesc: ok.filter((p) => p.descLen === 0).length, pagesWithSchema: ok.filter((p) => p.schema.length > 0).length },
    schema: { found, missing },
    cannibalization,
    actions,
  };
}
