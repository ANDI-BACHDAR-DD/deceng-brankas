"use client";

import { useState } from "react";
import { Segmented } from "@/components/ui/segmented";
import { EmergencyFund } from "./fund";
import { Inheritance } from "./inheritance";

export function Simulator() {
  const [tool, setTool] = useState<"INHERITANCE" | "FUND">("INHERITANCE");
  return (
    <div className="space-y-6">
      <div className="lg:max-w-[calc(100%-220px)]">
        <h1 className="text-[32px] leading-[1.05] font-bold tracking-[-0.04em] text-balance sm:text-[40px]">{tool === "INHERITANCE" ? "Who would inherit what" : "How long your savings would last"}</h1>
        <p className="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-muted">{tool === "INHERITANCE" ? "The same family under Islamic and under civil law, side by side. A good reason to talk about it early." : "The money that keeps a household going while everything else is sorted out."}</p>
      </div>
      <div className="max-w-[420px]"><Segmented label="Simulator" value={tool} onChange={setTool} options={[{ value: "INHERITANCE", label: "Inheritance" }, { value: "FUND", label: "Emergency fund" }] as const} /></div>
      {tool === "INHERITANCE" ? <Inheritance /> : <EmergencyFund />}
    </div>
  );
}
