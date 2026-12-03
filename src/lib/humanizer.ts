/**
 * Очеловечиватель: находит ИИ-паттерны (методика humanizer) и предлагает правки.
 * Паттерны — по методике humanizer (русская адаптация), сгруппированы в восемь групп;
 * название группы показывается рядом с оборотом в отчёте.
 *
 * Автоочистка применяется только к правилам с replacement и не трогает текст в «кавычках».
 * Слова-штампы заменяются лишь в начальной форме (autoSource): в косвенных падежах замена
 * ломает согласование, поэтому такие места только помечаются.
 * Число правил отдаёт константа HUMANIZER_RULE_COUNT — сверяйте с ней цифру в текстах страниц.
 *
 * В источниках правил вместо \w пишется класс [а-яё]: \w в JavaScript не различает кириллицу,
 * правило с ним не находит ни одного слова (поймано 03.12.2026 на 11 правилах).
 */

export type Severity = "высокая" | "средняя" | "низкая";
export type Hit = { fragment: string; index: number };
export type PatternResult = { id: string; section: string; name: string; severity: Severity; hits: Hit[] };
export type Report = {
  score: number;
  totalPatterns: number;
  totalHits: number;
  patterns: PatternResult[];
  cleanedText: string;
  autoRemoved: number;
};

type Rule = {
  id: string;
  section: string;
  name: string;
  severity: Severity;
  /** что искать */
  source: string;
  flags: string;
  /** на что менять при автоочистке; нет поля — правило только помечает */
  replacement?: string | ((match: string) => string);
  /** чем заменять при автоочистке, если заменять надо уже, чем искать (по умолчанию — source) */
  autoSource?: string;
  /** автоочистка только в начале предложения: вводный оборот в середине фразы лучше править руками */
  onlyAtStart?: boolean;
};

