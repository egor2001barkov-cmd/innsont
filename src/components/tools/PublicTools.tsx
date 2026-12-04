"use client";

import { useState } from "react";

type Check = { id: string; label: string; status: "pass" | "fail" | "warn" | "skip"; detail: string };
type Note = { level: "высокая" | "средняя" | "низкая"; title: string; detail: string };
type Hop = { url: string; status: number; location?: string };

/** Один запрос к публичному API инструмента: состояние загрузки, ошибка, результат. */
function useRun<T>() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [data, setData] = useState<T | null>(null);
  async function run(endpoint: string, payload: unknown) {
    setBusy(true);
    setErr("");
    setData(null);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as (T & { error?: string }) | null;
      if (!res.ok || !json || json.error) {
        setErr(json?.error || "Проверка не удалась");
        return;
      }
      setData(json);
    } catch {
      setErr("Не удалось связаться с сервером. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  }
  return { busy, err, data, run };
}

const DOT: Record<Check["status"], string> = { pass: "bg-green-500", fail: "bg-red-500", warn: "bg-amber-400", skip: "bg-gray-300" };
const WORD: Record<Check["status"], string> = { pass: "да", fail: "нет", warn: "внимание", skip: "не проверялось" };
const NOTE: Record<Note["level"], string> = { высокая: "bg-red-50 text-red-700", средняя: "bg-amber-50 text-amber-700", низкая: "bg-green-50 text-green-700" };

function Checks({ checks }: { checks: { id: string; label: string; status: Check["status"] | boolean | null; detail?: string }[] }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      {checks.map((c) => {
        const status: Check["status"] = c.status === true ? "pass" : c.status === false ? "fail" : c.status === null ? "skip" : (c.status as Check["status"]);
        return (
          <div key={c.id} className="flex gap-3 border-b border-line px-3 py-2.5 last:border-b-0">
            <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${DOT[status]}`} />
            <div className="min-w-0">
              <div className="text-sm font-medium">{c.label} <span className="font-normal text-muted">— {WORD[status]}</span></div>
              {c.detail && <div className="text-[13px] leading-relaxed text-muted">{c.detail}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Notes({ notes }: { notes: Note[] }) {
  if (!notes.length) return <div className="rounded-xl bg-green-50 p-4 text-sm text-green-700">Ошибок и предупреждений нет.</div>;
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      {notes.map((n, i) => (
        <div key={i} className="border-b border-line p-3 last:border-b-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${NOTE[n.level]}`}>{n.level}</span>
            <span className="text-sm font-medium">{n.title}</span>
          </div>
          <p className="mt-1 text-[13px] leading-relaxed text-muted">{n.detail}</p>
        </div>
      ))}
    </div>
  );
}

function UrlForm({
  value,
  setValue,
  onSubmit,
  busy,
  placeholder = "https://example.ru/page",
  button = "Проверить",
  extra,
}: {
  value: string;
  setValue: (v: string) => void;
  onSubmit: () => void;
  busy: boolean;
  placeholder?: string;
  button?: string;
  extra?: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          className="input flex-1 font-mono text-sm"
          placeholder={placeholder}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") onSubmit();
          }}
        />
        <button className="btn-primary" onClick={onSubmit} disabled={busy || !value.trim()}>
          {busy ? "Проверяем…" : button}
        </button>
      </div>
      {extra}
    </div>
  );
}

function Hops({ hops }: { hops: Hop[] }) {
  if (!hops || hops.length <= 1) return null;
  return (
    <div className="rounded-xl bg-bg p-3 font-mono text-xs leading-relaxed">
      {hops.map((h, i) => (
        <div key={i} className="break-all">
          <span className="text-muted">{i + 1}.</span> {h.status} {h.url}
          {h.location && <span className="text-orange"> →</span>}
        </div>
      ))}
    </div>
  );
}

function Err({ err }: { err: string }) {
  if (!err) return null;
  return <div className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</div>;
}

