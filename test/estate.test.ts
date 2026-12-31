import { describe, expect, it } from "vitest";
import { emergencyFund, monthsToGo } from "@/lib/estate/emergency-fund";
import { add, ONE, show, sum } from "@/lib/estate/fraction";
import { divideCivil, divideFaraid, netEstate, perPerson, type Division, type Family } from "@/lib/estate/inheritance";

const nobody: Family = { deceased: "MAN", spouses: 0, sons: 0, daughters: 0, father: false, mother: false, brothers: 0, sisters: 0 };
const family = (parts: Partial<Family>): Family => ({ ...nobody, ...parts });
const shares = (division: Division) => Object.fromEntries(division.portions.map((portion) => [portion.heir, show(portion.share)]));

describe("faraid", () => {
  it.each<[string, Partial<Family>, Record<string, string>]>([
    ["wife, son and daughter", { spouses: 1, sons: 1, daughters: 1 }, { spouse: "1/8", sons: "7/12", daughters: "7/24" }],
    ["wife, two sons, daughter, both parents", { spouses: 1, sons: 2, daughters: 1, father: true, mother: true }, { spouse: "1/8", mother: "1/6", father: "1/6", sons: "13/30", daughters: "13/120" }],
    ["husband and one daughter with the father", { deceased: "WOMAN", spouses: 1, daughters: 1, father: true }, { spouse: "1/4", daughters: "1/2", father: "1/4" }],
    ["one daughter and the father: a sixth and the rest", { daughters: 1, father: true }, { daughters: "1/2", father: "1/2" }],
    ["father and mother alone", { father: true, mother: true }, { mother: "1/3", father: "2/3" }],
    ["gharrawain with a husband", { deceased: "WOMAN", spouses: 1, father: true, mother: true }, { spouse: "1/2", mother: "1/6", father: "1/3" }],
    ["gharrawain with a wife", { spouses: 1, father: true, mother: true }, { spouse: "1/4", mother: "1/4", father: "1/2" }],
    ["two brothers lower the mother and get nothing beside the father", { father: true, mother: true, brothers: 2 }, { mother: "1/6", father: "5/6" }],
    ["brother and sister without parents or children", { brothers: 1, sisters: 1 }, { brothers: "2/3", sisters: "1/3" }],
    ["one son alone", { sons: 1 }, { sons: "1/1" }],
  ])("%s", (_, parts, expected) => {
    const clean = Object.fromEntries(Object.entries(expected).map(([heir, share]) => [heir, share.replace("/1", "").length === 1 && share.endsWith("/1") ? "1" : share]));
    for (const reading of ["MAJORITY", "KHI"] as const) expect(shares(divideFaraid(family(parts), reading))).toEqual(clean);
  });
  it("shrinks every share when the fixed ones are too many ('aul)", () => {
    // The textbook case: 1/4 + 2/3 + 1/6 + 1/6 = 15/12.
    const division = divideFaraid(family({ deceased: "WOMAN", spouses: 1, daughters: 2, father: true, mother: true }), "MAJORITY");
    expect(shares(division)).toEqual({ spouse: "1/5", daughters: "8/15", father: "2/15", mother: "2/15" });
    expect(division.notes.join()).toContain("5/4");
    // Al-Minbariyyah, which Ali answered from the pulpit: the eighth of the wife becomes a ninth.
    expect(shares(divideFaraid(family({ spouses: 1, daughters: 2, father: true, mother: true }), "KHI"))).toEqual({ spouse: "1/9", daughters: "16/27", father: "4/27", mother: "4/27" });
  });
  it("returns the rest (radd): to blood relatives, or under the KHI to all", () => {
    const parts = { spouses: 1, daughters: 1, mother: true };
    expect(shares(divideFaraid(family(parts), "MAJORITY"))).toEqual({ spouse: "1/8", mother: "7/32", daughters: "21/32" });
    expect(shares(divideFaraid(family(parts), "KHI"))).toEqual({ spouse: "3/19", mother: "4/19", daughters: "12/19" });
  });
  it("lets siblings inherit beside a daughter only outside the KHI", () => {
    const parts = { daughters: 1, brothers: 1, sisters: 1 };
    expect(shares(divideFaraid(family(parts), "MAJORITY"))).toEqual({ daughters: "1/2", brothers: "1/3", sisters: "1/6" });
    expect(shares(divideFaraid(family(parts), "KHI"))).toEqual({ daughters: "1" });
    expect(shares(divideFaraid(family({ daughters: 1, sisters: 2 }), "MAJORITY"))).toEqual({ daughters: "1/2", sisters: "1/2" });
  });
  it("says what is left when only a spouse is there", () => {
    expect(show(divideFaraid(family({ spouses: 1 }), "MAJORITY").open)).toBe("3/4");
    expect(shares(divideFaraid(family({ spouses: 1 }), "KHI"))).toEqual({ spouse: "1" });
  });
});

