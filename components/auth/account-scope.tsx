"use client";
import { useEffect, useState, type ReactNode } from "react";
import { AppLoading } from "@/components/app-loading";
/** Discard old-user components before another tab's new session can be used by them. */
export function AccountScope({ userId, preview, children }: { userId?: string; preview: boolean; children: ReactNode }) {
  const [changed, setChanged] = useState(false);
  useEffect(() => {
    if (preview || !userId) return;
    const update = (value: unknown) => { const id = (value as { userId?: unknown } | null)?.userId; if (typeof id === "string" && id !== userId) setChanged(true); };
    const storage = (event: StorageEvent) => { if (event.key === "studydesk-active-account" && event.newValue) { try { update(JSON.parse(event.newValue)); } catch { /* Ignore invalid local data. */ } } };
    const restored = (event: PageTransitionEvent) => { if (event.persisted) setChanged(true); };
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("studydesk-accounts") : null;
    if (channel) channel.onmessage = event => update(event.data);
    window.addEventListener("storage", storage); window.addEventListener("pageshow", restored);
    return () => { channel?.close(); window.removeEventListener("storage", storage); window.removeEventListener("pageshow", restored); };
  }, [userId, preview]);
  useEffect(() => { if (changed) window.location.replace("/dashboard"); }, [changed]);
  return changed ? <AppLoading /> : children;
}
