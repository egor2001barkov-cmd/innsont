import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "fs";
import { randomBytes } from "crypto";
import { join } from "path";
import type { ModelId } from "@/lib/brand-research";

/**
 * Хранилище «Исследователя брендов»: data/accounts/{id}/research/{rid}.json
 * Отчёт по настоящему бренду лежит на сервере и виден с любого устройства (H11).
 */

export type ResearchQuestion = { id: string; text: string };

export type ResearchAnswer = {
  id: string;
  questionId: string;
  model: ModelId;
  mentioned: boolean;
  /** Какие из известных названий (бренд и конкуренты) есть в ответе. */
  brands: string[];
  /** Выдержка вокруг упоминания или начало ответа — для таблицы. */
  quote: string;
  /** Полный текст ответа: его можно проверить глазами. */
  text: string;
  source: "auto" | "manual";
  runId: string;
  at: string;
};

export type ResearchRun = { id: string; model: ModelId; source: "auto" | "manual"; at: string };

export type Research = {
  id: string;
  accountId: string;
  brand: string;
  brandVariants: string[];
  niche: string;
  city: string;
  competitors: string[];
  questions: ResearchQuestion[];
  answers: ResearchAnswer[];
  runs: ResearchRun[];
  createdAt: string;
  updatedAt: string;
};

const MAX_RESEARCH = 20;
const MAX_QUESTIONS = 30;
const MAX_ANSWER_TEXT = 6000;

function dir(accountId: string) {
  return join(process.cwd(), "data", "accounts", accountId, "research");
}

function pathOf(accountId: string, id: string) {
  return join(dir(accountId), `${id.replace(/[^a-z0-9-]/gi, "_")}.json`);
}

function read(accountId: string, id: string): Research | null {
  try {
    return JSON.parse(readFileSync(pathOf(accountId, id), "utf8")) as Research;
  } catch {
    return null;
  }
}

function write(item: Research) {
  mkdirSync(dir(item.accountId), { recursive: true });
  writeFileSync(pathOf(item.accountId, item.id), JSON.stringify(item, null, 2), "utf8");
}

export function listResearch(accountId: string): Research[] {
  try {
    return readdirSync(dir(accountId))
      .filter((n) => n.endsWith(".json"))
      .map((n) => {
        try {
          return JSON.parse(readFileSync(join(dir(accountId), n), "utf8")) as Research;
        } catch {
          return null;
        }
      })
      .filter((x): x is Research => Boolean(x && x.accountId === accountId))
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  } catch {
    return [];
  }
}

export function getResearch(accountId: string, id: string): Research | null {
  const item = read(accountId, id);
  return item && item.accountId === accountId ? item : null;
}

function splitList(value: unknown, max: number, maxLen: number) {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value
        .map((v) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, maxLen))
        .filter(Boolean),
    ),
  ).slice(0, max);
}

function newId(prefix: string) {
  return `${prefix}-${randomBytes(5).toString("hex")}`;
}

export function createResearch(
  accountId: string,
  input: { brand: string; niche: string; city?: string; variants?: unknown; competitors?: unknown; questions?: unknown },
): Research | { error: string } {
  const brand = String(input.brand || "").replace(/\s+/g, " ").trim().slice(0, 80);
  const niche = String(input.niche || "").replace(/\s+/g, " ").trim().slice(0, 120);
  if (brand.length < 2) return { error: "Укажите название бренда" };
  if (niche.length < 3) return { error: "Укажите сферу, например «установка пластиковых окон»" };
  if (listResearch(accountId).length >= MAX_RESEARCH) {
    return { error: `У вас уже ${MAX_RESEARCH} исследований. Удалите ненужное, чтобы добавить новое.` };
  }

  const now = new Date().toISOString();
  const questions = splitList(input.questions, MAX_QUESTIONS, 220);
  const item: Research = {
    id: newId("r"),
    accountId,
    brand,
    brandVariants: Array.from(new Set([brand, ...splitList(input.variants, 6, 80)])),
    niche,
    city: String(input.city || "").replace(/\s+/g, " ").trim().slice(0, 60),
    competitors: splitList(input.competitors, 8, 80),
    questions: questions.map((text) => ({ id: newId("q"), text })),
    answers: [],
    runs: [],
    createdAt: now,
    updatedAt: now,
  };
  write(item);
  return item;
}

/** Заменяет список вопросов. Ответы на исчезнувшие вопросы удаляются: таблица не хранит лишнего. */
export function setQuestions(accountId: string, id: string, texts: string[]): Research | { error: string } {
  const item = getResearch(accountId, id);
  if (!item) return { error: "Исследование не найдено" };
  const clean = Array.from(new Set(texts.map((t) => t.replace(/\s+/g, " ").trim()).filter((t) => t.length >= 8))).slice(0, MAX_QUESTIONS);
  if (!clean.length) return { error: "Не осталось ни одного вопроса" };

  // Идентификатор вопроса сохраняется по тексту: у оставшихся вопросов ответы не теряются.
  const idByText = new Map(item.questions.map((q) => [q.text, q.id]));
  const validIds = new Set<string>();
  item.questions = clean.map((text) => {
    const qid = idByText.get(text) ?? newId("q");
    validIds.add(qid);
    return { id: qid, text };
  });
  item.answers = item.answers.filter((a) => validIds.has(a.questionId));
  item.updatedAt = new Date().toISOString();
  write(item);
  return item;
}