describe("civil law", () => {
  it.each<[string, Partial<Family>, Record<string, string>]>([
    ["spouse and children by heads", { spouses: 1, sons: 1, daughters: 2, father: true }, { spouse: "1/4", sons: "1/4", daughters: "1/2" }],
    ["a spouse alone", { spouses: 1, father: true, mother: true }, { spouse: "1" }],
    ["both parents and one sibling (854)", { father: true, mother: true, brothers: 1 }, { father: "1/3", mother: "1/3", brothers: "1/3" }],
    ["both parents and three siblings (854)", { father: true, mother: true, brothers: 1, sisters: 2 }, { father: "1/4", mother: "1/4", brothers: "1/6", sisters: "1/3" }],
    ["one parent and one sibling (855)", { mother: true, sisters: 1 }, { mother: "1/2", sisters: "1/2" }],
    ["one parent and two siblings (855)", { mother: true, sisters: 2 }, { mother: "1/3", sisters: "2/3" }],
    ["one parent and four siblings (855)", { father: true, brothers: 4 }, { father: "1/4", brothers: "3/4" }],
    ["one parent alone (859)", { father: true }, { father: "1" }],
    ["siblings alone (856)", { brothers: 1, sisters: 2 }, { brothers: "1/3", sisters: "2/3" }],
  ])("%s", (_, parts, expected) => {
    expect(shares(divideCivil(family(parts)))).toEqual(expected);
  });
});

describe("both systems", () => {
  it("give out exactly one estate, for every family", () => {
    let families = 0;
    for (const deceased of ["MAN", "WOMAN"] as const)
      for (let spouses = 0; spouses <= (deceased === "MAN" ? 4 : 1); spouses += 1)
        for (let sons = 0; sons <= 3; sons += 1)
          for (let daughters = 0; daughters <= 3; daughters += 1)
            for (const father of [true, false])
              for (const mother of [true, false])
                for (let brothers = 0; brothers <= 3; brothers += 1)
                  for (let sisters = 0; sisters <= 3; sisters += 1) {
                    const one: Family = { deceased, spouses, sons, daughters, father, mother, brothers, sisters };
                    for (const division of [divideFaraid(one, "MAJORITY"), divideFaraid(one, "KHI"), divideCivil(one)]) {
                      expect(add(sum(division.portions.map((portion) => portion.share)), division.open)).toEqual(ONE);
                      expect(division.portions.every((portion) => portion.share.n > 0 && portion.count > 0)).toBe(true);
                    }
                    families += 1;
                  }
    expect(families).toBe(7168);
  });
  it("split whole rupiah", () => {
    const [spouse] = divideFaraid(family({ spouses: 2, sons: 1 }), "KHI").portions;
    expect(perPerson(1_000_000_001, spouse!)).toBe(62_500_000);
  });
});

describe("the net estate", () => {
  it("first gives the survivor half of what the couple earned together", () => {
    expect(netEstate({ assets: 1000, debts: 100, costs: 50, jointPercent: 100 }, true)).toEqual({ spouseHalf: 500, net: 350, short: 0 });
    expect(netEstate({ assets: 1000, debts: 100, costs: 50, jointPercent: 100 }, false)).toEqual({ spouseHalf: 0, net: 850, short: 0 });
    expect(netEstate({ assets: 100, debts: 500, costs: 0, jointPercent: 0 }, true)).toEqual({ spouseHalf: 0, net: 0, short: 400 });
  });
});

describe("the emergency fund", () => {
  it("grows from 6 to 12 months with the people who depend on it", () => {
    const at = (married: boolean, dependents: number, irregular = false) => emergencyFund({ monthly: 5_000_000, married, dependents, irregular }).months;
    expect([at(false, 0), at(true, 0), at(false, 1), at(true, 1), at(true, 3), at(false, 0, true), at(true, 0, true), at(true, 2, true)]).toEqual([6, 9, 9, 12, 12, 9, 12, 12]);
    expect(emergencyFund({ monthly: 5_000_000, married: true, dependents: 2, irregular: false })).toMatchObject({ target: 60_000_000, low: 30_000_000, high: 60_000_000 });
  });
  it("knows when it is full", () => {
    expect([monthsToGo(60, 60, 0), monthsToGo(60, 10, 0), monthsToGo(60, 10, 20)]).toEqual([0, null, 3]);
  });
});
