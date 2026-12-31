"use client";

import { motion } from "framer-motion";
import { useState } from "react";
import { Money, Stepper } from "@/components/ui/field";
import { SwitchField } from "@/components/ui/switch";
import { emergencyFund, monthsToGo } from "@/lib/estate/emergency-fund";
import { formatRupiah, plural, shortRupiah } from "@/lib/format";
import { SPRING } from "@/lib/utils";

export function EmergencyFund() {
  const [monthly, setMonthly] = useState<number | null>(6_500_000);
  const [married, setMarried] = useState(true);
  const [dependents, setDependents] = useState(1);
  const [irregular, setIrregular] = useState(false);
  const [saved, setSaved] = useState<number | null>(28_000_000);
  const [saving, setSaving] = useState<number | null>(2_000_000);
  const fund = emergencyFund({ monthly: monthly ?? 0, married, dependents, irregular });
  const full = Math.min(1, fund.high > 0 ? (saved ?? 0) / fund.high : 0);
  const left = monthsToGo(fund.target, saved ?? 0, saving ?? 0);
  const covers = monthly ? (saved ?? 0) / monthly : 0;
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-8">
      <div className="glass space-y-4 rounded-3xl p-5 sm:p-6">
        <Money label="What your household spends in a month" value={monthly} onChange={setMonthly} />
        <div className="divide-y border-y">
          <div className="py-3"><SwitchField label="Married" checked={married} onChange={setMarried} /></div>
          <Stepper label="Children and parents you support" value={dependents} onChange={setDependents} />
          <div className="py-3"><SwitchField label="My income changes from month to month" checked={irregular} onChange={setIrregular} /></div>
        </div>
        <Money label="Already put aside" value={saved} onChange={setSaved} />
        <Money label="What you can add each month" value={saving} onChange={setSaving} />
      </div>
      <section aria-label="Result" className="glass rounded-3xl p-5 sm:p-8">
        <p className="text-sm text-muted">Your emergency fund</p>
        <p className="mt-1 font-mono text-[30px] leading-tight font-semibold tracking-[-0.03em] tabular-nums sm:text-[42px]" aria-live="polite">{formatRupiah(fund.target)}</p>
        <p className="mt-2 max-w-[56ch] leading-relaxed text-muted">{fund.months} months of spending. {fund.why}</p>
        <div className="mt-12 mb-11 sm:mb-16">
          <div className="relative h-4 rounded-full bg-raised-2" role="img" aria-label={`${formatRupiah(saved ?? 0)} saved, enough for ${covers.toFixed(1)} months`}>
            <motion.div className="absolute inset-y-0 left-0 rounded-full bg-sage" initial={false} animate={{ width: `${full * 100}%` }} transition={SPRING} />
            {[6, 9, 12].map((month) => (
              <div key={month} className="absolute inset-y-0" style={{ left: `${(month / 12) * 100}%` }}>
                <span className={`absolute -top-1.5 -bottom-1.5 w-[2px] -translate-x-1/2 ${month === fund.months ? "bg-gold" : "bg-line-strong"}`} />
                <span className={`absolute top-7 text-[12px] sm:text-[13px] whitespace-nowrap tabular-nums ${month === 12 ? "right-0 text-right" : "-translate-x-1/2 text-center"} ${month === fund.months ? "font-semibold" : "text-faint"}`}>{month} months<span className="block text-faint max-sm:hidden">{shortRupiah((monthly ?? 0) * month)}</span></span>
              </div>
            ))}
          </div>
        </div>
        <p className="max-w-[56ch] text-[16px] leading-relaxed">{!monthly ? "Enter what you spend in a month." : left === 0 ? "It is full. Look at it again when your spending or your family changes." : <>What you have lasts <strong className="font-semibold">{covers.toFixed(1)} months</strong>. {left === null ? "Decide on an amount to add each month, even a small one." : <>At {formatRupiah(saving ?? 0)} a month, it is full in <strong className="font-semibold">{left >= 24 ? plural(Math.ceil(left / 12), "year") : plural(left, "month")}</strong>.</>}</>}</p>
        <p className="mt-6 border-t pt-5 text-[13px] leading-relaxed text-faint">A rule of thumb used by many planners in Indonesia: 6 months for one person, 9 for a couple, 12 for a family. Keep it where you can reach it within a day, apart from daily money.</p>
      </section>
    </div>
  );
}
