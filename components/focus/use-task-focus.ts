"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { TaskFocusInfo } from "./types";
import type { CompletionOptions } from "@/components/planner/use-plans";
async function request(url: string, method = "GET", body?: unknown, signal?: AbortSignal) {
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 20000);
  const abort = () => controller.abort(); signal?.addEventListener("abort", abort, { once: true });
  if (signal?.aborted) controller.abort();
  try {
    const response = await fetch(url, { method, signal: controller.signal, cache: "no-store", ...(body ? { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } } : {}) });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.message || "This task couldn’t sync. Try again.");
    return data;
  } finally { clearTimeout(timeout); signal?.removeEventListener("abort", abort); }
}
export function useTaskFocus(taskId: string | null, revision: unknown, refreshFocus: () => Promise<void>, preview: boolean) {
  const [saved, setSaved] = useState<{ id: string; info: TaskFocusInfo } | null>(null), [error, setError] = useState(""), [actionError, setActionError] = useState(""), [loading, setLoading] = useState(false), [busy, setBusy] = useState(false), [reload, setReload] = useState(0);
  const mutation = useRef(false), alive = useRef(true);
  useEffect(() => { setActionError(""); }, [taskId]);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    if (!taskId || preview) return;
    let current = true; const controller = new AbortController(); setLoading(true); setError("");
    request(`/api/plans/${taskId}/focus`, "GET", undefined, controller.signal).then(info => { if (current) setSaved({ id: taskId, info }); }).catch(error => { if (current) setError(error instanceof Error && error.name !== "AbortError" ? error.message : "Your task is not synced. Reconnect and retry."); }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; controller.abort(); };
  }, [taskId, revision, reload, preview]);
  const complete = useCallback(async (id: string, version: number, options?: CompletionOptions) => {
    if (preview || mutation.current) return false;
    mutation.current = true; setBusy(true); setActionError("");
    try {
      await request(`/api/plans/${id}`, "PATCH", { completed: true, version, ...options });
      const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("studydesk-plans") : null; channel?.postMessage("updated"); channel?.close();
      window.dispatchEvent(new Event("studydesk-plans-change"));
      await refreshFocus(); if (alive.current) setReload(n => n + 1); return true;
    } catch (error) { if (alive.current) { setActionError(error instanceof Error ? error.message : "Couldn’t save this task. Reconnect and retry."); setReload(n => n + 1); } await refreshFocus(); return false; }
    finally { mutation.current = false; if (alive.current) setBusy(false); }
  }, [preview, refreshFocus]);
  return { info: taskId && saved?.id === taskId ? saved.info : null, loading: !!taskId && (loading || saved?.id !== taskId && !error), error: taskId ? actionError || error : "", busy, retry: () => { setActionError(""); setReload(n => n + 1); }, complete };
}
