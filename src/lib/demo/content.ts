import { EMPTY_ASSET, type Asset, type Contents, type Heir, type Pillar } from "@/lib/vault/types";

/** An invented family. Every number is made up, and the passphrase is printed on the site. */
export const DEMO_EMAIL = "demo@decengbrankas.id";
export const DEMO_PASSPHRASE = "DecengAman2026!";
export const DEMO_NAME = "Raka Pratama";

const asset = (parts: Partial<Asset>): Asset => ({ ...EMPTY_ASSET, ...parts });

export const DEMO_ASSETS: { category: Pillar; content: Asset }[] = [
  {
    category: "BANKING",
    content: asset({
      kind: "ACCOUNT", title: "BCA salary account", institution: "Bank Central Asia, KCP Kaliurang", number: "•••• 4471", holder: DEMO_NAME, value: 38_500_000,
      steps: "Sari: bring the death certificate, the statement of heirs from the village office, the family card and the passbook to the branch. The balance is paid out to the heirs. The passbook is in the blue folder.",
      notes: "Electricity, internet and the KPR are paid from this account on the 5th of every month.",
    }),
  },
  {
    category: "BANKING",
    content: asset({
      kind: "DEPOSIT", title: "Mandiri deposit for Nala's school", institution: "Bank Mandiri, Yogyakarta Sudirman", number: "•••• 0926", holder: DEMO_NAME, value: 75_000_000,
      steps: "It rolls over every 12 months, next on 14 March. The certificate is in the blue folder. Please leave it for Nala's first year at university.",
    }),
  },
  {
    category: "INSURANCE",
    content: asset({
      kind: "BPJS_KES", title: "BPJS Kesehatan, family of three", institution: "BPJS Kesehatan", number: "0001 •••• •••• 8", holder: "Raka, Sari and Nala, class 1", contact: "Care Center 165",
      steps: "Show the ID card at the clinic. After a death, report it at the BPJS office or in the JKN app so that the contribution stops.",
    }),
  },
  {
    category: "INSURANCE",
    content: asset({
      kind: "LIFE", title: "Prudential life insurance", institution: "Prudential Indonesia", number: "•••• 7730", holder: "Sari Wulandari", value: 500_000_000, contact: "Agent: Bu Ratna, 0812-0000-1177",
      steps: "Call Bu Ratna first. The claim needs the policy, the death certificate, a doctor's statement and Sari's ID card. Hand it in as early as you can, because the policy sets a deadline.",
    }),
  },
  {
    category: "PROPERTY",
    content: asset({
      kind: "LAND", title: "House in Sleman (SHM)", number: "SHM No. •••• / Ngaglik", holder: DEMO_NAME, value: 850_000_000, contact: "Notary Hendra, S.H., M.Kn., Jl. Kaliurang km 7",
      location: "The original is at the bank until the KPR is paid off. The copy, the building permit and the tax receipts are in the bedroom wardrobe, top drawer, blue folder.",
    }),
  },
  {
    category: "LIABILITIES",
    content: asset({
      kind: "MORTGAGE", title: "KPR for the house in Sleman", institution: "Bank BTN", number: "•••• 3318", value: 214_000_000, creditLife: "YES", contact: "BTN Contact Center 1500286",
      steps: "Don't keep paying out of habit. This loan has credit life insurance (asuransi jiwa kredit), so tell the branch at once and ask for the claim form. When it is settled, collect the original SHM.",
      notes: "Until January 2036, Rp 2,450,000 a month.",
    }),
  },
];

export const DEMO_LETTERS: Contents["CAPSULE"][] = [
  {
    title: "For Sari, on the first quiet evening", recipient: "Sari", release: "EMERGENCY", date: "",
    body: "Sari,\n\nIf you are reading this, start with the blue folder and with Bu Ratna. Everything else can wait a week, including the thank-you notes.\n\nThe house will be yours without the loan. I checked it twice. You don't have to decide anything about it this year.\n\nLet Dimas help you with the bank. He likes queues more than he admits.\n\nThank you for every ordinary morning.\n\nRaka",
  },
  {
    title: "For Nala, on her 17th birthday", recipient: "Nala", release: "DATE", date: "2038-08-17",
    body: "Nala,\n\nToday you are seventeen, and I hope I'm in the next room, embarrassed that you found this.\n\nTwo things I learned late: ask the second question, and learn to cook one dish really well. The recipe for the gudeg is behind this page.\n\nChoose the study that makes you forget to eat. The deposit is there for it.\n\nBapak",
  },
];

export const DEMO_MEDICAL: Contents["MEDICAL"] = {
  fullName: DEMO_NAME, bloodType: "O+", allergies: "Penicillin, peanuts", conditions: "Asthma", medications: "Salbutamol inhaler when needed", insuranceId: "BPJS 0001 •••• •••• 8",
  contacts: [
    { name: "Sari Wulandari", relationship: "Wife", phone: "+62 812-0000-2210" },
    { name: "Dimas Pratama", relationship: "Brother", phone: "+62 813-0000-9045" },
  ],
};

export const DEMO_HEIRS: (Heir & { shareIndex: 2 | 3 })[] = [
  { name: "Sari Wulandari", relationship: "Wife", email: "sari@example.com", phone: "+62 812-0000-2210", shareIndex: 2 },
  { name: "Dimas Pratama", relationship: "Brother", email: "dimas@example.com", phone: "+62 813-0000-9045", shareIndex: 3 },
];
