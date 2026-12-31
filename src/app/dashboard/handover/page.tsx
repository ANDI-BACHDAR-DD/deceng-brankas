import type { Metadata } from "next";
import { Handover } from "@/components/handover/handover";

export const metadata: Metadata = { title: "Handover", description: "Three key shares, trusted people and a dead-man's switch." };
export default function HandoverPage() {
  return <Handover />;
}
