import type { Metadata } from "next";
import { AppShell } from "@/components/kabinet/AppShell";
import { RouteProgress } from "@/components/kabinet/RouteProgress";
import "./kabinet.css";

export const metadata: Metadata = {
  title: "Личный кабинет",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <RouteProgress />
      <AppShell>{children}</AppShell>
    </>
  );
}
