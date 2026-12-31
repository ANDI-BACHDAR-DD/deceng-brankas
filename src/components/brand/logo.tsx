import { arc } from "./seal";

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" className={className}>
      {[0, 120, 240].map((turn) => <path key={turn} d={arc(turn + 9, turn + 111, 76)} fill="none" stroke="var(--color-gold)" strokeWidth="26" />)}
      <path d="M100 72a17 17 0 0 0-8 32l-6 24h28l-6-24a17 17 0 0 0-8-32Z" fill="currentColor" />
    </svg>
  );
}
