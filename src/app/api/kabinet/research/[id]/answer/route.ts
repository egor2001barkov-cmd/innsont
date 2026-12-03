import { NextResponse } from "next/server";
import { currentAccount, unauthorized } from "@/lib/api";
import { RESEARCH_MODELS, detectMention, findBrands, quoteAround } from "@/lib/brand-research";
import { addAnswers, getResearch, publicResearch } from "@/lib/store/research";

export const runtime = "nodejs";

/**
 * PUT /api/kabinet/research/{id}/answer — ответ модели, который пользователь вставил вручную
 * (GigaChat, ChatGPT, Алиса и другие). Тело: { questionId, model, text }.
 * Отметка «назвал / не назвал» ставится тем же правилом, что и в автоматическом замере.
 */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acc = currentAccount(req);
  if (!acc) return unauthorized();
  const item = getResearch(acc.id, (await params).id);
  if (!item) return NextResponse.json({ error: "Исследование не найдено" }, { status: 404 });

  const body = (await req.json().catch(() => ({}))) as { questionId?: unknown; model?: unknown; text?: unknown };
  const question = item.questions.find((q) => q.id === String(body.questionId || ""));
  const model = RESEARCH_MODELS.find((m) => m.id === String(body.model || ""));
  const text = String(body.text || "").trim();
  if (!question) return NextResponse.json({ error: "Вопрос не найден" }, { status: 400 });
  if (!model) return NextResponse.json({ error: "Неизвестная модель" }, { status: 400 });
  if (text.length < 5) return NextResponse.json({ error: "Вставьте ответ модели целиком или его текст" }, { status: 400 });

  const saved = addAnswers(
    acc.id,
    item.id,
    [
      {
        questionId: question.id,
        model: model.id,
        mentioned: detectMention(text, item.brandVariants),
        brands: findBrands(text, [...item.brandVariants, ...item.competitors]),
        quote: quoteAround(text, item.brandVariants),
        text,
        source: "manual",
      },
    ],
    { model: model.id, source: "manual" },
  );
  if ("error" in saved) return NextResponse.json({ error: saved.error }, { status: 500 });
  return NextResponse.json({ item: publicResearch(saved) });
}
