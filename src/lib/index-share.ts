import { webmasterSummary } from "./yandex-api";
import { loadIntegrations } from "./store/integrations";
import type { IndexShare } from "./site-audit";

/**
 * Доля страниц в поиске берётся только из подключённого Вебмастера (host_id привязан
 * к проекту). Нет токена, привязки или ответа — null: аудит покажет блок «нет данных».
 */
export async function indexShareFor(
  accountId: string,
  projectId: string | undefined,
  sitemapUrls: number
): Promise<IndexShare> {
  const wm = loadIntegrations(accountId).webmaster;
  if (!wm?.token || !wm.uid) return null;
  const hostId = projectId ? wm.hostByProject?.[projectId] : undefined;
  if (!hostId) return null;
  try {
    const summary = await webmasterSummary(wm.token, wm.uid, hostId);
    const last = [...(summary.indexStats || [])].reverse().find((p) => p.indexed > 0);
    return last ? { indexed: last.indexed, sitemapUrls, date: last.date } : null;
  } catch {
    return null;
  }
}
