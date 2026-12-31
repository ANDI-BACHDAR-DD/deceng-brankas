import type { Metadata } from "next";
import { IceStudio } from "@/components/ice/studio";

export const metadata: Metadata = { title: "Medical card", description: "A lock screen and a wallet card that paramedics can read without internet." };
export default function IceCardPage() {
  return <IceStudio />;
}