const RULES: Rule[] = [
  { id: "moral", section: "Итоги и выводы", name: "«Мораль:» / «Вывод один:»", severity: "высокая",
    source: "Мораль\\s*[:—]\\s*|Вывод один[:\\s]*|Запомните одно[:\\s]*", flags: "g", replacement: "" },
  { id: "davaite", section: "Вводные обороты", name: "«Давайте разберём»", severity: "высокая",
    source: "[Дд]авайте\\s+(?:разбер|погруз|начн|перейд|посмотр)\\s*", flags: "g" },
  { id: "otmetit", section: "Вводные обороты", name: "«стоит отметить» / «важно отметить»", severity: "высокая",
    source: "[Сс]тоит отметить,?\\s*(?:что\\s+)?|[Вв]ажно отметить,?\\s*(?:что\\s+)?|[Пп]одчеркн[её]м, что\\s+", flags: "g",
    replacement: "", onlyAtStart: true },
  { id: "ne-sekret", section: "Вводные обороты", name: "«не секрет» / «честно говоря»", severity: "средняя",
    source: "не секрет, что\\s*|честно говоря,?\\s*", flags: "gi", replacement: "" },
  { id: "modern-world", section: "Преувеличения", name: "«в современном мире»", severity: "высокая",
    source: "в современном мире", flags: "gi", replacement: "", autoSource: "в современном мире\\s+(?=[А-ЯЁ])" },
  { id: "chat-tail", section: "Хвосты чата", name: "Чат-хвосты", severity: "высокая",
    source: "Надеюсь, (?:этот (?:материал|текст|гайд|разбор)|теперь|статья)[^.!?]*[.!?]|Если (?:остались|есть) вопросы\\s*[,—]?\\s*(?:задавайте|пишите|спрашивайте)[^.!?]*[.!?]|Удачи (?:вам )?в (?:продвижении|работе|настройке|делах)[^.!?]*[.!?]", flags: "gi", replacement: "" },
  // «в заключение договора» — юридический оборот, а не итог статьи: такие продолжения пропускаем
  { id: "cliche-end", section: "Итоги и выводы", name: "«В заключение» / «Подводя итог»", severity: "средняя",
    source: "В заключение(?!\\s+(?:договора|контракта|соглашения|сделки|пол[её]та|тура|заседания))[,\\s]*|Подводя итог[,\\s]*|Резюмируя[,\\s]*", flags: "g", replacement: "" },
  { id: "simple-words", section: "Итоги и выводы", name: "«Простыми словами —»", severity: "средняя",
    source: "(?:^|(?<=[.!?]\\s))Простыми словами\\s*[—:]\\s*", flags: "gi", replacement: "" },
  { id: "why-closer", section: "Итоги и выводы", name: "«и вот почему:» / «Вот почему»", severity: "средняя",
    source: "и вот почему[:\\s]|Вот почему[,\\s]*", flags: "gi" },
  { id: "predstavte", section: "Вводные обороты", name: "«Представьте»", severity: "средняя",
    source: "^Представьте(?:\\s+себе|,?\\s+что)\\s*[^.]*\\.", flags: "gim", replacement: "" },
  { id: "key-role", section: "Штампы о продукте", name: "«играет ключевую роль»", severity: "средняя",
    source: "играет ключевую роль|играет ключевую|ключевую роль", flags: "gi" },
  { id: "svidetelstvuet", section: "Штампы о продукте", name: "«свидетельствует» / «демонстрирует»", severity: "низкая",
    source: "свидетельствует о|демонстрирует|подчёркивает", flags: "gi" },
  { id: "sales", section: "Рекламные штампы", name: "«надёжный партнёр»", severity: "средняя",
    source: "надёжный партн[её]р", flags: "gi" },
  { id: "innov", section: "Штампы о продукте", name: "«инновационный» / «прорывной»", severity: "средняя",
    source: "инновационн|прорывн", flags: "gi" },
  { id: "proryv", section: "Преувеличения", name: "«настоящий прорыв» / «кардинально меняет»", severity: "средняя",
    source: "настоящий прорыв|кардинально меняет", flags: "gi" },
  { id: "not-x-y", section: "Противопоставления", name: "«не просто X — это Y»", severity: "высокая",
    source: "не\\s+(?:просто|только)[^.!?]{0,80}[—,]\\s*это", flags: "gi" },
  { id: "split-contrast", section: "Противопоставления", name: "«Это не X. Это Y.»", severity: "высокая",
    source: "(?:^|\\. )Это не [^.]{5,60}\\.\\s*Это [^.]{5,60}\\.", flags: "g" },
  { id: "triad", section: "Перечисления", name: "Триады-перечисления", severity: "низкая",
    source: "(?:эффективность|качество|над[её]жность|гибкость)[,\\s]+(?:и|плюс)\\s+(?:эффективность|качество|над[её]жность|гибкость)", flags: "gi" },

  // Расширенный набор: проверен проходами по 1000+ текстам (kaywoon/luwam/odyzon, октябрь–ноябрь 2026).
  // Формулировки фразовые (не голые стемы), чтобы не калечить спецификации и факты.
  // «не только X, но и Y» — присоединение, а не противопоставление (для него есть правило ниже);
  // «X, а не только Y» — обратный порядок, тоже не противопоставление «не X, а Y»
  { id: "ne-prosto-a", section: "Противопоставления", name: "«не просто X, а/но Y» (полный контраст)", severity: "высокая",
    source: "(?<!(?:а|но|да)\\s)не\\s+(?:просто|только)\\s+[^,.;!?:]{2,60}\\s*(?:&nbsp;)?[—,]?\\s*(?:а\\s+|но(?!\\s+и\\s)\\s+)", flags: "gi" },
  { id: "idealno-podhodit", section: "Рекламные штампы", name: "«идеально подходит»", severity: "средняя",
    source: "идеальн[а-яё]*\\s+подход", flags: "gi", replacement: "хорошо подходит", autoSource: "идеально\\s+подходит" },
  { id: "idealnoe-reshenie", section: "Рекламные штампы", name: "«идеальное решение/выбор/вариант»", severity: "средняя",
    source: "идеальн(?:ое|ый|ая)\\s+(?:решение|выбор|вариант)", flags: "gi",
    replacement: (m) => {
      const k = m.toLowerCase();
      if (k.includes("выбор")) return "удачный выбор";
      if (k.includes("вариант")) return "подходящий вариант";
      return "подходящее решение";
    } },
  { id: "unikaln", section: "Рекламные штампы", name: "«уникальный + штамп-существительное»", severity: "средняя",
    source: "уникальн(?:ый|ая|ое|ые)\\s+(?:возможность|возможности|опыт|предложение|продукт|решение|технология|подход)", flags: "gi" },
  { id: "shirokiy-spektr", section: "Рекламные штампы", name: "«широкий спектр»", severity: "средняя",
    source: "широк[а-яё]+\\s+спектр", flags: "gi", replacement: "широкий выбор", autoSource: "широкий спектр" },
  { id: "bezgranichn", section: "Рекламные штампы", name: "«безграничные возможности»", severity: "средняя",
    source: "безграничн[а-яё]+", flags: "gi" },
  { id: "neprevzoydenn", section: "Рекламные штампы", name: "«непревзойдённый»", severity: "средняя",
    source: "непревзойд[её]нн[а-яё]*", flags: "gi", replacement: "отличный", autoSource: "непревзойд[её]нный" },
  { id: "nezamenim", section: "Рекламные штампы", name: "«незаменимый»", severity: "средняя",
    source: "незаменим[а-яё]*", flags: "gi", replacement: "полезный", autoSource: "незаменимый" },
  { id: "vysokokachestv", section: "Рекламные штампы", name: "«высококачественный»", severity: "средняя",
    source: "высококачественн[а-яё]*", flags: "gi", replacement: "качественный", autoSource: "высококачественный" },
  { id: "peredovye", section: "Штампы о продукте", name: "«передовые технологии»", severity: "средняя",
    source: "передов[а-яё]+\\s+(?:технолог|решени|разработк)", flags: "gi", replacement: "современные технологии", autoSource: "передовые технологии" },
  { id: "kriticheski-vazhno", section: "Штампы о продукте", name: "«критически важно»", severity: "средняя",
    source: "критически\\s+важн[а-яё]*", flags: "gi", replacement: "важно", autoSource: "критически важно" },
  { id: "klyuchevye-osobennosti", section: "Штампы о продукте", name: "«Ключевые особенности»", severity: "средняя",
    source: "Ключевые\\s+особенности", flags: "g", replacement: "Главные особенности" },
  { id: "sochetaet-v-sebe", section: "Штампы о продукте", name: "«сочетает в себе»", severity: "средняя",
    source: "сочетает\\s+в\\s+себе", flags: "gi", replacement: "сочетает" },
  { id: "novy-uroven", section: "Преувеличения", name: "«выводит на новый уровень»", severity: "средняя",
    source: "(?:выводит|поднимает|вывел|вывела)\\s+[^,.!?]{0,30}?\\s+на\\s+новый\\s+уровень", flags: "gi", replacement: "заметно улучшает", autoSource: "(?:выводит|поднимает)\\s+на\\s+новый\\s+уровень" },
  { id: "dannye-podtverzhdayut", section: "Штампы о продукте", name: "«Данные подтверждают:»", severity: "средняя",
    source: "Данные\\s+подтверждают[:,]\\s*", flags: "g", replacement: "" },
  { id: "vazhno-ponimat", section: "Итоги и выводы", name: "«Важно понимать:» в начале предложения", severity: "средняя",
    source: "(?:^|[.!?]\\s{1,3})Важно\\s+понимать[:,]\\s*", flags: "g" },
  { id: "obrite-vnimanie", section: "Вводные обороты", name: "«Обратите внимание, что»", severity: "низкая",
    source: "Обратите внимание, что\\s+", flags: "g", replacement: "", onlyAtStart: true },
  { id: "individualny-podhod", section: "Рекламные штампы", name: "«индивидуальный подход к каждому»", severity: "низкая",
    source: "индивидуальн[а-яё]+\\s+подход[а-яё]{0,2}\\s+к\\s+каждому", flags: "gi" },
  { id: "komanda-professionalov", section: "Рекламные штампы", name: "«команда профессионалов»", severity: "низкая",
    source: "команда\\s+профессионалов|опытные\\s+специалисты\\s+с\\s+многолетним", flags: "gi" },
  { id: "dostupnye-ceny", section: "Рекламные штампы", name: "«по доступным ценам» / «в короткие сроки»", severity: "низкая",
    source: "по\\s+доступным\\s+ценам|в\\s+самые\\s+короткие\\s+сроки", flags: "gi" },
  { id: "bezuprechn", section: "Рекламные штампы", name: "«безупречный»", severity: "низкая",
    source: "безупречн[а-яё]*\\s+(?:качеств|сервис|репутац|стил)[а-яё]*", flags: "gi" },
  { id: "voploshchenie", section: "Преувеличения", name: "«воплощение/олицетворение»", severity: "низкая",
    source: "воплощени[а-яё]+\\s+(?:качеств|идей|стиля)|олицетворя[а-яё]+\\s+собой", flags: "gi" },
  { id: "ne-tolko-no-i", section: "Противопоставления", name: "«не только X, но и …» (пустая половина)", severity: "низкая",
    source: "не\\s+только\\s+[^,.;]{2,40},\\s*но\\s+и\\s+(?:позволяет|даёт|открывает|обеспечивает)", flags: "gi" },
];

