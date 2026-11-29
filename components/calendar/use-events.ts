"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { CalEvent, EventInput, EventPage } from "./types";
class EventError extends Error { constructor(message: string, public status: number) { super(message); } }
async function request(url: string, method = "GET", body?: unknown, signal?: AbortSignal) {
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 20000);
  const abort = () => controller.abort(); signal?.addEventListener("abort", abort, { once: true }); if (signal?.aborted) controller.abort();
  try {
    const response = await fetch(url, { method, signal: controller.signal, cache: "no-store", ...(body ? { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } } : {}) });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new EventError(data?.message || "Your calendar couldn’t sync. Try again.", response.status);
    return data;
  } finally { clearTimeout(timeout); signal?.removeEventListener("abort", abort); }
}
export function useEvents(from: string, to: string, preview = false) {
  const router = useRouter(), key = `${from}/${to}`;
  const [state, setState] = useState<{ key: string; page: EventPage }>({ key: "", page: { events: [], more: false } }), [loading, setLoading] = useState(!preview), [error, setError] = useState(""), [busy, setBusy] = useState(false), [online, setOnline] = useState(true);
  const sequence = useRef(0), controller = useRef<AbortController | null>(null), mutation = useRef(false), alive = useRef(true);
  const explain = useCallback((error: unknown) => { if (error instanceof EventError && error.status === 401) router.replace("/"); return error instanceof EventError ? error.message : "Your calendar couldn’t sync. Check your connection and retry."; }, [router]);
  const load = useCallback(async () => {
    if (preview || !alive.current) return;
    const seq = ++sequence.current; controller.current?.abort(); const read = new AbortController(); controller.current = read; setLoading(true);
    try {
      const page = await request(`/api/events?${new URLSearchParams({ from, to })}`, "GET", undefined, read.signal) as EventPage;
      if (!alive.current || seq !== sequence.current) return;
      setState({ key, page }); setError("");
    } catch (error) { if (alive.current && seq === sequence.current) setError(explain(error)); }
    finally { if (alive.current && seq === sequence.current) setLoading(false); }
  }, [from, to, key, preview, explain]);
  useEffect(() => { alive.current = true; void load(); return () => { alive.current = false; sequence.current++; controller.current?.abort(); }; }, [load]);
  useEffect(() => {
    const sync = () => { setOnline(navigator.onLine); if (document.visibilityState === "visible" && navigator.onLine && !mutation.current) void load(); };
    const offline = () => setOnline(false); setOnline(navigator.onLine);
    document.addEventListener("visibilitychange", sync); window.addEventListener("online", sync); window.addEventListener("offline", offline); window.addEventListener("studydesk-events-change", sync); window.addEventListener("studydesk-subjects-change", sync);
    const channel = typeof BroadcastChannel !== "undefined" && !preview ? new BroadcastChannel("studydesk-events") : null; if (channel) channel.onmessage = sync;
    return () => { channel?.close(); document.removeEventListener("visibilitychange", sync); window.removeEventListener("online", sync); window.removeEventListener("offline", offline); window.removeEventListener("studydesk-events-change", sync); window.removeEventListener("studydesk-subjects-change", sync); };
  }, [load, preview]);
  const latestLoad = useRef(load); latestLoad.current = load;
  const change = useCallback(async (method: string, event: CalEvent | null, body: unknown) => {
    if (preview || mutation.current) return false;
    if (!navigator.onLine) { setError("You’re offline. Reconnect before changing an event."); return false; }
    mutation.current = true; setBusy(true); sequence.current++; controller.current?.abort();
    try {
      await request(event ? `/api/events/${event.id}` : "/api/events", method, body);
      await latestLoad.current();
      if (alive.current) {
        const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("studydesk-events") : null; channel?.postMessage("updated"); channel?.close();
        window.dispatchEvent(new Event("studydesk-events-change"));
      }
      return true;
    } catch (error) { const message = explain(error); await latestLoad.current(); if (alive.current) setError(message); return false; }
    finally { mutation.current = false; if (alive.current) setBusy(false); }
  }, [preview, explain]);
  return { events: state.key === key ? state.page.events : [], more: state.key === key && state.page.more, loading: !preview && (loading || state.key !== key && !error), error, busy, online, refresh: () => load(),
    save: (event: CalEvent | null, body: EventInput, requestId: string) => change(event ? "PATCH" : "POST", event, { ...body, ...(event ? { version: event.version } : { requestId }) }),
    remove: (event: CalEvent) => change("DELETE", event, { version: event.version }),
  };
}
export function useUpcomingEvents(timezone: string, disabled = false) {
  const router = useRouter(), [events, setEvents] = useState<CalEvent[]>([]), [loading, setLoading] = useState(!disabled), [error, setError] = useState(false);
  const sequence = useRef(0), alive = useRef(true), controller = useRef<AbortController | null>(null);
  const load = useCallback(async () => {
    if (disabled || !alive.current) return;
    const seq = ++sequence.current; controller.current?.abort(); const read = new AbortController(); controller.current = read;
    try {
      const page = await request(`/api/events?${new URLSearchParams({ scope: "upcoming", timezone })}`, "GET", undefined, read.signal) as EventPage;
      if (alive.current && seq === sequence.current) { setEvents(page.events); setError(false); }
    } catch (failure) {
      if (failure instanceof EventError && failure.status === 401) router.replace("/");
      if (alive.current && seq === sequence.current) setError(true);
    } finally { if (alive.current && seq === sequence.current) setLoading(false); }
  }, [timezone, disabled, router]);
  useEffect(() => {
    alive.current = true; void load();
    const sync = () => { if (document.visibilityState === "visible" && navigator.onLine) void load(); };
    document.addEventListener("visibilitychange", sync); window.addEventListener("online", sync); window.addEventListener("studydesk-events-change", sync); window.addEventListener("studydesk-subjects-change", sync);
    const channel = typeof BroadcastChannel !== "undefined" && !disabled ? new BroadcastChannel("studydesk-events") : null; if (channel) channel.onmessage = sync;
    return () => { alive.current = false; sequence.current++; controller.current?.abort(); channel?.close(); document.removeEventListener("visibilitychange", sync); window.removeEventListener("online", sync); window.removeEventListener("studydesk-events-change", sync); window.removeEventListener("studydesk-subjects-change", sync); };
  }, [load, disabled]);
  return { events, loading, error };
}
