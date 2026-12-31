import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** The one spring of the app. Everything that moves because of a hand uses it. */
export const SPRING = { type: "spring", stiffness: 320, damping: 28 } as const;
