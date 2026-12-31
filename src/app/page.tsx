import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { About } from "@/components/landing/about";
import { GlassWall } from "@/components/landing/glass-wall";
import { ThreeKeys } from "@/components/landing/three-keys";
import { Button } from "@/components/ui/button";
import { KindIcon } from "@/components/vault/pillar-icon";
import { PILLAR_SPECS } from "@/lib/vault/pillars";
import { PILLARS } from "@/lib/vault/types";

const H2 = "text-[30px] leading-[1.06] font-bold tracking-[-0.04em] text-balance sm:text-[42px]";
const STAGES = [
  { day: "Day 0", title: "You check in", text: "One press, or simply opening your vault. You choose how often: every 15, 30, 60 or 90 days." },
  { day: "Day 30", title: "You miss it", text: "Three reminders follow, spread over the waiting time you set. Nothing is released yet." },
  { day: "Day 45", title: "Share 3 is released", text: "Your heir's share and this one make two. The vault opens on their device, letters included." },
];

export default function Home() {
  return (
    <>
      <section className="grid items-center gap-x-14 gap-y-12 pt-6 lg:min-h-[calc(100dvh-96px)] lg:grid-cols-[1.08fr_1fr] lg:pt-0">
        <div>
          <h1 className="text-[44px] leading-[0.98] font-bold tracking-[-0.055em] text-balance sm:text-[64px] xl:text-[76px]">Your family will know what to do</h1>
          <p className="mt-6 max-w-[48ch] text-[17px] leading-relaxed text-muted sm:text-[19px]">Accounts, policies, certificates, debts and letters in one vault. It is locked on your device, and any two of three keys open it when you can&apos;t.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="primary" size="lg" className="h-14 px-7 text-base"><Link href="/dashboard">Open the demo vault</Link></Button>
            <Button asChild size="lg" className="h-14 px-6 text-base"><Link href="/account">Make your own</Link></Button>
          </div>
          <p className="mt-5 text-sm text-muted">No sign-up for the demo. <Link href="/emergency-unlock" className="font-semibold text-gold-ink underline-offset-4 hover:underline">Did somebody give you a share?</Link></p>
        </div>
        <ThreeKeys />
      </section>

      <section aria-labelledby="inside" className="mt-20 md:mt-28">
        <h2 id="inside" className={H2}>What a family looks for first</h2>
        <div className="mt-9 grid gap-x-10 md:grid-cols-2">
          {PILLARS.map((pillar) => (
            <div key={pillar} className="flex gap-5 border-t py-6"><KindIcon pillar={pillar} className="mt-0.5 size-7 shrink-0 text-gold-ink" /><div><h3 className="text-[18px] font-semibold tracking-[-0.02em]">{PILLAR_SPECS[pillar].name}</h3><p className="mt-1 text-[15.5px] leading-relaxed text-muted">{PILLAR_SPECS[pillar].about}.</p></div></div>
          ))}
        </div>
        <p className="mt-2 max-w-[62ch] border-t pt-6 text-[15.5px] leading-relaxed text-muted">A score from 0 to 100% shows what your family still couldn&apos;t find. PINs and passwords stay out: a bank pays heirs who bring the right papers.</p>
      </section>

      <section aria-labelledby="wall" className="mt-20 md:mt-28">
        <div className="max-w-[640px]"><h2 id="wall" className={H2}>We keep the box, not the key</h2><p className="mt-4 text-[17px] leading-relaxed text-muted">Type something. It is encrypted as you write, with a key that was made in this tab a moment ago.</p></div>
        <div className="mt-8"><GlassWall /></div>
      </section>

      <section aria-labelledby="switch" className="mt-20 md:mt-28">
        <h2 id="switch" className={H2}>Silence starts the handover</h2>
        <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-0">
          {STAGES.map((stage, at) => (
            <li key={stage.day} className="relative md:pr-10">
              <div aria-hidden="true" className="mb-5 hidden items-center md:flex"><span className={`size-4 rounded-full ${["bg-sage", "bg-gold", "bg-coral"][at]}`} />{at < 2 ? <span className="h-[2px] flex-1 bg-line-strong" /> : null}</div>
              <p className="font-mono text-sm text-muted">{stage.day}</p>
              <h3 className="mt-1 text-[21px] font-semibold tracking-[-0.025em]">{stage.title}</h3>
              <p className="mt-2 text-[15.5px] leading-relaxed text-muted">{stage.text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-9 text-[15.5px] text-muted">In the demo you can let the days go by with one press. <Link href="/dashboard/handover" className="inline-flex items-center gap-1 font-semibold text-gold-ink underline-offset-4 hover:underline">Try the switch<ArrowRight className="size-4" aria-hidden="true" /></Link></p>
      </section>

      <section aria-labelledby="also" className="mt-20 md:mt-28">
        <h2 id="also" className={H2}>Also for the ordinary days</h2>
        <ul className="mt-8 grid gap-x-12 gap-y-1 md:grid-cols-2">
          {[
            ["A medical lock screen", "Blood type, allergies and whom to call, with a code that works without internet", "/dashboard/ice-card"],
            ["Letters for later", "For the day the vault opens, or for a 17th birthday", "/dashboard/capsules"],
            ["Inheritance, side by side", "Islamic and civil law for your own family, in rupiah", "/dashboard/simulator"],
            ["The family binder", "One PDF for the fireproof folder, in Indonesian or English", "/dashboard"],
          ].map(([name, text, href]) => (
            <li key={name} className="border-t"><Link href={href!} className="group flex items-start gap-4 py-5"><Check className="mt-1 size-5 shrink-0 text-sage-ink" aria-hidden="true" /><span className="flex-1"><span className="block text-[17px] font-semibold tracking-[-0.015em]">{name}</span><span className="mt-0.5 block text-[15px] leading-relaxed text-muted">{text}</span></span><ArrowRight className="mt-1 size-[18px] shrink-0 text-faint transition-transform group-hover:translate-x-1" aria-hidden="true" /></Link></li>
          ))}
        </ul>
      </section>
      <About />
    </>
  );
}
