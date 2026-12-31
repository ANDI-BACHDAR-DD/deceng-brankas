"use client";

import { useEffect, useState } from "react";

/** A QR code as one path, always dark on white with its quiet zone, because scanners need both. */
export function Qr({ text, label, className }: { text: string; label: string; className?: string }) {
  const [drawn, setDrawn] = useState<{ path: string; size: number } | null>(null);
  useEffect(() => {
    let current = true;
    void import("qrcode").then(({ default: QRCode }) => {
      const { modules } = QRCode.create(text, { errorCorrectionLevel: "M" });
      let path = "";
      for (let row = 0; row < modules.size; row += 1) for (let column = 0; column < modules.size; column += 1) if (modules.get(row, column)) path += `M${column} ${row}h1v1h-1z`;
      if (current) setDrawn({ path, size: modules.size });
    });
    return () => {
      current = false;
    };
  }, [text]);
  return (
    <div className={className}>
      <svg role="img" aria-label={label} viewBox={drawn ? `-3 -3 ${drawn.size + 6} ${drawn.size + 6}` : "0 0 1 1"} className="aspect-square w-full rounded-2xl bg-white" shapeRendering="crispEdges">{drawn ? <path d={drawn.path} fill="#14110a" /> : null}</svg>
    </div>
  );
}
