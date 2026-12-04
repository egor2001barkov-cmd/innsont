import type { SiteAudit } from "@/lib/site-audit";
import type { InternalLinksAudit } from "@/lib/internal-links";
import { summarize, type Research } from "@/lib/store/research";
import type { ActionCat, ActionImpact, NewAction } from "@/lib/store/actions";

/** Переводит результаты измерений в задачи очереди. Ключ каждой задачи стабилен: по нему задача узнаётся при повторном измерении. */

/** Аудит сайта: находки средней важности и выше, с готовой инструкцией. */
export function actionsFromAudit(audit: SiteAudit, projectId: string): NewAction[] {
  return audit.findings
    .filter((f) => f.severity !== "low")
    .map((f) => ({
      key: projectId + "|" + audit.site + "|" + f.id,
      cat: catForArea(f.area),
      impact: f.severity === "medium" ? "medium" : "high",
      title: f.title,
      detail: f.detail,
      fix: f.fix,
      link: { label: "Открыть аудит", href: "/kabinet/audit" },
    }));
}

function catForArea(area: string): ActionCat {
  const a = area.toLowerCase();
  if (a.includes("контент") || a.includes("текст") || a.includes("страниц")) return "Контент";
  if (a.includes("робот") || a.includes("geo") || a.includes("нейросет") || a.includes("бот")) return "Боты";
  return "Техника";
}

/** Сколько предложений перелинковки превращаем в задачи: очередь должна оставаться обзорной. */
const MAX_LINK_ACTIONS = 25;

/** Перелинковка: кому не хватает входящей ссылки и с какой страницы её поставить. */
export function actionsFromLinks(links: InternalLinksAudit, projectId: string): NewAction[] {
  return links.suggestions.slice(0, MAX_LINK_ACTIONS).map((s) => {
    const words = s.overlap.slice(0, 4).join(", ");
    return {
      key: projectId + "|" + links.site + "|" + s.donor + "|" + s.target,
      cat: "Ссылки",
      impact: links.complete ? "high" : "medium",
      title: `Ссылка на страницу без входящих: ${short(s.target)}`,
      detail: `Страница без входящих ссылок из текста. Донор той же темы: ${short(s.donor)}${words ? `. Общие слова: ${words}` : ""}.${s.reason ? ` ${s.reason}` : ""}`,
      fix: `В подходящем абзаце страницы ${short(s.donor)} поставить ссылку на ${short(s.target)} — анкором из общих слов, а не «подробнее».`,
      url: s.target,
      link: { label: "Открыть перелинковку", href: "/kabinet/perelinkovka" },
    };
  });
}

/** Замер в нейросетях: одно исследование — одна задача, чтобы очередь не тонула в тридцати вопросах. */
export function actionsFromResearch(item: Research): NewAction[] {
  const s = summarize(item);
  const measured = s.shares.filter((x) => x.total > 0);
  if (measured.length === 0) return [];
  const total = measured.reduce((n, x) => n + x.total, 0);
  const mentioned = measured.reduce((n, x) => n + x.mentioned, 0);
  if (total === 0) return [];
  const missing = Math.round(((total - mentioned) / total) * 100);
  if (missing === 0) return [];
  const unanswered = s.cells
    .filter((c) => Object.values(c.answers).some((a) => a && !a.mentioned))
    .map((c) => c.question.text)
    .slice(0, 3);
  return [
    {
      key: item.id + "|latest",
      cat: "Цитаты",
      impact: missing >= 60 ? "high" : "medium",
      title: `Нейросети не называют «${item.brand}» в ${missing}% ответов`,
      detail: `По последнему замеру: ${measured.map((x) => `${modelRu(x.model)} — ${x.mentioned} из ${x.total}`).join(", ")}.${unanswered.length ? ` Вопросы без упоминания: ${unanswered.join("; ")}.` : ""}`,
      fix: "На каждый такой вопрос нужна страница с прямым ответом и фактами: напишите статью по вопросу и дайте модели то, что можно процитировать.",
      link: { label: "Открыть исследование", href: `/kabinet/issledovanie?item=${encodeURIComponent(item.id)}` },
    },
  ];
}

const MODEL_RU: Record<string, string> = { deepseek: "DeepSeek", yandex: "YandexGPT", gigachat: "GigaChat", chatgpt: "ChatGPT", alisa: "Алиса" };
function modelRu(model: string) {
  return MODEL_RU[model] || model;
}

function short(url: string) {
  try {
    const u = new URL(url);
    return (u.pathname === "/" ? u.host : u.pathname) + (u.pathname === "/" ? "" : "");
  } catch {
    return url;
  }
}
