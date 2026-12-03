import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Регистрация — 3 статьи и 10 аудитов бесплатно",
  description:
    "Кабинет INSONT без карты: 3 статьи, 10 аудитов сайта и 20 генераций текста в месяц. Аудит страницы, статья по ключу, ключи и замер бренда в нейросетях.",
  alternates: { canonical: "/registratsiya" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
