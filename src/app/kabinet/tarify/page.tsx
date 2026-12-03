"use client";

import { PricingCards } from "@/components/kabinet/PricingCards";
import { useWorkspace } from "@/components/kabinet/useWorkspace";
import { isDevAccount } from "@/lib/session";

export default function PlanPage() {
  const { session, ready } = useWorkspace();
  if (!ready || !session) return null;
  const dev = isDevAccount(session.email);

  return (
    <div className="mx-auto max-w-6xl">
      {dev ? (
        <p className="mb-6 rounded-lg bg-[#111827] px-4 py-3 text-sm text-white">
          Вход как разработчик: лимиты не действуют. Заявки на счёт создавать нельзя.
        </p>
      ) : session.paid ? (
        <p className="mb-6 text-sm text-[#6b7280]">
          Тариф «{session.plan === "starter" ? "Старт" : session.plan === "basic" ? "Базовый" : "Рост"}» оплачен
          {session.paidUntil ? ` до ${session.paidUntil.slice(0, 10)}` : ""}. Автопродления нет: когда период
          закончится, кабинет вернётся на бесплатный доступ, а данные останутся.
        </p>
      ) : (
        <p className="mb-6 text-sm text-[#6b7280]">
          Сейчас действует бесплатный доступ: 3 статьи, 10 аудитов и 20 генераций текста в месяц. Лимит обновляется в
          начале каждого месяца. Тариф нужен, когда этого объёма не хватает.
        </p>
      )}
      <PricingCards session={session} />
    </div>
  );
}
