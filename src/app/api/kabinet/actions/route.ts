import { NextResponse } from "next/server";
import { badRequest, currentAccount, unauthorized } from "@/lib/api";
import { listActions, openActionCount, publicAction, setActionStatus, upsertActions, type ActionCat, type ActionImpact, type ActionStatus, type NewAction } from "@/lib/store/actions";
import { nextSteps } from "@/lib/next-steps";
import { latestAudit } from "@/lib/store/audits";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CATS: ActionCat[] = ["Техника", "Контент", "Цитаты", "Боты", "Ссылки"];

/**
 * Очередь работ — «Центр действий».
 * GET  ?projectId=  → задачи проекта, число открытых, «что дальше»
 *      ?count=1    → только число открытых (для значка в меню)
 * PATCH { id, status }  → open | doing | done | skipped
 */
export async function GET(req: Request) {
  const acc = currentAccount(req);
  if (!acc) return unauthorized();
  const url = new URL(req.url);
  const projectId = (url.searchParams.get("projectId") || "").slice(0, 80);

  if (url.searchParams.get("count") === "1") {
    return NextResponse.json({ open: listActions(acc.id).filter((i) => i.status === "open" || i.status === "doing").length });
  }

  // Замер в нейросетях относится ко всему аккаунту, а не к одному сайту
  const items = projectId
    ? [...listActions(acc.id, projectId), ...listActions(acc.id, "")]
    : listActions(acc.id);
  const open = items.filter((i) => i.status === "open" || i.status === "doing");
  const byCat: Record<string, number> = {};
  for (const i of open) byCat[i.cat] = (byCat[i.cat] || 0) + 1;

  return NextResponse.json({
    items: items.map(publicAction),
    open: open.length,
    byCat,
    steps: projectId ? nextSteps(acc, projectId) : [],
    audit: projectId ? latestAudit(acc.id, projectId) : null,
  });
}

export async function PATCH(req: Request) {
  const acc = currentAccount(req);
  if (!acc) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { id?: unknown; status?: unknown };
  const id = typeof body.id === "string" ? body.id : "";
  const status = body.status;
  if (!id || (status !== "open" && status !== "doing" && status !== "done" && status !== "skipped")) {
    return badRequest("Нужны id задачи и статус: open, doing, done или skipped");
  }
  const item = setActionStatus(acc.id, id, status as ActionStatus);
  if (!item) return NextResponse.json({ error: "Задача не найдена" }, { status: 404 });
  return NextResponse.json({ item: publicAction(item) });
}

/**
 * POST { projectId, scope, items } — добавить задачи от страницы, которая сама не умеет
 * сверять очередь (аудит отдельной страницы). Не более 25 задач за запрос.
 */
export async function POST(req: Request) {
  const acc = currentAccount(req);
  if (!acc) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { projectId?: unknown; scope?: unknown; items?: unknown };
  const projectId = typeof body.projectId === "string" ? body.projectId.slice(0, 80) : "";
  const scope = typeof body.scope === "string" ? body.scope.slice(0, 200) : "";
  if (!scope || !Array.isArray(body.items)) return badRequest("Нужны scope и items");
  const incoming = body.items
    .filter((n): n is NewAction => Boolean(n) && typeof n === "object" && typeof (n as NewAction).key === "string" && typeof (n as NewAction).title === "string")
    .slice(0, 25)
    .map((n) => ({
      key: String(n.key).slice(0, 300),
      cat: CATS.includes(n.cat) ? n.cat : "Техника",
      impact: (n.impact === "low" || n.impact === "high" ? n.impact : "medium") as ActionImpact,
      title: String(n.title).slice(0, 200),
      detail: String(n.detail).slice(0, 600),
      fix: n.fix ? String(n.fix).slice(0, 600) : undefined,
      url: n.url ? String(n.url).slice(0, 500) : undefined,
      link: n.link && typeof n.link.href === "string" && n.link.href.startsWith("/") ? { label: String(n.link.label || "Открыть").slice(0, 60), href: n.link.href.slice(0, 300) } : undefined,
    }));
  const queue = upsertActions(acc.id, projectId, "audit", scope, incoming);
  return NextResponse.json({ ok: true, queue, open: openActionCount(acc.id) });
}
