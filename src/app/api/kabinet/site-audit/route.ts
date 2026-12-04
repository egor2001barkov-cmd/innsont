import { NextResponse } from "next/server";
import { currentAccount, badRequest, limitReached, unauthorized } from "@/lib/api";
import { publicProfile, trySpend } from "@/lib/store/accounts";
import { auditSite, applyContentToAudit } from "@/lib/site-audit";
import { deepAudit } from "@/lib/deep-audit";
import { indexShareFor } from "@/lib/index-share";
import { loadIntegrations } from "@/lib/store/integrations";
import { metrikaStats } from "@/lib/yandex-api";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Полный аудит сайта по методике seo-ru: двойной скор Google/Яндекс.
 * Оценка учитывает и состояние текста (тонкие страницы, повторы, дубли) по данным
 * полного обхода. Если к проекту привязан Вебмастер — добавляется доля страниц в поиске;
 * привязана Метрика — поведенческий блок считается по отказам.
 */
export async function POST(req: Request) {
  const acc = currentAccount(req);
  if (!acc) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { site?: string; projectId?: string; maxPages?: number };
  const site = String(body.site || "").trim();
  if (!site) return badRequest("Нужен адрес сайта");

  const spend = trySpend(acc, "audit");
  if (!spend.ok) return limitReached(acc, "audit", spend);

  // отказы из Метрики, если счётчик привязан
  let bounceRate: number | undefined;
  const integrations = loadIntegrations(acc.id);
  const counterId = body.projectId ? integrations.metrika?.counterByProject[body.projectId] : undefined;
  if (integrations.metrika?.token && counterId) {
    const stats = await metrikaStats(integrations.metrika.token, counterId, 30);
    if (stats.totals) bounceRate = stats.totals.bounceRate;
  }

  const audit = await auditSite(site, { bounceRate });
  if ("error" in audit) return badRequest(audit.error);

  // Полный аудит: контент, humanizer, каннибализация, schema, AEO — только по живым страницам.
  const deep = await deepAudit(site, { maxPages: Number(body.maxPages) || 60 });

  // Толщина и повторы текста — в оценку; доля в поиске — только по данным Вебмастера.
  const index = await indexShareFor(acc.id, body.projectId, deep.indexing.sitemapUrls);
  const final = applyContentToAudit(audit, deep, index);

  return NextResponse.json({ audit: final, deep, profile: publicProfile(spend.acc) });
}
