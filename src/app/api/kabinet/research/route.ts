import { NextResponse } from "next/server";
import { badRequest, currentAccount, unauthorized } from "@/lib/api";
import { autoModels, questionTemplates, type ModelId } from "@/lib/brand-research";
import { createResearch, getResearch, listResearch, publicResearch, setQuestions } from "@/lib/store/research";

export const runtime = "nodejs";

/**
 * GET  /api/kabinet/research — список исследований аккаунта и модели, к которым у сервера
 *      есть ключи (autoModels): по ним интерфейс показывает кнопки автоматического замера.
 * POST /api/kabinet/research — новое исследование: бренд, сфера, город, конкуренты.
 *   Вопросы можно передать списком; без них подставляются типовые по сфере.
 */
export async function GET(req: Request) {
  const acc = currentAccount(req);
  if (!acc) return unauthorized();
  const items = listResearch(acc.id).map((r) => ({
    id: r.id,
    brand: r.brand,
    niche: r.niche,
    city: r.city,
    questions: r.questions.length,
    answers: r.answers.length,
    updatedAt: r.updatedAt,
  }));
  return NextResponse.json({ items, autoModels: autoModels() });
}

export async function POST(req: Request) {
  const acc = currentAccount(req);
  if (!acc) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as {
    brand?: unknown;
    niche?: unknown;
    city?: unknown;
    variants?: unknown;
    competitors?: unknown;
    questions?: unknown;
  };
  const created = createResearch(acc.id, {
    brand: String(body.brand || ""),
    niche: String(body.niche || ""),
    city: String(body.city || ""),
    variants: body.variants,
    competitors: body.competitors,
    questions: body.questions,
  });
  if ("error" in created) return badRequest(created.error);

  // без списка вопросов исследование стартует с типовых: их сразу можно править
  let questionsSource: "user" | "template" = "user";
  if (!created.questions.length) {
    const templates = questionTemplates({
      brand: created.brand,
      niche: created.niche,
      city: created.city,
      competitors: created.competitors,
    });
    const res = setQuestions(acc.id, created.id, templates);
    if ("error" in res) return badRequest(res.error);
    questionsSource = "template";
  }
  const item = getResearch(acc.id, created.id);
  if (!item) return NextResponse.json({ error: "Не удалось сохранить исследование" }, { status: 500 });
  return NextResponse.json({ item: publicResearch(item), questionsSource, autoModels: autoModels() as ModelId[] });
}
