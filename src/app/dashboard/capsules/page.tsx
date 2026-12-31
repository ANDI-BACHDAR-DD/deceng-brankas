import type { Metadata } from "next";
import { Capsules } from "@/components/capsules/capsules";

export const metadata: Metadata = { title: "Letters", description: "Encrypted letters that open with the vault, or on a date you choose." };
export default function CapsulesPage() {
  return <Capsules />;
}
