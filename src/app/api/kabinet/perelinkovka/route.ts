import { NextResponse } from "next/server";
import { currentAccount, badRequest, limitReached, unauthorized } from "@/lib/api";
import { publicProfile, trySpend } from "@/lib/store/accounts";
import { auditFromCrawl, campaignFromCrawl, crawlSite } from "@/lib/internal-links";
import { actionsFromLinks } from "@/lib/actions/collect";
import { upsertActions } from "@/lib/store/actions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 240;

/**
 * Перелинковка в кабинете (скилл internal-linking).
 * mode=audit    → граф, сироты, скор /100, доноры той же темы для сирот.
 * mode=campaign → план ссылок: донор → анкор (дословная подстрока текста донора
 *                 вне существующих ссылок) → цель, с гейтом валидации скилла.
 * Один обход сайта на запрос: карта сайта целиком (до maxPages адресов; если карта
 * больше — от главной по ссылкам, и тогда score = null, сироты — только кандидаты
 * в possibleOrphans). Тело: { siteUrl, mode, maxPages?, focusTargets?: string[] }.
 */
export async function POST(req: Request) {
  const acc = currentAccount(req);
  if (!acc) return unauthorized();

  const body = (await req.json().catch(() => ({}))) as {
    siteUrl?: unknown;
    mode?: unknown;
    maxPages?: unknown;
    focusTargets?: unknown;
    projectId?: unknown;
  };

  const siteUrl = String(body.siteUrl || "").trim();
  if (!siteUrl) return badRequest("Нужен siteUrl проекта");
  const mode = String(body.mode || "audit") === "campaign" ? "campaign" : "audit";

  const spend = trySpend(acc, "audit");
  if (!spend.ok) return limitReached(acc, "audit", spend);

  const focusTargets = Array.isArray(body.focusTargets)
    ? body.focusTargets.map(String).filter(Boolean).slice(0, 10)
    : undefined;
  const crawl = await crawlSite(siteUrl, { maxPages: Math.min(Math.max(Number(body.maxPages) || 150, 5), 1000), timeBudgetMs: 170_000, focusTargets });
  if ("error" in crawl) {
    return NextResponse.json({ error: crawl.error }, { status: 422 });
  }

  const audit = auditFromCrawl(crawl);
  const result = mode === "campaign" ? { ...campaignFromCrawl(crawl, focusTargets || []), audit } : audit;
  // Предложения «откуда сослаться» становятся задачами очереди; исчезнувшие закрываются сами
  const projectId = String(body.projectId || "site").slice(0, 80);
  const queue = upsertActions(acc.id, projectId, "links", "site", actionsFromLinks(audit, projectId));
  return NextResponse.json({ mode, ...result, profile: publicProfile(spend.acc), queue });
}
