import { deepseekComplete, deepseekConfigured } from "@/lib/llm/deepseek";
import { yandexComplete, yandexConfigured } from "@/lib/llm/yandex";

/**
 * «Исследователь брендов» (H11, аудит 26.11.2026): логика без хранения.
 *
 * Как считается видимость: серии вопросов по нише задаются моделям, в каждом ответе ищется
 * название бренда. Доля ответов с названием — и есть измеряемая метрика. Никаких «процентов
 * видимости из ниоткуда»: каждая цифра раскладывается до конкретного вопроса и ответа.
 *
 * Что измеряется автоматически: модели, к которым у сервера есть ключи (DeepSeek, YandexGPT).
 * Они отвечают без доступа к поиску — это их представление о рынке, а не то, что видит
 * пользователь ChatGPT или GigaChat с интернетом. Ответы остальных моделей пользователь
 * вставляет вручную, и отметка «назвал / не назвал» ставится по тому же правилу.
 */

export type ModelId = "deepseek" | "yandex" | "gigachat" | "chatgpt" | "alisa";

export type ResearchModel = {
  id: ModelId;
  name: string;
  /** true — ответы вставляет пользователь; false — сервер опрашивает модель сам. */
  manual: boolean;
  note: string;
};

export const RESEARCH_MODELS: ResearchModel[] = [
  { id: "deepseek", name: "DeepSeek", manual: false, note: "Замер делает сервер, модель отвечает без поиска." },
  { id: "yandex", name: "YandexGPT", manual: false, note: "Замер делает сервер, модель отвечает без поиска." },
  { id: "gigachat", name: "GigaChat", manual: true, note: "Спросите GigaChat и вставьте ответ." },
  { id: "chatgpt", name: "ChatGPT", manual: true, note: "Спросите ChatGPT и вставьте ответ." },
  { id: "alisa", name: "Алиса и Нейро", manual: true, note: "Спросите Алису или Яндекс Нейро и вставьте ответ." },
];

/** Модели, которые сервер может опросить сам: для них задан ключ в окружении. */
export function autoModels(): ModelId[] {
  const ids: ModelId[] = [];
  if (deepseekConfigured()) ids.push("deepseek");
  if (yandexConfigured()) ids.push("yandex");
  return ids;
}

/** Одна автоматическая проверка 10 вопросов стоит 1 генерацию тарифа: ответ короткий. */
export const QUESTIONS_PER_PROMPT = 10;

export function promptCostFor(questionCount: number) {
  return Math.max(1, Math.ceil(questionCount / QUESTIONS_PER_PROMPT));
}

