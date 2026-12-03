/** Дефолтная OG-картинка 1200×630 (PNG): Telegram/WhatsApp не рендерят SVG. */
export const OG_IMAGE = [{ url: "/og/og-default.png", width: 1200, height: 630 }];

export const SITE = {
  name: "INSONT",
  legalName: "INSONT",
  domain: "insont.ru",
  url: "https://insont.ru",
  email: "support@insont.ru",
  salesEmail: "sales@insont.ru",
  telegram: "https://t.me/egorconsult",
  telegramHandle: "@egorconsult",
  max: "https://max.ru/u/f9LHodD0cOLokrK3yJtWfpkCG_GAlpt4msSkWHp4JR6tI2ahGXrLjBI0Fj4",
  address: "ул. Академика Королёва, 5, Москва",
  inn: "773104369017",
  /** Телефон для футера/схемы. Пусто = не показывается (коммерческий фактор Яндекса ждёт номер). */
  phone: "",
  tagline: "Продвижение в Яндексе, Google и нейросетях",
  description:
    "Продвигаем сайт в Яндексе, Google и ответах нейросетей. Чтобы вас находили, когда человек ищет услугу или спрашивает, кого выбрать.",
  /** Last real content edit. Sitemap lastmod — only this or a page date, never Date.now(). */
  contentUpdated: "2026-12-03",
};

/**
 * Бесплатный доступ после регистрации (без карты): лимиты в календарный месяц на каждый
 * вид работы. Прежний общий счётчик «5 запросов на всё» заводил в тупик: оплатить тариф
 * было нельзя, а сообщение предлагало «смените план» (аудит 26.11.2026, H10).
 */
export const FREE_LIMITS = { articles: 3, audits: 10, prompts: 20 } as const;
export const FREE_PLAN_NAME = "Бесплатный";

export const PLANS = [
  {
    id: "starter",
    name: "Старт",
    audience: "Один специалист",
    job: "Проверить, называют ли вас нейросети, и написать первые статьи",
    forWho: "Один специалист или владелец сайта: первый замер и первые статьи без агентства.",
    priceMonthly: 4990,
    priceAnnual: 4490,
    saveYear: 6000,
    popular: false,
    blurb: "Замер в «Исследователе брендов» и пять статей в месяц, чтобы проверить подход.",
    visibility: [
      "Исследователь брендов: вопросы, таблица «назвал / не назвал», динамика",
      "Автоматический замер: DeepSeek и YandexGPT",
      "GigaChat, ChatGPT и Алиса: ответы вставляются вручную",
    ],
    content: ["5 статей в месяц", "10 аудитов сайта в месяц", "Генерация пакетом из списка ключей", "Публикация в WordPress и экспорт"],
    agents: [
      "Аудит страницы, подбор ключей, каннибализация, перелинковка",
      "Очеловечиватель текста",
      "Метрика и Вебмастер: визиты и индексация",
      "Недельный отчёт по проекту",
    ],
    team: ["1 проект", "Поддержка по почте"],
    notIncluded: ["API", "Готовятся и в тариф не входят: тональность упоминаний, Центр действий, команда"],
    limits: {
      users: 1,
      projects: 1,
      articles: 5,
      audits: 10,
      apiCalls: 0,
      prompts: 50,
      answers: 50,
      agentRuns: 3,
      actionItems: false,
      styles: 1,
    },
  },
  {
    id: "basic",
    name: "Базовый",
    audience: "Штатная команда",
    job: "Регулярно писать и проверять страницы",
    forWho: "Штатный SEO или контент-команда: двадцать статей и двадцать пять аудитов в месяц.",
    priceMonthly: 11990,
    priceAnnual: 10790,
    saveYear: 14400,
    popular: true,
    blurb: "Вдвое больше генераций и вчетверо больше аудитов, чем на Старте: для постоянной работы с сайтом.",
    visibility: [
      "Исследователь брендов: вопросы, таблица «назвал / не назвал», динамика",
      "Автоматический замер: DeepSeek и YandexGPT",
      "GigaChat, ChatGPT и Алиса: ответы вставляются вручную",
    ],
    content: [
      "20 статей в месяц",
      "25 аудитов сайта в месяц",
      "Генерация пакетом из списка ключей",
      "Публикация в WordPress и экспорт",
    ],
    agents: [
      "Аудит страницы, подбор ключей, каннибализация, перелинковка",
      "Очеловечиватель текста",
      "Метрика и Вебмастер: визиты и индексация",
      "Недельный отчёт по проекту",
    ],
    team: ["1 проект", "Поддержка по почте"],
    notIncluded: ["API (есть на Росте)", "Готовятся и в тариф не входят: тональность упоминаний, Центр действий, команда"],
    limits: {
      users: 2,
      projects: 1,
      articles: 20,
      audits: 25,
      apiCalls: 0,
      prompts: 100,
      answers: 150,
      agentRuns: 20,
      actionItems: false,
      styles: 3,
    },
  },
  {
    id: "growth",
    name: "Рост",
    audience: "Два проекта и API",
    job: "Вести несколько сайтов и работать через API",
    forWho: "Агентство или команда с двумя проектами: больше объёма и ключи API для своей аналитики.",
    priceMonthly: 24990,
    priceAnnual: 22490,
    saveYear: 30000,
    popular: false,
    blurb: "Сорок статей, пятьдесят аудитов, два проекта и ключи API для своей аналитики.",
    visibility: [
      "Исследователь брендов: вопросы, таблица «назвал / не назвал», динамика",
      "Автоматический замер: DeepSeek и YandexGPT",
      "GigaChat, ChatGPT и Алиса: ответы вставляются вручную",
    ],
    content: [
      "40 статей в месяц",
      "50 аудитов сайта в месяц",
      "Два проекта",
      "Ключи API: 2 000 вызовов в месяц",
    ],
    agents: [
      "Аудит страницы, подбор ключей, каннибализация, перелинковка",
      "Очеловечиватель текста",
      "Метрика и Вебмастер: визиты и индексация",
      "Недельный отчёт по проекту",
    ],
    team: ["2 проекта", "Поддержка по почте"],
    notIncluded: ["Готовятся и в тариф не входят: тональность упоминаний, Центр действий, команда"],
    limits: {
      users: 4,
      projects: 2,
      articles: 40,
      audits: 50,
      apiCalls: 2000,
      prompts: 200,
      answers: 400,
      agentRuns: 60,
      actionItems: true,
      styles: 10,
    },
  },
] as const;

