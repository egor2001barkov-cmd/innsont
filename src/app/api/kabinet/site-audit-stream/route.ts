import { NextResponse } from "next/server";
import { badRequest, currentAccount, limitReached, unauthorized } from "@/lib/api";
import { publicProfile, trySpend } from "@/lib/store/accounts";
import { applyContentToAudit, auditSite } from "@/lib/site-audit";
import { deepAudit } from "@/lib/deep-audit";
import { indexShareFor } from "@/lib/index-share";
import { actionsFromAudit } from "@/lib/actions/collect";
import { upsertActions } from "@/lib/store/actions";
import { saveAuditSummary } from "@/lib/store/audits";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** SSE-аудит: этапы и живые страницы вместо «Обходим…». Оценка в «done» учитывает состояние текста. */
export async function POST(req: Request) {
  const acc = currentAccount(req);
  if (!acc) return unauthorized();

  const body = (await req.json().catch(() => ({}))) as { site?: string; maxPages?: number; projectId?: string };
  const site = String(body.site || "").trim();
  if (!site) return badRequest("Нужен адрес сайта");

  const spend = trySpend(acc, "audit");
  if (!spend.ok) return limitReached(acc, "audit", spend);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (data: unknown) => {
        if (closed) return;
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };
      try {
        send({ type: "status", label: "Читаем robots.txt, sitemap и редиректы", progress: 6 });
        const audit = await auditSite(site);
        if ("error" in audit) {
          send({ type: "error", message: audit.error });
          return;
        }
        send({ type: "audit", audit });
        send({ type: "status", label: "Обходим страницы и считаем контент", progress: 35 });

        const total = Math.min(Math.max(Number(body.maxPages) || 60, 3), 200);
        const deep = await deepAudit(site, {
          maxPages: total,
          onPage: (page, index, all) => {
            send({
              type: "page",
              url: page.url,
              status: page.status,
              words: page.words,
              humanHits: page.humanHits,
              schema: page.schema.length,
              index,
              total: all,
              progress: 35 + Math.round((index / all) * 55),
            });
          },
        });
        send({ type: "status", label: "Считаем тонкие страницы, повторы и долю в поиске", progress: 92 });
        const index = await indexShareFor(acc.id, body.projectId, deep.indexing.sitemapUrls);
        const finalAudit = applyContentToAudit(audit, deep, index);
        send({ type: "status", label: "Собираем план действий", progress: 95 });
        // Запоминаем, что аудит уже был, и сверяем очередь задач с находками:
        // новые причины становятся задачами, исправленные закрываются сами
        const projectId = String(body.projectId || "site").slice(0, 80);
        saveAuditSummary(acc.id, projectId, finalAudit);
        const queue = upsertActions(acc.id, projectId, "audit", "site", actionsFromAudit(finalAudit, projectId));
        send({ type: "done", audit: finalAudit, deep, profile: publicProfile(acc), queue });
      } catch (e) {
        send({ type: "error", message: e instanceof Error ? e.message : "Аудит прервался" });
      } finally {
        closed = true;
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
