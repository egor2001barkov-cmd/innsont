export type Post = {
  slug: string;
  title: string;
  /** SERP title without « | INSONT». Keep ≤ 50 chars. */
  metaTitle?: string;
  description: string;
  date: string;
  /** дата последней содержательной правки: уходит в dateModified разметки */
  updated?: string;
  author: string;
  tag: string;
  read: string;
  excerpt: string;
  /** Уникальная обложка (SVG в /public/blog). */
  cover?: string;
  /** Markdown: заголовки ##, таблицы, списки, абзацы. */
  body: string;
};

import { post as beloeSeo } from "./posts/beloe-seo-chto-eto";
import { post as filtrYandeksa } from "./posts/kak-ponyat-chto-filtr-yandeksa";
import { post as kommercheskieFaktory } from "./posts/kommercheskie-faktory-chek-list";
import { post as geoProtivSeo } from "./posts/geo-protiv-seo-chto-meniaetsia-v-2026";
import { post as iiKrawleram } from "./posts/kak-otkryt-sayt-ii-krawleram";
import { post as aeoBankov } from "./posts/aeo-dlia-bankov-i-fintech";
import { post as roiIiVidimosti } from "./posts/kak-izmerit-roi-ii-vidimosti";
import { post as llmsTxt } from "./posts/llms-txt-zachem-i-kak";
import { post as skolkoStoit } from "./posts/skolko-stoit-seo-v-2026";
import { post as wordstatInstr } from "./posts/wordstat-instrukciya-s-chastotoy";
import { post as tehaudit } from "./posts/tehnicheskiy-audit-saita-samostoyatelno";
import { post as skorost } from "./posts/skorost-saita-ttfb-lcp-cls";
import { post as mobilnaya } from "./posts/mobilnaya-versiya-mobile-first";
import { post as mikrorazmetka } from "./posts/mikrorazmetka-schema-org-2026";
import { post as kanibalizaciya } from "./posts/kanibalizaciya-klyuchevyh-zaprosov";
import { post as vebmaster } from "./posts/yandex-vebmaster-instrumenty";
import { post as searchConsole } from "./posts/search-console-dlya-russkogo-saita";
import { post as geozaprosy } from "./posts/geozaprosy-i-regionalnoe-prodvizhenie";
import { post as posadochnaya } from "./posts/posadochnaya-stranica-anatomiya";
import { post as iiKontent } from "./posts/ii-kontent-i-pravila-poiska";
import { post as seoEcom } from "./posts/seo-internet-magazina-2026";
import { post as brendovyeIks } from "./posts/brendovye-zaprosy-i-iks";
import { post as vyborPodryadchika } from "./posts/kak-vybrat-seo-podryadchika";
import { post as proverkaIndeksacii } from "./posts/kak-proverit-zakryat-li-sayt-ot-indeksacii";
import { post as robotsPrimery } from "./posts/robots-txt-dlya-yandex-i-google-primery";
import { post as dobavitVebmaster } from "./posts/kak-dobavit-sayt-v-vebmaster-poshagovo";
import { post as cleanParam } from "./posts/clean-param-chto-eto-i-kak-napisat";
import { post as uvelichitIndeksaciyu } from "./posts/kak-proverit-i-uvelichit-indeksaciyu-sayta";
import { post as titleDesc } from "./posts/title-i-description-normy-dliny-primery";
import { post as wordstatIstoriya } from "./posts/wordstat-istoriya-zaprosov-sezonost";
import { post as gigachatOtvety } from "./posts/kak-popast-v-otvety-gigachat";
import { post as aeoMagazin } from "./posts/aeo-dlya-internet-magazina";
import { post as perplexityOverviews } from "./posts/perplexity-i-ai-overviews-kak-citiruyut-sayty";
import { post as konkurentyVotvetah } from "./posts/modeli-upominayut-konkurentov-chto-delat";
import { post as topvisorMegaindex } from "./posts/topvisor-ili-megaindex";
import { post as keysSoVebmaster } from "./posts/keys-so-ili-vebmaster";
import { post as insontAgentstvo } from "./posts/insont-ili-agentstvo";
import { post as neyroOtvety } from "./posts/yandeks-neyro-kak-popast-v-otvety";
import { post as chatgptSearch } from "./posts/kak-popast-v-chatgpt-search";
import { post as geoUsugiB2b } from "./posts/geo-dlya-uslug-b2b";
import { post as indexnowPost } from "./posts/indexnow-kak-podklyuchit";
import { post as metrikaSeo } from "./posts/metrika-dlya-seo-celeji-povedenie";
import { post as semadro } from "./posts/semanticheskoe-yadro-sbor-shagami";
import { post as ssylkiNovyy } from "./posts/ssylki-dlya-novogo-sayta";
import { post as seoKlinika } from "./posts/seo-dlya-kliniki-mediciny";
import { post as ctrSnipet } from "./posts/ctr-snipeta-uvelichit-kliki";
import { post as analizKonkurentov } from "./posts/analiz-konkurentov-v-poiske";
import { post as redirGid } from "./posts/redirekty-301-302-308-rukovodstvo";
import { post as canonicalGid } from "./posts/canonical-teg-pravilno";
import { post as paginaciya } from "./posts/paginaciya-seo-pravila";
import { post as fasety } from "./posts/filtry-i-fasety-kataloga-seo";
import { post as dubli } from "./posts/duplikaty-kontenta-diagnostika";
import { post as oshibki404 } from "./posts/oshibki-404-410-kak-pravilno";
import { post as altTegi } from "./posts/alt-tegi-kartinok-pravila";
import { post as kroski } from "./posts/hlebnye-kroski-schema";
import { post as perelinkovka } from "./posts/vnutrennyaya-perelinkovka-metodika";
import { post as eeat } from "./posts/eeat-signaly-doveriya-yandeksa";
import { post as povedenie } from "./posts/povedencheskie-faktory-yandeksa";
import { post as lokalnoe } from "./posts/lokalnoe-seo-karty";
import { post as saas } from "./posts/seo-dlya-saas-platformy";
import { post as proizvodstvo } from "./posts/seo-dlya-proizvodstva-zavoda";
import { post as yuruslugi } from "./posts/seo-dlya-yuridicheskih-uslug";
import { post as nedvizhimost } from "./posts/seo-dlya-nedvizhimosti-zastroyshchika";
import { post as obrazovanie } from "./posts/seo-dlya-obrazovaniya-kursov";
import { post as restorany } from "./posts/seo-dlya-restoranov-dostavki";
import { post as ogImage } from "./posts/og-image-prevyu-ssylok";
import { post as kontentPlan } from "./posts/kontent-plan-na-kvartal";
// партия статей под страницы инструментов и объясняющие запросы (аудит 26.11.2026, М6)
import { post as ochelovechivanie } from "./posts/ochelovechivanie-teksta-ii";
import { post as priznakiTeksta } from "./posts/priznaki-sgenerirovannogo-teksta";
import { post as vypalaIzPoiska } from "./posts/stranica-vypala-iz-poiska";
import { post as geoChtoEto } from "./posts/geo-prodvizhenie-chto-eto";
import { post as aeoChtoEto } from "./posts/aeo-optimizaciya-chto-eto";
import { post as geoSkolkoStoit } from "./posts/skolko-stoit-geo-prodvizhenie";
import { post as seoPlatformy } from "./posts/seo-platformy-rossii-sravnenie";

