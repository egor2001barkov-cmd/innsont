"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useWorkspace } from "@/components/kabinet/useWorkspace";
import type { ActionCat, ActionItem, ActionStatus } from "@/lib/store/actions";
import type { NextStep } from "@/lib/next-steps";

type State = { items: ActionItem[]; open: number; byCat: Record<string, number>; steps: NextStep[] };

const CATS: ("все" | ActionCat)[] = ["все", "Техника", "Контент", "Боты", "Ссылки", "Цитаты"];
const TABS = [
  { id: "open", label: "Открытые", match: (i: ActionItem) => i.status === "open" || i.status === "doing" },
  { id: "done", label: "Закрытые", match: (i: ActionItem) => i.status === "done" || i.status === "skipped" },
] as const;

/** Сколько задач показываем в блоке «На эту неделю»: очередь должна оставаться обзорной. */
const WEEK_SIZE = 5;

const IMPACT: Record<ActionItem["impact"], { label: string; cls: string }> = {
  high: { label: "Срочно", cls: "bg-bad-soft text-bad" },
  medium: { label: "Важно", cls: "bg-warn-soft text-warn" },
  low: { label: "Можно позже", cls: "bg-bg-deep text-muted" },
};

const SOURCE: Record<ActionItem["source"], string> = {
  audit: "из аудита сайта",
  links: "из перелинковки",
  research: "из замера в нейросетях",
};

function dateRu(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
}

