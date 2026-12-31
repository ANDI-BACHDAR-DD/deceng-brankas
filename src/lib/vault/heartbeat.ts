import type { BeatStatus, HeartbeatRow } from "./types";

const DAY = 86_400_000;
export const REMINDERS = 3;

export interface Beat {
  status: BeatStatus;
  dueAt: number;
  releaseAt: number;
  /** Whole days until the next check-in is due, or until the release once it was missed. Never below zero. */
  daysLeft: number;
  /** Which of the three reminders is out, from 1 to 3. Zero while everything is well. */
  reminder: number;
  /** How much of the interval has gone by, from 0 to 1. */
  elapsed: number;
}

/** The same rule as status_now in the database, for a screen that doesn't ask the server every minute. */
export function beatAt(row: HeartbeatRow, now: number): Beat {
  const dueAt = Date.parse(row.last_checkin_at) + row.interval_days * DAY;
  const releaseAt = dueAt + row.grace_days * DAY;
  const status: BeatStatus = row.status === "TRIGGERED" || now >= releaseAt ? "TRIGGERED" : now >= dueAt ? "WARNING" : "ACTIVE";
  const step = (row.grace_days * DAY) / REMINDERS;
  return {
    status,
    dueAt,
    releaseAt,
    daysLeft: Math.max(0, Math.ceil(((status === "ACTIVE" ? dueAt : releaseAt) - now) / DAY)),
    reminder: status === "ACTIVE" ? 0 : status === "TRIGGERED" ? REMINDERS : Math.min(REMINDERS, Math.floor((now - dueAt) / step) + 1),
    elapsed: Math.min(1, Math.max(0, (now - Date.parse(row.last_checkin_at)) / (row.interval_days * DAY))),
  };
}

/** A calendar file, so that the phone reminds the owner without this app having to send anything. */
export function calendarFile(row: HeartbeatRow, address: string): string {
  const stamp = (time: number) => new Date(time).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const day = (time: number) => stamp(time).slice(0, 8);
  const { dueAt } = beatAt(row, 0);
  // Two days early, and again at the same distance.
  const first = dueAt - 2 * DAY;
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Deceng Brankas//Check-in//EN", "BEGIN:VEVENT",
    `UID:check-in-${day(first)}@deceng-brankas`, `DTSTAMP:${stamp(Date.parse(row.last_checkin_at))}`, `DTSTART;VALUE=DATE:${day(first)}`,
    `RRULE:FREQ=DAILY;INTERVAL=${row.interval_days}`, "SUMMARY:Check in to Deceng Brankas",
    `DESCRIPTION:Open ${address} and press Check in. It tells your vault that you are safe.`, `URL:${address}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Check in to Deceng Brankas", "TRIGGER:PT9H", "END:VALARM", "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
}