export const POSTS: Post[] = [
  // Свежие материалы вперёд
  geoChtoEto,
  aeoChtoEto,
  geoSkolkoStoit,
  seoPlatformy,
  ochelovechivanie,
  priznakiTeksta,
  vypalaIzPoiska,
  redirGid,
  canonicalGid,
  paginaciya,
  fasety,
  dubli,
  oshibki404,
  altTegi,
  kroski,
  perelinkovka,
  eeat,
  povedenie,
  lokalnoe,
  saas,
  proizvodstvo,
  yuruslugi,
  nedvizhimost,
  obrazovanie,
  restorany,
  ogImage,
  kontentPlan,
  neyroOtvety,
  chatgptSearch,
  geoUsugiB2b,
  indexnowPost,
  metrikaSeo,
  semadro,
  ssylkiNovyy,
  seoKlinika,
  ctrSnipet,
  analizKonkurentov,
  insontAgentstvo,
  keysSoVebmaster,
  topvisorMegaindex,
  konkurentyVotvetah,
  perplexityOverviews,
  aeoMagazin,
  gigachatOtvety,
  wordstatIstoriya,
  titleDesc,
  cleanParam,
  uvelichitIndeksaciyu,
  dobavitVebmaster,
  robotsPrimery,
  proverkaIndeksacii,
  vyborPodryadchika,
  brendovyeIks,
  seoEcom,
  iiKontent,
  posadochnaya,
  geozaprosy,
  searchConsole,
  vebmaster,
  kanibalizaciya,
  mikrorazmetka,
  mobilnaya,
  skorost,
  tehaudit,
  wordstatInstr,
  skolkoStoit,
  llmsTxt,
  roiIiVidimosti,
  aeoBankov,
  iiKrawleram,
  geoProtivSeo,
  kommercheskieFaktory,
  filtrYandeksa,
  beloeSeo,
  {
    // Исследование живёт на собственной странице /blog/issledovanie-ii-vidimosti-rf
    slug: "issledovanie-ii-vidimosti-rf",
    title: "Что растит видимость в нейросетях в России — и что нет",
    metaTitle: "Что растит ИИ-видимость в России",
    description:
      "1 240 коммерческих сайтов РФ, март–июнь 2026. Доля цитирования коррелирует с ростом в GigaChat и ChatGPT на 0,38. Тональность почти не связана.",
    date: "2026-08-13",
    author: "Мария Левина",
    tag: "Исследование",
    read: "14 мин",
    excerpt:
      "Растут не те, о ком модель говорит теплее. Растут те, чей домен чаще стоит в источниках. В Яндексе рядом едет витрина: цены, регион, дата.",
    cover: undefined,
    body: "",
  },
];

