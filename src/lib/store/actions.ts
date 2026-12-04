import { createHash } from "crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "fs";
import { join } from "path";

/**
 * Очередь работ — «Центр действий» (04.12.2026).
 *
 * Задачи собираются из измерений: аудит сайта приносит находки с инструкцией, перелинковка —
 * пары «донор → цель», замер в нейросетях — вопросы, на которых бренд не назвали.
 * Хранятся на сервере в аккаунте (data/accounts/{id}/actions.json), поэтому видны
 * с любого устройства. Раньше очередь лежала только в браузере и была закрыта за тариф.
 *
 * Повторное измерение сверяет очередь с фактами: задача, чья причина больше не находится,
 * закрывается сама; выполненная вручную задача при повторном появлении причины не воскресает.
 */
export type ActionStatus = "open" | "doing" | "done" | "skipped";
export type ActionCat = "Техника" | "Контент" | "Цитаты" | "Боты" | "Ссылки";
export type ActionImpact = "high" | "medium" | "low";
export type ActionSource = "audit" | "links" | "research";

export type ActionItem = {
  id: string;
  accountId: string;
  /** Проект кабинета; "" — задача относится ко всему аккаунту (замер в нейросетях). */
  projectId: string;
  source: ActionSource;
  /** Группа внутри источника: сайт или номер исследования. Очередь сверяется в пределах группы. */
  scope: string;
  cat: ActionCat;
  impact: ActionImpact;
  title: string;
  detail: string;
  /** Как исправить — своими словами. */
  fix?: string;
  /** Адрес страницы, к которой относится задача. */
  url?: string;
  /** Куда перейти, чтобы сделать. */
  link?: { label: string; href: string };
  status: ActionStatus;
  createdAt: string;
  updatedAt: string;
  /** Когда источник в последний раз подтверждал, что причина ещё есть. */
  lastSeenAt: string;
  /** Закрыто повторным измерением, а не вручную. */
  autoClosedAt?: string;
};

export type NewAction = {
  /** Стабильный ключ причины: по нему задача узнаётся при повторном измерении. */
  key: string;
  cat: ActionCat;
  impact: ActionImpact;
  title: string;
  detail: string;
  fix?: string;
  url?: string;
  link?: { label: string; href: string };
};

export type UpsertResult = { added: number; updated: number; autoClosed: number; open: number };

/** Открытых задач на проект не копим: очередь должна оставаться обзорной. */
const MAX_OPEN = 60;
/** Выполненные и пропущенные задачи старше этого срока убираются из файла. */
const KEEP_CLOSED_DAYS = 90;

function dir(accountId: string) {
  return join(process.cwd(), "data", "accounts", accountId);
}

function pathOf(accountId: string) {
  return join(dir(accountId), "actions.json");
}

function read(accountId: string): ActionItem[] {
  try {
    const data = JSON.parse(readFileSync(pathOf(accountId), "utf8")) as { items?: ActionItem[] };
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
}

function write(accountId: string, items: ActionItem[]) {
  mkdirSync(dir(accountId), { recursive: true });
  const tmp = `${pathOf(accountId)}.tmp`;
  writeFileSync(tmp, JSON.stringify({ items }, null, 2), "utf8");
  renameSync(tmp, pathOf(accountId));
}

function idFor(source: ActionSource, key: string) {
  return `${source}-${createHash("sha1").update(key).digest("hex").slice(0, 14)}`;
}

const IMPACT_WEIGHT: Record<ActionImpact, number> = { high: 0, medium: 1, low: 2 };
/** Сначала важное, внутри важности — новое сверху. */
const byPriority = (a: ActionItem, b: ActionItem) =>
  IMPACT_WEIGHT[a.impact] - IMPACT_WEIGHT[b.impact] || b.lastSeenAt.localeCompare(a.lastSeenAt);

export function listActions(accountId: string, projectId?: string): ActionItem[] {
  const items = read(accountId);
  return (projectId === undefined ? items : items.filter((i) => i.projectId === projectId)).sort(byPriority);
}

export function openActionCount(accountId: string): number {
  return read(accountId).filter((i) => i.status === "open" || i.status === "doing").length;
}

export function setActionStatus(accountId: string, id: string, status: ActionStatus): ActionItem | null {
  const items = read(accountId);
  const item = items.find((i) => i.id === id && i.accountId === accountId);
  if (!item) return null;
  item.status = status;
  item.updatedAt = new Date().toISOString();
  write(accountId, items);
  return item;
}

/**
 * Сверяет очередь с результатом измерения: новые причины становятся задачами, уже известные
 * обновляются, а задачи той же группы, которых измерение больше не нашло, закрываются.
 */
export function upsertActions(
  accountId: string,
  projectId: string,
  source: ActionSource,
  scope: string,
  incoming: NewAction[],
  now = new Date(),
): UpsertResult {
  const iso = now.toISOString();
  const items = read(accountId);
  const group = items.filter((i) => i.projectId === projectId && i.source === source && i.scope === scope);
  const seen = new Set<string>();
  let added = 0;
  let updated = 0;
  // Лимит считаем на проект: шумный аудит одного сайта не должен глушить очередь другого
  let open = items.filter((i) => i.projectId === projectId && (i.status === "open" || i.status === "doing")).length;

  for (const n of incoming) {
    const id = idFor(source, n.key);
    seen.add(id);
    const existing = group.find((i) => i.id === id);
    if (existing) {
      existing.title = n.title;
      existing.detail = n.detail;
      existing.fix = n.fix;
      existing.url = n.url;
      existing.link = n.link;
      existing.impact = n.impact;
      existing.lastSeenAt = iso;
      updated++;
      continue;
    }
    if (open >= MAX_OPEN) continue;
    open++;
    items.push({
      id,
      accountId,
      projectId,
      source,
      scope,
      cat: n.cat,
      impact: n.impact,
      title: n.title.slice(0, 200),
      detail: n.detail.slice(0, 600),
      fix: n.fix?.slice(0, 600),
      url: n.url,
      link: n.link,
      status: "open",
      createdAt: iso,
      updatedAt: iso,
      lastSeenAt: iso,
    });
    added++;
  }

  let autoClosed = 0;
  for (const item of group) {
    if (seen.has(item.id)) continue;
    if (item.status === "open" || item.status === "doing") {
      item.status = "done";
      item.autoClosedAt = iso;
      item.updatedAt = iso;
      autoClosed++;
    }
  }

  const cutoff = now.getTime() - KEEP_CLOSED_DAYS * 86_400_000;
  const kept = items.filter((i) => i.status === "open" || i.status === "doing" || Date.parse(i.updatedAt) > cutoff);
  write(accountId, kept);

  return {
    added,
    updated,
    autoClosed,
    open: kept.filter((i) => i.status === "open" || i.status === "doing").length,
  };
}

/** Убирает задачи источника — например, когда сайт в проекте поменялся. */
export function clearSource(accountId: string, source: ActionSource, scope?: string): number {
  const items = read(accountId);
  const kept = items.filter((i) => !(i.source === source && (scope === undefined || i.scope === scope)));
  write(accountId, kept);
  return items.length - kept.length;
}

/** Для кабинета: без внутреннего идентификатора аккаунта. */
export function publicAction(i: ActionItem) {
  const { accountId: _a, ...rest } = i;
  return rest;
}
