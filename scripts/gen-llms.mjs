// Пересобирает public/llms.txt (короткую карту для ИИ) из данных сайта.
// Caddy отдаёт public/llms.txt как статический файл, поэтому файл нужно обновлять
// при каждом изменении структуры сайта — и обязательно после деплоя новых страниц.
//
// Запуск из корня репозитория:
//   node --experimental-strip-types --import ./scripts/tsalias-register.mjs scripts/gen-llms.mjs
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { llmsShortText } = await import("../src/lib/llms-site.ts");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const text = llmsShortText();
writeFileSync(path.join(root, "public", "llms.txt"), text, "utf-8");
// Старым считается любой адрес из единого списка перенаправлений (src/lib/redirected.ts)
const { REDIRECTED_PATHS } = await import("../src/lib/redirected.ts");
const linkedPaths = [...text.matchAll(/\]\(https?:\/\/[^)\s]+/g)].map((m) => {
  try {
    return new URL(m[0].slice(2)).pathname;
  } catch {
    return "";
  }
});
const stale = linkedPaths.filter((p) => REDIRECTED_PATHS.has(p)).length;
const links = linkedPaths.length;
const featured = (text.match(/\]\(https:\/\/insont\.ru\/blog\/[^)]+\)/g) || []).length;
console.log(`public/llms.txt: ${Buffer.byteLength(text, "utf8")} байт, ссылок ${links} (статей ${featured}), старых адресов ${stale}`);
if (stale) process.exitCode = 1;
