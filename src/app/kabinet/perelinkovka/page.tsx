"use client";

import { useState } from "react";
import { useWorkspace } from "@/components/kabinet/useWorkspace";
import { saveSession, type Session } from "@/lib/session";

type Audit = {
  mode?: "audit";
  site: string;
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
  topTargets: { url: string; incoming: number }[];
  anchors: { anchor: string; count: number }[];
  suggestions: { target: string; donor: string; reason: string; overlap: string[] }[];
  listsWithoutTextLinks: number;
  notes: string[];
};

type CampaignLink = {
  donor: string;
  anchor: string;
  target: string;
  targetTitle: string;
  reason: string;
  context: string;
  overlap: string[];
};

type Campaign = {
  mode?: "campaign";
  site: string;
  targetsConsidered: number;
  links: CampaignLink[];
  rejected: { target: string; reason: string }[];
  anchorsUsed: { anchor: string; count: number }[];
  notes: string[];
  audit: Audit;
};

type Report = Audit | Campaign;

const PAGE_OPTIONS = [50, 100, 150, 300, 600, 1000];

export default function PerelinkovkaPage() {
  const { session, setSession, project, ready } = useWorkspace();
  const [maxPages, setMaxPages] = useState(150);
  const [busy, setBusy] = useState<"audit" | "campaign" | "">("");
  const [err, setErr] = useState("");
  const [report, setReport] = useState<Report | null>(null);

  if (!ready || !project) return null;

  async function run(mode: "audit" | "campaign") {
    if (busy) return;
    setBusy(mode);
    setErr("");
    setReport(null);
    const res = await fetch("/api/kabinet/perelinkovka", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ siteUrl: project!.url, mode, maxPages, projectId: project!.id }),
    });
    const data = (await res.json().catch(() => ({}))) as { profile?: Partial<Session>; error?: string } & Partial<Report>;
    setBusy("");
    if (data.profile && session) {
      const next = { ...session, ...data.profile };
      saveSession(next);
      setSession(next);
    }
    if (!res.ok || !data.mode) {
      setErr(data.error || "Не удалось проанализировать сайт");
      return;
    }
    setReport(data as Report);
  }

  function exportPlan() {
    if (!report || report.mode !== "campaign") return;
    const lines = [
      `# План перелинковки — ${report.site} (${new Date().toISOString().slice(0, 10)})`,
      `Целей рассмотрено: ${report.targetsConsidered} · ссылок в плане: ${report.links.length}`,
      "",
      "| Донор | Анкор (дословный) | Цель | Предложение донора | Почему |",
      "| --- | --- | --- | --- | --- |",
      ...report.links.map(
        (l) => `| ${l.donor} | ${l.anchor} | ${l.target} | ${l.context.replace(/\|/g, "/")} | ${l.reason} |`
      ),
      "",
      ...(report.rejected.length
        ? ["## Отклонено гейтом", "", ...report.rejected.map((r) => `- ${r.target}: ${r.reason}`)]
        : []),
      "",
      "## Как обходили сайт",
      "",
      ...report.notes.map((n) => `- ${n}`),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `perelinkovka-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
  }

  const short = (u: string) => u.replace(/^https?:\/\/[^/]+/, "") || "/";
  const audit = report?.mode === "campaign" ? report.audit : report?.mode === "audit" ? report : null;
  const scoreColor = (s: number) => (s >= 80 ? "text-[#15803d]" : s >= 50 ? "text-[#b45309]" : "text-[#b91c1c]");

  return (
    <div className="mx-auto max-w-5xl">
      <p className="max-w-2xl text-sm text-[#6b7280]">
        Обходит карту сайта и делит ссылки на навигационные (шапка, подвал, меню) и ссылки из текста.
        Сироты — текстовые страницы без ссылок из текста; для них подбирается донор той же темы.
        Политика, контакты и корзина сиротами не считаются. Если карта больше лимита, обход идёт от главной
        по ссылкам: оценка не выводится, а страницы без ссылок с открытых — только кандидаты в сироты.
      </p>

      <div className="ws-card mt-3 flex flex-wrap items-center gap-3 p-4 text-[13px]">
        <label className="flex items-center gap-2 font-medium">
          Страниц из карты сайта:
          <select className="ws-input w-auto py-1" value={maxPages} onChange={(e) => setMaxPages(Number(e.target.value))}>
            {PAGE_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n === 150 ? "150 (по умолчанию)" : n === 1000 ? "1000 (всё, дольше)" : n}
              </option>
            ))}
          </select>
        </label>
        <span className="truncate text-[12px] text-[#9ca3af]">{project.url}</span>
        {err && <span className="text-[13px] text-[#b91c1c]">{err}</span>}
        <div className="ml-auto flex gap-2">
          <button className="ws-btn ws-btn-outline" onClick={() => void run("audit")} disabled={Boolean(busy)}>
            {busy === "audit" ? (
              <span className="flex items-center gap-2"><span className="ws-spinner ws-spinner-dark" /> Обходим сайт…</span>
            ) : (
              "Анализ"
            )}
          </button>
          <button className="ws-btn ws-btn-primary" onClick={() => void run("campaign")} disabled={Boolean(busy)}>
            {busy === "campaign" ? (
              <span className="flex items-center gap-2"><span className="ws-spinner" /> Составляем план…</span>
            ) : (
              "Предложить ссылки"
            )}
          </button>
        </div>
      </div>

      {audit && (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            {[
              audit.complete
                ? { k: "Скор структуры", v: `${audit.score}/100` }
                : { k: "Скор: нужен полный обход", v: "—" },
              { k: "Страниц открыто", v: audit.pagesFoundInSitemap ? `${audit.pagesScanned} из ${audit.pagesFoundInSitemap}` : audit.pagesScanned },
              { k: "Ссылок из текста", v: audit.contextualLinks },
              audit.complete
                ? { k: "Сирот", v: String(audit.orphans.length) }
                : { k: "Кандидатов в сироты, обход неполный", v: String(audit.possibleOrphans.length) },
            ].map((x) => (
              <div key={x.k} className="ws-card p-4 text-center">
                <div className={`text-[26px] font-bold ${x.k.includes("Скор") ? scoreColor(audit.score ?? 0) : ""}`}>{x.v}</div>
                <div className="text-[12px] text-[#6b7280]">{x.k}</div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[12.5px] text-[#6b7280]">
            Из открытых страниц: текстовых {audit.contentPages} без главной, разделов и подборок {audit.listPages}, служебных {audit.servicePages}.
            Навигационных ссылок {audit.navigationLinks}, шапка или подвал распознаны на {audit.navPages} страницах.
            {audit.genericAnchors > 0 && ` Общих анкоров («подробнее», «далее»): ${audit.genericAnchors}.`}
            {audit.listsWithoutTextLinks > 0 && ` Разделов без единой ссылки из текста: ${audit.listsWithoutTextLinks}.`}
          </p>

          {audit.notes.length > 0 && (
            <p className="mt-2 text-[12.5px] text-[#9ca3af]">{audit.notes.join(" · ")}</p>
          )}

          {!audit.complete && (
            <p className="mt-2 rounded-lg bg-[#fffbeb] p-3 text-[13px] leading-relaxed text-[#92400e]">
              {audit.pagesFoundInSitemap === 0
                ? "Карта сайта не найдена: без неё сирот не найти, обход идёт по ссылкам. Добавьте sitemap.xml и укажите его адрес в robots.txt."
                : `Обход неполный: оценки и сирот нет, страницы без ссылок с открытых (${audit.possibleOrphans.length}) — только кандидаты. ` +
                  `Для точного результата выберите число страниц не меньше ${audit.pagesFoundInSitemap}.`}
            </p>
          )}
        </>
      )}

      {report?.mode === "audit" && (
        <>
          {report.suggestions.length > 0 && (
            <div className="ws-card mt-4 overflow-x-auto">
              <div className="border-b border-[#f3f4f6] p-3 text-sm font-semibold">
                {report.complete ? "Сироты: откуда добавить ссылку из текста" : "Кандидаты в сироты: откуда добавить ссылку из текста"}
              </div>
              <table className="ws-table">
                <thead>
                  <tr>
                    <th>Страница без ссылок из текста</th>
                    <th>Донор той же темы</th>
                    <th>Почему</th>
                  </tr>
                </thead>
                <tbody>
                  {report.suggestions.map((s) => (
                    <tr key={s.target}>
                      <td className="max-w-[220px] truncate" title={s.target}>
                        <a href={s.target} target="_blank" rel="noreferrer" className="text-[#ea580c] hover:underline">{short(s.target)}</a>
                      </td>
                      <td className="max-w-[220px] truncate" title={s.donor}>
                        {s.donor ? <a href={s.donor} target="_blank" rel="noreferrer" className="hover:underline">{short(s.donor)}</a> : "—"}
                      </td>
                      <td className="text-[12.5px] text-[#6b7280]">{s.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {report.lowIncoming.length > 0 && (
              <div className="ws-card overflow-hidden">
                <div className="border-b border-[#f3f4f6] p-3 text-sm font-semibold">Одна ссылка из текста ({report.lowIncoming.length})</div>
                <ul className="max-h-64 divide-y divide-[#f3f4f6] overflow-y-auto">
                  {report.lowIncoming.map((t) => (
                    <li key={t.url} className="px-3 py-2 text-[13px]">
                      <a href={t.url} target="_blank" rel="noreferrer" className="truncate text-[#ea580c] hover:underline">{short(t.url)}</a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {report.topTargets.length > 0 && (
              <div className="ws-card overflow-hidden">
                <div className="border-b border-[#f3f4f6] p-3 text-sm font-semibold">Больше всего ссылок из текста</div>
                <ul className="max-h-64 divide-y divide-[#f3f4f6] overflow-y-auto">
                  {report.topTargets.map((t) => (
                    <li key={t.url} className="flex items-center gap-2 px-3 py-2 text-[13px]">
                      <span className="truncate">{short(t.url)}</span>
                      <span className="ml-auto shrink-0 rounded bg-[#f0fdf4] px-1.5 py-0.5 text-[11px] text-[#15803d]">{t.incoming}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {report.anchors.length > 0 && (
            <div className="ws-card mt-4 overflow-hidden">
              <div className="border-b border-[#f3f4f6] p-3 text-sm font-semibold">Частые анкоры ссылок из текста</div>
              <div className="flex flex-wrap gap-2 p-3">
                {report.anchors.slice(0, 20).map((a) => (
                  <span key={a.anchor} className="rounded bg-[#f3f4f6] px-2 py-1 text-[12px] text-[#374151]">
                    {a.anchor || <i className="text-[#9ca3af]">без текста</i>} <b className="text-[#9ca3af]">×{a.count}</b>
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {report?.mode === "campaign" && (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="text-[13px] text-[#6b7280]">
              Целей: {report.targetsConsidered} · ссылок в плане: <b>{report.links.length}</b> · отклонено гейтом: {report.rejected.length}
            </span>
            <button className="ws-btn ws-btn-outline py-1 text-[12px] ml-auto" onClick={exportPlan}>Экспорт .md</button>
          </div>
          <p className="mt-1 text-[12.5px] text-[#9ca3af]">
            Анкор — дословные слова из текста донора, совпадающие со словами заголовка цели. Прочитайте предложение
            до вставки: ссылка должна быть полезна читателю донора, иначе не ставьте.
          </p>

          {report.links.length > 0 && (
            <div className="ws-card mt-3 overflow-x-auto">
              <table className="ws-table">
                <thead>
                  <tr>
                    <th>Донор</th>
                    <th>Анкор (дословный из текста)</th>
                    <th>Предложение донора</th>
                    <th>Цель</th>
                    <th>Почему</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {report.links.map((l, i) => (
                    <tr key={i}>
                      <td className="max-w-[160px] truncate" title={l.donor}>{short(l.donor)}</td>
                      <td>
                        <button
                          className="rounded bg-[#f3f0ff] px-1.5 py-0.5 font-mono text-[12px] text-[#7c3aed] hover:bg-[#ece5ff]"
                          title="Скопировать анкор"
                          onClick={() => void navigator.clipboard.writeText(l.anchor)}
                        >
                          {l.anchor} ⧉
                        </button>
                      </td>
                      <td className="max-w-[320px] text-[12.5px] text-[#374151]">{l.context}</td>
                      <td className="max-w-[160px] truncate" title={l.targetTitle}>
                        <a href={l.target} target="_blank" rel="noreferrer" className="text-[#ea580c] hover:underline">{short(l.target)}</a>
                      </td>
                      <td className="max-w-[180px] text-[12.5px] text-[#6b7280]">{l.reason}</td>
                      <td>
                        <button
                          className="text-[12px] text-[#6b7280] underline hover:text-[#ea580c]"
                          title="Скопировать готовую markdown-ссылку"
                          onClick={() => void navigator.clipboard.writeText(`[${l.anchor}](${l.target})`)}
                        >
                          md-ссылку
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {report.rejected.length > 0 && (
            <div className="ws-card mt-3 p-4 text-[12.5px] text-[#6b7280]">
              <b>Отклонено гейтом валидации:</b>
              <ul className="mt-1 list-disc pl-5">
                {report.rejected.map((r, i) => (
                  <li key={i}>{short(r.target)} — {r.reason}</li>
                ))}
              </ul>
            </div>
          )}

          <p className="mt-3 text-[12.5px] text-[#9ca3af]">
            Внедряйте по правилам: обёртка существующего текста в ссылку, вёрстку не менять, после вставки —
            повторный анализ. Кнопка «md-ссылку» копирует готовый фрагмент для CMS.
          </p>
        </>
      )}
    </div>
  );
}
