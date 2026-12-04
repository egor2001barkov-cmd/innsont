import { NextResponse } from "next/server";
import { currentAccount, limitReached, unauthorized } from "@/lib/api";
import {
  askModel,
  autoModels,
  detectMention,
  findBrands,
  promptCostFor,
  quoteAround,
  type ModelId,
} from "@/lib/brand-research";
import { refundSpend, trySpend, publicProfile } from "@/lib/store/accounts";
import { actionsFromResearch } from "@/lib/actions/collect";
import { upsertActions } from "@/lib/store/actions";
import { addAnswers, getResearch, publicResearch, type ResearchAnswer } from "@/lib/store/research";

export const runtime = "nodejs";
export const maxDuration = 240;

const CONCURRENCY = 3;

/**
 * POST /api/kabinet/research/{id}/run — автоматический замер одной моделью по всем вопросам.
 * Тело: { model }. Модель отвечает без доступа к поиску; каждая 10 вопросов стоит 1 генерацию тарифа.
 * Если модель не ответила на часть вопросов, их доля генераций возвращается на счёт.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acc = currentAccount(req);
  if (!acc) return unauthorized();
  const item = getResearch(acc.id, (await params).id);
  if (!item) return NextResponse.json({ error: "Исследование не найдено" }, { status: 404 });

  const body = (await req.json().catch(() => ({}))) as { model?: unknown };
  const model = String(body.model || "") as ModelId;
  if (!autoModels().includes(model)) {
    const manualName: Partial<Record<ModelId, string>> = { gigachat: "GigaChat", chatgpt: "ChatGPT", alisa: "Алиса" };
    const autoName: Partial<Record<ModelId, string>> = { deepseek: "DeepSeek", yandex: "YandexGPT" };
    return NextResponse.json(
      {
        error: manualName[model]
          ? `Ответ ${manualName[model]} вставляется вручную: сервер опрашивает только модели, к которым у него есть ключ.`
          : autoName[model]
            ? `Автоматический замер через ${autoName[model]} не подключён на сервере. Ответ можно вставить вручную или попросить поддержку подключить модель.`
            : "Эта модель недоступна для автоматического замера.",
      },
      { status: 400 },
    );
  }
  if (!item.questions.length) return NextResponse.json({ error: "В исследовании нет вопросов" }, { status: 400 });

  const cost = promptCostFor(item.questions.length);
  const spend = trySpend(acc, "prompt", cost);
  if (!spend.ok) return limitReached(acc, "prompt", spend);

  const knownNames = [...item.brandVariants, ...item.competitors];
  const results: Omit<ResearchAnswer, "id" | "runId" | "at" | "source">[] = [];
  let failed = 0;

  // по три вопроса за раз: быстрее последовательного, но без очереди из двадцати запросов к модели
  const queue = item.questions.slice();
  const worker = async () => {
    for (let q = queue.shift(); q; q = queue.shift()) {
      const answer = await askModel(model, q.text);
      if (!answer.ok) {
        failed += 1;
        continue;
      }
      results.push({
        questionId: q.id,
        model,
        mentioned: detectMention(answer.text, item.brandVariants),
        brands: findBrands(answer.text, knownNames),
        quote: quoteAround(answer.text, item.brandVariants),
        text: answer.text.trim(),
      });
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  if (!results.length) {
    refundSpend(spend.acc, "prompt", cost);
    return NextResponse.json(
      { error: "Модель не ответила ни на один вопрос. Генерации не списаны. Попробуйте позже." },
      { status: 502 },
    );
  }
  // за вопросы без ответа списанное возвращаем
  const refund = Math.min(cost, Math.round((cost * failed) / item.questions.length));
  if (refund > 0) refundSpend(spend.acc, "prompt", refund);

  const saved = addAnswers(
    acc.id,
    item.id,
    results.map((r) => ({ ...r, source: "auto" as const })),
    { model, source: "auto" },
  );
  if ("error" in saved) return NextResponse.json({ error: saved.error }, { status: 500 });

  const fresh = getResearch(acc.id, item.id);
  // Вопросы, где бренд не назвали, становятся задачей очереди; когда замер чистый — задача закрывается сама
  const actionQueue = fresh ? upsertActions(acc.id, "", "research", fresh.id, actionsFromResearch(fresh)) : undefined;
  return NextResponse.json({
    item: publicResearch(fresh ?? saved),
    answered: results.length,
    failed,
    refunded: refund,
    profile: publicProfile(spend.acc),
    queue: actionQueue,
  });
}
