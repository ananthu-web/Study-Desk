"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { FocusAction, FocusState, TaskStart } from "./types";

type Store = { data: FocusState | null; receivedAt: number; error: string; loading: boolean; busy: boolean; preview: boolean; refresh: () => Promise<void>; command: (action: FocusAction, subjectId?: string) => Promise<boolean>; startTask: (task: TaskStart) => Promise<boolean>; saveGoal: (minutes: number) => Promise<boolean>; saveSettings: (changes: { goalMinutes?: number; studyMinutes?: number; breakMinutes?: number; timezone?: string }) => Promise<boolean> };
const Context = createContext<Store | null>(null);
export function useFocus() { const value = useContext(Context); if (!value) throw new Error("FocusProvider is required."); return value; }
class FocusRequestError extends Error { constructor(message: string, public status: number) { super(message); } }
function timezone() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return "UTC"; } }
async function request(method = "GET", body?: unknown, signal?: AbortSignal): Promise<FocusState> {
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 20000);
  const abort = () => controller.abort(); signal?.addEventListener("abort", abort, { once: true });
  if (signal?.aborted) controller.abort();
  try {
    const response = await fetch(`/api/focus?timezone=${encodeURIComponent(timezone())}`, { method, cache: "no-store", signal: controller.signal, headers: { "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new FocusRequestError(data?.message || "Your timer couldn’t sync. Try again.", response.status);
    return data as FocusState;
  } finally { clearTimeout(timeout); signal?.removeEventListener("abort", abort); }
}
export function FocusProvider({ children, userId, preview }: { children: ReactNode; userId?: string; preview: boolean }) {
  const router = useRouter();
  const [data, setData] = useState<FocusState | null>(null), [receivedAt, setReceivedAt] = useState(0), [error, setError] = useState(""), [loading, setLoading] = useState(!preview), [busy, setBusy] = useState(false);
  const readAbort = useRef<AbortController | null>(null);
  const current = useRef(data), busyRef = useRef(false), generation = useRef(0), alive = useRef(true), flight = useRef<Promise<void> | null>(null), channel = useRef<BroadcastChannel | null>(null), startRequest = useRef<{ subjectId: string; requestId: string } | null>(null);
  const taskStartRequest = useRef<{ key: string; requestId: string } | null>(null);
  const apply = useCallback((state: FocusState) => { if (!alive.current) return; current.current = state; setData(state); setReceivedAt(Date.now()); setLoading(false); }, []);
  const failure = useCallback((err: unknown) => { if (!alive.current) return; if (err instanceof FocusRequestError && err.status === 401) router.replace("/"); setError(err instanceof FocusRequestError ? err.message : "Your timer is not synced. Check your connection, then retry."); }, [router]);
  const refresh = useCallback(async () => {
    if (preview || busyRef.current || !alive.current) return;
    if (flight.current) return flight.current;
    const version = generation.current;
    const controller = new AbortController(); readAbort.current = controller;
    const task = (async () => { try { const state = await request("GET", undefined, controller.signal); if (version === generation.current) { apply(state); if (alive.current) setError(""); } } catch (err) { if (version === generation.current) failure(err); } finally { if (alive.current && version === generation.current) setLoading(false); } })();
    flight.current = task;
    await task; if (flight.current === task) flight.current = null;
  }, [preview, apply, failure]);
  const change = useCallback(async (method: string, body: unknown) => {
    if (preview || busyRef.current || !alive.current) return false;
    busyRef.current = true; setBusy(true); generation.current++; readAbort.current?.abort(); flight.current = null;
    try { apply(await request(method, body)); setError(""); startRequest.current = null; taskStartRequest.current = null; channel.current?.postMessage("updated"); window.dispatchEvent(new Event("studydesk-study-updated")); window.dispatchEvent(new Event("studydesk-plans-change")); return true; }
    catch (err) { busyRef.current = false; await refresh(); failure(err); return false; }
    finally { busyRef.current = false; if (alive.current) setBusy(false); }
  }, [preview, apply, refresh, failure]);
  const command = useCallback(async (action: FocusAction, subjectId?: string) => {
    if (action === "start") {
      if (!subjectId) return false;
      if (startRequest.current?.subjectId !== subjectId) startRequest.current = { subjectId, requestId: crypto.randomUUID() };
      return change("POST", { action, ...startRequest.current });
    }
    if (action === "continue-later") {
      const pending = current.current?.pendingTask; if (!pending) return false;
      return change("POST", { action, sessionId: pending.sessionId, version: pending.sessionVersion });
    }
    const active = current.current?.active; if (!active) return false;
    return change("POST", { action, sessionId: active.id, version: active.version });
  }, [change]);
  const startTask = useCallback((task: TaskStart) => {
    const key = JSON.stringify(task);
    if (taskStartRequest.current?.key !== key) taskStartRequest.current = { key, requestId: crypto.randomUUID() };
    return change("POST", { action: "start", ...task, requestId: taskStartRequest.current.requestId });
  }, [change]);
  const saveGoal = useCallback((minutes: number) => change("PATCH", { goalMinutes: minutes, timezone: current.current?.settings.timezone || timezone() }), [change]);
  const saveSettings = useCallback((changes: { goalMinutes?: number; studyMinutes?: number; breakMinutes?: number; timezone?: string }) => change("PATCH", changes), [change]);
  useEffect(() => {
    alive.current = true;
    void refresh();
    const sync = () => { if (document.visibilityState === "visible") void refresh(); };
    const offline = () => setError("You’re offline. The timer keeps its saved schedule; reconnect to sync or change it.");
    document.addEventListener("visibilitychange", sync); window.addEventListener("focus", sync); window.addEventListener("pageshow", sync); window.addEventListener("online", sync); window.addEventListener("offline", offline); window.addEventListener("studydesk-subjects-change", sync); window.addEventListener("studydesk-plans-change", sync);
    const plansChannel = !preview && typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("studydesk-plans") : null;
    if (plansChannel) plansChannel.onmessage = sync;
    if (!preview && typeof BroadcastChannel !== "undefined") { channel.current = new BroadcastChannel(`studydesk-focus-${userId || "session"}`); channel.current.onmessage = sync; }
    return () => { plansChannel?.close(); alive.current = false; generation.current++; readAbort.current?.abort(); flight.current = null; channel.current?.close(); channel.current = null; document.removeEventListener("visibilitychange", sync); window.removeEventListener("focus", sync); window.removeEventListener("pageshow", sync); window.removeEventListener("online", sync); window.removeEventListener("offline", offline); window.removeEventListener("studydesk-subjects-change", sync); window.removeEventListener("studydesk-plans-change", sync); };
  }, [preview, userId, refresh]);
  useEffect(() => {
    if (preview) return;
    const interval = setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, data?.active?.status === "running" ? 15000 : 60000);
    return () => clearInterval(interval);
  }, [preview, data?.active?.status, refresh]);
  useEffect(() => {
    if (!data?.active?.endsAt || data.active.status !== "running") return;
    const estimatedNow = data.serverNow + Math.max(0, Date.now() - receivedAt);
    const timer = setTimeout(() => { if (document.visibilityState === "visible") void refresh(); }, Math.max(250, data.active.endsAt - estimatedNow + 100));
    return () => clearTimeout(timer);
  }, [data, receivedAt, refresh]);
  useEffect(() => {
    if (!data) return;
    const estimatedNow = data.serverNow + Math.max(0, Date.now() - receivedAt);
    const timer = setTimeout(() => { if (document.visibilityState === "visible") void refresh(); }, Math.max(250, data.today.endsAt - estimatedNow + 100));
    return () => clearTimeout(timer);
  }, [data, receivedAt, refresh]);
  return <Context.Provider value={{ data, receivedAt, error, loading, busy, preview, refresh, command, startTask, saveGoal, saveSettings }}>{children}</Context.Provider>;
}
