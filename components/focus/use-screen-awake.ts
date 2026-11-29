"use client";
import { useEffect, useState } from "react";

export function useScreenAwake() {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [requested, setRequested] = useState(false);
  const [state, setState] = useState<"off" | "requesting" | "active" | "released">("off");
  const [error, setError] = useState("");
  useEffect(() => {
    setSupported(window.isSecureContext && typeof navigator.wakeLock?.request === "function");
  }, []);
  useEffect(() => {
    if (!requested || !supported) { setState("off"); return; }
    let lock: WakeLockSentinel | null = null, stopped = false, pending = false;
    const acquire = async () => {
      if (stopped || pending || document.visibilityState !== "visible" || lock && !lock.released) return;
      pending = true; setState("requesting");
      try {
        const acquired = await navigator.wakeLock.request("screen");
        if (stopped || document.visibilityState !== "visible") {
          await acquired.release();
          if (!stopped) setState("released");
          return;
        }
        lock = acquired;
        setState(acquired.released ? "released" : "active");
        acquired.addEventListener("release", () => {
          if (stopped || lock !== acquired) return;
          lock = null; setState("released");
        }, { once: true });
      } catch {
        if (!stopped) {
          setRequested(false); setState("off");
          setError("Couldn’t keep the screen on. Your device or browser may be blocking it. You can try again.");
        }
      } finally { pending = false; }
    };
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      stopped = true; document.removeEventListener("visibilitychange", acquire);
      void lock?.release().catch(() => undefined);
    };
  }, [requested, supported]);
  const change = (value: boolean) => { setError(""); setRequested(supported === true && value); };
  const message = supported === null ? "Checking screen-awake support…"
    : !supported ? "Screen-awake control unavailable in this browser."
    : error || (state === "active" ? "Keeping your screen on while this page is visible."
      : state === "requesting" ? "Requesting screen-on access…"
      : state === "released" ? "Screen-on access was released. We’ll retry when you return to this page."
      : "Applies while this page is visible.");
  return { supported, requested, message, change };
}
