/**
 * Проверка каннибализации: сравнивает заголовки страниц (title и H1) попарно по значимым словам
 * и находит пары, которые отвечают на один запрос.
 *
 * Что умеет и чего не умеет:
 * — это сигнал по словам заголовка, а не доказательство: подтверждение — запросы страниц
 *   в Вебмастере и Search Console;
 * — слова приводятся к основе (обрезка окончаний + склейка по префиксу);
 * — целые заголовки сравниваются с весами: слово, которое повторяется на многих страницах
 *   сайта, весит меньше (1 / число страниц); темы заголовков (часть до двоеточия или тире) —
 *   просто по числу общих слов;
 * — результат — пары страниц, а не «склейка всего сайта»: страница может попасть в несколько пар.
 */

export type PageEntry = { url: string; title: string; h1?: string; source: string };

export type Conflict = {
  keywords: string[];
  pages: PageEntry[];
  severity: "высокая" | "средняя" | "низкая";
  recommendation: string;
  /** совпадение заголовков в процентах, 0–100 */
  overlap: number;
};

export type CannibalizationReport = {
  totalPages: number;
  totalConflicts: number;
  conflicts: Conflict[];
};

/** Сколько пар показываем: дальше список читают только по запросам из Вебмастера */
const MAX_PAIRS = 40;

/** Слова, которые ничего не говорят о теме страницы. Записаны в виде основы. */
const STOP = new Set([
  "и", "в", "на", "с", "по", "для", "к", "от", "под", "или", "как", "что", "это", "не", "а", "но", "же", "бы", "за", "из", "у", "о", "об", "до", "при", "про", "без",
  "the", "a", "an", "of", "for", "in", "on", "to", "and", "is", "are", "ru", "com", "www",
  "зачем", "почему", "когда", "какие", "какой", "который", "котор", "свой", "свои", "весь", "все", "этот", "также", "еще",
  "сам", "самы", "лучш", "нов", "новы", "основн", "главн", "быстр", "прост",
  "сайт", "страниц", "сервис", "инструмент", "платформ", "прилож", "программ", "провер", "тест", "анализ",
  "бесплатн", "онлайн", "купить", "цен", "стоимост", "заказ", "регистрац", "вход", "кабинет",
  "правил", "пример", "обзор", "отзыв", "сравнен", "отлич", "разниц",
  "компан", "росси", "бизнес", "услуг",
  "руководств", "инструкц", "рекоменд", "совет", "ответ", "вопрос", "помощ", "ошибк", "работа", "работ",
  "возможност", "функци", "особенност", "преимуществ", "итог", "заключ", "шаг", "результа", "год",
]);

const ENDINGS = ["иями", "ями", "иях", "ами", "ах", "ях", "ов", "ев", "ей", "ой", "ый", "ий", "ая", "яя", "ое", "ые", "ого", "его", "ому", "ему", "ыми", "ими", "ых", "их", "ам", "ям", "ом", "ем", "ую", "юю", "ать", "ять", "ить", "еть"];

function stem(word: string): string {
  let s = word;
  if (s.length <= 4) return s;
  for (const end of ENDINGS) {
    if (s.length - end.length >= 4 && s.endsWith(end)) {
      s = s.slice(0, -end.length);
      break;
    }
  }
  if (s.length > 4 && /[аяоиеыуюьй]$/.test(s)) s = s.slice(0, -1);
  return s;
}

function isStop(s: string): boolean {
  if (STOP.has(s)) return true;
  for (const stop of STOP) {
    if (stop.length >= 4 && s.length > stop.length && s.length - stop.length <= 3 && s.startsWith(stop)) return true;
  }
  return false;
}

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/ё/g, "е")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 3 && !/^\d+$/.test(w));
}

/** Тема заголовка: часть до первого двоеточия или тире с пробелами. Нет разделителя — весь заголовок. */
function subjectOf(title: string): string {
  const m = title.match(/^(.*?)(?::| — | – | \| )/);
  return m ? m[1] : title;
}

/** Тема словами без порядка и регистра — для сравнения «тема та же» */
const subjectKey = (p: PageEntry) =>
  tokens(subjectOf(p.title || p.h1 || ""))
    .sort()
    .join(" ");

/** Признаки статьи-сравнения в заголовке */
const COMPARISON = /\sили\s|\bvs\b|сравнен/i;

/** Заголовок страницы-инструмента: «Проверка …», «Генератор …», «IndexNow: отправить URL …» */
const TOOL_TITLE =
  /(?:^|[:—–]\s*)(?:проверк|проверить|генератор|сгенерировать|очеловечивател|отправк|отправить|аудит|калькулятор|конвертер|инструмент)/i;

