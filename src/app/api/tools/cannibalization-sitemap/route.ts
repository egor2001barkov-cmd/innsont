import { NextResponse } from "next/server";
import { clientIp, rateLimitOk } from "@/lib/auth";
import { findCannibalization } from "@/lib/cannibalization";
import { titlesFromSitemap } from "@/lib/public-tools";

export const runtime = "nodejs";
export const maxDuration = 120;

/** Имя бренда из адреса сайта: insont.ru → insont, shop.brand.ru → brand */
function brandOf(siteUrl: string): string {
  try {
    const labels = new URL(siteUrl.includes("//") ? siteUrl : `https://${siteUrl}`).hostname.replace(/^www\./, "").split(".");
    const secondLevel = ["com", "net", "org", "co"].includes(labels[1] || "");
    return labels[labels.length >= 3 && secondLevel ? 0 : labels.length - 2] || "";
  } catch {
    return "";
  }
}

/**
 * Проверка каннибализации по sitemap сайта: заголовки и H1 первых страниц карты.
 * Без авторизации; IP-лимит 3 проверки за 10 минут (каждая — до 100 запросов к чужому сайту).
 */
export async function POST(req: Request) {
  if (!rateLimitOk(clientIp(req), "pub-cannibal-sitemap", 3)) {
    return NextResponse.json({ error: "Слишком часто. Подождите 10 минут." }, { status: 429 });
  }
  const body = (await req.json().catch(() => ({}))) as { siteUrl?: string; maxPages?: number };
  const siteUrl = String(body.siteUrl || "").trim();
  if (!siteUrl) return NextResponse.json({ error: "Введите адрес сайта" }, { status: 400 });
  const maxPages = Math.min(Math.max(Number(body.maxPages) || 50, 5), 100);
  const pages = await titlesFromSitemap(siteUrl, maxPages);
  if ("error" in pages) return NextResponse.json({ error: pages.error }, { status: 400 });
  if (pages.length < 2) {
    return NextResponse.json({ report: { totalPages: pages.length, totalConflicts: 0, conflicts: [], scanned: pages.length, message: "Не удалось прочитать заголовки: в карте сайта меньше двух доступных страниц." } });
  }
  const report = findCannibalization(
    pages.map((p) => ({ url: p.url, title: p.title, h1: p.h1, source: "sitemap" })),
    brandOf(siteUrl)
  );
  return NextResponse.json({ report: { ...report, scanned: pages.length } });
}
