"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Ico } from "@/components/kabinet/icons";
import { useWorkspace } from "@/components/kabinet/useWorkspace";
import { saveSession, usageOfSession, type Session } from "@/lib/session";
import type { ActionItem } from "@/lib/store/actions";
import type { NextStep } from "@/lib/next-steps";

type Stats = {
  metrikaConfigured: boolean;
  webmasterConfigured: boolean;
  metrika?: { totals?: { visits: number; users: number; bounceRate: number; avgDurationSec: number }; errors: string[] };
};

type ServerArticle = { id: string; title: string; status: string; updated: string; projectId: string };

type AuditInfo = { at: string; googleScore: number | null; yandexScore: number | null; findings: { high: number; medium: number } };

type Queue = { items: ActionItem[]; open: number; steps: NextStep[]; audit: AuditInfo | null };

/** Главная кабинета: следующий шаг по фактическому состоянию аккаунта + живые цифры */
export default function KabinetHome() {
  const { session, setSession, project, ready } = useWorkspace();
  const [stats, setStats] = useState<Stats | null>(null);
  const [articles, setArticles] = useState<ServerArticle[]>([]);
  const [queue, setQueue] = useState<Queue | null>(null);

  useEffect(() => {
    if (!project) return;
    void fetch(`/api/integrations/stats?projectId=${encodeURIComponent(project.id)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then(setStats)
      .catch(() => undefined);
    void fetch(`/api/content?projectId=${encodeURIComponent(project.id)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { items?: ServerArticle[]; profile?: Partial<Session> }) => {
        setArticles(d.items || []);
        if (d.profile && session) {
          const next = { ...session, ...d.profile } as Session;
          saveSession(next);
          setSession(next);
        }
      })
      .catch(() => undefined);
    const loadQueue = () =>
      fetch(`/api/kabinet/actions?projectId=${encodeURIComponent(project.id)}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: Queue | null) => d && setQueue(d))
        .catch(() => undefined);
    void loadQueue();
    // Очередь меняется в других разделах — подписываемся на событие, как и меню слева
    window.addEventListener("insont-actions", loadQueue);
    return () => window.removeEventListener("insont-actions", loadQueue);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.id]);

  if (!ready || !session || !project) return null;

  const usage = usageOfSession(session);
  const hasMetrika = stats?.metrikaConfigured && stats?.metrika?.totals;
  const audit = queue?.audit || null;
  const steps = queue?.steps || [];
  const next = steps.filter((s) => !s.done).slice(0, 4);
  const doneCount = steps.filter((s) => s.done).length;
  const openTasks = (queue?.items || []).filter((i) => i.status === "open" || i.status === "doing");

  const PIPE = [
    {
      href: "/kabinet/statyi",
      icon: "edit",
      t: "Написать статью",
      d: `Ключ → план → черновик → WordPress. Осталось ${Math.max(0, usage.articles.limit - session.articlesUsed)} из ${usage.articles.limit}`,
      accent: "bg-orange-soft text-orange-ink",
    },
    {
      href: "/kabinet/issledovanie",
      icon: "search",
      t: "Замер в нейросетях",
      d: "Кого модели советуют клиентам в вашей нише",
      accent: "bg-info-soft text-info",
    },
    {
      href: "/kabinet/audit",
      icon: "check",
      t: "Аудит сайта",
      d: audit
        ? `Последний: Google ${audit.googleScore ?? "н/д"} / Яндекс ${audit.yandexScore ?? "н/д"} · ${dateRu(audit.at)}`
        : "Техника, тонкие страницы, доступ роботам",
      accent: "bg-good-soft text-good",
    },
    {
      href: "/kabinet/otchet",
      icon: "chart",
      t: "Недельный отчёт",
      d: "28 дней против предыдущих 28",
      accent: "bg-violet-soft text-violet",
    },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="ws-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-semibold tracking-tight">Что дальше</h2>
            {steps.length > 0 && (
              <span className="font-mono text-[11px] text-muted">
                {doneCount} из {steps.length}
              </span>
            )}
          </div>
          {!queue && <p className="mt-4 text-[14px] text-muted">Смотрим, что уже сделано…</p>}
          {queue && next.length === 0 && (
            <p className="mt-3 text-[14px] leading-relaxed text-muted">
              Базовые шаги пройдены. Дальше очередь подсказывает измерения: раз в неделю — аудит и замер, по их итогам — новые задачи.
            </p>
          )}
          <ol className="mt-3 space-y-1">
            {next.map((s, i) => (
              <li key={s.id}>
                <Link href={s.href} className="group flex items-start gap-3 rounded-[var(--radius-sm)] p-2.5 transition-colors hover:bg-bg">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line-strong font-mono text-[11px] text-muted">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold leading-snug">{s.title}</span>
                    <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">{s.detail}</span>
                  </span>
                  <span className="shrink-0 text-[13px] font-semibold text-orange-ink opacity-80 transition-opacity group-hover:opacity-100">
                    {s.cta} →
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </div>

        <div className="ws-card flex flex-col p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-semibold tracking-tight">Очередь задач</h2>
            <Link href="/kabinet/deystviya" className="text-[13px] font-semibold text-orange-ink hover:underline">
              Центр действий →
            </Link>
          </div>
          <p className="mt-1 text-[26px] font-semibold tabular-nums tracking-tight">{queue ? openTasks.length : "…"}</p>
          <p className="text-[13px] text-muted">{openTasks.length ? "открытых задач" : "открытых задач нет"}</p>
          <ul className="mt-3 space-y-2 text-[13.5px]">
            {openTasks.slice(0, 4).map((a) => (
              <li key={a.id} className="flex items-start gap-2">
                <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${a.impact === "high" ? "bg-bad" : a.impact === "medium" ? "bg-warn" : "bg-muted-2"}`} />
                <span className="min-w-0 flex-1 truncate">{a.title}</span>
              </li>
            ))}
          </ul>
          {!queue && <p className="mt-3 text-[13px] text-muted">Загружаем…</p>}
          {queue && openTasks.length === 0 && (
            <p className="mt-3 text-[13px] leading-relaxed text-muted">
              Задачи появляются после аудита, перелинковки и замера в нейросетях.
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {PIPE.map((x) => (
          <Link key={x.href} href={x.href} className="ws-card group flex items-start gap-3 p-4 transition-colors hover:border-line-strong">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-sm)] ${x.accent}`}>
              <Ico name={x.icon} className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold leading-snug">{x.t}</span>
              <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{x.d}</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            k: "Статей в библиотеке",
            v: String(articles.length),
            sub: `${articles.filter((a) => a.status === "готово").length} готово · ${articles.filter((a) => a.status === "опубликовано").length} опубликовано`,
          },
          {
            k: "Генерации текста в месяц",
            v: `${usage.prompts.used} / ${usage.prompts.limit}`,
            sub: `статьи ${usage.articles.used}/${usage.articles.limit} · аудиты ${usage.audits.used}/${usage.audits.limit}`,
          },
          {
            k: "Находки аудита",
            v: audit ? `${audit.findings.high + audit.findings.medium}` : "—",
            sub: audit ? `${audit.findings.high} срочных · ${audit.findings.medium} средних` : "аудит не запускался",
          },
          {
            k: "Визиты за 28 дней",
            v: hasMetrika ? String(stats!.metrika!.totals!.visits) : "—",
            sub: hasMetrika ? `${stats!.metrika!.totals!.bounceRate}% отказов` : "подключите Метрику",
          },
        ].map((x) => (
          <div key={x.k} className="ws-card p-4">
            <div className="font-mono text-[11px] uppercase tracking-wide text-muted">{x.k}</div>
            <div className="mt-1 text-[26px] font-semibold tabular-nums tracking-tight">{x.v}</div>
            <div className="text-[12px] text-muted">{x.sub}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="ws-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-semibold tracking-tight">Последние статьи</h2>
            <Link href="/kabinet/kontent" className="text-[13px] font-semibold text-orange-ink hover:underline">
              Все →
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-line-soft">
            {articles.slice(0, 5).map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2.5 text-[13.5px]">
                <span className="truncate pr-3">{c.title}</span>
                <span className="shrink-0 text-[12px] text-muted">{c.status}</span>
              </li>
            ))}
            {!articles.length && (
              <li className="py-4 text-[13px] text-muted">
                Пока пусто.{" "}
                <Link href="/kabinet/statyi" className="font-semibold text-orange-ink hover:underline">
                  Напишите первую →
                </Link>
              </li>
            )}
          </ul>
        </div>

        <div className="ws-card p-5">
          <h2 className="text-[17px] font-semibold tracking-tight">Инструменты</h2>
          <ul className="mt-3 grid grid-cols-2 gap-2">
            {[
              { href: "/kabinet/kluchi", icon: "key", t: "Ключи", d: "Вордстат и подсказки" },
              { href: "/kabinet/perelinkovka", icon: "link", t: "Перелинковка", d: "сироты и доноры" },
              { href: "/kabinet/kanibalizatsiya", icon: "search", t: "Каннибализация", d: "конфликты страниц" },
              { href: "/kabinet/konkurenty", icon: "chart", t: "Конкуренты", d: "сравнение сайтов" },
              { href: "/kabinet/boty", icon: "bot", t: "ИИ-боты", d: "доступ роботам" },
              { href: "/kabinet/vidimost", icon: "chart", t: "Видимость", d: "Метрика и Вебмастер" },
            ].map((x) => (
              <li key={x.href}>
                <Link href={x.href} className="group flex items-center gap-2.5 rounded-[var(--radius-sm)] p-2.5 transition-colors hover:bg-bg">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-bg-deep text-muted transition-colors group-hover:bg-orange-soft group-hover:text-orange-ink">
                    <Ico name={x.icon} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13.5px] font-semibold leading-tight">{x.t}</span>
                    <span className="block truncate text-[11.5px] text-muted">{x.d}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function dateRu(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
}
