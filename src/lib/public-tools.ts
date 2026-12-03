/**
 * Движки бесплатных инструментов (аудит 26.11.2026, M1): проверка индексации, разбор
 * robots.txt, цепочки редиректов, отправка в IndexNow, заголовки из sitemap.
 * Всё — чтение публичных страниц обычным GET; внутренние адреса не запрашиваются.
 */
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const UA = "Mozilla/5.0 (compatible; InsontTools/1.0; +https://insont.ru) AppleWebKit/537.36 Chrome/128 Safari/537.36";
const TIMEOUT = 10_000;
const MAX_HOPS = 6;
const MAX_BYTES = 2_000_000;
const REDIRECTS = new Set([301, 302, 303, 307, 308]);

export type Check = { id: string; label: string; status: "pass" | "fail" | "warn" | "skip"; detail: string };
export type Note = { level: "высокая" | "средняя" | "низкая"; title: string; detail: string };

function privateIp(ip: string): boolean {
  if (ip.includes(":")) {
    const v = ip.toLowerCase();
    return v === "::" || v === "::1" || /^f[cd]/.test(v) || /^fe[89ab]/.test(v) || v.startsWith("::ffff:");
  }
  const p = ip.split(".").map(Number);
  return (
    p[0] === 0 || p[0] === 10 || p[0] === 127 || (p[0] === 100 && p[1] >= 64 && p[1] <= 127) ||
    (p[0] === 169 && p[1] === 254) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
    (p[0] === 192 && p[1] === 168) || p[0] >= 224
  );
}

/** Адрес должен быть публичным http(s)-ресурсом: внутренние сети и петлевые адресы не запрашиваем. */
export async function guardUrl(raw: string): Promise<URL | { error: string }> {
  let u: URL;
  try {
    u = new URL(raw.trim().match(/^https?:\/\//i) ? raw.trim() : `https://${raw.trim()}`);
  } catch {
    return { error: "Некорректный адрес" };
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return { error: "Поддерживаются только адреса http и https" };
  if (u.username || u.password) return { error: "Адрес с логином и паролем не принимается" };
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) return privateIp(host) ? { error: "Адреса из внутренних сетей не проверяются" } : u;
  if (/^(localhost|.*\.local|.*\.internal|.*\.localhost)$/i.test(host)) return { error: "Адреса из внутренних сетей не проверяются" };
  try {
    const addrs = await lookup(host, { all: true });
    if (addrs.some((a) => privateIp(a.address))) return { error: "Адреса из внутренних сетей не проверяются" };
  } catch {
    return { error: "Домен не найден" };
  }
  return u;
}

/** Прочитать тело ответа не больше MAX_BYTES байт — чтобы страница в 50 МБ не съела память */
export async function readCapped(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return "";
  const chunks: Buffer[] = [];
  let size = 0;
  while (size < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    chunks.push(Buffer.from(value));
    size += value.length;
  }
  try {
    await reader.cancel();
  } catch {
    /* поток уже закрыт */
  }
  return Buffer.concat(chunks).subarray(0, MAX_BYTES).toString("utf8");
}

export type Hop = { url: string; status: number; location?: string };
export type Fetched = {
  hops: Hop[];
  status: number;
  headers: Record<string, string>;
  html: string;
  finalUrl: string;
  ttfbMs: number;
  error?: string;
};

/** GET с ручным проходом цепочки редиректов (не дальше MAX_HOPS). */
export async function fetchChain(rawUrl: string): Promise<Fetched> {
  const empty: Fetched = { hops: [], status: 0, headers: {}, html: "", finalUrl: rawUrl, ttfbMs: 0 };
  let cur = await guardUrl(rawUrl);
  if ("error" in cur) return { ...empty, error: cur.error };
  const hops: Hop[] = [];
  for (let i = 0; i <= MAX_HOPS; i++) {
    let res: Response;
    const t0 = Date.now();
    try {
      res = await fetch(cur, {
        headers: { "User-Agent": UA, Accept: "text/html,text/plain,application/xml;q=0.9,*/*;q=0.8" },
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT),
        cache: "no-store",
      });
    } catch {
      return { ...empty, hops, finalUrl: cur.toString(), error: "Сервер не ответил за 10 секунд" };
    }
    const ttfbMs = Date.now() - t0;
    const location = res.headers.get("location") || undefined;
    hops.push({ url: cur.toString(), status: res.status, location });
    if (REDIRECTS.has(res.status) && location) {
      try {
        await res.body?.cancel();
      } catch {
        /* тело редиректа не нужно */
      }
      let next: URL;
      try {
        next = new URL(location, cur);
      } catch {
        return { ...empty, hops, finalUrl: cur.toString(), error: "Некорректный заголовок Location" };
      }
      if (next.toString() === cur.toString() || hops.some((h) => h.url === next.toString())) {
        return { ...empty, hops, finalUrl: cur.toString(), error: "Петля редиректа" };
      }
      const g = await guardUrl(next.toString());
      if ("error" in g) return { ...empty, hops, finalUrl: next.toString(), error: g.error };
      cur = g;
      continue;
    }
    const headers: Record<string, string> = {};
    for (const h of ["content-type", "x-robots-tag", "location", "cache-control", "last-modified", "content-language"]) {
      const v = res.headers.get(h);
      if (v) headers[h] = v;
    }
    return { hops, status: res.status, headers, html: await readCapped(res), finalUrl: cur.toString(), ttfbMs };
  }
  return { ...empty, hops, finalUrl: cur.toString(), error: `Больше ${MAX_HOPS} переходов — проверьте цепочку вручную` };
}

/** Прочитать текст публичного адреса (robots.txt, карта сайта); null — адрес внутренний или недоступен */
export async function fetchText(rawUrl: string): Promise<string | null> {
  const r = await fetchChain(rawUrl);
  if (r.error || r.status !== 200) return null;
  return r.html;
}

function decode(s: string): string {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&laquo;/g, "«")
    .replace(/&raquo;/g, "»")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, " ")
    .trim();
}
const stripTags = (html: string) =>
  decode(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<[^>]+>/g, " ")
  );

