"use client";

import { useCallback, useEffect, useState } from "react";
import { CircleCheck, X } from "lucide-react";
import "./task-completion-toast.css";

type Celebration = { key: string; title: string };

export function useTaskCelebration() {
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const dismiss = useCallback(() => setCelebration(null), []);
  const celebrate = useCallback((title: string) => setCelebration({ key: crypto.randomUUID(), title }), []);
  useEffect(() => {
    if (!celebration) return;
    const timeout = setTimeout(dismiss, 4000);
    return () => clearTimeout(timeout);
  }, [celebration, dismiss]);
  return { celebration, celebrate, dismiss };
}

export function TaskCompletionToast({ celebration, onDismiss }: { celebration: Celebration | null; onDismiss: () => void }) {
  return <div className="task-completion-region" role="status" aria-live="polite" aria-atomic="true">
    {celebration && <div className="task-completion-card" key={celebration.key}>
      <span className="task-completion-mark" aria-hidden="true"><CircleCheck size={30} strokeWidth={1.7} /></span>
      <div className="task-completion-copy"><p className="task-completion-heading">Congratulations!</p><strong title={celebration.title}>{celebration.title}</strong><p className="task-completion-message">Task complete—one more step forward.</p></div>
      <button type="button" onClick={onDismiss} aria-label="Dismiss congratulations"><X size={18} /></button>
    </div>}
  </div>;
}
