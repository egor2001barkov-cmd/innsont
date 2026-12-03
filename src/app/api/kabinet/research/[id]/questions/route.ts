import { NextResponse } from "next/server";
import { badRequest, currentAccount, limitReached, unauthorized } from "@/lib/api";
import { generateQuestions } from "@/lib/brand-research";
import { refundSpend, trySpend, publicProfile } from "@/lib/store/accounts";
import { getResearch, publicResearch, setQuestions } from "@/lib/store/research";

export const runtime = "nodejs";
export const maxDuration = 120;

type Ctx = { params: Promise<{ id: string }> };

/**
 * PUT  /api/kabinet/research/{id}/questions — сохранить список вопросов (тело: { questions: string[] }).
 * POST /api/kabinet/research/{id}/questions — составить вопросы моделью по сфере и конкурентам.
 *   Стоит 1 генерацию тарифа; если модель не помогла, остаются типовые вопросы и генерация не списывается.
 */
export async function PUT(req: Request, { params }: Ctx) {
  const acc = currentAccount(req);
  if (!acc) return unauthorized();
  const id = (await params).id;
  const body = (await req.json().catch(() => ({}))) as { questions?: unknown };
  if (!Array.isArray(body.questions)) return badRequest("Передайте список вопросов");
  const res = setQuestions(acc.id, id, body.questions.map((q) => String(q ?? "")));
  if ("error" in res) return badRequest(res.error);
  return NextResponse.json({ item: publicResearch(res) });
}

export async function POST(req: Request, { params }: Ctx) {
  const acc = currentAccount(req);
  if (!acc) return unauthorized();
  const item = getResearch(acc.id, (await params).id);
  if (!item) return NextResponse.json({ error: "Исследование не найдено" }, { status: 404 });

  const spend = trySpend(acc, "prompt");
  if (!spend.ok) return limitReached(acc, "prompt", spend);

  const res = await generateQuestions({
    brand: item.brand,
    niche: item.niche,
    city: item.city,
    competitors: item.competitors,
  });
  let profile = publicProfile(spend.acc);
  if (res.provider === "template") {
    // модель не помогла — генерацию не списываем
    refundSpend(spend.acc, "prompt");
    profile = publicProfile(spend.acc);
  }
  const saved = setQuestions(acc.id, item.id, res.questions);
  if ("error" in saved) return badRequest(saved.error);
  return NextResponse.json({ item: publicResearch(saved), provider: res.provider, profile });
}