// ─── robots.txt ──────────────────────────────────────────────────────────────
export type RobotsGroup = { agents: string[]; rules: { allow: boolean; path: string }[]; crawlDelay?: string; cleanParam?: string[] };
export type RobotsReport = {
  found: boolean;
  url: string;
  status: number;
  groups: RobotsGroup[];
  sitemaps: string[];
  host?: string;
  raw: string;
  notes: Note[];
  bots: { bot: string; allowed: boolean; rule: string }[];
  fixed: string;
};

export const BOT_NAMES: Record<string, string> = {
  YandexBot: "Яндекс",
  Googlebot: "Google",
  Bingbot: "Bing",
  GPTBot: "ChatGPT (GPTBot)",
  ClaudeBot: "Claude (ClaudeBot)",
  PerplexityBot: "Perplexity",
  "OAI-SearchBot": "ChatGPT Search",
};
export const CHECKED_BOTS = ["YandexBot", "Googlebot", "Bingbot", "GPTBot", "ClaudeBot", "PerplexityBot", "OAI-SearchBot"];
/** ИИ-роботы, для которых проверка индексации показывает отдельный пункт */
export const AI_BOTS = ["GPTBot", "OAI-SearchBot", "ClaudeBot", "PerplexityBot"];

export function parseRobots(text: string): { groups: RobotsGroup[]; sitemaps: string[]; host?: string } {
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];
  let host: string | undefined;
  let cur: RobotsGroup | null = null;
  let lastWasAgent = false;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) {
      cur = null;
      lastWasAgent = false;
      continue;
    }
    const k = line.indexOf(":");
    if (k === -1) continue;
    const name = line.slice(0, k).trim().toLowerCase();
    const value = line.slice(k + 1).trim();
    if (name === "user-agent") {
      if (!cur || !lastWasAgent) {
        cur = { agents: [], rules: [] };
        groups.push(cur);
      }
      cur.agents.push(value);
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (name === "sitemap") {
      sitemaps.push(value);
      continue;
    }
    if (name === "host") {
      host = value;
      continue;
    }
    if (name === "crawl-delay") {
      if (cur) cur.crawlDelay = value;
      continue;
    }
    if (name === "clean-param") {
      if (cur) cur.cleanParam = [...(cur.cleanParam || []), value];
      continue;
    }
    if (name === "allow" || name === "disallow") {
      if (!cur) continue;
      const path = value.split(/\s+/)[0] || "/";
      cur.rules.push({ allow: name === "allow", path });
    }
  }
  return { groups, sitemaps, host };
}

