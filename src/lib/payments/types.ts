import type { PlanId } from "@/lib/session";

/** Периоды и статусы онлайн-оплаты тарифа. Общие для сервера и кабинета, без хранилища. */
export type PaymentPeriod = "month" | "year";
export type PaymentStatus = "pending" | "succeeded" | "canceled" | "failed";
export type PaymentProvider = "tochka" | "mock";

/** Публичный вид платежа для кабинета: без внутренних идентификаторов аккаунта и банка. */
export type PublicPayment = {
  id: string;
  plan: PlanId;
  period: PaymentPeriod;
  amount: number;
  provider: PaymentProvider;
  status: PaymentStatus;
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
  /** Дата, до которой тариф действует после оплаты. */
  paidUntil?: string;
  /** Почему платёж не прошёл — своими словами, для покупателя. */
  note?: string;
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: "ожидает оплаты",
  succeeded: "оплачен",
  canceled: "не прошёл",
  failed: "не создан",
};

export const PAYMENT_NEXT_STEP: Record<PaymentStatus, string> = {
  pending: "ссылка на оплату действует 7 дней с момента создания",
  succeeded: "тариф активирован, автопродления нет",
  canceled: "создайте новый платёж — прежняя ссылка больше не примет оплату",
  failed: "платёжный сервис не принял платёж — напишите на support@insont.ru",
};
