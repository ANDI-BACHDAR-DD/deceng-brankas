import type { Metadata } from "next";
import { PortalLoader } from "@/components/emergency/portal-loader";

export const metadata: Metadata = { title: "For heirs", robots: { index: false }, referrer: "no-referrer" };

/** The token finds the vault and shows how it stands. It is not a share, so this link alone opens nothing. */
export default async function EmergencyUnlockTokenPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <PortalLoader token={token} />;
}
