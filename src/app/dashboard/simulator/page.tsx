import type { Metadata } from "next";
import { Simulator } from "@/components/simulator/simulator";

export const metadata: Metadata = { title: "Simulators", description: "Inheritance under Islamic and civil law, and the size of your emergency fund." };
export default function SimulatorPage() {
  return <Simulator />;
}
