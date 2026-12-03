import { NextResponse } from "next/server";
import { badRequest, currentAccount, unauthorized } from "@/lib/api";
import { deleteResearch, getResearch, publicResearch, updateResearch } from "@/lib/store/research";

export const runtime = "nodejs";

/** GET — исследование целиком с таблицей; PATCH — бренд, сфера, город, конкуренты; DELETE — удалить. */
type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const acc = currentAccount(req);
  if (!acc) return unauthorized();
  const item = getResearch(acc.id, (await params).id);
  if (!item) return NextResponse.json({ error: "Исследование не найдено" }, { status: 404 });
  return NextResponse.json({ item: publicResearch(item) });
}

export async function PATCH(req: Request, { params }: Ctx) {
  const acc = currentAccount(req);
  if (!acc) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const res = updateResearch(acc.id, (await params).id, body);
  if ("error" in res) return badRequest(res.error);
  return NextResponse.json({ item: publicResearch(res) });
}

export async function DELETE(req: Request, { params }: Ctx) {
  const acc = currentAccount(req);
  if (!acc) return unauthorized();
  if (!deleteResearch(acc.id, (await params).id)) return NextResponse.json({ error: "Исследование не найдено" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