/**
 * Правило с самым длинным путём побеждает; при равенстве — Allow (как у Google). Поддерживаются * и $.
 * Робот пользуется только самой точной группой: своя по имени, для роботов Яндекса — группа User-agent: Yandex,
 * иначе — группа со звёздочкой. Правила из разных групп не смешиваются.
 */
export function robotsAllows(groups: RobotsGroup[], bot: string, path: string): { allowed: boolean; rule: string } {
  const target = path || "/";
  const own = groups.filter((g) => g.agents.some((a) => a.toLowerCase() === bot.toLowerCase()));
  const vendor = bot.startsWith("Yandex") ? groups.filter((g) => g.agents.some((a) => a.toLowerCase() === "yandex")) : [];
  const star = groups.filter((g) => g.agents.some((a) => a === "*"));
  const applicable = own.length ? own : vendor.length ? vendor : star;
  let best: { len: number; allow: boolean; rule: string } | null = null;
  for (const g of applicable) {
    for (const r of g.rules) {
      const ends = r.path.endsWith("$");
      const base = ends ? r.path.slice(0, -1) : r.path;
      const rx = new RegExp("^" + base.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + (ends ? "$" : ""));
      if (!rx.test(target)) continue;
      const len = base.replace(/\*/g, "").length;
      if (!best || len > best.len || (len === best.len && r.allow)) {
        best = { len, allow: r.allow, rule: `${r.allow ? "Allow" : "Disallow"}: ${r.path}` };
      }
    }
  }
  return { allowed: best ? best.allow : true, rule: best ? best.rule : "правил нет — открыто" };
}

export async function checkRobots(rawSite: string): Promise<RobotsReport | { error: string }> {
  const u = await guardUrl(rawSite);
  if ("error" in u) return { error: u.error };
  const origin = u.origin;
  const robotsUrl = `${origin}/robots.txt`;
  const r = await fetchChain(robotsUrl);
  const notes: Note[] = [];
  if (r.error) return { error: r.error };
  const found = r.status === 200 && r.html.length > 0;
  const raw = found ? r.html : "";
  const { groups, sitemaps, host } = found ? parseRobots(raw) : { groups: [], sitemaps: [], host: undefined };
  if (!found) {
    notes.push({ level: "низкая", title: "Файла robots.txt нет", detail: r.status === 404 ? "Сервер отвечает 404: для роботов это значит «всё открыто»." : `Сервер отвечает кодом ${r.status}. Проверьте, отдаётся ли файл.` });
  }
  const anyGroup = groups.filter((g) => g.agents.includes("*"));
  if (anyGroup.some((g) => g.rules.some((x) => !x.allow && x.path === "/"))) {
    notes.push({ level: "высокая", title: "Сайт закрыт для всех роботов", detail: "Disallow: / в группе User-agent: * закрывает весь сайт от обхода. Если сайт должен быть в поиске, уберите строку." });
  }
  for (const g of groups) {
    for (const x of g.rules) {
      if (!x.allow && /(\.css|\.js|\*\.|wp-content|assets|static|fonts)/i.test(x.path)) {
        notes.push({ level: "средняя", title: "Закрыты ресурсы страницы", detail: `${x.path} — Googlebot не сможет загрузить стили и скрипты и увидит страницу иначе, чем человек.` });
      }
    }
  }
  for (const g of groups) {
    const cp = g.cleanParam || [];
    for (const line of cp) {
      // формат: Clean-param: параметр1&параметр2 [путь]
      const params = (line.split(/\s+/)[0] || "").split("&").filter(Boolean);
      if (new Set(params).size !== params.length) {
        notes.push({ level: "низкая", title: "Повтор параметра в Clean-param", detail: `Clean-param: ${params[0] || ""}… — один параметр указан дважды.` });
      }
    }
  }
  if (host) notes.push({ level: "низкая", title: "Директива Host больше не действует", detail: "Яндекс не учитывает Host с 2018 года. Главное зеркало задаётся 301-редиректом." });
  if (found && !sitemaps.length) notes.push({ level: "низкая", title: "Нет строки Sitemap", detail: "Добавьте Sitemap: адрес карты сайта — робот найдёт её без Вебмастера." });
  const bots = CHECKED_BOTS.map((bot) => {
    const res = robotsAllows(groups, bot, "/");
    return { bot, allowed: res.allowed, rule: res.rule };
  });
  const aiClosed = bots.filter((b) => AI_BOTS.includes(b.bot) && !b.allowed);
  if (aiClosed.length) notes.push({ level: "средняя", title: "Сайт закрыт для ИИ-роботов", detail: `${aiClosed.map((b) => b.bot).join(", ")} не смогут прочитать страницы — модели не возьмут их в источники.` });
  // исправленный файл: как исходный, но без Host, без повторов в Clean-param и со строкой Sitemap
  let fixed = raw;
  if (found) {
    fixed = raw
      .split(/\r?\n/)
      .filter((l) => !/^\s*host\s*:/i.test(l))
      .map((l) => {
        const m = l.match(/^(\s*clean-param\s*:\s*)(\S+)(\s+(.*))?\s*$/i);
        if (!m) return l;
        const params = [...new Set(m[2].split("&").map((p) => p.trim()).filter(Boolean))];
        return `${m[1]}${params.join("&")}${m[3] ? m[3] : ""}`;
      })
      .join("\n");
    if (!sitemaps.length) fixed = `${fixed.replace(/\s*$/, "")}\n\nSitemap: ${origin}/sitemap.xml\n`;
  }
  return { found, url: robotsUrl, status: r.status, groups, sitemaps, host, raw, notes, bots, fixed };
}

