import type { Metadata } from "next";
import { PortalLoader } from "@/components/emergency/portal-loader";

export const metadata: Metadata = { title: "For heirs", description: "Open a family vault with two of its three shares.", referrer: "no-referrer" };
export default function EmergencyUnlockPage() {
  return <PortalLoader />;
}
