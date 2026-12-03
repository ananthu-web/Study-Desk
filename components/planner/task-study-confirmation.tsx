"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { ActiveFocus } from "@/components/focus/types";
import type { CompletionOptions } from "./use-plans";
export function linkedStudy(active: ActiveFocus | null | undefined, taskId: string) {
  return active?.taskId === taskId && active.phase === "study" && (active.status === "running" || active.status === "paused") ? active : null;
}
export function TaskStudyConfirmation({ title, active, busy, error, onConfirm, onClose }: { title: string | null; active: ActiveFocus | null | undefined; busy: boolean; error?: string; onConfirm: (options?: CompletionOptions) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (title !== null && !dialog.current?.open) dialog.current?.showModal(); else if (title === null) dialog.current?.close(); }, [title]);
  return <dialog ref={dialog} className="desk-dialog task-study-dialog" aria-labelledby="task-study-title" onCancel={event => { if (busy) event.preventDefault(); else onClose(); }}>
    <button className="desk-dialog-close desk-icon-button" aria-label="Close completion confirmation" disabled={busy} onClick={onClose}><X size={18} /></button>
    <p className="desk-kicker">A LITTLE PROGRESS, KEPT</p><h2 id="task-study-title">Ready to call it complete?</h2><p>{title}</p><p>Your study block will end and its study time will be saved with this task. Pauses and breaks never count.</p>
    {error && <p className="field-error" role="alert">{error}</p>}
    <div className="task-study-dialog-actions"><button className="desk-outline-button" disabled={busy} onClick={onClose}>Keep studying</button><button className="desk-primary" disabled={busy} onClick={() => onConfirm(active ? { endStudy: true, sessionId: active.id, sessionVersion: active.version } : undefined)}>{busy ? "Saving…" : "Save study time and complete task"}</button></div>
  </dialog>;
}
