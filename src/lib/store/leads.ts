import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "fs";
import { join } from "path";

/**
 * Заявки на демо (04.12.2026). До этого форма на /demo только показывала
 * «Заявка принята» и никуда ничего не отправляла.
 *
 * Заявка сохраняется файлом data/leads/demo/<номер>.json и уходит письмом в поддержку,
 * если на сервере настроена почта. Поле notified показывает, ушло ли письмо: от него
 * зависит, что страница обещает посетителю дальше.
 */

const LEADS_DIR = join(process.cwd(), "data", "leads", "demo");

export const TEAM_SIZES = ["1–5", "6–20", "21–100", "100+"] as const;

export type DemoLead = {
  id: string;
  name: string;
  email: string;
  company: string;
  site: string;
  size: string;
  note: string;
  createdAt: string;
  /** Ушло ли письмо в поддержку. */
  notified: boolean;
};

export type DemoLeadInput = {
  name: string;
  email: string;
  company?: string;
  site?: string;
  size?: string;
  note?: string;
};

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Адрес сайта в виде https://example.ru или пусто; всё, что не похоже на сайт, отбрасываем. */
export function normalizeSite(value: string) {
  let v = clean(value, 150).replace(/^@/, "");
  if (!v) return "";
  if (!/^[a-z]+:\/\//i.test(v)) v = "https://" + v;
  try {
    const u = new URL(v);
    if (!/^https?:$/.test(u.protocol) || !u.hostname.includes(".") || !/^[a-zа-яё0-9.-]+$/i.test(u.hostname)) return "";
    return `${u.protocol}//${u.hostname}${u.port ? ":" + u.port : ""}${u.pathname.replace(/\/?$/, "")}`.slice(0, 150);
  } catch {
    return "";
  }
}

function leadPath(id: string) {
  return join(LEADS_DIR, `${id.replace(/[^a-zA-Z0-9-]/g, "_")}.json`);
}

export function listDemoLeads(limit = 50): DemoLead[] {
  try {
    return readdirSync(LEADS_DIR)
      .filter((n) => n.endsWith(".json"))
      .map((n) => {
        try {
          return JSON.parse(readFileSync(join(LEADS_DIR, n), "utf8")) as DemoLead;
        } catch {
          return null;
        }
      })
      .filter((x): x is DemoLead => Boolean(x))
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
      .slice(0, limit);
  } catch {
    return [];
  }
}

export function createDemoLead(raw: DemoLeadInput): DemoLead | { error: string } {
  const name = clean(raw.name, 100);
  const email = clean(raw.email, 150).toLowerCase();
  if (name.length < 2) return { error: "Укажите имя" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: "Укажите рабочую почту — на неё пришлём приглашение" };
  const size = clean(raw.size, 10);
  if (size && !(TEAM_SIZES as readonly string[]).includes(size)) return { error: "Выберите размер команды из списка" };

  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}`;
  const lead: DemoLead = {
    id: `ДМ-${stamp}-${Math.floor(Math.random() * 900 + 100)}`,
    name,
    email,
    company: clean(raw.company, 150),
    site: normalizeSite(raw.site || ""),
    size,
    note: (typeof raw.note === "string" ? raw.note : "").trim().slice(0, 1000),
    createdAt: now.toISOString(),
    notified: false,
  };
  mkdirSync(LEADS_DIR, { recursive: true });
  writeFileSync(leadPath(lead.id), JSON.stringify(lead, null, 2), "utf8");
  return lead;
}

export function markLeadNotified(id: string) {
  const file = leadPath(id);
  try {
    const lead = JSON.parse(readFileSync(file, "utf8")) as DemoLead;
    lead.notified = true;
    writeFileSync(file, JSON.stringify(lead, null, 2), "utf8");
  } catch {
    /* заявка уже удалена — ничего не делаем */
  }
}
