/** The rule most Indonesian planners use: the more people depend on one income, the more months it should last without it. */
export interface Household {
  monthly: number;
  married: boolean;
  dependents: number;
  /** Freelancers and business owners wait longer for the next income. */
  irregular: boolean;
}
export interface Fund {
  months: 6 | 9 | 12;
  target: number;
  low: number;
  high: number;
  why: string;
}
export function emergencyFund({ monthly, married, dependents, irregular }: Household): Fund {
  const people = Number(married) + dependents;
  const base = people === 0 ? 0 : people <= 1 ? 1 : 2;
  const months = ([6, 9, 12] as const)[Math.min(2, base + Number(irregular))]!;
  const why = `${people === 0 ? "Nobody depends on your income" : people === 1 ? "One person depends on your income" : `${people} people depend on your income`}${irregular ? ", and it changes from month to month" : ""}.`;
  return { months, target: monthly * months, low: monthly * 6, high: monthly * 12, why };
}
/** Months until the fund is full, or null when nothing is put aside. */
export const monthsToGo = (target: number, saved: number, monthlySaving: number): number | null => (saved >= target ? 0 : monthlySaving > 0 ? Math.ceil((target - saved) / monthlySaving) : null);
