"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { PlanPage, PlanTask, TaskInput } from "./types";
class PlanError extends Error { constructor(message: string, public status: number) { super(message); } }
async function request(url: string, method = "GET", body?: unknown, signal?: AbortSignal) {
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 20000);
  const abort = () => controller.abort(); signal?.addEventListener("abort", abort, { once: true }); if (signal?.aborted) controller.abort();
  try {
    const response = await fetch(url, { method, signal: controller.signal, cache: "no-store", ...(body ? { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } } : {}) });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new PlanError(data?.message || "Your planner couldn’t sync. Try again.", response.status);
    return data;
  } finally { clearTimeout(timeout); signal?.removeEventListener("abort", abort); }
}
export type CompletionOptions = { endStudy: true; sessionId: string; sessionVersion: number };
export function usePlans(from: string, to: string, timezone: string, preview = false, rangeOnly = false) {
  const router = useRouter(), key = `${from}/${to}/${timezone}/${rangeOnly}`;
  const [state, setState] = useState<{ key: string; page: PlanPage }>({ key: "", page: { tasks: [], cursor: null } }), [loading, setLoading] = useState(!preview), [error, setError] = useState(""), [busy, setBusy] = useState(false), [online, setOnline] = useState(true);
  const sequence = useRef(0), controller = useRef<AbortController | null>(null), mutation = useRef(false), alive = useRef(true), pageRef = useRef(state);
  pageRef.current = state;
  const explain = useCallback((error: unknown) => { if (error instanceof PlanError && error.status === 401) router.replace("/"); return error instanceof PlanError ? error.message : "Your planner couldn’t sync. Check your connection and retry."; }, [router]);
  const load = useCallback(async (append = false) => {
    if (preview || !alive.current) return;
    const current = pageRef.current, cursor = append && current.key === key ? current.page.cursor : null;
    if (append && !cursor) return;
    const seq = ++sequence.current; controller.current?.abort(); const read = new AbortController(); controller.current = read; setLoading(true);
    try {
      const query = new URLSearchParams({ from, to, timezone, ...(rangeOnly ? { scope: "range" } : {}), ...(cursor ? { cursor } : {}) });
      const page = await request(`/api/plans?${query}`, "GET", undefined, read.signal) as PlanPage;
      if (!alive.current || seq !== sequence.current) return;
      setState(previous => ({ key, page: { ...page, tasks: append && previous.key === key ? [...new Map([...previous.page.tasks, ...page.tasks].map(task => [task.id, task])).values()] : page.tasks } })); setError("");
    } catch (error) { if (alive.current && seq === sequence.current) setError(explain(error)); }
    finally { if (alive.current && seq === sequence.current) setLoading(false); }
  }, [from, to, timezone, key, preview, rangeOnly, explain]);
  useEffect(() => { alive.current = true; void load(); return () => { alive.current = false; sequence.current++; controller.current?.abort(); }; }, [load]);
  useEffect(() => {
    const sync = () => { setOnline(navigator.onLine); if (document.visibilityState === "visible" && navigator.onLine && !mutation.current) void load(); };
    const offline = () => setOnline(false); setOnline(navigator.onLine);
    document.addEventListener("visibilitychange", sync); window.addEventListener("online", sync); window.addEventListener("offline", offline); window.addEventListener("studydesk-plans-change", sync); window.addEventListener("studydesk-subjects-change", sync);
    const channel = typeof BroadcastChannel !== "undefined" && !preview ? new BroadcastChannel("studydesk-plans") : null; if (channel) channel.onmessage = sync;
    return () => { channel?.close(); document.removeEventListener("visibilitychange", sync); window.removeEventListener("online", sync); window.removeEventListener("offline", offline); window.removeEventListener("studydesk-plans-change", sync); window.removeEventListener("studydesk-subjects-change", sync); };
  }, [load, preview]);
  const latestLoad = useRef(load); latestLoad.current = load;
  const change = useCallback(async (method: string, task: PlanTask | null, body: unknown) => {
    if (preview || mutation.current) return false;
    if (!navigator.onLine) { setError("You’re offline. Reconnect before changing a task."); return false; }
    mutation.current = true; setBusy(true); sequence.current++; controller.current?.abort();
    try {
      await request(task ? `/api/plans/${task.id}` : "/api/plans", method, body);
      await latestLoad.current();
      if (alive.current) {
        const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("studydesk-plans") : null; channel?.postMessage("updated"); channel?.close();
        window.dispatchEvent(new Event("studydesk-plans-change"));
      }
      return true;
    } catch (error) { const message = explain(error); await latestLoad.current(); if (alive.current) setError(message); return false; }
    finally { mutation.current = false; if (alive.current) setBusy(false); }
  }, [preview, explain]);
  return { tasks: state.key === key ? state.page.tasks : [], cursor: state.key === key ? state.page.cursor : null, loading: !preview && (loading || state.key !== key && !error), error, busy, online, refresh: () => load(), more: () => load(true),
    save: (task: PlanTask | null, body: TaskInput, requestId: string) => change(task ? "PATCH" : "POST", task, { ...body, ...(task ? { version: task.version } : { requestId }) }),
    complete: (task: PlanTask, options?: CompletionOptions) => change("PATCH", task, { completed: !task.completed, version: task.version, ...options }),
    reschedule: (task: PlanTask, dueDate: string) => change("PATCH", task, { dueDate, version: task.version }),
    remove: (task: PlanTask) => change("DELETE", task, { version: task.version }),
  };
}
