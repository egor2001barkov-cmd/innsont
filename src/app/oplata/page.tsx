import type { Metadata } from "next";
import { Suspense } from "react";
import { cardPaymentsEnabled, paymentWaysLabel } from "@/lib/payments/tochka";
import { Checkout } from "./checkout";

export const metadata: Metadata = {
  title: "Оплата тарифа INSONT",
  description: "Страница оплаты тарифа INSONT: способы оплаты и состояние платежа.",
  robots: { index: false, follow: true },
};

// Оплата картой включается ключами банка на сервере: рендерим на запрос,
// чтобы после подключения ключей страница изменилась без пересборки
export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <Suspense>
      <Checkout card={cardPaymentsEnabled()} ways={paymentWaysLabel()} />
    </Suspense>
  );
}
