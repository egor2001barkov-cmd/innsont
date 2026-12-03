import { FREE_LIMITS, FREE_PLAN_NAME, PLANS } from "@/lib/site";
import { makeRefCode, scaleLimit } from "@/lib/referral";

export const DEV_EMAILS = ["egor.freeman@yandex.ru"];

export function isDevAccount(email?: string | null) {
  return Boolean(email && DEV_EMAILS.includes(email.trim().toLowerCase()));
}

export type PlanId = "starter" | "basic" | "growth";

export type Session = {
  email: string;
  name: string;
  company: string;
  plan: PlanId;
  billing: "monthly" | "annual";
  articlesUsed: number;
  auditsUsed: number;
  /** Суммарно списано на бесплатном доступе за месяц (справочно, лимиты считаются по видам работ). */
  freeQueriesUsed: number;
  promptsUsed: number;
  paid: boolean;
  /** До какой даты оплачен тариф (ISO) или пусто. */
  paidUntil: string;
  paymentFailed: boolean;
  failedAmount: number;
  createdAt: string;
  phone: string;
  inn: string;
  city: string;
  site: string;
  job: string;
  region: string;
  timezone: string;
  notifyEmail: boolean;
  notifyWeekly: boolean;
  notifyTelegram: boolean;
  refCode: string;
  referredBy: string;
  referralCount: number;
};

export type TeamMember = {
  id: string;
  name: string;
  email: string;
  role: "владелец" | "редактор" | "просмотр";
};

const KEY = "insont.session";
const TEAM = "insont.team";

export function emptySession(partial: Partial<Session> & Pick<Session, "email">): Session {
  const dev = isDevAccount(partial.email);
  return {
    name: partial.name || (dev ? "Егор" : partial.email.split("@")[0]),
    company: partial.company || "",
    plan: dev ? "growth" : partial.plan || "starter",
    billing: partial.billing || "monthly",
    articlesUsed: dev ? 0 : partial.articlesUsed ?? 0,
    auditsUsed: dev ? 0 : partial.auditsUsed ?? 0,
    freeQueriesUsed: partial.freeQueriesUsed ?? 0,
    promptsUsed: dev ? 0 : partial.promptsUsed ?? 0,
    paid: dev ? true : partial.paid ?? false,
    paidUntil: partial.paidUntil || "",
    paymentFailed: dev ? false : (partial.paymentFailed ?? false),
    failedAmount: partial.failedAmount ?? 3990,
    createdAt: partial.createdAt || new Date().toISOString(),
    phone: partial.phone || "",
    inn: partial.inn || "",
    city: partial.city || "Москва",
    site: partial.site || "",
    job: partial.job || "",
    region: partial.region || "Москва",
    timezone: partial.timezone || "Europe/Moscow",
    notifyEmail: partial.notifyEmail ?? true,
    notifyWeekly: partial.notifyWeekly ?? true,
    notifyTelegram: partial.notifyTelegram ?? false,
    refCode: partial.refCode || makeRefCode(partial.email),
    referredBy: partial.referredBy || "",
    referralCount: partial.referralCount ?? 0,
    email: partial.email,
  };
}

export function loadSession(): Session | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return emptySession(JSON.parse(raw) as Session);
  } catch {
    return null;
  }
}

export function saveSession(s: Session) {
  localStorage.setItem(KEY, JSON.stringify(emptySession(s)));
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("insont-session"));
  }
}

export function clearSession() {
  localStorage.removeItem(KEY);
}

export function loadTeam(ownerEmail: string): TeamMember[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(TEAM);
  if (raw) {
    try {
      return JSON.parse(raw) as TeamMember[];
    } catch {
      /* fallthrough */
    }
  }
  return [
    {
      id: "owner",
      name: "Вы",
      email: ownerEmail,
      role: "владелец",
    },
  ];
}

export function saveTeam(members: TeamMember[]) {
  localStorage.setItem(TEAM, JSON.stringify(members));
}

/** Вид работы — те же три счётчика, что и в лимитах на сервере. */
export type SpendKind = "prompt" | "article" | "audit";

export type UsageLine = { used: number; limit: number };

export type Usage = {
  free: boolean;
  planName: string;
  articles: UsageLine;
  audits: UsageLine;
  prompts: UsageLine;
  paidUntil: string;
};

const KIND_LABEL: Record<SpendKind, { one: string; many: string }> = {
  prompt: { one: "генерация текста", many: "генераций текста" },
  article: { one: "статья", many: "статей" },
  audit: { one: "аудит", many: "аудитов" },
};

const KIND_KEY: Record<SpendKind, "prompts" | "articles" | "audits"> = {
  prompt: "prompts",
  article: "articles",
  audit: "audits",
};