// ─── Проверка индексации ─────────────────────────────────────────────────────
type IndexCheck = { url: string; finalUrl: string; hops: Hop[]; checks: Check[]; facts: Record<string, string | number> };
export function IndexCheckTool() {
  const [url, setUrl] = useState("");
  const { busy, err, data, run } = useRun<IndexCheck>();
  return (
    <div className="card p-6 md:p-8">
      <UrlForm value={url} setValue={setUrl} busy={busy} onSubmit={() => void run("/api/tools/index-check", { url })} />
      <Err err={err} />
      {data && (
        <div className="mt-6 space-y-4">
          <Hops hops={data.hops} />
          <Checks checks={data.checks} />
          <p className="text-xs text-muted">
            Проверка читает первый ответ сервера без выполнения скриптов — так видит страницу робот.
            Она показывает, может ли страница попасть в индекс, а не находится ли она там: это видно в Вебмастере и Search Console.
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Редиректы и canonical ──────────────────────────────────────────────────
type RedirectCheck = { url: string; hops: Hop[]; checks: Check[]; finalUrl: string; canonical: string; msTotal: number };
export function RedirectsTool() {
  const [url, setUrl] = useState("");
  const { busy, err, data, run } = useRun<RedirectCheck>();
  return (
    <div className="card p-6 md:p-8">
      <UrlForm value={url} setValue={setUrl} busy={busy} onSubmit={() => void run("/api/tools/redirects", { url })} />
      <Err err={err} />
      {data && (
        <div className="mt-6 space-y-4">
          <Hops hops={data.hops} />
          <Checks checks={data.checks} />
        </div>
      )}
    </div>
  );
}

// ─── robots.txt ──────────────────────────────────────────────────────────────
type RobotsReport = {
  found: boolean;
  url: string;
  status: number;
  groups: { agents: string[]; rules: { allow: boolean; path: string }[]; cleanParam?: string[] }[];
  sitemaps: string[];
  notes: Note[];
  bots: { bot: string; allowed: boolean; rule: string }[];
  fixed: string;
  raw: string;
};
const BOT_LABEL: Record<string, string> = {
  YandexBot: "Яндекс",
  Googlebot: "Google",
  Bingbot: "Bing",
  GPTBot: "ChatGPT (GPTBot)",
  ClaudeBot: "Claude",
  PerplexityBot: "Perplexity",
  "OAI-SearchBot": "Поиск ChatGPT",
};
export function RobotsTool() {
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const { busy, err, data, run } = useRun<RobotsReport>();
  const changed = data ? data.found && data.fixed.trim() !== data.raw.trim() : false;
  return (
    <div className="card p-6 md:p-8">
      <UrlForm value={url} setValue={setUrl} busy={busy} placeholder="https://example.ru" button="Разобрать robots.txt" onSubmit={() => void run("/api/tools/robots", { url })} />
      <Err err={err} />
      {data && (
        <div className="mt-6 space-y-5">
          <div className="overflow-hidden rounded-xl border border-line">
            <div className="grid grid-cols-[1.3fr_0.6fr_2fr] gap-2 bg-bg px-3 py-2 text-xs font-semibold text-muted">
              <span>Робот</span><span>Главная</span><span>Правило</span>
            </div>
            {data.bots.map((b) => (
              <div key={b.bot} className="grid grid-cols-[1.3fr_0.6fr_2fr] gap-2 border-t border-line px-3 py-2 text-sm">
                <span>{BOT_LABEL[b.bot] || b.bot}</span>
                <span className={b.allowed ? "text-green-700" : "text-red-700"}>{b.allowed ? "открыта" : "закрыта"}</span>
                <span className="truncate font-mono text-xs text-muted" title={b.rule}>{b.rule}</span>
              </div>
            ))}
          </div>
          <div>
            <h3 className="text-sm font-semibold">Замечания</h3>
            <div className="mt-2"><Notes notes={data.notes} /></div>
          </div>
          {data.found && (
            <div>
              <h3 className="text-sm font-semibold">Что в файле</h3>
              <ul className="mt-2 space-y-1 text-sm text-muted">
                <li>Групп роботов: {data.groups.length}; правил: {data.groups.reduce((n, g) => n + g.rules.length, 0)}</li>
                <li>Карта сайта: {data.sitemaps.length ? data.sitemaps.join(", ") : "не указана"}</li>
                <li>Отвечает кодом {data.status}, {data.raw.length} символов</li>
              </ul>
            </div>
          )}
          {changed && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold">Исправленный файл</h3>
                <button
                  className="text-sm font-semibold text-orange"
                  onClick={() => {
                    void navigator.clipboard.writeText(data.fixed);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                >
                  {copied ? "Скопировано" : "Копировать"}
                </button>
              </div>
              <pre className="overflow-x-auto rounded-xl bg-bg p-4 font-mono text-xs leading-relaxed">{data.fixed}</pre>
              <p className="mt-2 text-xs text-muted">Убраны директива Host и повторы в Clean-param, добавлена строка Sitemap. Остальное — как в исходном файле.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Аудит страницы ─────────────────────────────────────────────────────────
type Finding = { id: string; severity: "критично" | "важно" | "желательно"; area: string; title: string; detail: string; fix: string };
type PageAudit = {
  url: string;
  finalUrl: string;
  statusCode: number;
  score: number;
  checks: { id: string; label: string; pass: boolean | null; weight: number; detail?: string }[];
  findings: Finding[];
  facts: { title: string; titleLen: number; description: string; descriptionLen: number; h1: string[]; canonical: string; metaRobots: string; schemaTypes: string[]; images: { total: number; noAlt: number; noDims: number }; textChars: number; internalLinks: number; externalLinks: number };
  note: string;
};
const SEV: Record<string, string> = { критично: "bg-red-50 text-red-700", важно: "bg-amber-50 text-amber-700", желательно: "bg-green-50 text-green-700" };
export function PageAuditTool() {
  const [url, setUrl] = useState("");
  const [key, setKey] = useState("");
  const { busy, err, data, run } = useRun<{ audit: PageAudit }>();
  const a = data?.audit;
  return (
    <div className="card p-6 md:p-8">
      <UrlForm value={url} setValue={setUrl} busy={busy} onSubmit={() => void run("/api/tools/page-audit", { url, key })} />
      <input
        className="input mt-2 font-mono text-sm"
        placeholder="Ключевой запрос (необязательно): например, «аудит сайта»"
        value={key}
        onChange={(e) => setKey(e.target.value)}
      />
      <Err err={err} />
      {a && (
        <div className="mt-6 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-bg p-4 text-center">
              <div className={`text-3xl font-bold ${a.score >= 80 ? "text-green-600" : a.score >= 50 ? "text-orange-500" : "text-red-600"}`}>{a.score}</div>
              <div className="text-xs text-muted">оценка из 100</div>
            </div>
            <div className="rounded-xl bg-bg p-4 text-center">
              <div className="text-3xl font-bold">{a.findings.filter((f) => f.severity === "критично").length}</div>
              <div className="text-xs text-muted">критичных</div>
            </div>
            <div className="rounded-xl bg-bg p-4 text-center">
              <div className="text-3xl font-bold">{a.findings.length}</div>
              <div className="text-xs text-muted">правок всего</div>
            </div>
          </div>
          {a.findings.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-line">
              {a.findings.map((f) => (
                <div key={f.id} className="border-b border-line p-3 last:border-b-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${SEV[f.severity] || ""}`}>{f.severity}</span>
                    <span className="text-xs text-muted">{f.area}</span>
                    <span className="text-sm font-medium">{f.title}</span>
                  </div>
                  <p className="mt-1 text-[13px] leading-relaxed text-[#3a3632]">{f.detail}</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted">Что делать: {f.fix}</p>
                </div>
              ))}
            </div>
          )}
          {a.findings.length === 0 && (
            <div className="rounded-xl bg-green-50 p-4 text-center text-sm text-green-700">Правок не найдено: страница проходит все проверки.</div>
          )}
          {a.note && <p className="text-xs text-muted">{a.note}</p>}
        </div>
      )}
    </div>
  );
}

// ─── IndexNow ───────────────────────────────────────────────────────────────
export function IndexNowTool() {
  const [key, setKey] = useState("");
  const [keyLocation, setKeyLocation] = useState("");
  const [urls, setUrls] = useState("");
  const { busy, err, data, run } = useRun<{ status: number; ok: boolean; body: string }>();
  const list = urls.split(/[\n\s]+/).map((u) => u.trim()).filter(Boolean);
  return (
    <div className="card p-6 md:p-8 space-y-3">
      <input className="input font-mono text-sm" placeholder="Ключ IndexNow (из имени файла ключа на вашем сайте)" value={key} onChange={(e) => setKey(e.target.value)} />
      <input className="input font-mono text-sm" placeholder="Адрес файла ключа (необязательно): https://example.ru/ключ.txt" value={keyLocation} onChange={(e) => setKeyLocation(e.target.value)} />
      <textarea
        className="input min-h-[140px] font-mono text-sm"
        placeholder={"Адреса, по одному в строке, до 100:\nhttps://example.ru/page-1\nhttps://example.ru/page-2"}
        value={urls}
        onChange={(e) => setUrls(e.target.value)}
      />
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted">{list.length} адресов</span>
        <button className="btn-primary" onClick={() => void run("/api/tools/indexnow", { key, keyLocation, urls: list })} disabled={busy || !key.trim() || !list.length}>
          {busy ? "Отправляем…" : "Отправить в IndexNow"}
        </button>
      </div>
      <Err err={err} />
      {data && (
        <div className={`rounded-xl p-4 text-sm ${data.ok ? "bg-green-50 text-green-700" : data.status === 403 || data.status === 422 ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>
          {data.status === 200 && "IndexNow принял адреса и ключ (код 200)."}
          {data.status === 202 && "IndexNow принял адреса (код 202), ключ будет проверен по файлу на сайте."}
          {data.status === 403 && "IndexNow отклонил запрос (код 403): проверьте ключ и то, что файл ключа открывается по указанному адресу."}
          {data.status === 422 && "IndexNow отклонил запрос (код 422): в адресах ошибка или они не относятся к сайту ключа."}
          {data.status !== 200 && data.status !== 202 && data.status !== 403 && data.status !== 422 && `IndexNow ответил кодом ${data.status}.`}
          {data.body && <span className="mt-1 block text-xs">{data.body}</span>}
          {(data.status === 200 || data.status === 202) && <span className="mt-1 block text-xs">Приём адреса не означает индексацию: страница должна быть открыта для робота и содержать полезный текст.</span>}
        </div>
      )}
    </div>
  );
}

// ─── Проверка обхода: что видят роботы в первом ответе ──────────────────────
type CrawlCheck = {
  url: string;
  finalUrl: string;
  words: number;
  htmlKb: number;
  shell: boolean;
  checks: Check[];
  bots: { bot: string; label: string; kind: "search" | "ai"; allowed: boolean | null; rule: string; status: Check["status"]; detail: string }[];
};
export function CrawlCheckTool() {
  const [url, setUrl] = useState("");
  const { busy, err, data, run } = useRun<CrawlCheck>();
  return (
    <div className="card p-6 md:p-8">
      <UrlForm value={url} setValue={setUrl} busy={busy} button="Проверить, что видит робот" onSubmit={() => void run("/api/tools/crawl-check", { url })} />
      <Err err={err} />
      {data && (
        <div className="mt-6 space-y-5">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-bg p-4 text-center">
              <div className={`text-3xl font-bold ${data.words >= 100 ? "text-green-600" : data.words > 0 ? "text-orange-500" : "text-red-600"}`}>{data.words}</div>
              <div className="text-xs text-muted">слов в HTML</div>
            </div>
            <div className="rounded-xl bg-bg p-4 text-center">
              <div className="text-3xl font-bold">{data.htmlKb} КБ</div>
              <div className="text-xs text-muted">вес первого ответа</div>
            </div>
            <div className="rounded-xl bg-bg p-4 text-center">
              <div className={`text-3xl font-bold ${data.shell ? "text-red-600" : "text-green-600"}`}>{data.shell ? "да" : "нет"}</div>
              <div className="text-xs text-muted">пустой каркас</div>
            </div>
          </div>
          <div>
            <h3 className="text-sm font-semibold">Что увидит каждый робот</h3>
            <div className="mt-2 overflow-hidden rounded-xl border border-line">
              <div className="grid grid-cols-[1.5fr_0.8fr] gap-2 bg-bg px-3 py-2 text-xs font-semibold text-muted">
                <span>Робот</span><span>Страница</span>
              </div>
              {data.bots.map((b) => (
                <div key={b.bot} className="border-t border-line px-3 py-2.5 text-sm">
                  <div className="grid grid-cols-[1.5fr_0.8fr] items-center gap-2">
                    <span>{b.label}</span>
                    <span className={`font-medium ${b.status === "pass" ? "text-green-700" : b.status === "warn" ? "text-amber-700" : "text-red-700"}`}>
                      {b.status === "pass" ? "прочитает" : b.status === "warn" ? "с оговоркой" : "не прочитает"}
                    </span>
                  </div>
                  <div className="mt-1 grid grid-cols-[1.5fr_0.8fr] gap-2 text-[13px] leading-relaxed text-muted">
                    <span>{b.detail}</span>
                    <span className="truncate font-mono text-[11px]" title={b.rule}>{b.rule}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <Checks checks={data.checks} />
          <p className="text-xs text-muted">
            Проверка читает первый ответ сервера без выполнения скриптов. Google и Яндекс могут отдавать страницу с выполненными скриптами, но делают это не всегда и с задержкой: текст, который лежит в самом HTML, видят все роботы.
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Каннибализация по sitemap ──────────────────────────────────────────────
type Conflict = { keywords: string[]; pages: { url: string; title: string; h1?: string }[]; severity: string; recommendation: string; overlap?: number };
type CannibalReport = { report: { totalPages: number; totalConflicts: number; conflicts: Conflict[]; scanned?: number; message?: string } };
const CSEV: Record<string, string> = { высокая: "bg-red-50 text-red-700", средняя: "bg-amber-50 text-amber-700", низкая: "bg-green-50 text-green-700" };
export function CannibalismSitemapTool() {
  const [url, setUrl] = useState("");
  const { busy, err, data, run } = useRun<CannibalReport>();
  const r = data?.report;
  return (
    <div className="card p-6 md:p-8">
      <p className="mb-3 text-sm text-muted">Введите адрес сайта — прочитаем карту сайта (адрес из robots.txt или /sitemap.xml), возьмём заголовки и H1 первых 100 страниц и сравним их попарно.</p>
      <UrlForm value={url} setValue={setUrl} busy={busy} placeholder="https://example.ru" button="Проверить сайт" onSubmit={() => void run("/api/tools/cannibalization-sitemap", { siteUrl: url })} />
      <Err err={err} />
      {r && (
        <div className="mt-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-bg p-4 text-center">
              <div className="text-3xl font-bold">{r.scanned ?? r.totalPages}</div>
              <div className="text-xs text-muted">страниц прочитано</div>
            </div>
            <div className="rounded-xl bg-bg p-4 text-center">
              <div className={`text-3xl font-bold ${r.totalConflicts > 0 ? "text-red-600" : "text-green-600"}`}>{r.totalConflicts}</div>
              <div className="text-xs text-muted">конфликтов</div>
            </div>
          </div>
          {r.message && <div className="rounded-xl bg-bg p-4 text-center text-sm text-muted">{r.message}</div>}
          {r.conflicts.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-line">
              {r.conflicts.map((c, i) => (
                <div key={i} className="border-b border-line p-3 last:border-b-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${CSEV[c.severity] || ""}`}>{c.severity}</span>
                    {c.overlap !== undefined && <span className="text-xs text-muted">совпадение {c.overlap} %</span>}
                    <span className="text-xs text-muted">слова: {c.keywords.join(", ") || "—"}</span>
                  </div>
                  {c.pages.map((p, j) => (
                    <a key={j} href={p.url} target="_blank" rel="noopener nofollow" className="mt-1 block rounded bg-bg px-2 py-1 text-sm hover:underline">
                      {p.title}
                      <span className="block truncate font-mono text-[11px] text-muted">{p.url}</span>
                    </a>
                  ))}
                  <p className="mt-1 text-xs text-muted">{c.recommendation}</p>
                </div>
              ))}
            </div>
          )}
          {r.conflicts.length === 0 && !r.message && (
            <div className="rounded-xl bg-green-50 p-4 text-center text-sm text-green-700">Конфликтов нет среди прочитанных страниц.</div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Аудит перелинковки ──────────────────────────────────────────────────────
type InternalLinksReport = {
  /** null — обход неполный: оценку не выводим */
  score: number | null;
  /** вся карта сайта открыта: сироты точные */
  complete: boolean;
  pagesScanned: number;
  pagesFoundInSitemap: number;
  contentPages: number;
  listPages: number;
  servicePages: number;
  contextualLinks: number;
  navigationLinks: number;
  navPages: number;
  genericAnchors: number;
  orphans: string[];
  /** неполный обход: ссылки с открытых страниц нет, но неоткрытые могут ссылаться */
  possibleOrphans: string[];
  lowIncoming: { url: string; incoming: number }[];
  suggestions: { target: string; donor: string; reason: string; overlap: string[] }[];
  listsWithoutTextLinks: number;
  notes: string[];
};

const shortUrl = (u: string) => u.replace(/^https?:\/\/[^/]+/, "") || "/";

export function InternalLinksTool() {
  const [url, setUrl] = useState("");
  const { busy, err, data, run } = useRun<InternalLinksReport>();
  const r = data;
  const score = r?.score ?? 0;
  return (
    <div className="card p-6 md:p-8">
      <p className="mb-3 text-sm text-muted">
        Введите адрес сайта — прочитаем карту сайта (адрес из robots.txt или /sitemap.xml), откроем до 100 страниц и разделим ссылки: навигационные (шапка, подвал, меню) отдельно, из текста отдельно.
        Если карта сайта больше лимита, идём от главной по ссылкам.
      </p>
      <UrlForm value={url} setValue={setUrl} busy={busy} placeholder="https://example.ru" button="Проверить перелинковку" onSubmit={() => void run("/api/tools/perelinkovka", { siteUrl: url })} />
      <Err err={err} />
      {r && (
        <div className="mt-6 space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              r.complete
                ? { v: `${score}/100`, k: "оценка структуры", tone: score >= 80 ? "text-green-600" : score >= 50 ? "text-amber-600" : "text-red-600" }
                : { v: "—", k: "оценка выводится только по полному обходу", tone: "text-amber-600" },
              { v: r.pagesFoundInSitemap ? `${r.pagesScanned} из ${r.pagesFoundInSitemap}` : String(r.pagesScanned), k: "страниц открыто", tone: "" },
              { v: String(r.contextualLinks), k: "ссылок из текста", tone: "" },
              r.complete
                ? { v: String(r.orphans.length), k: "страниц без ссылок из текста", tone: r.orphans.length ? "text-red-600" : "text-green-600" }
                : { v: String(r.possibleOrphans.length), k: "кандидатов в сироты, обход неполный", tone: r.possibleOrphans.length ? "text-amber-600" : "text-green-600" },
            ].map((x) => (
              <div key={x.k} className="rounded-xl bg-bg p-4 text-center">
                <div className={`text-2xl font-bold ${x.tone}`}>{x.v}</div>
                <div className="text-xs text-muted">{x.k}</div>
              </div>
            ))}
          </div>
          <p className="text-[13px] leading-relaxed text-muted">
            Текстовых страниц {r.contentPages} без главной, разделов и подборок {r.listPages}, служебных {r.servicePages}. Навигационных ссылок {r.navigationLinks}, из текста {r.contextualLinks}
            {r.genericAnchors > 0 && `, общих анкоров вроде «подробнее» — ${r.genericAnchors}`}.
            {r.listsWithoutTextLinks > 0 && ` Разделов без единой ссылки из текста: ${r.listsWithoutTextLinks}.`}
          </p>
          {r.complete ? (
            r.orphans.length === 0 && (
              <div className="rounded-xl bg-green-50 p-4 text-center text-sm text-green-700">По всей карте сайта нет текстовых страниц без ссылки из текста.</div>
            )
          ) : (
            <div className="rounded-xl bg-amber-50 p-4 text-[13px] leading-relaxed text-amber-800">
              {r.pagesFoundInSitemap === 0
                ? "Карта сайта не найдена, и сирот по ней не найти: обход идёт по ссылкам, у каждой открытой страницы входящая уже есть. Добавьте sitemap.xml и укажите адрес в robots.txt."
                : r.possibleOrphans.length > 0
                  ? `Обход неполный. Страниц без ссылок из текста с открытых страниц: ${r.possibleOrphans.length}. Это кандидаты в сироты, а не сироты: на них может ссылаться неоткрытая страница. Точный результат даёт полный обход в кабинете.`
                  : "Обход неполный: среди открытых страниц нет текстовых страниц без ссылки из текста, но сироты могли остаться среди неоткрытых. Точный результат даёт полный обход в кабинете."}
            </div>
          )}
          {r.notes.length > 0 && <p className="text-[12.5px] leading-relaxed text-muted">{r.notes.join(" · ")}</p>}
          {r.suggestions.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-line">
              {r.suggestions.map((s) => (
                <div key={s.target} className="border-b border-line p-3 last:border-b-0">
                  <a href={s.target} target="_blank" rel="noopener nofollow" className="block rounded bg-bg px-2 py-1 text-sm hover:underline">
                    <span className="font-mono text-[11px] text-muted">{shortUrl(s.target)}</span>
                  </a>
                  <p className="mt-1 text-xs text-muted">
                    {s.donor ? (
                      <>
                        Донор той же темы:{" "}
                        <a href={s.donor} target="_blank" rel="noopener nofollow" className="font-mono text-orange hover:underline">
                          {shortUrl(s.donor)}
                        </a>
                        . {s.reason}
                      </>
                    ) : (
                      s.reason
                    )}
                  </p>
                </div>
              ))}
            </div>
          )}
          {r.lowIncoming.length > 0 && (
            <div>
              <div className="mb-1 text-sm font-medium">Одна ссылка из текста</div>
              <div className="flex flex-wrap gap-2">
                {r.lowIncoming.slice(0, 20).map((t) => (
                  <a key={t.url} href={t.url} target="_blank" rel="noopener nofollow" className="rounded bg-bg px-2 py-1 font-mono text-[12px] text-ink hover:underline">
                    {shortUrl(t.url)}
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
