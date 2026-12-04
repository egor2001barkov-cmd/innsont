import { AgencyPlans, CompareTable, PricingCards } from "@/components/Pricing";
import { Breadcrumbs, CtaBand, JsonLd } from "@/components/SiteChrome";
import { PageAdvantages } from "@/components/Advantages";
import { PLANS, SITE, OG_IMAGE } from "@/lib/site";
import { cardPaymentsEnabled, paymentWaysLabel } from "@/lib/payments/tochka";
import { payAnswer, payOptions } from "@/lib/payments/texts";
import type { Metadata } from "next";
import { FaqList } from "@/components/FaqList";

// Оплата картой включается ключами банка на сервере без пересборки, поэтому страница
// рендерится на запрос: тексты не обещают того, чего на этом сервере нет
export const dynamic = "force-dynamic";

const card = cardPaymentsEnabled();
const ways = paymentWaysLabel();

export const metadata: Metadata = {
  title: "Тарифы INSONT — Старт, Базовый, Рост и условия для агентств",
  description: `Старт от 4 490 ₽ при годе, Базовый 10 790 ₽, Рост 22 490 ₽ с API. Без карты: 3 статьи, 10 аудитов и 20 генераций в месяц. ${payOptions(card, ways)}.`,
  alternates: { canonical: "/tseny" },
  openGraph: {
    images: OG_IMAGE,
    title: "Тарифы INSONT | Старт, Базовый, Рост",
    description:
      "Месяц или год (−10%): Старт 4 490 ₽, Базовый 10 790 ₽, Рост 22 490 ₽ /мес при оплате года.",
    url: "/tseny",
    locale: "ru_RU",
  },
};

const faqs = [
  {
    q: "Какой тариф выбрать?",
    a: "Старт — если вы один и хотите проверить, называют ли вас нейросети, и написать первые статьи. Базовый — если пишете постоянно. Рост — если ведёте два проекта или нужен API.",
  },
  {
    q: "Нужна ли карта, чтобы начать?",
    a: "Нет. Регистрация даёт 3 статьи, 10 аудитов сайта и 20 генераций текста в месяц, без карты. Тариф нужен, когда этого объёма не хватает.",
  },
  {
    q: "Чем год отличается от месяца?",
    a: "Годовая оплата даёт скидку 10%: например, Старт стоит 4 490 ₽ в месяц вместо 4 990 ₽. Платите 12 месяцев сразу, тариф действует год.",
  },
  {
    q: "Какие модели замеряют бренд?",
    a: "Автоматически — DeepSeek и YandexGPT, одинаково на всех тарифах. Ответы GigaChat, ChatGPT и Алисы вставляются вручную. Разница между тарифами — в объёме генераций, статей и аудитов.",
  },
  {
    q: "Чего в тарифах пока нет?",
    a: "Тональности упоминаний, Центра действий и общих команд. Эти модули готовятся и в тарифы не входят: на странице перечислено только то, что работает в кабинете.",
  },
  {
    q: "Можно добавить пользователей?",
    a: "Пока нет: кабинет рассчитан на один аккаунт. Общий доступ для команды готовится.",
  },
  {
    q: "Если не хватает статей?",
    a: "Оплатите тариф выше: на странице оплаты выбирается тариф и период. Докупать статьи по отдельности пока нельзя.",
  },
  {
    q: "Есть ли условия для холдинга и агентства?",
    a: "Для агентств есть питч-тариф 8 910 ₽/мес при оплате года: замеры по брендам потенциальных клиентов. Для холдинга условия собираются под задачу после демо, от 59 900 ₽ в месяц по счёту.",
  },
  {
    q: "Можно сменить тариф или отказаться?",
    a: "Да. Новый период оплачивается в кабинете и начнётся после окончания текущего. Автопродления нет: без оплаты кабинет вернётся на бесплатный доступ, данные сохранятся. Возврат в течение 7 дней после оплаты — по письму на sales@insont.ru.",
  },
  {
    q: "Как платить из России?",
    a: payAnswer(card, ways),
  },
];

export default function PricingPage() {
  return (
    <div className="rays">
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqs.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          },
          {
            "@context": "https://schema.org",
            "@type": "Product",
            name: "INSONT",
            brand: SITE.name,
            description: "Кабинет для статей, аудита сайта и замеров брендов в нейросетях. Три тарифа: Старт, Базовый, Рост.",
            offers: PLANS.map((p) => ({
              "@type": "Offer",
              name: p.name,
              price: String(p.priceAnnual),
              priceCurrency: "RUB",
              url: `${SITE.url}/tseny`,
            })),
          },
        ]}
      />
      <section className="mx-auto max-w-[1200px] px-5 pt-10">
        <Breadcrumbs path="/tseny" />
      </section>
      <section className="mx-auto max-w-[1100px] px-5 py-10 text-center">
        <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Тарифы INSONT</h1>
        <p className="mx-auto mt-3 max-w-xl text-[16px] text-muted">
          Выберите план, чтобы работать в кабинете. Без карты — 3 статьи, 10 аудитов и 20 генераций в месяц.{" "}
          {payOptions(card, ways)}.
        </p>
      </section>

      <section className="mx-auto max-w-[1100px] px-5 pb-10">
        <PricingCards card={card} ways={ways} />
        <CompareTable card={card} />
      </section>

      <section className="mx-auto max-w-[1100px] px-5 pb-8">
        <AgencyPlans />
      </section>

      <section className="mx-auto max-w-[1100px] px-5">
        <PageAdvantages path="/tseny" />
        <FaqList items={faqs} />
      </section>
      <CtaBand
        title="Начните с бесплатных лимитов"
        text="Регистрация за минуту даёт 3 статьи, 10 аудитов сайта и 20 генераций текста в месяц. Тариф нужен, когда этого объёма станет мало."
      />
    </div>
  );
}
