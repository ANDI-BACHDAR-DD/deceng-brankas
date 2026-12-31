import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="grid min-h-[70dvh] place-items-center text-center">
      <div>
        <h1 className="text-[34px] font-bold tracking-[-0.04em]">There is no page here</h1>
        <p className="mx-auto mt-3 max-w-[44ch] leading-relaxed text-muted">If you came from a certificate, the address may be cut off. You can enter the code by hand.</p>
        <div className="mt-6 flex justify-center gap-2"><Button asChild variant="primary"><Link href="/emergency-unlock">Enter a share</Link></Button><Button asChild><Link href="/">Start page</Link></Button></div>
      </div>
    </div>
  );
}
