"use client";

import { useEffect } from "react";
import { useAccount } from "@/stores/account";
import { useInstall, type InstallPromptEvent } from "@/stores/install";
import { useVault } from "@/stores/vault";

export const IDLE_MINUTES = 10;

/** Things that run once for the whole app: the session, installing, the service worker, and the lock that falls shut by itself. */
export function Runtime() {
  useEffect(() => {
    const { setPrompt } = useInstall.getState();
    const offer = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPromptEvent);
    };
    const installed = () => setPrompt(null);
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", installed);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    void useAccount.getState().boot();
    return () => {
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  useEffect(() => {
    let last = Date.now();
    const touch = () => {
      last = Date.now();
    };
    // Looks at the clock instead of counting down, because timers stand still in a sleeping laptop.
    const check = () => {
      if (Date.now() - last > IDLE_MINUTES * 60_000) useVault.getState().lock("idle");
    };
    const signs = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    for (const sign of signs) window.addEventListener(sign, touch, { passive: true });
    document.addEventListener("visibilitychange", check);
    const timer = setInterval(check, 15_000);
    return () => {
      for (const sign of signs) window.removeEventListener(sign, touch);
      document.removeEventListener("visibilitychange", check);
      clearInterval(timer);
    };
  }, []);
  return null;
}
