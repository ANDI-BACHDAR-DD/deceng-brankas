"use client";

import dynamic from "next/dynamic";

const Portal = dynamic(() => import("./portal").then((module) => module.Portal), { ssr: false, loading: () => <div className="min-h-[70dvh]" /> });
export function PortalLoader({ token }: { token?: string }) {
  return <Portal token={token} />;
}