// ─── Проверка индексации страницы ────────────────────────────────────────────
export type IndexCheck = { url: string; finalUrl: string; hops: Hop[]; checks: Check[]; facts: Record<string, string | number> };

export async function checkIndexing(rawUrl: string): Promise<IndexCheck | { error: string }> {
  const r = await fetchChain(rawUrl);
  if (r.error) return { error: r.error };
  const finalUrl = new URL(r.finalUrl);
  const checks: Check[] = [];
  const add = (id: string, label: string, status: Check["status"], detail: string) => checks.push({ id, label, status, detail });
  add("status", "Код ответа страницы", r.status === 200 ? "pass" : "fail", r.status === 200 ? `200, ответ за ${r.ttfbMs} мс` : `Страница отвечает ${r.status}. Для индексации нужен 200.`);
  if (r.hops.length > 1) add("redirect", "Редиректы до страницы", r.hops.length <= 2 ? "warn" : "fail", `${r.hops.length - 1} переход(а): ${r.hops.map((h) => h.status).join(" → ")}. Ссылайтесь сразу на конечный адрес.`);
  const robots = await checkRobots(finalUrl.origin);
  if (!("error" in robots)) {
    const y = robotsAllows(robots.groups, "YandexBot", finalUrl.pathname);
    const g = robotsAllows(robots.groups, "Googlebot", finalUrl.pathname);
    add("robots-yandex", "robots.txt для Яндекса", y.allowed ? "pass" : "fail", y.allowed ? y.rule : `Закрыто: ${y.rule}`);
    add("robots-google", "robots.txt для Google", g.allowed ? "pass" : "fail", g.allowed ? g.rule : `Закрыто: ${g.rule}`);
    const b = robotsAllows(robots.groups, "Bingbot", finalUrl.pathname);
    add("robots-bing", "robots.txt для Bing", b.allowed ? "pass" : "fail", b.allowed ? b.rule : `Закрыто: ${b.rule}`);
    const ai = AI_BOTS.map((bot) => ({ bot, ...robotsAllows(robots.groups, bot, finalUrl.pathname) }));
    const aiClosed = ai.filter((x) => !x.allowed);
    add(
      "robots-ai",
      "robots.txt для ИИ-роботов",
      aiClosed.length === ai.length ? "fail" : aiClosed.length ? "warn" : "pass",
      aiClosed.length === 0
        ? `Открыто для ${AI_BOTS.join(", ")}`
        : `Закрыто для ${aiClosed.map((x) => x.bot).join(", ")} — страницу не прочтут ChatGPT, Claude и Perplexity.`
    );
  } else add("robots", "robots.txt", "warn", "Прочитать robots.txt не удалось");
  const metaRobots = (r.html.match(/<meta\s+name=["']robots["'][^>]*content=["']([^"']*)["']/i) || r.html.match(/<meta\s+content=["']([^"']*)["'][^>]*name=["']robots["']/i) || [])[1] || "";
  const xRobots = r.headers["x-robots-tag"] || "";
  const noindex = /noindex/i.test(metaRobots) || /noindex/i.test(xRobots);
  add("meta-robots", "Запрет в meta robots и X-Robots-Tag", noindex ? "fail" : "pass", noindex ? `Найден noindex: ${[metaRobots && `meta robots="${metaRobots}"`, xRobots && `X-Robots-Tag: ${xRobots}`].filter(Boolean).join(", ")}. Уберите запрет.` : "Запрета нет");
  const canonical = (r.html.match(/<link\s+rel=["']canonical["'][^>]*href=["']([^"']*)["']/i) || r.html.match(/<link\s+href=["']([^"']*)["'][^>]*rel=["']canonical["']/i) || [])[1] || "";
  let canonUrl = "";
  try {
    canonUrl = canonical ? new URL(decode(canonical), finalUrl).toString() : "";
  } catch {
    canonUrl = canonical;
  }
  const same = (a: string, b: string) => a.replace(/\/$/, "") === b.replace(/\/$/, "");
  add("canonical", "Canonical", !canonical ? "warn" : same(canonUrl, r.finalUrl) ? "pass" : "fail", !canonical ? "Тега нет: поисковик выберет адрес сам. Для точности поставьте canonical на себя." : same(canonUrl, r.finalUrl) ? "Указывает на эту страницу" : `Указывает на другую страницу: ${canonUrl}. Эта страница не попадёт в индекс.`);
  // sitemap
  let sm: string[] = [];
  try {
    if (!("error" in robots) && robots.sitemaps.length) sm = robots.sitemaps.slice(0, 3);
    else sm = [`${finalUrl.origin}/sitemap.xml`];
  } catch {
    sm = [];
  }
  let inSitemap: boolean | null = null;
  for (const s of sm) {
    const first = await fetchText(s).catch(() => null);
    if (!first) continue;
    let xml = first;
    if (/<sitemapindex/i.test(xml)) {
      const kids = [...xml.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map((m) => m[1].trim()).slice(0, 10);
      for (const k of kids) {
        const part = await fetchText(k).catch(() => null);
        if (part) xml += "\n" + part;
      }
    }
    const norm = (s2: string) => s2.trim().replace(/&amp;/g, "&").replace(/\/$/, "");
    if (norm(xml).includes(norm(r.finalUrl))) {
      inSitemap = true;
      break;
    }
    inSitemap = false;
  }
  add("sitemap", "Страница есть в sitemap", inSitemap === null ? "warn" : inSitemap ? "pass" : "fail", inSitemap === null ? "Карта сайта недоступна" : inSitemap ? "Адрес найден в карте сайта" : "Адреса нет в карте сайта — добавьте его или запросите обход вручную.");
  const title = decode((r.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "");
  const h1 = (r.html.match(/<h1\b/gi) || []).length;
  const words = stripTags(r.html.replace(/<(header|nav|footer|aside)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")).split(" ").filter((w) => /[А-Яа-яЁёA-Za-z0-9]/.test(w)).length;
  add("html", "Текст в HTML без скриптов", words >= 100 ? "pass" : words > 0 ? "warn" : "fail", words >= 100 ? `Около ${words} слов в первом ответе сервера` : words > 0 ? `Мало текста в HTML: около ${words} слов. Возможно, текст появляется после загрузки скриптов.` : "В HTML нет текста: страница рисуется скриптами, робот может ничего не увидеть.");
  add("title", "Title страницы", title ? (title.length >= 30 && title.length <= 70 ? "pass" : "warn") : "fail", title ? `«${title.slice(0, 80)}» (${title.length} знаков)` : "Title отсутствует");
  add("h1", "Заголовок H1", h1 === 1 ? "pass" : h1 === 0 ? "warn" : "fail", h1 === 1 ? "Один H1" : `${h1} заголовков H1 — нужен один`);
  return { url: rawUrl, finalUrl: r.finalUrl, hops: r.hops, checks, facts: { words, titleLen: title.length, h1, canonical: canonUrl, metaRobots, xRobots } };
}

// ─── Проверка обхода: что видят роботы в первом ответе ───────────────────────
export type CrawlBot = { bot: string; label: string; kind: "search" | "ai"; allowed: boolean | null; rule: string; status: Check["status"]; detail: string };
export type CrawlCheck = { url: string; finalUrl: string; words: number; htmlKb: number; shell: boolean; checks: Check[]; bots: CrawlBot[] };

/** Роботы, для которых показывается отдельная строка: имя — как в документации владельца робота */
export const CRAWL_BOTS: { bot: string; label: string; kind: "search" | "ai" }[] = [
  { bot: "YandexBot", label: "Яндекс (YandexBot)", kind: "search" },
  { bot: "Googlebot", label: "Google (Googlebot)", kind: "search" },
  { bot: "Bingbot", label: "Bing (Bingbot)", kind: "search" },
  { bot: "GPTBot", label: "ChatGPT — обучение (GPTBot)", kind: "ai" },
  { bot: "OAI-SearchBot", label: "Поиск ChatGPT (OAI-SearchBot)", kind: "ai" },
  { bot: "ClaudeBot", label: "Claude (ClaudeBot)", kind: "ai" },
  { bot: "PerplexityBot", label: "Perplexity (PerplexityBot)", kind: "ai" },
  { bot: "Bytespider", label: "Doubao, ByteDance (Bytespider)", kind: "ai" },
  { bot: "Google-Extended", label: "Gemini — обучение (Google-Extended)", kind: "ai" },
];

/** Число слов в тексте, который лежит в самом HTML — без скриптов, стилей и служебных блоков */
export function readableWords(html: string): number {
  const body = html
    .replace(/<(script|style|noscript|template|svg|header|nav|footer|aside)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  return stripTags(body).split(" ").filter((w) => w && /[А-Яа-яЁёA-Za-z0-9]/.test(w)).length;
}

export async function checkCrawl(rawUrl: string): Promise<CrawlCheck | { error: string }> {
  const r = await fetchChain(rawUrl);
  if (r.error) return { error: r.error };
  const finalUrl = new URL(r.finalUrl);
  const checks: Check[] = [];
  const add = (id: string, label: string, status: Check["status"], detail: string) => checks.push({ id, label, status, detail });
  add("status", "Код ответа страницы", r.status === 200 ? "pass" : "fail", r.status === 200 ? `200, ответ за ${r.ttfbMs} мс` : `Страница отвечает ${r.status}. Для робота это ошибка.`);
  const words = readableWords(r.html);
  add("text", "Текст в первом ответе сервера", words >= 100 ? "pass" : words > 0 ? "warn" : "fail",
    words >= 100 ? `Около ${words} слов лежат в самом HTML` : words > 0 ? `Мало текста в HTML: около ${words} слов. Остальное появляется после загрузки скриптов.` : "В HTML нет текста: страница рисуется скриптами, робот без JavaScript видит пустоту.");
  const shell = /<div[^>]+id=["'](root|app|__next|__nuxt|q-app)["']/i.test(r.html) && words < 50;
  add("shell", "Каркас приложения", shell ? "fail" : "pass", shell ? "В HTML только пустой контейнер приложения — текст вставляет JavaScript." : "Страница не выглядит пустым каркасом.");
  const title = decode(stripTags((r.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || ""));
  const h1 = (r.html.match(/<h1\b/gi) || []).length;
  add("title", "Title в HTML", title ? "pass" : "fail", title ? `«${title.slice(0, 80)}»` : "Title отсутствует или появляется после загрузки.");
  add("h1", "Заголовок H1 в HTML", h1 >= 1 ? "pass" : "warn", h1 >= 1 ? `H1 есть в первом ответе (${h1})` : "H1 нет в первом ответе.");
  const robots = await checkRobots(finalUrl.origin);
  const bots: CrawlBot[] = CRAWL_BOTS.map((b) => {
    if ("error" in robots) return { ...b, allowed: null, rule: "robots.txt не прочитан", status: "warn", detail: "Правила доступа проверить не удалось." } as CrawlBot;
    const res = robotsAllows(robots.groups, b.bot, finalUrl.pathname + finalUrl.search);
    if (!res.allowed) {
      return { ...b, allowed: false, rule: res.rule, status: "fail", detail: `Закрыто в robots.txt: ${res.rule}. Робот страницу не прочитает.` } as CrawlBot;
    }
    if (words >= 100) return { ...b, allowed: true, rule: res.rule, status: "pass", detail: `Открыто. В первом ответе около ${words} слов.` } as CrawlBot;
    if (b.kind === "search") {
      return { ...b, allowed: true, rule: res.rule, status: "warn", detail: words > 0 ? `Открыто, но в HTML мало текста (около ${words} слов). ${b.bot === "Googlebot" ? "Google иногда выполняет скрипты, но рассчитывать на это нельзя." : "Робот читает первый ответ: основного текста он не увидит."}` : "Открыто, но в HTML нет текста: робот прочитает пустую страницу." } as CrawlBot;
    }
    return { ...b, allowed: true, rule: res.rule, status: "fail", detail: words > 0 ? `Открыто, но в HTML около ${words} слов — модель прочитает не страницу, а её каркас.` : "Открыто, но в HTML нет текста: модель прочитает пустую страницу." } as CrawlBot;
  });
  return { url: rawUrl, finalUrl: r.finalUrl, words, htmlKb: Math.round(r.html.length / 1024), shell, checks, bots };
}

// ─── Цепочка редиректов ──────────────────────────────────────────────────────
export type RedirectCheck = { url: string; hops: Hop[]; checks: Check[]; finalUrl: string; canonical: string; msTotal: number };
export async function checkRedirects(rawUrl: string): Promise<RedirectCheck | { error: string }> {
  const r = await fetchChain(rawUrl);
  if (r.error) return { error: r.error };
  const checks: Check[] = [];
  const add = (id: string, label: string, status: Check["status"], detail: string) => checks.push({ id, label, status, detail });
  const n = r.hops.length - 1;
  add("hops", "Число переходов", n === 0 ? "pass" : n === 1 ? "pass" : n <= 3 ? "warn" : "fail", n === 0 ? "Редиректов нет" : `${n} переход(а)`);
  const temps = r.hops.filter((h) => REDIRECTS.has(h.status) && h.status !== 301 && h.status !== 308);
  if (temps.length) add("temp", "Временные коды в цепочке", "warn", `Коды ${temps.map((h) => h.status).join(", ")} не передают вес ссылки. Для постоянного переезда ставьте 301 или 308.`);
  const first = new URL(r.hops[0].url);
  const last = new URL(r.finalUrl);
  if (first.protocol === "http:" && last.protocol === "https:") add("https", "Переход на защищённый протокол", "pass", "http → https с кодом " + r.hops[0].status);
  if (r.status !== 200) add("final", "Конечная страница", "fail", `Конечный адрес отвечает ${r.status}.`);
  if (n > 1 && first.hostname.replace(/^www\./, "") === last.hostname.replace(/^www\./, "") && first.pathname === last.pathname) {
    add("chain", "Лишние переходы", "warn", "www и протокол перенаправляют в два шага. Настройте сразу один редирект на конечный адрес.");
  }
  const canonical = decode((r.html.match(/<link\s+rel=["']canonical["'][^>]*href=["']([^"']*)["']/i) || [])[1] || "");
  const canonUrl = canonical ? new URL(canonical, last).toString() : "";
  add("canonical", "Canonical на конечной странице", !canonical ? "warn" : canonUrl.replace(/\/$/, "") === r.finalUrl.replace(/\/$/, "") ? "pass" : "fail", !canonical ? "Canonical не задан" : canonUrl.replace(/\/$/, "") === r.finalUrl.replace(/\/$/, "") ? "Совпадает с конечным адресом" : `Указывает на ${canonUrl} — конечная страница отдаёт сигнал другой.`);
  return { url: rawUrl, hops: r.hops, checks, finalUrl: r.finalUrl, canonical: canonUrl, msTotal: r.ttfbMs };
}

// ─── IndexNow ────────────────────────────────────────────────────────────────
export async function sendIndexNow(input: { key: string; keyLocation?: string; urls: string[] }): Promise<{ status: number; ok: boolean; body: string } | { error: string }> {
  const key = input.key.trim();
  if (!/^[a-f0-9-]{8,128}$/i.test(key)) return { error: "Ключ — от 8 до 128 символов: латинские буквы, цифры и дефисы" };
  const urls = [...new Set(input.urls.map((u) => u.trim()).filter(Boolean))].slice(0, 100);
  if (!urls.length) return { error: "Добавьте хотя бы один адрес" };
  let host = "";
  for (const u of urls) {
    const g = await guardUrl(u);
    if ("error" in g) return { error: `Адрес «${u.slice(0, 60)}»: ${g.error}` };
    if (!host) host = g.host;
    if (g.host !== host) return { error: "Все адреса должны быть на одном хосте" };
  }
  let keyLocation: string | undefined;
  if (input.keyLocation?.trim()) {
    const g = await guardUrl(input.keyLocation.trim());
    if ("error" in g) return { error: `Адрес файла ключа: ${g.error}` };
    if (g.host !== host) return { error: "Файл ключа должен лежать на том же хосте, что и отправляемые адреса" };
    keyLocation = g.toString();
  }
  try {
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host, key, ...(keyLocation ? { keyLocation } : {}), urlList: urls }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT),
    });
    const body = (await res.text()).slice(0, 300);
    return { status: res.status, ok: res.ok || res.status === 202, body };
  } catch {
    return { error: "IndexNow не ответил. Попробуйте ещё раз через минуту." };
  }
}

// ─── Заголовки из sitemap (для проверки каннибализации) ─────────────────────
export async function titlesFromSitemap(rawSite: string, maxPages = 100): Promise<{ url: string; title: string; h1?: string }[] | { error: string }> {
  const g = await guardUrl(rawSite);
  if ("error" in g) return { error: g.error };
  const sameHost = (u: string) => {
    try {
      return new URL(u).host === g.host;
    } catch {
      return false;
    }
  };
  // адрес карты: сначала из robots.txt (своя), иначе стандартный /sitemap.xml
  let sitemapUrl = `${g.origin}/sitemap.xml`;
  try {
    const rb = await checkRobots(g.toString());
    if (!("error" in rb)) {
      const own = rb.sitemaps.find(sameHost);
      if (own) sitemapUrl = own;
    }
  } catch {
    /* robots.txt недоступен — берём стандартный адрес */
  }
  let urls: string[] = [];
  const xml = await fetchText(sitemapUrl).catch(() => null);
  if (!xml) return { error: "Карта сайта не загрузилась: адрес из robots.txt или /sitemap.xml не отвечает" };
  urls = [...xml.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map((m) => m[1].trim());
  if (/<sitemapindex/i.test(xml)) {
    const kids = urls.slice(0, 10);
    urls = [];
    for (const k of kids) {
      const part = await fetchText(k).catch(() => null);
      if (part) urls.push(...[...part.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map((m) => m[1].trim()));
    }
  }
  urls = [...new Set(urls)].filter(sameHost).slice(0, maxPages);
  const out: { url: string; title: string; h1?: string }[] = [];
  const queue = [...urls];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (queue.length) {
        const u = queue.shift()!;
        const r = await fetchChain(u);
        if (r.error || r.status !== 200) continue;
        const title = decode(stripTags((r.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "")).replace(/\s+/g, " ").trim();
        const h1 = decode(stripTags((r.html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || "")).replace(/\s+/g, " ").trim();
        if (title) out.push({ url: r.finalUrl, title: title.slice(0, 160), h1: h1.slice(0, 160) || undefined });
      }
    })
  );
  return out;
}
