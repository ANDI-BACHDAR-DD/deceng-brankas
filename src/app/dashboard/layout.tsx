import type { ReactNode } from "react";
import { GateLoader } from "@/components/vault/gate-loader";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <GateLoader>{children}</GateLoader>;
}
