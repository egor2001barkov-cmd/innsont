import { mkdirSync, readFileSync, renameSync, writeFileSync } from "fs";
import { join } from "path";
import type { SiteAudit } from "@/lib/site-audit";

/**
 * Выжимка последнего аудита сайта по проекту (04.12.2026).
 * Полный отчёт аудит отдаёт в браузер потоком и не хранит; выжимка нужна, чтобы кабинет
 * помнил, что аудит уже запускали, и подсказывал следующий шаг.
 */
export type AuditSummary = {
  projectId: string;
  site: string;
  at: string;
  googleScore: number | null;
  yandexScore: number | null;
  findings: { high: number; medium: number; low: number };
};

function dir(accountId: string) {
  return join(process.cwd(), "data", "accounts", accountId, "audits");
}

function pathOf(accountId: string, projectId: string) {
  return join(dir(accountId), `${projectId.replace(/[^a-z0-9-]/gi, "_")}.json`);
}

export function saveAuditSummary(accountId: string, projectId: string, audit: SiteAudit): AuditSummary {
  const count = (sev: "high" | "medium" | "low") => audit.findings.filter((f) => (sev === "high" ? f.severity === "high" || f.severity === "critical" : f.severity === sev)).length;
  const summary: AuditSummary = {
    projectId,
    site: audit.site,
    at: new Date().toISOString(),
    googleScore: audit.googleScore,
    yandexScore: audit.yandexScore,
    findings: { high: count("high"), medium: count("medium"), low: count("low") },
  };
  mkdirSync(dir(accountId), { recursive: true });
  const path = pathOf(accountId, projectId);
  writeFileSync(`${path}.tmp`, JSON.stringify(summary, null, 2), "utf8");
  renameSync(`${path}.tmp`, path);
  return summary;
}

export function latestAudit(accountId: string, projectId: string): AuditSummary | null {
  try {
    return JSON.parse(readFileSync(pathOf(accountId, projectId), "utf8")) as AuditSummary;
  } catch {
    return null;
  }
}