/** Страница-определение («X: что это») и страница-инструкция («как сделать X») отвечают на разные запросы */
const DEFINITION = /что такое|что это|это такое|простыми словами|определени/i;
const HOWTO =
  /как (?:настроить|написа|сдела|провер|подключ|собра|найт|убра|выбра|повыс|увелич|исправ|добав|отправ|постав|состав|повыш|понят|счита|измер|улучш|постро|польз|подня|попад|разви)|пошагово|инструкци|руководств|чек-лист/i;

/** Страница услуги («X: что делает …») рядом с определением или инструкцией отвечает на третий запрос: «заказать» */
const SERVICE = /что делает/i;

/**
 * Слова, которые стоят в заголовках не реже чем каждой десятой страницы (и минимум в десяти),
 * в сравнении тем не участвуют: это не тема страницы, а общий язык сайта.
 */
const COMMON_SHARE = 0.1;
const COMMON_MIN_PAGES = 10;
const MIN_PAGES_FOR_COMMON = 20;

const RECO = {
  высокая:
    "Заголовки говорят об одном. Откройте запросы обеих страниц в Вебмастере и Search Console: если по одним фразам показываются обе — оставьте в поиске сильнейшую, на вторую поставьте 301 или перепишите её под другой запрос.",
  средняя:
    "Тема общая, различия — в уточнении. Сверьте запросы каждой страницы; при пересечении разведите заголовки и тексты: одна страница отвечает «что это», другая — «сколько стоит» или «как выбрать».",
  низкая:
    "Общие слова есть, но страницы могут отвечать на разные запросы. Проверьте по данным Вебмастера и Search Console, прежде чем что-то менять.",
  инструмент:
    "Страница-инструмент и страница с текстом на одну тему. Так и должно быть, если текст отвечает на вопрос «что это», а инструмент — на «сделать». Проверьте, какая из страниц показывается по запросу со словом «проверка» или «генератор»: если текст, поставьте с него заметную ссылку на инструмент.",
};

