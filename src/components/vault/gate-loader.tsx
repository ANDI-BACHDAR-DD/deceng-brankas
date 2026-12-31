"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";

/** Everything that touches a key runs in the browser only, so the server has no part in drawing it. */
const Gate = dynamic(() => import("./gate").then((module) => module.Gate), { ssr: false, loading: () => <div className="min-h-[70dvh]" /> });
export function GateLoader({ children }: { children: ReactNode }) {
  return <Gate>{children}</Gate>;
}
