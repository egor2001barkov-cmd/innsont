import type { Account } from "@/lib/store/accounts";
import { listArticles } from "@/lib/store/accounts";
import { latestAudit } from "@/lib/store/audits";
import { listActions, openActionCount } from "@/lib/store/actions";
import { loadIntegrations } from "@/lib/store/integrations";
import { listResearch } from "@/lib/store/research";

/**
 * «Что дальше»: следующий шаг в кабинете по фактическому состоянию аккаунта.
 * Шаги идут в порядке первой недели: подключения → аудит → замер → статья → задачи.
 */
export type NextStep = {
  id: string;
  title: string;
  detail: string;
  href: string;
  cta: string;
  done: boolean;
};

export function nextSteps(acc: Account, projectId: string): NextStep[] {
  const integrations = loadIntegrations(acc.id);
  const hasMetrika = Boolean(integrations.metrika?.token);
  const hasWebmaster = Boolean(integrations.webmaster?.token);
  const audit = latestAudit(acc.id, projectId);
  const research = listResearch(acc.id);
  const measured = research.filter((r) => r.answers.length > 0);
  const articles = listArticles(acc.id);
  const open = openActionCount(acc.id);
  const hasTasks = listActions(acc.id).length > 0;

  const steps: NextStep[] = [
    {
      id: "integrations",
      title: hasMetrika && hasWebmaster ? "Метрика и Вебмастер подключены" : "Подключите Метрику и Вебмастер",
      detail:
        hasMetrika && hasWebmaster
          ? "Визиты и индексация видны в разделе «Видимость в поиске» и уходят в недельный отчёт."
          : `Токены берутся на oauth.yandex.ru и хранятся на сервере.${hasMetrika ? " Метрика уже подключена." : ""}${hasWebmaster ? " Вебмастер уже подключён." : ""} Без них в аудите нет доли страниц в поиске, а в отчёте — визитов.`,
      href: "/kabinet/integratsii",
      cta: hasMetrika && hasWebmaster ? "Открыть интеграции" : "Подключить",
      done: hasMetrika && hasWebmaster,
    },
    {
      id: "audit",
      title: audit ? `Аудит сайта: ${audit.findings.high} срочных, ${audit.findings.medium} средних находок` : "Запустите аудит сайта",
      detail: audit
        ? `Последний запуск — ${dateRu(audit.at)}${audit.googleScore !== null ? `, Google ${audit.googleScore}` : ""}${audit.yandexScore !== null ? `, Яндекс ${audit.yandexScore}` : ""}. Нахождения средней важности и выше уже лежат в «Центре действий».`
        : "Аудит покажет, что мешает роботам и какие страницы слишком тонкие, а находки сразу станут задачами.",
      href: "/kabinet/audit",
      cta: audit ? "Повторить аудит" : "Запустить",
      done: Boolean(audit),
    },
    {
      id: "research",
      title: measured.length ? `Замер в нейросетях: ${plural(measured.length, "исследование", "исследования", "исследований")}` : "Замерьте бренд в нейросетях",
      detail: measured.length
        ? "DeepSeek и YandexGPT отвечают автоматически. Вопросы, где вас не назвали, попадают в «Центр действий» как темы для статей."
        : "Укажите бренд, сферу, город и конкурентов: кабинет задаст вопросы моделям и покажет, в каких ответах вас назвали.",
      href: "/kabinet/issledovanie",
      cta: measured.length ? "Открыть исследователь" : "Создать замер",
      done: measured.length > 0,
    },
    {
      id: "article",
      title: articles.length ? `В библиотеке ${plural(articles.length, "статья", "статьи", "статей")}` : "Напишите первую статью",
      detail: articles.length
        ? "Черновики публикуются в WordPress только после вашего подтверждения."
        : "План, черновик и доводка по ключу из Вордстата — или по вопросу, на котором вас не назвали.",
      href: "/kabinet/statyi",
      cta: articles.length ? "Открыть библиотеку" : "Создать статью",
      done: articles.length > 0,
    },
  ];

  if (hasTasks) {
    steps.push({
      id: "actions",
      title: open ? `Открыто задач: ${open}` : "Все задачи закрыты",
      detail: open
        ? "Сначала то, что режет краулинг и цитаты. Повторный аудит закрывает исправленное сам."
        : "Очередь пуста. Новые задачи появятся после следующего аудита, перелинковки или замера.",
      href: "/kabinet/deystviya",
      cta: "Открыть очередь",
      done: open === 0,
    });
  }

  // Не сделанное — сверху; внутри — по порядку первой недели
  return steps.sort((a, b) => Number(a.done) - Number(b.done));
}

function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return `${n} ${one}`;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${n} ${few}`;
  return `${n} ${many}`;
}

function dateRu(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
}
