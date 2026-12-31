"use client";

import { motion, useReducedMotion } from "framer-motion";
import { CalendarPlus, Check, Heart } from "lucide-react";
import { useState } from "react";
import { arc } from "@/components/brand/seal";
import { Button } from "@/components/ui/button";
import { Problem } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Twice } from "@/components/ui/twice";
import { useAction } from "@/hooks/use-action";
import { useNow } from "@/hooks/use-now";
import { formatDay, formatMoment, plural } from "@/lib/format";
import { saveBlob } from "@/lib/save";
import { SPRING } from "@/lib/utils";
import { beatAt, calendarFile } from "@/lib/vault/heartbeat";
import type { EventKind, GraceDays, IntervalDays } from "@/lib/vault/types";
import { useVault } from "@/stores/vault";

const EVENT: Record<EventKind, string> = {
  SHARES_MADE: "You made a set of shares", CHECKED_IN: "You checked in", TRIGGERED: "The switch fired", SHARE_RELEASED: "Share 3 was picked up", VAULT_OPENED: "The vault was opened with two shares",
};

function Pulse({ left, state }: { left: number; state: "ACTIVE" | "WARNING" | "TRIGGERED" }) {
  const still = useReducedMotion();
  const color = state === "ACTIVE" ? "#10b981" : "#f43f5e";
  return (
    <div className="relative size-[132px] shrink-0 sm:size-[150px]" aria-hidden="true">
      {state === "TRIGGERED" || still ? null : <span className="absolute inset-[26%] rounded-full border-2" style={{ borderColor: color, animation: `ripple ${state === "ACTIVE" ? "2.6s" : "1.4s"} ease-out infinite` }} />}
      <svg viewBox="0 0 200 200" className="absolute inset-0 size-full">
        <circle cx="100" cy="100" r="88" fill="none" stroke="var(--raised-2)" strokeWidth="9" />
        <motion.path d={arc(0.01, 359.99, 88)} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" initial={false} animate={{ pathLength: Math.max(0.001, left) }} transition={{ ...SPRING, stiffness: 80, damping: 20 }} />
      </svg>
      <Heart className="absolute inset-0 m-auto size-11" style={{ color, fill: state === "TRIGGERED" ? "transparent" : color, animation: state === "TRIGGERED" ? undefined : `beat ${state === "ACTIVE" ? "2.6s" : "1.4s"} ease-in-out infinite` }} strokeWidth={1.75} />
    </div>
  );
}

export function Heartbeat() {
  const { record, mode, checkIn, plan, releaseNow, skip } = useVault();
  const now = useNow();
  const [said, setSaid] = useState(false);
  const { busy, error, run } = useAction();
  if (!record) return null;
  const { heartbeat, profile, events } = record;
  const beat = beatAt(heartbeat, now);
  const armed = profile.shares_made_at !== null;
  const demo = mode === "demo";
  const [title, detail] = !armed ? ["The switch is not set yet", "It starts to count once your shares exist."]
    : beat.status === "ACTIVE" ? ["All is well", `Check in by ${formatDay(beat.dueAt)}. That is ${plural(beat.daysLeft, "day")} from now.`]
    : beat.status === "WARNING" ? [`You missed a check-in. Reminder ${beat.reminder} of 3.`, `Without a sign from you, share 3 is released on ${formatDay(beat.releaseAt)}, in ${plural(beat.daysLeft, "day")}.`]
    : ["Share 3 is released", "Whoever holds share 1 or 2 can now fetch share 3 and open the vault. Check in to stop that."];
  const check = () => run(async () => {
    await checkIn();
    setSaid(true);
    setTimeout(() => setSaid(false), 2600);
  });
  return (
    <section aria-labelledby="beat-title" className="glass rounded-3xl p-6 lg:p-8">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-6">
        <Pulse state={armed ? beat.status : "ACTIVE"} left={!armed ? 0 : beat.status === "ACTIVE" ? 1 - beat.elapsed : beat.status === "WARNING" ? beat.daysLeft / heartbeat.grace_days : 0} />
        <div className="min-w-[240px] flex-1">
          <h2 id="beat-title" className="text-[26px] leading-tight font-bold tracking-[-0.035em]" aria-live="polite">{title}</h2>
          <p className="mt-2 max-w-[48ch] leading-relaxed text-muted">{detail}</p>
          {armed ? (
            <div className="mt-5 flex flex-wrap gap-2">
              <Button variant="primary" disabled={busy} onClick={() => void check()}>{said ? <><Check />Checked in</> : "Check in, I'm safe"}</Button>
              <Button onClick={() => saveBlob(new Blob([calendarFile(heartbeat, `${location.origin}/dashboard/handover`)], { type: "text/calendar" }), "check-in.ics")}><CalendarPlus />Remind me</Button>
            </div>
          ) : null}
          <div className="mt-3 empty:hidden"><Problem>{error}</Problem></div>
        </div>
      </div>

      {armed ? (
        <>
          <div className="mt-7 grid gap-5 border-t pt-6 md:grid-cols-2">
            <Segmented label="Days between check-ins" value={String(heartbeat.interval_days)} onChange={(value) => void run(() => plan(Number(value) as IntervalDays, heartbeat.grace_days))} options={["15", "30", "60", "90"].map((value) => ({ value, label: value }))} />
            <Segmented label="Days to wait after a missed one" value={String(heartbeat.grace_days)} onChange={(value) => void run(() => plan(heartbeat.interval_days, Number(value) as GraceDays))} options={["6", "15", "30"].map((value) => ({ value, label: value }))} />
          </div>
          <p className="mt-3 text-[13px] leading-relaxed text-faint">Three reminders share the waiting time. This app sends no email, so press “Remind me” to put the dates into your calendar.{demo ? "" : " Opening your vault counts as a check-in too."}</p>
          <div className="mt-6 rounded-2xl bg-well p-4 sm:p-5">
            {demo ? (
              <>
                <h3 className="text-[15px] font-semibold">Try the switch without waiting</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">Let days go by as if nobody had checked in. Once it fires, open the page for heirs.</p>
                <div className="mt-3.5 flex flex-wrap gap-2"><Button size="sm" disabled={busy || beat.status === "TRIGGERED"} onClick={() => void run(() => skip(5))}>5 days pass</Button><Button size="sm" disabled={busy || beat.status === "TRIGGERED"} onClick={() => void run(() => skip(Math.max(1, Math.ceil((beat.releaseAt - Date.now()) / 86_400_000))))}>Fire the switch</Button></div>
              </>
            ) : (
              <>
                <h3 className="text-[15px] font-semibold">Hand over now</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">Releases share 3 at once, for example before an operation. Checking in takes it back, but a share that was picked up stays known.</p>
                <Twice size="sm" className="mt-3.5" ask="Release share 3 now?" disabled={busy || beat.status === "TRIGGERED"} onConfirm={() => void run(releaseNow)}>Release share 3</Twice>
              </>
            )}
          </div>
        </>
      ) : null}

      {events.length > 0 ? (
        <div className="mt-6">
          <h3 className="text-[15px] font-semibold">What happened</h3>
          <ul className="mt-2 divide-y text-sm">
            {events.slice(0, 5).map((event, at) => <li key={`${event.created_at}-${at}`} className="flex justify-between gap-4 py-2.5"><span className={event.kind === "CHECKED_IN" || event.kind === "SHARES_MADE" ? "" : "font-semibold text-coral-ink"}>{EVENT[event.kind]}</span><time dateTime={event.created_at} className="shrink-0 text-faint tabular-nums">{formatMoment(event.created_at)}</time></li>)}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