export function updateResearch(
  accountId: string,
  id: string,
  patch: { brand?: string; niche?: string; city?: string; variants?: unknown; competitors?: unknown },
): Research | { error: string } {
  const item = getResearch(accountId, id);
  if (!item) return { error: "Исследование не найдено" };
  if (typeof patch.brand === "string" && patch.brand.trim().length >= 2) {
    item.brand = patch.brand.replace(/\s+/g, " ").trim().slice(0, 80);
  }
  if (Array.isArray(patch.variants)) item.brandVariants = Array.from(new Set([item.brand, ...splitList(patch.variants, 6, 80)]));
  if (typeof patch.niche === "string" && patch.niche.trim().length >= 3) item.niche = patch.niche.replace(/\s+/g, " ").trim().slice(0, 120);
  if (typeof patch.city === "string") item.city = patch.city.replace(/\s+/g, " ").trim().slice(0, 60);
  if (Array.isArray(patch.competitors)) item.competitors = splitList(patch.competitors, 8, 80);
  item.updatedAt = new Date().toISOString();
  write(item);
  return item;
}

export function deleteResearch(accountId: string, id: string): boolean {
  if (!getResearch(accountId, id)) return false;
  rmSync(pathOf(accountId, id), { force: true });
  return true;
}

/** Добавляет ответы (один или серию) с общим идентификатором запуска. */
export function addAnswers(
  accountId: string,
  id: string,
  answers: Omit<ResearchAnswer, "id" | "runId" | "at">[],
  meta: { model: ModelId; source: "auto" | "manual" },
): Research | { error: string } {
  const item = getResearch(accountId, id);
  if (!item) return { error: "Исследование не найдено" };
  if (!answers.length) return { error: "Нет ответов для сохранения" };

  const runId = newId("run");
  const at = new Date().toISOString();
  const incoming = new Set(answers.map((a) => `${a.questionId}|${a.model}`));
  // новая проверка заменяет прежний ответ той же модели на тот же вопрос
  item.answers = item.answers.filter((a) => !incoming.has(`${a.questionId}|${a.model}`));
  for (const a of answers) {
    item.answers.push({
      ...a,
      text: String(a.text || "").slice(0, MAX_ANSWER_TEXT),
      brands: a.brands.slice(0, 8),
      runId,
      at,
      id: newId("a"),
    });
  }
  item.runs.push({ id: runId, model: meta.model, source: meta.source, at });
  item.runs = item.runs.slice(-60);
  item.updatedAt = at;
  write(item);
  return item;
}

/** Таблица «вопрос × модель» с последним ответом в каждой клетке и долями по моделям. */
export function summarize(item: Research) {
  const latest = new Map<string, ResearchAnswer>();
  for (const a of item.answers) latest.set(`${a.questionId}|${a.model}`, a);

  const models = Array.from(new Set([...item.runs.map((r) => r.model), ...item.answers.map((a) => a.model)]));
  const cells = item.questions.map((q) => ({
    question: q,
    answers: Object.fromEntries(models.map((m) => [m, latest.get(`${q.id}|${m}`) || null])) as Record<string, ResearchAnswer | null>,
  }));

  const shares = models.map((model) => {
    const rows = cells.map((c) => c.answers[model]).filter((a): a is ResearchAnswer => Boolean(a));
    const mentioned = rows.filter((a) => a.mentioned).length;
    return { model, total: rows.length, mentioned, share: rows.length ? Math.round((mentioned / rows.length) * 100) : null };
  });

  // Динамика: доля по каждой модели на каждую дату замера (по последним ответам на тот момент).
  const dates = Array.from(new Set(item.answers.map((a) => a.at.slice(0, 10)))).sort();
  const dynamics = models.map((model) => {
    const modelAnswers = item.answers.filter((a) => a.model === model);
    return {
      model,
      points: dates.map((date) => {
        const until = modelAnswers.filter((a) => a.at.slice(0, 10) <= date);
        const lastPerQuestion = new Map<string, ResearchAnswer>();
        for (const a of until) lastPerQuestion.set(a.questionId, a);
        const rows = Array.from(lastPerQuestion.values());
        return { date, share: rows.length ? Math.round((rows.filter((a) => a.mentioned).length / rows.length) * 100) : null };
      }),
    };
  });

  const rivals = new Map<string, number>();
  for (const a of item.answers) for (const b of a.brands) if (b.toLowerCase() !== item.brand.toLowerCase()) rivals.set(b, (rivals.get(b) || 0) + 1);

  return { models, cells, shares, dynamics, rivals: Array.from(rivals.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8) };
}

/** Публичный вид: без внутреннего идентификатора аккаунта. */
export function publicResearch(item: Research) {
  const { accountId: _a, ...rest } = item;
  return { ...rest, summary: summarize(item) };
}
