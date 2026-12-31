"use client";

import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { formatPercent, formatRupiah } from "@/lib/format";

export interface ChartRow {
  heir: string;
  faraid: number;
  civil: number;
  faraidMoney: number;
  civilMoney: number;
}
export const SERIES = [
  { key: "faraid", money: "faraidMoney", name: "Islamic (faraid)", color: "var(--chart-a)" },
  { key: "civil", money: "civilMoney", name: "Civil (KUHPerdata)", color: "var(--chart-b)" },
] as const;

function Tip({ active, payload }: TooltipContentProps) {
  const row = payload?.[0]?.payload as ChartRow | undefined;
  if (!active || !row) return null;
  return (
    <div className="rounded-xl bg-(--glass-thick) px-4 py-3 text-[13px] shadow-float">
      <p className="mb-1.5 font-semibold">{row.heir}</p>
      {SERIES.map((series) => <p key={series.key} className="flex items-center gap-2 py-0.5"><span className="size-2.5 rounded-[3px]" style={{ background: series.color }} /><span className="text-muted">{series.name}</span><span className="ml-auto pl-4 font-mono tabular-nums">{formatRupiah(row[series.money])}</span></p>)}
    </div>
  );
}

export function DivisionChart({ rows }: { rows: ChartRow[] }) {
  const longest = Math.max(0.1, ...rows.flatMap((row) => [row.faraid, row.civil]));
  const step = longest > 0.6 ? 0.25 : longest > 0.3 ? 0.1 : 0.05;
  const ticks = Array.from({ length: Math.ceil(longest / step - 1e-9) + 1 }, (_, at) => at * step);
  return (
    <div style={{ height: rows.length * 62 + 34 }} role="img" aria-label={`Share of each heir under both systems. ${rows.map((row) => `${row.heir}: ${formatPercent(row.faraid)} Islamic, ${formatPercent(row.civil)} civil`).join(". ")}.`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" barGap={2} barCategoryGap="26%" margin={{ top: 0, right: 58, bottom: 0, left: 0 }} accessibilityLayer={false}>
          <CartesianGrid horizontal={false} stroke="var(--line)" />
          <XAxis type="number" domain={[0, ticks.at(-1)!]} ticks={ticks} tickFormatter={(value: number) => `${Math.round(value * 100)}%`} tick={{ fill: "var(--faint)", fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="heir" width={92} tick={{ fill: "var(--ink)", fontSize: 13.5 }} axisLine={{ stroke: "var(--line-strong)" }} tickLine={false} />
          <Tooltip content={Tip} cursor={{ fill: "var(--well)" }} isAnimationActive={false} />
          {SERIES.map((series) => (
            <Bar key={series.key} dataKey={series.key} name={series.name} fill={series.color} barSize={15} minPointSize={2} radius={[0, 4, 4, 0]} animationDuration={450}>
              <LabelList dataKey={series.key} position="right" formatter={(value: unknown) => (typeof value === "number" && value > 0 ? formatPercent(value) : "nothing")} style={{ fill: "var(--muted)", fontSize: 12, fontVariantNumeric: "tabular-nums" }} />
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