export function formatRub(amount: number) {
  return new Intl.NumberFormat("ru-RU").format(amount) + " ₽";
}

export type NavItem = {
  href: string;
  title: string;
  desc: string;
  icon: string;
  highlight?: boolean;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

export const PLATFORM: NavGroup[] = [
  {
    label: "Исследовать",
    items: [
      {
        href: "/platforma/obem-ii-poiska",
        title: "Объём ИИ-поиска",
        desc: "Как часто формулировку задают нейросетям в России",
        icon: "search",
        highlight: true,
      },
      {
        href: "/platforma/issledovatel-brendov",
        title: "Исследователь брендов",
        desc: "Как модели в России говорят о любом бренде",
        icon: "radar",
      },
    ],
  },
  {
    label: "Отслеживать",
    items: [
      {
        href: "/platforma/monitoring-vidimosti",
        title: "Мониторинг ИИ-видимости",
        desc: "Яндекс, Google и модели — в одной строке каждый день",
        icon: "eye",
      },
      {
        href: "/platforma/analitika-agentov",
        title: "Аналитика ИИ-агентов",
        desc: "Кто ходит на сайт: Яндекс, Google, GPTBot, GigaChat",
        icon: "pulse",
      },
      {
        href: "/platforma/treker-pokupok",
        title: "Трекер ИИ-покупок",
        desc: "Ваш артикул в ответе — и ссылка на сайт или на Ozon",
        icon: "cart",
      },
      {
        href: "/platforma/treker-reklamy",
        title: "Трекер ИИ-рекламы",
        desc: "Директ, Ads и редкие блоки внутри ответов",
        icon: "megaphone",
      },
    ],
  },
  {
    label: "Приоритизировать",
    items: [
      {
        href: "/platforma/tsentr-deystviy",
        title: "Центр действий",
        desc: "5–10 задач недели, не триста пунктов аудита",
        icon: "bolt",
      },
    ],
  },
  {
    label: "Действовать",
    items: [
      {
        href: "/platforma/ii-agenty",
        title: "ИИ-агенты",
        desc: "Настроили и забыли. Агенты делают работу.",
        icon: "bot",
      },
      {
        href: "/platforma/avtor-statey",
        title: "Автор статей",
        desc: "Страницы под Яндекс, Google и цитату в ответе модели",
        icon: "doc",
      },
      {
        href: "/platforma/kontent-agent",
        title: "Контент-агент",
        desc: "Любой формат, который отгружает команда, экспертным голосом",
        icon: "spark",
      },
    ],
  },
];

export const SOLUTIONS: NavItem[] = [
  {
    href: "/resheniya/krupnyy-biznes",
    title: "Крупный бизнес",
    desc: "Несколько юрлиц, роли, 152-ФЗ, отчёт совету",
    icon: "building",
  },
  {
    href: "/resheniya/agentstva",
    title: "Агентства",
    desc: "Кабинет под своим брендом, портфель клиентов и партнёрские ставки",
    icon: "users",
  },
  {
    href: "/resheniya/komandy-rosta",
    title: "Команды роста",
    desc: "Плейбуки, приоритеты и встроенное исполнение — как штат ×10",
    icon: "rocket",
  },
  {
    href: "/resheniya/internet-magaziny",
    title: "Интернет-магазины",
    desc: "Товары в ChatGPT Shopping, фиды, атрибуция ритейла",
    icon: "bag",
  },
  {
    href: "/resheniya/kliniki",
    title: "Клиники",
    desc: "Страницы услуг и врачей, запись, карточка в Яндекс Бизнесе",
    icon: "clinic",
  },
  {
    href: "/resheniya/stomatologii",
    title: "Стоматологии",
    desc: "Услуги с вилкой цен, врачи, карты, запись с поиска",
    icon: "clinic",
  },
  {
    href: "/resheniya/okna",
    title: "Окна и рольставни",
    desc: "Цена на створку, замер, район только с выездом",
    icon: "building",
  },
  {
    href: "/resheniya/zastroyshchiki",
    title: "Застройщики",
    desc: "Посадочные корпусов, районы, сроки сдачи и ипотека",
    icon: "realty",
  },
  {
    href: "/resheniya/banki",
    title: "Банки и финтех",
    desc: "Вклады, ИИС и тарифы без выдуманной доходности",
    icon: "bank",
  },
  {
    href: "/resheniya/saas",
    title: "SaaS и IT",
    desc: "Сравнения, документация и запросы «какой сервис выбрать»",
    icon: "saas",
  },
  {
    href: "/resheniya/obrazovanie",
    title: "Образование",
    desc: "Карточки курсов с программой, ценой и набором",
    icon: "edu",
  },
  {
    href: "/resheniya/restorany",
    title: "Рестораны",
    desc: "Меню с ценами, бронь, район, карточки на картах",
    icon: "restoran",
  },
  {
    href: "/resheniya/avtoservisy",
    title: "Автосервисы",
    desc: "Нормочас, запись на подъёмник, кузовной с вилкой",
    icon: "avto",
  },
  {
    href: "/resheniya/yuristy",
    title: "Юристы",
    desc: "Страницы практики без обещания выиграть дело",
    icon: "yurist",
  },
  {
    href: "/resheniya/turizm",
    title: "Туризм",
    desc: "Туры с датами и ценой «от», сезон заранее",
    icon: "turizm",
  },
];

export const RESOURCES: NavGroup[] = [
  {
    label: "Учиться",
    items: [
      {
        href: "/resursy/indeks-reklamy",
        title: "Индекс ИИ-рекламы",
        desc: "Ежедневный индекс спонсорских объявлений внутри ответов ChatGPT",
        icon: "chart",
      },
      {
        href: "/blog",
        title: "Блог",
        desc: "ИИ-поиск, AEO и стратегия видимости",
        icon: "book",
      },
      {
        href: "/resursy/rukovodstvo-geo",
        title: "Руководство AEO/GEO",
        desc: "Полный гайд по оптимизации под ответы ИИ",
        icon: "guide",
      },
      {
        href: "/resursy/pomoshch",
        title: "Центр помощи",
        desc: "Документация, туториалы и поддержка",
        icon: "help",
      },
    ],
  },
  {
    label: "Разрабатывать",
    items: [
      {
        href: "/resursy/api",
        title: "Документация API",
        desc: "Стройте продукты поверх INSONT",
        icon: "code",
      },
    ],
  },
  {
    label: "Доказывать",
    items: [
      {
        href: "/keysy",
        title: "Кейсы",
        desc: "СМ-Клиника, МойСклад, Фабрика Окон и другие",
        icon: "trophy",
      },
    ],
  },
  {
    label: "Партнёрам",
    items: [
      {
        href: "/resursy/partnerskaya",
        title: "Партнёрская программа",
        desc: "20% с оплаты приведённого клиента 12 месяцев",
        icon: "coin",
      },
    ],
  },
  {
    label: "Бесплатные инструменты",
    items: [
      {
        href: "/instrumenty/ochelovechivatel",
        title: "Очеловечиватель текста",
        desc: "41 ИИ-паттерн: оценка, автоочистка",
        icon: "spark",
      },
      {
        href: "/instrumenty/proverka-teksta-na-ii",
        title: "Проверка текста на ИИ",
        desc: "Где в тексте машинные обороты",
        icon: "scan",
      },
      {
        href: "/instrumenty/proverka-indeksacii",
        title: "Проверка индексации",
        desc: "Открыта ли страница роботам",
        icon: "eye",
      },
      {
        href: "/instrumenty/audit-stranitsy",
        title: "Аудит страницы",
        desc: "19 проверок и список правок",
        icon: "diagnose",
      },
      {
        href: "/instrumenty/proverka-robots-txt",
        title: "Проверка robots.txt",
        desc: "Что файл разрешает роботам",
        icon: "doc",
      },
      {
        href: "/instrumenty/kanibalizatsiya",
        title: "Проверка каннибализации",
        desc: "Страницы, претендующие на один запрос",
        icon: "search",
      },
      {
        href: "/instrumenty/llms-txt",
        title: "Генератор llms.txt",
        desc: "Карта сайта для языковых моделей",
        icon: "file",
      },
      {
        href: "/instrumenty",
        title: "Все бесплатные инструменты",
        desc: "Редиректы, IndexNow, обход роботов и остальные",
        icon: "wrench",
      },
    ],
  },
  {
    label: "Подключать",
    items: [
      {
        href: "/resursy/integratsii",
        title: "Интеграции",
        desc: "Системы управления сайтом, хостинг, аналитика и агенты",
        icon: "plug",
      },
    ],
  },
];

export const FEATURED = {
  platform: {
    badge: "НОВОЕ",
    title: "Представляем Хаб проектов в INSONT для мультибрендовых команд",
    desc: "Единый вид всех проектов мониторинга брендов в пространстве. ИИ-видимость, доля цитирования и тренды — в одном месте.",
    href: "/platforma/monitoring-vidimosti",
    image: "hub",
  },
  resources: {
    badge: "НОВОЕ ИССЛЕДОВАНИЕ",
    title: "Что растит видимость в нейросетях в России — и что нет",
    desc: "1 240 коммерческих сайтов РФ. Цитаты домена важнее тональности. В Яндексе рядом едет витрина.",
    href: "/blog/issledovanie-ii-vidimosti-rf",
    image: "study",
  },
};

export type PageSeo = {
  path: string;
  title: string;
  description: string;
  h1: string;
  eyebrow?: string;
};

export const PAGE_SEO: PageSeo[] = [
  {
    path: "/",
    title: "INSONT | Продвижение сайта в Яндексе и Google",
    description:
      "Продвигаем сайты в Яндексе, Google и других поисковиках. Семантика Wordstat, витрина, Вебмастер и Search Console. Плюс видимость в GigaChat.",
    h1: "Продвигаем сайт в Яндексе, Google и других поисковиках",
  },
  {
    path: "/tseny",
    title: "Тарифы INSONT | Старт, Базовый, Рост — цены в рублях",
    description:
      "Три подписки INSONT: месяц или год со скидкой 10%. Старт 4 490 ₽, Базовый 10 790 ₽, Рост 22 490 ₽ /мес при годе.",
    h1: "Тарифы и цены",
    eyebrow: "Тарифы",
  },
];