export function findCannibalization(pages: PageEntry[], brand?: string): CannibalizationReport {
  const brandWords = new Set(((brand || "").toLowerCase().match(/[^\s./-]+/g) || []).filter((w) => w.length >= 3));
  const list = pages.filter((p) => (p.title || p.h1 || "").trim().length > 0);
  if (list.length < 2) return { totalPages: list.length, totalConflicts: 0, conflicts: [] };

  // Имя бренда, если его не передали: слово, которое есть в 60 % заголовков и длиннее двух знаков
  if (list.length >= 3) {
    const seen = new Map<string, number>();
    for (const p of list) {
      for (const w of new Set(tokens(`${p.title} ${p.h1 || ""}`))) seen.set(w, (seen.get(w) || 0) + 1);
    }
    for (const [w, n] of seen) {
      if (n >= Math.ceil(list.length * 0.6) && w.length >= 3) brandWords.add(w);
    }
  }

  const wordsOf = (p: PageEntry) => tokens(`${p.title} ${p.h1 || ""}`).filter((w) => !brandWords.has(w));
  const subjectWordsOf = (p: PageEntry) => tokens(subjectOf(p.title || p.h1 || "")).filter((w) => !brandWords.has(w));

  // 1. Все основы сайта
  const rawWords = list.map((p) => wordsOf(p));
  const rawSubjects = list.map((p) => subjectWordsOf(p));
  const every = new Set<string>();
  for (const ws of rawWords) for (const w of ws) every.add(stem(w));
  for (const ws of rawSubjects) for (const w of ws) every.add(stem(w));

  // 2. Склейка основ по префиксу: «продвижени» и «продвиж» — одно слово.
  //    База не короче 6 знаков, иначе «агент» склеился бы с «агентством».
  const stems = [...every].sort((a, b) => a.length - b.length || a.localeCompare(b));
  const canon = new Map<string, string>();
  for (const s of stems) {
    let base = s;
    for (const t of stems) {
      if (t === s || t.length < 6) continue;
      if (s.startsWith(t) && s.length - t.length <= 2 && !isStop(t)) {
        base = t;
        break;
      }
    }
    canon.set(s, base);
  }
  const norm = (words: string[]) => [...new Set(words.map((w) => canon.get(stem(w)) || stem(w)))].filter((s) => !isStop(s) && s.length >= 3);

  // Для показа: к основе — первое слово в исходном виде
  const shown = new Map<string, string>();
  list.forEach((p, i) => {
    rawWords[i].forEach((w) => {
      const s = canon.get(stem(w)) || stem(w);
      if (!shown.has(s)) shown.set(s, w);
    });
  });

  // 3. Значимые слова страницы; вес слова — 1 / число страниц, где оно встречается
  const sets = list.map((_, i) => {
    const all = norm(rawWords[i]);
    const subj = norm(rawSubjects[i]).filter((s) => all.includes(s));
    return { all, subj };
  });
  const df = new Map<string, number>();
  for (const s of sets) for (const w of s.all) df.set(w, (df.get(w) || 0) + 1);
  const sum = (words: string[]) => words.reduce((acc, w) => acc + 1 / (df.get(w) || 1), 0);

  // В темах заголовков не учитываем слова, которые стоят в заголовках каждой десятой страницы
  // и чаще («продвижение», «Яндекс», «Google»): без этого страницы одного раздела с шаблонными
  // заголовками («Продвижение сайта клиники в Яндексе и Google», «… банка …») выглядят
  // конкурентами, хотя различаются главным словом.
  const sdf = new Map<string, number>();
  for (const s of sets) for (const w of s.subj) sdf.set(w, (sdf.get(w) || 0) + 1);
  const commonLimit =
    list.length >= MIN_PAGES_FOR_COMMON
      ? Math.max(COMMON_MIN_PAGES, Math.ceil(list.length * COMMON_SHARE))
      : Infinity;
  for (const s of sets) s.subj = s.subj.filter((w) => (sdf.get(w) || 0) < commonLimit);

  const rank = { высокая: 0, средняя: 1, низкая: 2 };
  const conflicts: Conflict[] = [];

  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const A = sets[i].all;
      const B = sets[j].all;
      const shared = A.filter((w) => B.includes(w));
      if (!shared.length) continue;
      // Целые заголовки: вес слова — 1 / число страниц, где оно встречается
      const wShared = sum(shared);
      const cov = wShared / Math.max(Math.min(sum(A), sum(B)), 1e-9);
      const jac = wShared / Math.max(sum(A) + sum(B) - wShared, 1e-9);
      // «X или Y», «X vs Y», «сравнение» — статья-сравнение: с посадочной её не путаем
      const comparison = COMPARISON.test(list[i].title) !== COMPARISON.test(list[j].title);
      // Инструмент и текст на одну тему — не конкуренты: различаются намерением «сделать» и «понять»
      const mixed = TOOL_TITLE.test(list[i].title) !== TOOL_TITLE.test(list[j].title);
      // Страница «что это такое» и страница «как сделать» — разные запросы
      const defA = DEFINITION.test(list[i].title) && !HOWTO.test(list[i].title);
      const defB = DEFINITION.test(list[j].title) && !HOWTO.test(list[j].title);
      const howA = HOWTO.test(list[i].title) && !DEFINITION.test(list[i].title);
      const howB = HOWTO.test(list[j].title) && !DEFINITION.test(list[j].title);
      if ((defA && howB) || (defB && howA)) continue;
      // Страница услуги и рядом определение или инструкция: «заказать», «что это» и «как сделать» — разные запросы
      const svcA = SERVICE.test(list[i].title);
      const svcB = SERVICE.test(list[j].title);
      if (((defA && svcB) || (defB && svcA) || (howA && svcB) || (howB && svcA)) && svcA !== svcB) continue;
      const wholeHit = shared.length >= 2 && (cov >= (comparison ? 0.8 : 0.7) || jac >= 0.35);

      // Темы заголовков короткие — считаем без весов, по числу слов
      const SA = sets[i].subj;
      const SB = sets[j].subj;
      const sShared = SA.filter((w) => SB.includes(w));
      const sCov = sShared.length ? sShared.length / Math.max(Math.min(SA.length, SB.length), 1) : 0;
      const sJac = sShared.length ? sShared.length / (SA.length + SB.length - sShared.length) : 0;
      const sameSubject = !comparison && subjectKey(list[i]) !== "" && subjectKey(list[i]) === subjectKey(list[j]);
      const subjectHit = !comparison && (sameSubject || (sShared.length >= 2 && (sCov >= 0.75 || sJac >= 0.4)));
      if (!wholeHit && !subjectHit) continue;

      const severity: Conflict["severity"] = mixed
        ? "средняя"
        : sameSubject || (subjectHit && sJac >= 0.75) || jac >= 0.6
          ? "высокая"
          : subjectHit || jac >= 0.45 || cov >= 0.85
            ? "средняя"
            : "низкая";
      const words = sShared.concat(shared.filter((w) => !sShared.includes(w)));
      conflicts.push({
        keywords: [...new Set(words)].slice(0, 6).map((s) => shown.get(s) || s),
        overlap: Math.round(100 * Math.max(jac, subjectHit ? sJac : 0)),
        pages: [list[i], list[j]],
        severity,
        recommendation: mixed ? RECO.инструмент : RECO[severity],
      });
    }
  }

  conflicts.sort((a, b) => rank[a.severity] - rank[b.severity] || b.overlap - a.overlap);
  const top = conflicts.slice(0, MAX_PAIRS);
  return { totalPages: list.length, totalConflicts: top.length, conflicts: top };
}
