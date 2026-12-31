"use client";

import { cleanCode } from "./crypto/share-code";

/** The share stands behind the #, a part of the address that browsers never send to a server. */
export const shareLink = (code: string): string => `${location.origin}/emergency-unlock#${cleanCode(code)}`;