export default function ActionsPage() {
  const { session, project, ready } = useWorkspace();
  const [state, setState] = useState<State | null>(null);
  const [cat, setCat] = useState<(typeof CATS)[number]>("все");
  const [tab, setTab] = useState<"open" | "done">("open");
  const [err, setErr] = useState("");
  const [busyId, setBusyId] = useState("");

  const projectId = project?.id || "";

  useEffect(() => {
    if (!projectId) return;
    void fetch(`/api/kabinet/actions?projectId=${encodeURIComponent(projectId)}`, { cache: "no-store" })
      .then(async (r) => {
        const d = (await r.json().catch(() => ({}))) as State & { error?: string };
        if (!r.ok) throw new Error(d.error || `Ошибка ${r.status}`);
        setState(d);
      })
      .catch((e: unknown) => setErr(e instanceof Error ? e.message : "Не удалось загрузить задачи"));
  }, [projectId]);

  if (!ready || !session) return null;

  async function setStatus(id: string, status: ActionStatus) {
    setBusyId(id);
    try {
      const r = await fetch("/api/kabinet/actions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      if (!r.ok) throw new Error("Не удалось сохранить статус");
      const d = (await r.json()) as { item: ActionItem };
      const items = (state?.items || []).map((i) => (i.id === id ? d.item : i));
      const open = items.filter((i) => i.status === "open" || i.status === "doing").length;
      setState({ items, open, byCat: state?.byCat || {}, steps: state?.steps || [] });
      window.dispatchEvent(new Event("insont-actions"));
    } catch {
      setErr("Изменение не сохранилось — проверьте соединение и попробуйте ещё раз");
    } finally {
      setBusyId("");
    }
  }

  const items = state?.items || [];
  const openItems = items.filter(TABS[0].match);
  const doneItems = items.filter(TABS[1].match);
  const total = items.length;
  const week = openItems.slice(0, WEEK_SIZE);
  const rest = openItems.slice(WEEK_SIZE);
  const shownList = tab === "open" ? [...week, ...rest] : doneItems;
  const shown = cat === "все" ? shownList : shownList.filter((i) => i.cat === cat);
  const pct = total ? Math.round((doneItems.length / total) * 100) : 0;
  const next = (state?.steps || []).filter((s) => !s.done).slice(0, 3);
  const autoClosed = doneItems.filter((i) => i.autoClosedAt).length;

  return (
    <div className="mx-auto max-w-[1080px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[24px] font-semibold tracking-tight">Центр действий</h2>
          <p className="mt-1 max-w-[620px] text-[14px] leading-relaxed text-muted">
            Очередь работ собирается из измерений: аудит приносит находки с инструкцией, перелинковка — куда поставить
            ссылку, замер в нейросетях — вопросы, на которых вас не назвали. Повторное измерение закрывает исправленное само.
          </p>
        </div>
        <div className="min-w-[220px]">
          <div className="flex items-baseline justify-between text-[13px] text-muted">
            <span>
              {doneItems.length} из {total} закрыто
            </span>
            <span className="font-semibold tabular-nums text-ink">{pct}%</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-bg-deep">
            <div className="h-full rounded-full bg-good transition-[width] duration-500" style={{ width: `${pct}%` }} />
          </div>
          {autoClosed > 0 && <p className="mt-1.5 text-[12px] text-muted">{autoClosed} закрыты повторной проверкой</p>}
        </div>
      </div>

      {next.length > 0 && (
        <section className="mt-6">
          <div className="ws-nav-label">Что дальше</div>
          <div className="mt-2 grid gap-3 md:grid-cols-3">
            {next.map((s, i) => (
              <Link key={s.id} href={s.href} className="ws-card group p-4 transition-colors hover:border-line-strong">
                <div className="font-mono text-[11px] text-muted-2">0{i + 1}</div>
                <div className="mt-1 text-[15px] font-semibold leading-snug">{s.title}</div>
                <p className="mt-1 line-clamp-3 text-[13px] leading-relaxed text-muted">{s.detail}</p>
                <span className="mt-3 inline-block text-[13px] font-semibold text-orange-ink group-hover:underline">{s.cta} →</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {CATS.map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
                  cat === c ? "bg-ink text-bg" : "bg-paper text-ink-soft ring-1 ring-line hover:text-ink"
                }`}
              >
                {c === "все" ? "Все" : c}
                {c !== "все" && state?.byCat?.[c] ? <span className="ml-1 tabular-nums text-muted">{state.byCat[c]}</span> : null}
              </button>
            ))}
          </div>
          <div className="flex gap-1 rounded-full bg-bg-deep p-1 text-[13px] font-medium">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`rounded-full px-3.5 py-1.5 transition-colors ${tab === t.id ? "bg-paper text-ink shadow-[var(--shadow-sm)]" : "text-muted hover:text-ink"}`}
              >
                {t.label}
                {t.id === "open" && openItems.length ? <span className="ml-1.5 tabular-nums">{openItems.length}</span> : null}
              </button>
            ))}
          </div>
        </div>

        {err && <p className="mt-4 text-[13px] text-bad">{err}</p>}

        {!state && !err && <p className="mt-6 text-[14px] text-muted">Загружаем задачи…</p>}

        {state && shown.length === 0 && (
          <div className="ws-card mt-4 p-8 text-center">
            <p className="text-[16px] font-semibold">{tab === "open" ? "Открытых задач нет" : "Закрытых задач пока нет"}</p>
            <p className="mx-auto mt-2 max-w-[480px] text-[14px] leading-relaxed text-muted">
              {openItems.length === 0 && tab === "open"
                ? "Задачи появляются после измерений. Запустите аудит сайта, перелинковку или замер в нейросетях — находки средней важности и выше сами лягут в очередь."
                : "Смените фильтр, чтобы увидеть остальные задачи."}
            </p>
            {openItems.length === 0 && tab === "open" && (
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Link href="/kabinet/audit" className="ws-btn ws-btn-primary">Аудит сайта</Link>
                <Link href="/kabinet/perelinkovka" className="ws-btn ws-btn-outline">Перелинковка</Link>
                <Link href="/kabinet/issledovanie" className="ws-btn ws-btn-outline">Замер в нейросетях</Link>
              </div>
            )}
          </div>
        )}

        <div className="mt-4 space-y-3">
          {week.length > 0 && tab === "open" && cat === "все" && <div className="ws-nav-label pt-1">На эту неделю — сначала то, что важнее</div>}
          {shown.map((it) => {
            const closed = it.status === "done" || it.status === "skipped";
            return (
              <article key={it.id} className={`ws-card p-4 ${closed ? "opacity-70" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${IMPACT[it.impact].cls}`}>{IMPACT[it.impact].label}</span>
                      <span className="font-mono text-[11px] uppercase tracking-wide text-muted">{it.cat}</span>
                      <span className="text-[12px] text-muted-2">· {SOURCE[it.source]}</span>
                      {it.status === "doing" && <span className="text-[12px] font-medium text-info">в работе</span>}
                      {it.status === "skipped" && <span className="text-[12px] text-muted">пропущено</span>}
                      {it.autoClosedAt && <span className="text-[12px] text-good">закрыто повторной проверкой {dateRu(it.autoClosedAt)}</span>}
                    </div>
                    <h3 className="mt-1.5 text-[16px] font-semibold leading-snug">{it.title}</h3>
                    <p className="mt-1 text-[14px] leading-relaxed text-ink-soft">{it.detail}</p>
                    {it.fix && (
                      <details className="mt-2">
                        <summary className="cursor-pointer text-[13px] font-medium text-orange-ink">Как исправить</summary>
                        <p className="mt-1 rounded-[var(--radius-sm)] bg-orange-soft p-3 text-[14px] leading-relaxed text-ink-soft">{it.fix}</p>
                      </details>
                    )}
                    {it.url && <p className="mt-2 truncate text-[12px] text-muted">Страница: {it.url}</p>}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {it.link && (
                      <Link href={it.link.href} className="ws-btn ws-btn-outline px-3 py-1.5 text-[13px]">
                        {it.link.label}
                      </Link>
                    )}
                    {!closed && (
                      <>
                        <button className="ws-btn ws-btn-outline px-3 py-1.5 text-[13px]" disabled={busyId === it.id} onClick={() => void setStatus(it.id, "doing")}>
                          В работе
                        </button>
                        <button className="ws-btn ws-btn-primary px-3 py-1.5 text-[13px]" disabled={busyId === it.id} onClick={() => void setStatus(it.id, "done")}>
                          Готово
                        </button>
                        <button className="px-2 py-1.5 text-[13px] text-muted hover:text-ink" disabled={busyId === it.id} onClick={() => void setStatus(it.id, "skipped")}>
                          Пропустить
                        </button>
                      </>
                    )}
                    {closed && (
                      <button className="ws-btn ws-btn-outline px-3 py-1.5 text-[13px]" disabled={busyId === it.id} onClick={() => void setStatus(it.id, "open")}>
                        Вернуть
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
