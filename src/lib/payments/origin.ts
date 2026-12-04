/**
 * Адрес сайта для ссылок возврата со страницы оплаты.
 * В бою берём из окружения: заголовок Host в запросе покупателю не доверяем,
 * иначе ссылку возврата после оплаты можно увести на чужой домен.
 * Локально и в тестах — из самого запроса.
 */
const SITE_URL = "https://insont.ru";

export function requestOrigin(req: Request) {
  const env = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/+$/, "");
  if (process.env.NODE_ENV === "production") return env || SITE_URL;
  try {
    return new URL(req.url).origin;
  } catch {
    return env || SITE_URL;
  }
}