/** Соседи по кластеру для блока «Читайте дальше»: 3 связанные статьи на каждую. */
const RELATED: Record<string, string[]> = {
  "beloe-seo-chto-eto": ["kommercheskie-faktory-chek-list", "kak-ponyat-chto-filtr-yandeksa", "skolko-stoit-seo-v-2026"],
  "kommercheskie-faktory-chek-list": ["beloe-seo-chto-eto", "geozaprosy-i-regionalnoe-prodvizhenie", "mikrorazmetka-schema-org-2026"],
  "geo-protiv-seo-chto-meniaetsia-v-2026": ["kak-popast-v-otvety-gigachat", "llms-txt-zachem-i-kak", "kak-izmerit-roi-ii-vidimosti"],
  "kak-popast-v-otvety-gigachat": ["geo-protiv-seo-chto-meniaetsia-v-2026", "perplexity-i-ai-overviews-kak-citiruyut-sayty", "yandeks-neyro-kak-popast-v-otvety"],
  "perplexity-i-ai-overviews-kak-citiruyut-sayty": ["geo-protiv-seo-chto-meniaetsia-v-2026", "modeli-upominayut-konkurentov-chto-delat", "kak-popast-v-chatgpt-search"],
  "modeli-upominayut-konkurentov-chto-delat": ["perplexity-i-ai-overviews-kak-citiruyut-sayty", "kak-izmerit-roi-ii-vidimosti", "kak-popast-v-otvety-gigachat"],
  "kak-izmerit-roi-ii-vidimosti": ["geo-protiv-seo-chto-meniaetsia-v-2026", "issledovanie-ii-vidimosti-rf", "modeli-upominayut-konkurentov-chto-delat"],
  "kak-otkryt-sayt-ii-krawleram": ["llms-txt-zachem-i-kak", "geo-protiv-seo-chto-meniaetsia-v-2026", "perplexity-i-ai-overviews-kak-citiruyut-sayty"],
  "llms-txt-zachem-i-kak": ["kak-otkryt-sayt-ii-krawleram", "geo-protiv-seo-chto-meniaetsia-v-2026", "kak-popast-v-otvety-gigachat"],
  "aeo-dlya-internet-magazina": ["geo-protiv-seo-chto-meniaetsia-v-2026", "seo-internet-magazina-2026", "kak-popast-v-otvety-gigachat"],
  "aeo-dlia-bankov-i-fintech": ["kak-popast-v-otvety-gigachat", "aeo-dlya-internet-magazina", "geo-protiv-seo-chto-meniaetsia-v-2026"],
  "ii-kontent-i-pravila-poiska": ["title-i-description-normy-dliny-primery", "beloe-seo-chto-eto", "kanibalizaciya-klyuchevyh-zaprosov"],
  "title-i-description-normy-dliny-primery": ["ii-kontent-i-pravila-poiska", "posadochnaya-stranica-anatomiya", "wordstat-instrukciya-s-chastotoy"],
  "posadochnaya-stranica-anatomiya": ["title-i-description-normy-dliny-primery", "wordstat-instrukciya-s-chastotoy", "kanibalizaciya-klyuchevyh-zaprosov"],
  "kanibalizaciya-klyuchevyh-zaprosov": ["posadochnaya-stranica-anatomiya", "wordstat-instrukciya-s-chastotoy", "seo-internet-magazina-2026"],
  "wordstat-instrukciya-s-chastotoy": ["wordstat-istoriya-zaprosov-sezonost", "posadochnaya-stranica-anatomiya", "geozaprosy-i-regionalnoe-prodvizhenie"],
  "wordstat-istoriya-zaprosov-sezonost": ["wordstat-instrukciya-s-chastotoy", "geozaprosy-i-regionalnoe-prodvizhenie", "kommercheskie-faktory-chek-list"],
  "tehnicheskiy-audit-saita-samostoyatelno": ["skorost-saita-ttfb-lcp-cls", "mikrorazmetka-schema-org-2026", "robots-txt-dlya-yandex-i-google-primery"],
  "skorost-saita-ttfb-lcp-cls": ["tehnicheskiy-audit-saita-samostoyatelno", "mobilnaya-versiya-mobile-first", "mikrorazmetka-schema-org-2026"],
  "mobilnaya-versiya-mobile-first": ["skorost-saita-ttfb-lcp-cls", "tehnicheskiy-audit-saita-samostoyatelno", "kak-proverit-i-uvelichit-indeksaciyu-sayta"],
  "mikrorazmetka-schema-org-2026": ["tehnicheskiy-audit-saita-samostoyatelno", "kommercheskie-faktory-chek-list", "robots-txt-dlya-yandex-i-google-primery"],
  "kak-dobavit-sayt-v-vebmaster-poshagovo": ["yandex-vebmaster-instrumenty", "search-console-dlya-russkogo-saita", "robots-txt-dlya-yandex-i-google-primery"],
  "yandex-vebmaster-instrumenty": ["kak-dobavit-sayt-v-vebmaster-poshagovo", "search-console-dlya-russkogo-saita", "kak-proverit-i-uvelichit-indeksaciyu-sayta"],
  "search-console-dlya-russkogo-saita": ["kak-dobavit-sayt-v-vebmaster-poshagovo", "yandex-vebmaster-instrumenty", "kak-proverit-i-uvelichit-indeksaciyu-sayta"],
  "kak-proverit-zakryat-li-sayt-ot-indeksacii": ["robots-txt-dlya-yandex-i-google-primery", "kak-proverit-i-uvelichit-indeksaciyu-sayta", "kak-otkryt-sayt-ii-krawleram"],
  "robots-txt-dlya-yandex-i-google-primery": ["clean-param-chto-eto-i-kak-napisat", "kak-proverit-zakryat-li-sayt-ot-indeksacii", "kak-dobavit-sayt-v-vebmaster-poshagovo"],
  "clean-param-chto-eto-i-kak-napisat": ["robots-txt-dlya-yandex-i-google-primery", "kak-proverit-i-uvelichit-indeksaciyu-sayta", "kak-proverit-zakryat-li-sayt-ot-indeksacii"],
  "kak-proverit-i-uvelichit-indeksaciyu-sayta": ["kak-proverit-zakryat-li-sayt-ot-indeksacii", "yandex-vebmaster-instrumenty", "indexnow-kak-podklyuchit"],
  "skolko-stoit-seo-v-2026": ["skolko-stoit-geo-prodvizhenie", "insont-ili-agentstvo", "kak-vybrat-seo-podryadchika"],
  "insont-ili-agentstvo": ["skolko-stoit-seo-v-2026", "kak-vybrat-seo-podryadchika", "keys-so-ili-vebmaster"],
  "kak-vybrat-seo-podryadchika": ["insont-ili-agentstvo", "skolko-stoit-seo-v-2026", "brendovye-zaprosy-i-iks"],
  "topvisor-ili-megaindex": ["seo-platformy-rossii-sravnenie", "keys-so-ili-vebmaster", "skolko-stoit-seo-v-2026"],
  "keys-so-ili-vebmaster": ["seo-platformy-rossii-sravnenie", "topvisor-ili-megaindex", "analiz-konkurentov-v-poiske"],
  "seo-platformy-rossii-sravnenie": ["keys-so-ili-vebmaster", "topvisor-ili-megaindex", "skolko-stoit-seo-v-2026"],
  "skolko-stoit-geo-prodvizhenie": ["geo-prodvizhenie-chto-eto", "kak-izmerit-roi-ii-vidimosti", "skolko-stoit-seo-v-2026"],
  "kak-ponyat-chto-filtr-yandeksa": ["beloe-seo-chto-eto", "kommercheskie-faktory-chek-list", "brendovye-zaprosy-i-iks"],
  "brendovye-zaprosy-i-iks": ["kak-ponyat-chto-filtr-yandeksa", "kommercheskie-faktory-chek-list", "geozaprosy-i-regionalnoe-prodvizhenie"],
  "geozaprosy-i-regionalnoe-prodvizhenie": ["wordstat-instrukciya-s-chastotoy", "kommercheskie-faktory-chek-list", "wordstat-istoriya-zaprosov-sezonost"],
  "seo-internet-magazina-2026": ["kanibalizaciya-klyuchevyh-zaprosov", "aeo-dlya-internet-magazina", "kommercheskie-faktory-chek-list"],
  "issledovanie-ii-vidimosti-rf": ["kak-izmerit-roi-ii-vidimosti", "geo-protiv-seo-chto-meniaetsia-v-2026", "modeli-upominayut-konkurentov-chto-delat"],
  "yandeks-neyro-kak-popast-v-otvety": ["kak-popast-v-otvety-gigachat", "geo-protiv-seo-chto-meniaetsia-v-2026", "kak-otkryt-sayt-ii-krawleram"],
  "kak-popast-v-chatgpt-search": ["perplexity-i-ai-overviews-kak-citiruyut-sayty", "llms-txt-zachem-i-kak", "geo-dlya-uslug-b2b"],
  "geo-dlya-uslug-b2b": ["kak-izmerit-roi-ii-vidimosti", "modeli-upominayut-konkurentov-chto-delat", "skolko-stoit-seo-v-2026"],
  "indexnow-kak-podklyuchit": ["kak-proverit-i-uvelichit-indeksaciyu-sayta", "kak-dobavit-sayt-v-vebmaster-poshagovo", "robots-txt-dlya-yandex-i-google-primery"],
  "metrika-dlya-seo-celeji-povedenie": ["yandex-vebmaster-instrumenty", "kommercheskie-faktory-chek-list", "search-console-dlya-russkogo-saita"],
  "semanticheskoe-yadro-sbor-shagami": ["wordstat-instrukciya-s-chastotoy", "wordstat-istoriya-zaprosov-sezonost", "posadochnaya-stranica-anatomiya"],
  "ssylki-dlya-novogo-sayta": ["beloe-seo-chto-eto", "skolko-stoit-seo-v-2026", "brendovye-zaprosy-i-iks"],
  "seo-dlya-kliniki-mediciny": ["kommercheskie-faktory-chek-list", "mikrorazmetka-schema-org-2026", "beloe-seo-chto-eto"],
  "ctr-snipeta-uvelichit-kliki": ["title-i-description-normy-dliny-primery", "search-console-dlya-russkogo-saita", "metrika-dlya-seo-celeji-povedenie"],
  "analiz-konkurentov-v-poiske": ["topvisor-ili-megaindex", "keys-so-ili-vebmaster", "seo-platformy-rossii-sravnenie"],
  "redirekty-301-302-308-rukovodstvo": ["canonical-teg-pravilno", "kak-proverit-i-uvelichit-indeksaciyu-sayta", "tehnicheskiy-audit-saita-samostoyatelno"],
  "canonical-teg-pravilno": ["filtry-i-fasety-kataloga-seo", "paginaciya-seo-pravila", "duplikaty-kontenta-diagnostika"],
  "paginaciya-seo-pravila": ["filtry-i-fasety-kataloga-seo", "seo-internet-magazina-2026", "skorost-saita-ttfb-lcp-cls"],
  "filtry-i-fasety-kataloga-seo": ["seo-internet-magazina-2026", "canonical-teg-pravilno", "wordstat-instrukciya-s-chastotoy"],
  "duplikaty-kontenta-diagnostika": ["canonical-teg-pravilno", "kanibalizaciya-klyuchevyh-zaprosov", "redirekty-301-302-308-rukovodstvo"],
  "oshibki-404-410-kak-pravilno": ["redirekty-301-302-308-rukovodstvo", "kak-proverit-i-uvelichit-indeksaciyu-sayta", "tehnicheskiy-audit-saita-samostoyatelno"],
  "alt-tegi-kartinok-pravila": ["seo-internet-magazina-2026", "mikrorazmetka-schema-org-2026", "og-image-prevyu-ssylok"],
  "hlebnye-kroski-schema": ["mikrorazmetka-schema-org-2026", "vnutrennyaya-perelinkovka-metodika", "tehnicheskiy-audit-saita-samostoyatelno"],
  "vnutrennyaya-perelinkovka-metodika": ["kontent-plan-na-kvartal", "kak-izmerit-roi-ii-vidimosti", "hlebnye-kroski-schema"],
  "eeat-signaly-doveriya-yandeksa": ["kommercheskie-faktory-chek-list", "povedencheskie-faktory-yandeksa", "seo-dlya-kliniki-mediciny"],
  "povedencheskie-faktory-yandeksa": ["ctr-snipeta-uvelichit-kliki", "metrika-dlya-seo-celeji-povedenie", "eeat-signaly-doveriya-yandeksa"],
  "lokalnoe-seo-karty": ["geozaprosy-i-regionalnoe-prodvizhenie", "kommercheskie-faktory-chek-list", "yandex-vebmaster-instrumenty"],
  "seo-dlya-saas-platformy": ["kontent-plan-na-kvartal", "geo-dlya-uslug-b2b", "seo-dlya-proizvodstva-zavoda"],
  "seo-dlya-proizvodstva-zavoda": ["seo-dlya-saas-platformy", "seo-dlya-yuridicheskih-uslug", "wordstat-instrukciya-s-chastotoy"],
  "seo-dlya-yuridicheskih-uslug": ["seo-dlya-kliniki-mediciny", "eeat-signaly-doveriya-yandeksa", "lokalnoe-seo-karty"],
  "seo-dlya-nedvizhimosti-zastroyshchika": ["lokalnoe-seo-karty", "kontent-plan-na-kvartal", "wordstat-istoriya-zaprosov-sezonost"],
  "seo-dlya-obrazovaniya-kursov": ["seo-dlya-saas-platformy", "kontent-plan-na-kvartal", "wordstat-istoriya-zaprosov-sezonost"],
  "seo-dlya-restoranov-dostavki": ["lokalnoe-seo-karty", "alt-tegi-kartinok-pravila", "povedencheskie-faktory-yandeksa"],
  "og-image-prevyu-ssylok": ["ctr-snipeta-uvelichit-kliki", "alt-tegi-kartinok-pravila", "title-i-description-normy-dliny-primery"],
  "kontent-plan-na-kvartal": ["semanticheskoe-yadro-sbor-shagami", "wordstat-instrukciya-s-chastotoy", "vnutrennyaya-perelinkovka-metodika"],
  "ochelovechivanie-teksta-ii": ["priznaki-sgenerirovannogo-teksta", "ii-kontent-i-pravila-poiska", "title-i-description-normy-dliny-primery"],
  "priznaki-sgenerirovannogo-teksta": ["ochelovechivanie-teksta-ii", "ii-kontent-i-pravila-poiska", "kontent-plan-na-kvartal"],
  "stranica-vypala-iz-poiska": ["kak-proverit-zakryat-li-sayt-ot-indeksacii", "kak-proverit-i-uvelichit-indeksaciyu-sayta", "indexnow-kak-podklyuchit"],
  "geo-prodvizhenie-chto-eto": ["skolko-stoit-geo-prodvizhenie", "aeo-optimizaciya-chto-eto", "geo-protiv-seo-chto-meniaetsia-v-2026"],
  "aeo-optimizaciya-chto-eto": ["geo-prodvizhenie-chto-eto", "geo-protiv-seo-chto-meniaetsia-v-2026", "kak-popast-v-otvety-gigachat"],
};

/** До трёх связанных постов для блока «Читайте дальше». */
export function relatedPosts(slug: string): Post[] {
  return (RELATED[slug] ?? [])
    .map((s) => POSTS.find((p) => p.slug === s))
    .filter((p): p is Post => Boolean(p) && p!.slug !== slug)
    .slice(0, 3);
}

export function getPost(slug: string) {
  return POSTS.find((p) => p.slug === slug);
}
