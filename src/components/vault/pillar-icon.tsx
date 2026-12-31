import { Banknote, Bitcoin, Car, CreditCard, FileText, HandCoins, HeartHandshake, House, Landmark, LineChart, PiggyBank, ShieldCheck, ShieldPlus, Smartphone, Vault, type LucideIcon } from "lucide-react";
import type { Pillar } from "@/lib/vault/types";

const PILLAR: Record<Pillar, LucideIcon> = { BANKING: Banknote, INSURANCE: ShieldCheck, PROPERTY: House, LIABILITIES: HandCoins };
const KIND: Record<string, LucideIcon> = {
  ACCOUNT: Landmark, DEPOSIT: PiggyBank, INVESTMENT: LineChart, EWALLET: Smartphone, CRYPTO: Bitcoin, BPJS_KES: ShieldPlus, BPJS_TK: HeartHandshake, LIFE: ShieldCheck, HEALTH: ShieldPlus,
  LAND: House, VEHICLE: Car, SAFE: Vault, MORTGAGE: Landmark, VEHICLE_LOAN: Car, CREDIT: CreditCard, RECEIVABLE: HandCoins,
};
export function KindIcon({ pillar, kind, className }: { pillar: Pillar; kind?: string; className?: string }) {
  const Icon = (kind ? KIND[kind] : PILLAR[pillar]) ?? (kind ? FileText : PILLAR[pillar]);
  return <Icon className={className} strokeWidth={1.75} aria-hidden="true" />;
}
