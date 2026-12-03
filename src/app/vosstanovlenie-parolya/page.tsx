import type { Metadata } from "next";
import { ResetScreen } from "./reset-screen";

export const metadata: Metadata = {
  title: "Восстановление пароля | INSONT",
  description: "Сброс пароля от кабинета INSONT по ссылке в письме.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/vosstanovlenie-parolya" },
};

export default function ResetPasswordPage() {
  return <ResetScreen />;
}