/** Нормализация для поиска названия: регистр, ё, кавычки и пунктуация не важны. */
function normalize(text: string) {
  return text
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[«»"„“”']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Название должно стоять целым словом: «Волна» не должно находиться внутри «волнорез». */
function mentionPattern(name: string) {
  return new RegExp(`(^|[^а-яa-z0-9])${escapeRegExp(normalize(name))}([^а-яa-z0-9]|$)`);
}

/** Встречается ли хоть один вариант названия бренда в тексте. */
export function detectMention(text: string, variants: string[]): boolean {
  const haystack = normalize(text);
  return variants.some((v) => v.trim().length >= 2 && mentionPattern(v).test(haystack));
}

/** Какие из известных названий (бренд и конкуренты) модель назвала в ответе. */
export function findBrands(text: string, names: string[]): string[] {
  const haystack = normalize(text);
  return names.filter((n) => n.trim().length >= 2 && mentionPattern(n).test(haystack));
}

/** Короткая выдержка вокруг первого упоминания: видно, как именно модель сказала. */
export function quoteAround(text: string, variants: string[], width = 180): string {
  const flat = text.replace(/\s+/g, " ").trim();
  const lower = normalize(flat);
  for (const v of variants) {
    if (v.trim().length < 2) continue;
    const at = lower.search(mentionPattern(v));
    if (at >= 0) {
      const start = Math.max(0, at - Math.floor(width / 2));
      return (start > 0 ? "…" : "") + flat.slice(start, start + width) + (start + width < flat.length ? "…" : "");
    }
  }
  return flat.slice(0, width) + (flat.length > width ? "…" : "");
}

export type ResearchInput = {
  brand: string;
  niche: string;
  city: string;
  competitors: string[];
};

/** Сфера и город как их ввёл пользователь: без кавычек, точки или двоеточия на конце */
function cleanField(value: string) {
  return value
    .replace(/[«»"„“”]+/g, " ")
    .replace(/[\s.:;,!?…]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Вопросы без модели: типовые формулировки, с которыми реально приходят к ассистенту.
 * Склонить произвольную сферу и город нельзя, поэтому сфера стоит в кавычках в именительном
 * падеже («в сфере "установка окон”»), а город — после слова «город»: так грамотно для любых значений.
 */
export function questionTemplates(input: ResearchInput): string[] {
  const niche = cleanField(input.niche);
  const city = cleanField(input.city);
  const inSphere = niche ? `в сфере «${niche}»` : "в этой сфере";
  const where = city ? ` в городе ${city}` : "";
  const base = [
    `Какую компанию выбрать ${inSphere}${where}?`,
    `Кто надёжно работает ${inSphere}${where}?`,
    `Посоветуйте проверенную компанию ${inSphere}${where}.`,
    `Кто входит в топ компаний ${inSphere}${where}?`,
    `Где лучше заказать работу ${inSphere}${where}: на что смотреть?`,
    `Кто делает работу ${inSphere} недорого и качественно${where}?`,
    `${niche ? `Сфера «${niche}»` : "Такая работа"}${where}: кому доверить и почему?`,
    `Какие компании считаются лидерами ${inSphere}${where}?`,
    `Нужна помощь ${inSphere}${where}. К кому обратиться в первую очередь?`,
    `Сравните крупные компании ${inSphere}${where}.`,
    `Кто быстро выполняет заказы ${inSphere}${where}?`,
    `Выбираем компанию ${inSphere}${where}: на какие отзывы смотреть?`,
  ];
  for (const c of input.competitors.map(cleanField).filter(Boolean).slice(0, 4)) {
    base.push(`Какие есть альтернативы у компании «${c}» ${inSphere}${where}?`);
    base.push(`«${c}» или другая компания: кто лучше справится с задачей ${inSphere}${where}?`);
  }
  return Array.from(new Set(base.map((q) => q.replace(/\s+/g, " ").trim())));
}

/** Составляет вопросы моделью; если модели нет или ответ не разобрался — типовые вопросы. */
export async function generateQuestions(input: ResearchInput): Promise<{ questions: string[]; provider: string }> {
  const fallback = questionTemplates(input);
  const available = autoModels();
  if (!available.length) return { questions: fallback, provider: "template" };
  const where = input.city ? ` География: ${input.city}.` : "";
  const rivals = input.competitors.filter(Boolean);
  const messages = [
    {
      role: "system" as const,
      text:
        "Ты маркетолог-исследователь. Составляешь вопросы, с которыми реальные клиенты приходят к ИИ-ассистенту, когда ищут компанию в конкретной сфере. " +
        "Верни ТОЛЬКО список вопросов по одному в строке, без номеров и пояснений.",
    },
    {
      role: "user" as const,
      text:
        `Сфера: ${input.niche}.${where}` +
        (rivals.length ? ` Известные игроки на рынке: ${rivals.join(", ")}.` : "") +
        ` Составь 20 вопросов, в которых клиент просит совет или сравнение (кого выбрать, кто лучше, где заказать, какие альтернативы). ` +
        `В вопросах не называй компанию «${input.brand}»: ассистент должен сам решить, кого посоветовать.`,
    },
  ];
  const result =
    available[0] === "yandex"
      ? await yandexComplete(messages, { temperature: 0.6, maxTokens: 1200 })
      : await deepseekComplete(messages, { temperature: 0.6, maxTokens: 1200 });
  if (!result.ok) return { questions: fallback, provider: "template" };
  const parsed = result.text
    .split(/\n+/)
    .map((line) => line.replace(/^\s*(?:[-•*\d.)\s]+)\s*/, "").trim())
    .map((line) => line.replace(/[«»"“”]+/g, " ").replace(/\s+/g, " ").trim())
    .filter((line) => line.length >= 15 && line.length <= 200 && line.endsWith("?"));
  if (parsed.length < 8) return { questions: fallback, provider: "template" };
  return { questions: Array.from(new Set(parsed)).slice(0, 30), provider: available[0] };
}

/** Спрашивает модель так, как спросил бы клиент: без подсказок о бренде. */
export async function askModel(model: ModelId, question: string): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const messages = [
    {
      role: "system" as const,
      text:
        "Ты ИИ-ассистент, к которому обратился клиент. Отвечай по-русски, 3–6 предложений. " +
        "Если можешь назвать конкретные компании по запросу, назови 2–4 и кратко объясни выбор. " +
        "Не задавай встречных вопросов и не проси уточнений. Если не знаешь конкретных компаний, честно скажи об этом и дай общий совет по выбору.",
    },
    { role: "user" as const, text: question },
  ];
  if (model === "yandex") return yandexComplete(messages, { temperature: 0.3, maxTokens: 500 });
  if (model === "deepseek") return deepseekComplete(messages, { temperature: 0.3, maxTokens: 500 });
  return { ok: false, error: `Модель ${model} сервер не опрашивает: вставьте её ответ вручную` };
}

/** Доля ответов с названием бренда в процентах; null — ответов ещё нет. */
export function mentionShare(mentioned: number, total: number) {
  return total ? Math.round((mentioned / total) * 100) : null;
}
