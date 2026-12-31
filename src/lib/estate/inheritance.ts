import { add, compare, fraction, ONE, over, subtract, sum, times, ZERO, type Fraction } from "./fraction";

/**
 * Who inherits what, under the two systems that most Indonesian families choose between.
 *
 * Islamic law (faraid): fixed shares first (ashabul furudh), then the residue to the nearest male line (ashabah). Two readings are built
 * in, because Indonesian courts follow the Kompilasi Hukum Islam (KHI) and many families follow the majority of the schools:
 *   - siblings beside a daughter: they take the residue (majority), or nothing, because any child excludes them (KHI 174, 181, 182);
 *   - a residue nobody claims (radd): back to blood relatives only (majority), or to every heir, the spouse included (KHI 193).
 * Civil law (KUHPerdata): four classes, of which the nearest takes everything. Spouse and children share by heads (852, 852a); without them,
 * parents and siblings (854 to 856, 859).
 *
 * Covered: spouse, children, parents, full siblings. Not covered: grandchildren, grandparents, half siblings, adopted children, wills.
 */
export interface Family {
  deceased: "MAN" | "WOMAN";
  /** Wives of a man (up to 4), or 1 for the husband of a woman. */
  spouses: number;
  sons: number;
  daughters: number;
  father: boolean;
  mother: boolean;
  brothers: number;
  sisters: number;
}
export type HeirKey = "spouse" | "sons" | "daughters" | "father" | "mother" | "brothers" | "sisters";
export interface Portion {
  heir: HeirKey;
  count: number;
  /** Of the whole estate, for all people of this kind together. */
  share: Fraction;
  why: string;
}
export interface Division {
  portions: Portion[];
  /** What no heir on this list takes. It goes to further relatives, or to the state or Baitul Mal. */
  open: Fraction;
  notes: string[];
}
export type Reading = "MAJORITY" | "KHI";

const two = (count: number, one: Fraction, more: Fraction) => (count >= 2 ? more : one);

export function divideFaraid(family: Family, reading: Reading): Division {
  const { sons, daughters, father, mother, brothers, sisters } = family;
  const portions: Portion[] = [];
  const notes: string[] = [];
  const give = (heir: HeirKey, count: number, share: Fraction, why: string) => {
    if (compare(share, ZERO) === 0) return;
    const known = portions.find((portion) => portion.heir === heir);
    if (known) Object.assign(known, { share: add(known.share, share), why: `${known.why}, and ${why.toLowerCase()}` });
    else portions.push({ heir, count, share, why });
  };
  const child = sons + daughters > 0;
  const siblings = brothers + sisters;
  const spouse = family.spouses > 0 ? (family.deceased === "WOMAN" ? (child ? fraction(1, 4) : fraction(1, 2)) : child ? fraction(1, 8) : fraction(1, 4)) : ZERO;

  if (family.spouses > 0) give("spouse", family.spouses, spouse, child ? "Fixed share beside children" : "Fixed share without children");
  if (mother) {
    if (child || siblings >= 2) give("mother", 1, fraction(1, 6), child ? "Fixed share beside children" : "Fixed share beside two or more siblings");
    // The case of Umar (gharrawain), also KHI 178: a third of what the spouse leaves, so that the father gets twice as much.
    else if (father && family.spouses > 0) give("mother", 1, times(fraction(1, 3), subtract(ONE, spouse)), "A third of what the spouse leaves, beside the father");
    else give("mother", 1, fraction(1, 3), "Fixed share without children");
  }
  if (father && child) give("father", 1, fraction(1, 6), "Fixed share beside children");
  if (daughters > 0 && sons === 0) give("daughters", daughters, two(daughters, fraction(1, 2), fraction(2, 3)), daughters > 1 ? "Two or more daughters without a son" : "One daughter without a son");

  const excluded = father || sons > 0 || (reading === "KHI" && child);
  // Sisters have a fixed share only if there is no brother beside them and no child.
  if (!excluded && sisters > 0 && brothers === 0 && !child) give("sisters", sisters, two(sisters, fraction(1, 2), fraction(2, 3)), "Fixed share without a father, brothers or children");
  if (siblings > 0 && excluded) notes.push(father || sons > 0 ? `Siblings don't inherit beside ${sons > 0 ? "a son" : "the father"}.${mother && siblings >= 2 && !child ? " Their number still lowers the share of the mother." : ""}` : "Under the KHI, siblings don't inherit beside a child of either sex.");

  const fixed = sum(portions.map((portion) => portion.share));
  if (compare(fixed, ONE) > 0) {
    notes.push(`The fixed shares add up to more than the estate (${fixed.n}/${fixed.d}), so every share shrinks in proportion ('aul).`);
    for (const portion of portions) portion.share = over(portion.share, fixed);
    return { portions, open: ZERO, notes };
  }
  const rest = subtract(ONE, fixed);
  if (compare(rest, ZERO) > 0) {
    const pair = (men: number, women: number, brother: HeirKey, sister: HeirKey, why: string) => {
      const heads = men * 2 + women;
      if (men > 0) give(brother, men, times(rest, fraction(men * 2, heads)), why);
      if (women > 0) give(sister, women, times(rest, fraction(women, heads)), why);
    };
    if (sons > 0) pair(sons, daughters, "sons", "daughters", daughters > 0 ? "The rest, a son twice as much as a daughter" : "The rest");
    else if (father) give("father", 1, rest, "The rest");
    else if (!excluded && brothers > 0) pair(brothers, sisters, "brothers", "sisters", sisters > 0 ? "The rest, a brother twice as much as a sister" : "The rest");
    else if (!excluded && sisters > 0 && daughters > 0) give("sisters", sisters, rest, "The rest, beside daughters");
    else {
      const entitled = portions.filter((portion) => reading === "KHI" || portion.heir !== "spouse");
      const base = sum(entitled.map((portion) => portion.share));
      if (compare(base, ZERO) > 0) {
        for (const portion of entitled) portion.share = add(portion.share, times(rest, over(portion.share, base)));
        notes.push(`Nobody on this list takes the rest (${rest.n}/${rest.d}), so it returns to ${reading === "KHI" ? "all heirs, the spouse included," : "the blood relatives"} in proportion (radd). An uncle or a nephew in the male line would come first.`);
      } else return { portions, open: rest, notes: [...notes, "The rest goes to further relatives, or to the Baitul Mal."] };
    }
  }
  return { portions, open: ZERO, notes };
}