/** Остаток по каждому виду работы: бесплатный доступ — по FREE_LIMITS, тариф — по лимитам плана. */
export function usageOfSession(s: Session | null): Usage {
  const dev = s ? isDevAccount(s.email) : false;
  const plan = planForSession(s);
  const free = Boolean(s) && !dev && !s!.paid;
  const line = (kind: "articles" | "audits" | "prompts"): UsageLine => ({
    used: (kind === "articles" ? s?.articlesUsed : kind === "audits" ? s?.auditsUsed : s?.promptsUsed) ?? 0,
    limit: free ? FREE_LIMITS[kind] : plan.limits[kind],
  });
  return {
    free,
    planName: dev ? "Разработчик" : free ? FREE_PLAN_NAME : plan.name,
    articles: line("articles"),
    audits: line("audits"),
    prompts: line("prompts"),
    paidUntil: s?.paidUntil || "",
  };
}

/** Текст у исчерпанного лимита — тот же смысл, что в ответе сервера (limitMessage). */
export function limitText(s: Session | null, kind: SpendKind) {
  const u = usageOfSession(s);
  const { used, limit } = u[KIND_KEY[kind]];
  const label = KIND_LABEL[kind].many;
  if (u.free) {
    return `Бесплатный лимит на этот месяц исчерпан: ${label} ${used} из ${limit}. Новый лимит откроется в следующем месяце. Чтобы продолжить сейчас, запросите счёт на тариф в разделе «Тарифы».`;
  }
  return `Лимит тарифа «${u.planName}» на этот месяц исчерпан: ${label} ${used} из ${limit}. Новый лимит откроется в следующем месяце.`;
}

/** Строка для шапки кабинета: сколько использовано по каждому виду работы. */
export function usageShort(s: Session | null) {
  const u = usageOfSession(s);
  if (u.planName === "Разработчик") return "Без лимита";
  const parts = `статьи ${u.articles.used}/${u.articles.limit} · аудиты ${u.audits.used}/${u.audits.limit} · генерации ${u.prompts.used}/${u.prompts.limit}`;
  return u.free ? `Бесплатно: ${parts}` : `«${u.planName}»: ${parts}`;
}

export function seedDemoSession(partial: Partial<Session> & Pick<Session, "email">): Session {
  return emptySession({
    name: partial.name || "IN",
    company: partial.company || "",
    plan: partial.plan || "growth",
    billing: partial.billing || "monthly",
    paid: partial.paid ?? true,
    paymentFailed: partial.paymentFailed ?? false,
    failedAmount: 3990,
    articlesUsed: partial.articlesUsed ?? 8,
    promptsUsed: partial.promptsUsed ?? 34,
    site: partial.site || "",
    city: "Москва",
    job: partial.job || "Маркетинг",
    email: partial.email,
  });
}

/** Клиентская проверка перед запросом: бесплатный доступ — по FREE_LIMITS, тариф — по лимиту плана. */
export function consumePrompt(s: Session, limit: number): { ok: true; session: Session } | { ok: false; session: Session } {
  if (isDevAccount(s.email)) return { ok: true, session: s };
  const cap = s.paid ? limit : FREE_LIMITS.prompts;
  if (s.promptsUsed >= cap) return { ok: false, session: s };
  const next = emptySession({ ...s, promptsUsed: s.promptsUsed + 1, freeQueriesUsed: s.paid ? s.freeQueriesUsed : s.freeQueriesUsed + 1 });
  saveSession(next);
  return { ok: true, session: next };
}

export function planOf(s: Session | null) {
  return s?.plan || "starter";
}

const DEV_LIMITS = {
  users: 9999,
  projects: 9999,
  articles: 9999,
  audits: 9999,
  apiCalls: 99999,
  prompts: 999999,
  answers: 999999,
  agentRuns: 9999,
  actionItems: true,
  styles: 9999,
};

export function planForSession(session: Session | null) {
  const plan = PLANS.find((p) => p.id === (session?.plan || "starter")) ?? PLANS[2];
  if (session && isDevAccount(session.email)) {
    return { ...plan, name: "Разработчик", audience: "Доступ разработчика", limits: DEV_LIMITS };
  }
  const n = session?.referralCount || 0;
  if (!n) return plan;
  const limits = plan.limits;
  return {
    ...plan,
    audience: plan.audience + ` · рефералы +${n * 20}%`,
    limits: {
      ...limits,
      users: scaleLimit(limits.users, n),
      projects: scaleLimit(limits.projects, n),
      articles: scaleLimit(limits.articles, n),
      audits: scaleLimit(limits.audits, n),
      apiCalls: scaleLimit(limits.apiCalls, n),
      prompts: scaleLimit(limits.prompts, n),
      answers: scaleLimit(limits.answers, n),
      agentRuns: scaleLimit(limits.agentRuns, n),
      styles: scaleLimit(limits.styles, n),
      actionItems: limits.actionItems,
    },
  };
}
