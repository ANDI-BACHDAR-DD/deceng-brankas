import type { Metadata } from "next";
import { AccountView } from "@/components/account/account-view";

export const metadata: Metadata = { title: "Account", description: "Sign in to keep a vault of your own." };
export default function AccountPage() {
  return <AccountView />;
}
