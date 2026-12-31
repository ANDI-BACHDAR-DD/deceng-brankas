"use client";

import { MotionConfig } from "framer-motion";
import { CreditCard, HeartPulse, KeyRound, LifeBuoy, Lock, MailOpen, Scale, UserRound, Vault, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";
import { useVault } from "@/stores/vault";
import { InstallButton } from "./install";
import { IDLE_MINUTES, Runtime } from "./runtime";
import { ThemeToggle } from "./theme-toggle";

const ROOMS: { href: string; name: string; short: string; icon: LucideIcon }[] = [
  { href: "/dashboard", name: "Vault", short: "Vault", icon: Vault },
  { href: "/dashboard/handover", name: "Handover", short: "Handover", icon: HeartPulse },
  { href: "/dashboard/capsules", name: "Letters", short: "Letters", icon: MailOpen },
  { href: "/dashboard/ice-card", name: "Medical card", short: "Medical", icon: CreditCard },
  { href: "/dashboard/simulator", name: "Simulators", short: "Simulate", icon: Scale },
];

function Brand() {
  return <Link href="/" className="flex shrink-0 items-center gap-2 rounded-lg text-[17px] max-[379px]:text-[15.5px] sm:gap-2.5 font-bold tracking-[-0.03em] whitespace-nowrap"><Logo className="size-7" /><span className="max-[359px]:sr-only">{SITE.name}</span></Link>;
}

function LockButton() {
  const open = useVault((state) => state.phase === "open");
  const lock = useVault((state) => state.lock);
  if (!open) return null;
  return <Button size="sm" className="rounded-full" onClick={() => lock()} title={`It also locks itself after ${IDLE_MINUTES} minutes`}><Lock /><span>Lock<span className="hidden sm:inline"> vault</span></span></Button>;
}

function Sidebar({ path }: { path: string }) {
  const item = "flex h-11 items-center gap-3 rounded-xl px-3 text-[14.5px] font-medium transition-colors";
  const demo = useVault((state) => state.mode === "demo");
  return (
    <aside className="sticky top-0 hidden h-dvh w-[236px] shrink-0 flex-col border-r px-4 pt-6 pb-5 lg:flex">
      <div className="px-2"><Brand /></div>
      <nav aria-label="Rooms of the vault" className="mt-9 space-y-1">
        {ROOMS.map(({ href, name, icon: Icon }) => {
          const here = path === href;
          return <Link key={href} href={href} aria-current={here ? "page" : undefined} className={cn(item, here ? "bg-raised-2 text-ink shadow-[inset_0_1px_0_var(--edge)]" : "text-muted hover:bg-raised hover:text-ink")}><Icon className={cn("size-[19px]", here && "text-gold-ink")} strokeWidth={1.75} aria-hidden="true" />{name}</Link>;
        })}
      </nav>
      <div className="mt-auto space-y-1">
        <Link href="/emergency-unlock" className={cn(item, "text-muted hover:bg-raised hover:text-ink")}><LifeBuoy className="size-[19px]" strokeWidth={1.75} aria-hidden="true" />For heirs</Link>
        <Link href="/account" className={cn(item, "text-muted hover:bg-raised hover:text-ink")}><UserRound className="size-[19px]" strokeWidth={1.75} aria-hidden="true" />{demo ? "Make it yours" : "Account"}</Link>
      </div>
    </aside>
  );
}

function Dock({ path }: { path: string }) {
  return (
    <nav aria-label="Rooms of the vault" className="glass glass-thick fixed inset-x-3 bottom-[calc(10px+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-[480px] rounded-[22px] p-1.5 lg:hidden">
      {ROOMS.map(({ href, short, icon: Icon }) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className="flex h-[52px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-[10.5px] font-semibold text-muted transition-colors aria-[current=page]:bg-raised-2 aria-[current=page]:text-ink aria-[current=page]:[&_svg]:text-gold-ink"><Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />{short}</Link>
      ))}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const inside = path.startsWith("/dashboard");
  return (
    <MotionConfig reducedMotion="user">
      <Runtime />
      <a href="#content" className="sr-only z-[70] rounded-xl bg-ink px-4 py-2 text-canvas focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
      <div aria-hidden="true" className="lamplight pointer-events-none fixed inset-0 -z-10" />
      <div className="flex min-h-dvh">
        {inside ? <Sidebar path={path} /> : null}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className={cn("sticky top-0 z-30 h-16 backdrop-blur-xl", inside && "lg:absolute lg:right-0 lg:h-20 lg:backdrop-blur-none")} style={{ backgroundColor: inside ? undefined : "transparent" }}>
            <div className={cn("mx-auto flex h-full items-center gap-2 px-4 sm:px-6", inside ? "lg:px-10" : "max-w-[1240px]")}>
              <div className={cn(inside && "lg:hidden")}><Brand /></div>
              <div className="ml-auto flex items-center gap-1.5">
                {inside ? <LockButton /> : (
                  <>
                    <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex"><Link href="/emergency-unlock">For heirs</Link></Button>
                    <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex"><Link href="/account">Account</Link></Button>
                    {path.startsWith("/emergency-unlock") ? null : <Button asChild size="sm" className="rounded-full"><Link href="/dashboard"><KeyRound />Open vault</Link></Button>}
                  </>
                )}
                <ThemeToggle />
                {inside ? <Link href="/account" aria-label="Account" className="grid size-10 place-items-center rounded-xl text-muted hover:bg-raised-2 hover:text-ink lg:hidden"><UserRound className="size-[18px]" strokeWidth={1.75} /></Link> : <InstallButton className="hidden rounded-full md:inline-flex" />}
              </div>
            </div>
          </header>
          <main id="content" className={cn("w-full flex-1 px-4 sm:px-6", inside ? "mx-auto max-w-[1180px] pb-[calc(104px+env(safe-area-inset-bottom))] lg:px-10 lg:pt-6 lg:pb-16" : "mx-auto max-w-[1240px] pb-16")}>{children}</main>
        </div>
      </div>
      {inside ? <Dock path={path} /> : null}
    </MotionConfig>
  );
}