export function divideCivil(family: Family): Division {
  const { sons, daughters, father, mother } = family;
  const children = sons + daughters;
  const siblings = family.brothers + family.sisters;
  // Civil law knows one spouse.
  const spouses = Math.min(family.spouses, 1);
  const notes: string[] = family.spouses > 1 ? ["Civil law recognizes one marriage at a time, so one spouse is counted."] : [];
  const portions: Portion[] = [];
  const give = (heir: HeirKey, count: number, share: Fraction, why: string) => {
    if (count > 0 && compare(share, ZERO) > 0) portions.push({ heir, count, share, why });
  };
  if (spouses + children > 0) {
    const head = fraction(1, spouses + children);
    const why = children > 0 ? "Class I: spouse and children share equally by heads" : "Class I: without children, the spouse takes everything";
    give("spouse", spouses, head, why);
    give("sons", sons, times(head, fraction(sons)), why);
    give("daughters", daughters, times(head, fraction(daughters)), why);
    if (father || mother || siblings > 0) notes.push("Parents and siblings are class II. They inherit only if there is neither a spouse nor a child.");
    if (children > 0) notes.push("Sons and daughters count the same. In a second marriage, the spouse gets no more than the smallest share of a child, and at most a quarter (Article 852a).");
    return { portions, open: ZERO, notes };
  }
  const parents = Number(father) + Number(mother);
  if (parents + siblings === 0) return { portions, open: ONE, notes: ["Class III and IV follow: grandparents, then uncles, aunts and cousins up to the sixth degree."] };
  const parent = parents === 0 ? ZERO : siblings === 0 ? fraction(1, parents) : parents === 2 ? two(siblings, fraction(1, 3), fraction(1, 4)) : siblings === 1 ? fraction(1, 2) : siblings === 2 ? fraction(1, 3) : fraction(1, 4);
  const why = "Class II: parents and siblings";
  give("father", Number(father), parent, why);
  give("mother", Number(mother), parent, why);
  if (siblings > 0) {
    const each = over(subtract(ONE, times(parent, fraction(parents))), fraction(siblings));
    give("brothers", family.brothers, times(each, fraction(family.brothers)), why);
    give("sisters", family.sisters, times(each, fraction(family.sisters)), why);
  }
  return { portions, open: ZERO, notes };
}

export interface Estate {
  assets: number;
  debts: number;
  /** Medical bills, funeral, administration. */
  costs: number;
  /** How much of the assets the couple earned together, from 0 to 100 percent. */
  jointPercent: number;
}
/** Half of what a couple earned together belongs to the one who lives on, before anybody inherits (KHI 96, KUHPerdata 128). */
export function netEstate(estate: Estate, married: boolean): { spouseHalf: number; net: number; short: number } {
  const spouseHalf = married ? Math.round((estate.assets * estate.jointPercent) / 100 / 2) : 0;
  const left = estate.assets - spouseHalf - estate.debts - estate.costs;
  return { spouseHalf, net: Math.max(0, left), short: Math.max(0, -left) };
}
/** Whole rupiah for each person. The few rupiah lost by rounding down stay visible as a remainder. */
export const perPerson = (net: number, portion: Portion): number => Math.floor((net * portion.share.n) / portion.share.d / portion.count);