/** Число правил: выводится в текстах страниц и в отчёте кабинета */
export const HUMANIZER_RULE_COUNT = RULES.length;

/** Начало предложения: после точки, вопросительного или восклицательного знака, с новой строки */
const SENT_START = /(?:^|[\n.!?…])[»)\]]*\s*$/;

function insideQuotes(text: string, idx: number): boolean {
  const before = text.slice(Math.max(0, idx - 60), idx);
  const after = text.slice(idx, idx + 100);
  return before.lastIndexOf("\u00AB") >= 0 && after.indexOf("\u00BB") > 0;
}

export function analyze(text: string, autoFix: boolean): Report {
  const patterns: PatternResult[] = [];
  let totalHits = 0;
  let cleaned = text;
  let autoRemoved = 0;

  for (const rule of RULES) {
    const rx = new RegExp(rule.source, rule.flags);
    const hits: Hit[] = [];
    const found = text.matchAll(rx);
    for (const m of found) {
      if (insideQuotes(text, m.index ?? 0)) continue;
      hits.push({ fragment: m[0].slice(0, 120), index: m.index ?? 0 });
      if (hits.length >= 50) break;
    }
    if (hits.length > 0) {
      patterns.push({ id: rule.id, section: rule.section, name: rule.name, severity: rule.severity, hits });
      totalHits += hits.length;
    }
    if (autoFix && rule.replacement !== undefined) {
      // Замены собираем вручную: после среза в начале предложения следующая буква поднимается в верхний регистр.
      const rx2 = new RegExp(rule.autoSource ?? rule.source, rule.flags);
      let out = "";
      let last = 0;
      for (const m of cleaned.matchAll(rx2)) {
        const i = m.index ?? 0;
        let end = i + m[0].length;
        if (insideQuotes(cleaned, i)) continue;
        const atStart = SENT_START.test(cleaned.slice(0, i));
        if (rule.onlyAtStart && !atStart) continue;
        const rep = typeof rule.replacement === "function" ? rule.replacement(m[0]) : rule.replacement;
        let piece = rep;
        if (atStart) {
          if (rep === "") {
            const next = cleaned.slice(end, end + 1);
            if (/[а-яё]/.test(next)) {
              piece = next.toUpperCase();
              end += 1;
            }
          } else if (/[а-яё]/.test(piece[0])) {
            piece = piece[0].toUpperCase() + piece.slice(1);
          }
        }
        out += cleaned.slice(last, i) + piece;
        last = end;
        autoRemoved++;
      }
      cleaned = out + cleaned.slice(last);
    }
  }

  if (autoFix) {
    cleaned = cleaned
      .replace(/[ \t]{2,}/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/^\s*\n/, "");
  }

  let penalty = 0;
  for (const p of patterns) {
    const w = p.severity === "высокая" ? 4 : p.severity === "средняя" ? 2 : 1;
    penalty += p.hits.length * w;
  }
  const words = text.split(/\s+/).filter(Boolean).length || 1;
  const density = (penalty / words) * 1000;
  const score = Math.max(0, Math.min(100, Math.round(100 - Math.min(100, density * 2))));

  return { score, totalPatterns: patterns.length, totalHits, patterns, cleanedText: cleaned, autoRemoved };
}
