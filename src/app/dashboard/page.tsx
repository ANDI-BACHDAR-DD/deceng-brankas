import type { Metadata } from "next";
import { Dashboard } from "@/components/vault/dashboard";

export const metadata: Metadata = { title: "Vault", description: "Your family's accounts, policies, papers and debts, encrypted on your device." };
export default function DashboardPage() {
  return <Dashboard />;
}
