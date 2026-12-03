"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useSearchParams } from "next/navigation";
import { Pause, Play, Square, SkipForward, Maximize2, Minimize2, RotateCw, Coffee, Timer, Target, Pencil, ChevronDown } from "lucide-react";
import { StudyBook } from "@/components/study-book";
import { PageHero } from "@/components/dashboard/page-hero";
import { exampleSubjects } from "@/components/subjects/subject-data";
import { useFocus } from "./focus-provider";
import { useScreenAwake } from "./use-screen-awake";
import { useTaskFocus } from "./use-task-focus";
import { TaskStudyConfirmation, linkedStudy } from "@/components/planner/task-study-confirmation";
import type { CompletionOptions } from "@/components/planner/use-plans";
import { TaskCompletionToast, useTaskCelebration } from "@/components/planner/task-completion-toast";
import "./focus.css";

export function timeLabel(seconds: number) {
  const value = Math.max(0, Math.floor(seconds));
  if (value < 60) return `${value}s`;
  return `${Math.floor(value / 3600) ? `${Math.floor(value / 3600)}h ` : ""}${Math.floor(value % 3600 / 60)}m`;
}
function clock(milliseconds: number) { const seconds = Math.max(0, Math.ceil(milliseconds / 1000)); return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`; }
export function FocusSection({ base = "/dashboard" }: { base?: string }) {
  const { data, receivedAt, loading, error, busy, preview, refresh, command, startTask, saveGoal } = useFocus();
  const query = useSearchParams(), initial = query.get("subject"), requestedTask = query.get("task");
  const screenAwake = useScreenAwake();
  const [selected, setSelected] = useState(""), [tick, setTick] = useState(Date.now()), [immersive, setImmersive] = useState(false), [goal, setGoal] = useState("120"), [goalError, setGoalError] = useState("");
  const subjects = preview ? exampleSubjects : data?.subjects || [], active = data?.active;
  const taskId = requestedTask || (active?.status !== "ready" ? active?.taskId : null) || data?.pendingTask?.taskId || null;
  const taskFocus = useTaskFocus(taskId, data, refresh, preview), info = taskFocus.info;
  const [mode, setMode] = useState<"task" | "pomodoro">("task"), [confirmTask, setConfirmTask] = useState<{ id: string; title: string; version: number } | null>(null);
  const celebration = useTaskCelebration();
  useEffect(() => { setMode("task"); setSelected(""); }, [taskId]);
  async function finishTask(task: { id: string; title: string; version: number }, options?: CompletionOptions) {
    if (!options && linkedStudy(data?.active, task.id)) { setConfirmTask(task); return; }
    if (await taskFocus.complete(task.id, task.version, options)) { setConfirmTask(null); celebration.celebrate(task.title); }
  }
  const timerRef = useRef<HTMLElement>(null), appliedInitial = useRef<string | null>(null);
  useEffect(() => { if (data?.settings.goalMinutes) setGoal(String(data.settings.goalMinutes)); }, [data?.settings.goalMinutes]);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (initial && initial !== appliedInitial.current && subjects.some(s => s.id === initial)) { appliedInitial.current = initial; setSelected(initial); }
    else if (!taskId) setSelected(current => subjects.some(s => s.id === current) ? current : subjects[0]?.id || "");
  }, [data?.subjects, preview, initial, taskId]);
  useEffect(() => { const update = () => { if (document.visibilityState === "visible") setTick(Date.now()); }; update(); const timer = setInterval(update, 1000); document.addEventListener("visibilitychange", update); return () => { clearInterval(timer); document.removeEventListener("visibilitychange", update); }; }, []);
  useEffect(() => {
    const app = timerRef.current?.closest<HTMLElement>(".desk-app");
    if (app) app.dataset.focusMode = String(immersive);
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setImmersive(false); };
    document.addEventListener("keydown", escape);
    return () => { if (app) delete app.dataset.focusMode; document.removeEventListener("keydown", escape); };
  }, [immersive]);
  const studyMinutes = data?.settings.studyMinutes ?? 45, breakMinutes = data?.settings.breakMinutes ?? 10, idleClock = clock(info?.taskBlockMs && mode === "task" && !info.task.completed ? info.taskBlockMs : studyMinutes * 60000);
  const running = active?.status === "running", paused = active?.status === "paused", ready = active?.status === "ready", onBreak = active?.phase === "break";
  const serverNow = data ? data.serverNow + Math.max(0, tick - receivedAt) : tick;
  const remaining = running && active?.endsAt ? Math.max(0, active.endsAt - serverNow) : active?.remainingMs ?? (info?.taskBlockMs && mode === "task" && !info.task.completed ? info.taskBlockMs : studyMinutes * 60000);
  const total = active && !ready ? active.totalMs : (onBreak ? breakMinutes : studyMinutes) * 60000, progress = active && !ready ? Math.max(0, Math.min(1, 1 - remaining / total)) : 0;
  const totalSeconds = data?.today.totalSeconds || 0, target = data?.settings.goalMinutes || 120;
  const chosen = active && !ready ? active.subjectId : info?.task.subjectId || selected;
  const chosenName = active && !ready ? active.subjectName : subjects.find(s => s.id === chosen)?.name;
  const blocked = busy || taskFocus.busy || (!preview && (loading || !data || !!error));
  const conflict = !!active && !ready && !!requestedTask && active.taskId !== requestedTask;
  const pendingChoice = data?.pendingTask;
  const waitingForTask = !!taskId && !info && (!active || ready);
  const taskBlocked = !!taskId && (taskFocus.loading || !info || !!taskFocus.error || info.task.completed || conflict);
  const activeTask = active?.taskId && !ready;
  const displayedTask = activeTask ? active.taskTitle : info?.task.title;
  const taskStudied = activeTask ? (active.taskStudiedMs || 0) + (running && !onBreak ? Math.max(0, Math.min(serverNow - (data?.serverNow || serverNow), active.remainingMs)) : 0) : info?.studiedMs || 0;
  const taskEstimate = activeTask ? active.taskEstimateMinutes : info?.task.minutes;
  const summaryReady = preview || !!data, dailyPercent = Math.min(100, Math.round(totalSeconds / (target * 60) * 100));
  const subjectProgress = data?.today.subjects || (preview ? exampleSubjects.map(subject => ({ subjectId: subject.id, name: subject.name, seconds: 0, goalMinutes: subject.goal })) : []);
  return <>
    <div className="focus-hero"><PageHero><div className="desk-heading"><div><p className="desk-kicker">ONE THING AT A TIME</p><h1>Find your focus.</h1><p>A little space. One subject. One good session.</p></div></div></PageHero></div>
    <div className="desk-sheet focus-sheet">
      {preview && <p className="focus-notice">Design preview · sign in to run a saved timer.</p>}
      {error && <div className="focus-notice is-error" role="alert"><p>{error}</p><button className="desk-outline-button" onClick={() => void refresh()} disabled={busy}><RotateCw size={16} />Sync now</button></div>}
      <section ref={timerRef} className={`focus-card${onBreak && !ready ? " is-break" : ""}`} data-state={ready ? "ready" : paused ? "paused" : running ? "running" : "idle"} aria-labelledby="focus-title">
        <div className="focus-card-top"><span className="focus-phase">{onBreak && !ready ? <Coffee size={16} /> : <Timer size={16} />}{ready ? "Ready when you are" : paused ? "Paused" : onBreak ? "A little breathing room" : "Study time"}</span><button type="button" className="desk-icon-button" aria-label={immersive ? "Leave Focus Mode" : "Enter Focus Mode"} onClick={() => setImmersive(v => !v)}>{immersive ? <Minimize2 size={19} /> : <Maximize2 size={19} />}</button></div>
        {taskId && <div className="focus-task-context">
          <p className="desk-kicker">{activeTask ? "STUDYING YOUR TASK" : "FROM YOUR PLANNER"}</p>
          {taskFocus.loading && !info && <p role="status">Opening your task…</p>}
          {displayedTask && <h2>{displayedTask}</h2>}
          {(info || activeTask) && <p>Time on this task · {timeLabel(taskStudied / 1000)} studied{taskEstimate ? ` · ${timeLabel(taskEstimate * 60)} estimated` : " · No time estimate"}</p>}
          {taskFocus.error && <div role="alert"><p>{taskFocus.error}</p><button className="desk-outline-button" disabled={taskFocus.busy} onClick={taskFocus.retry}>Retry task</button></div>}
          {conflict && <p className="focus-task-warning" role="status">You opened “{info?.task.title || "another task"}”. Your existing {active?.taskTitle ? `task “${active.taskTitle}”` : "subject session"} is still open. Resume it below, or end it before studying this task.</p>}
          {info?.task.completed && <p>This task is complete. Reopen it in <Link href={base + "/planner"}>Planner</Link> to study it again.</p>}
          {info && !info.task.completed && (!active || ready) && <>
            <div className="focus-task-modes" role="group" aria-label="Task timer mode"><button aria-pressed={mode === "task" && !!info.taskBlockMs} disabled={!info.taskBlockMs || blocked} onClick={() => setMode("task")}>Task time{info.taskBlockMs ? ` · ${clock(info.taskBlockMs)}` : ""}</button><button aria-pressed={mode === "pomodoro" || !info.taskBlockMs} disabled={blocked} onClick={() => setMode("pomodoro")}>Pomodoro · {studyMinutes}m</button></div>
            <p className="focus-hint">{info.taskBlockMs ? info.remainingEstimateMs! > 180 * 60000 ? `3h this session · ${timeLabel(info.remainingEstimateMs! / 1000)} estimated remaining. Start each new block when you’re ready.` : "Task time uses your estimated time left. Your saved timer settings stay the same." : info.task.minutes ? "Estimate reached. You can keep studying with Pomodoro; completion is your choice." : "No estimate yet. This session will use your saved Pomodoro length."}</p>
            {!info.task.subjectId && <p className="focus-hint">Choose a subject for this session. Your personal task stays unchanged.</p>}
          </>}
          {activeTask && info && active.taskId === info.task.id && (info.task.minutes !== active.taskEstimateMinutes || info.task.subjectId !== active.taskSubjectId || info.task.title !== active.taskTitle) && <p className="focus-hint">Your task changed. This session keeps its original subject and duration; changes apply next time.</p>}
          {(activeTask || requestedTask) && <Link className="desk-text-action" href={base + "/planner"}>Back to Planner</Link>}
        </div>}
        <h2 id="focus-title">{chosenName || "Make room for one good session."}</h2>
        <div className="focus-dial">
          <svg className="focus-dial-art" viewBox="0 0 280 280" fill="none" aria-hidden="true">
            <circle className="focus-dial-outline" cx="140" cy="140" r="137" />
            <circle className="focus-dial-track" cx="140" cy="140" r="126" />
            <circle className="focus-dial-progress" cx="140" cy="140" r="126" pathLength="100" strokeDasharray="100 100" strokeDashoffset={progress * 100} transform="rotate(-90 140 140)" />
            {Array.from({ length: 12 }, (_, index) => <line className="focus-dial-tick" key={index} x1="140" y1="29" x2="140" y2={index % 3 === 0 ? 35 : 32} transform={`rotate(${index * 30} 140 140)`} />)}
          </svg>
          <div className="focus-dial-centre">
            <span className="focus-dial-eyebrow">{ready ? "A FRESH START" : paused ? "TAKE YOUR TIME" : onBreak ? "BREATHE A LITTLE" : "ONE THING AT A TIME"}</span>
            <div className="focus-clock" role="timer" aria-live="off" aria-label={waitingForTask ? "Opening task duration" : `${ready ? idleClock : clock(remaining)} remaining`}>{waitingForTask ? "—:—" : ready ? idleClock : clock(remaining)}</div>
            <span className="focus-dial-caption">{taskId ? "This session · " : ""}{paused ? "Timer paused" : ready ? "Minutes of possibility" : onBreak ? "Break remaining" : "Study remaining"}</span>
          </div>
        </div>
        <p className="focus-status" role="status">{ready ? "Study saved. Start again when you’re ready." : running ? onBreak ? "Rest a little. Break time doesn’t count as studying." : "One small step, with your full attention." : paused ? "Take your time. Paused minutes won’t be counted." : "Choose a subject and settle in."}</p>
        <div className="focus-choice"><label htmlFor="focus-subject">Your subject</label><select id="focus-subject" value={chosen} disabled={busy || !!active && !ready || !!info?.task.subjectId} onChange={event => setSelected(event.target.value)}>{(taskId && !info?.task.subjectId || !subjects.length) && <option value="">{subjects.length ? "Choose a subject for this session" : ""}{!subjects.length ? loading ? "Opening subjects…" : "Create a subject first" : ""}</option>}{active && !subjects.some(s => s.id === active.subjectId) && !ready && <option value={active.subjectId}>{active.subjectName}</option>}{subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></div>
        <div className="focus-actions">
          <div className="focus-primary-action">{!active || ready ? <button className="desk-primary" disabled={blocked || preview || !chosen || taskBlocked || !!pendingChoice} onClick={() => { if (info) void startTask({ taskId: info.task.id, taskVersion: info.task.version, timingMode: mode === "task" && info.taskBlockMs ? "task" : "pomodoro", subjectId: chosen }); else void command("start", chosen); }}><Play size={18} fill="currentColor" />{busy ? "Starting…" : info ? "Study task" : ready ? "Start next session" : "Start studying"}</button> : <button className="desk-primary" disabled={blocked} onClick={() => void command(paused ? "resume" : "pause")}>{paused ? <Play size={18} /> : <Pause size={18} />}{busy ? "Saving…" : paused ? "Resume" : "Pause"}</button>}</div>
          {active && <div className="focus-secondary-actions">
          {active && <button className="desk-outline-button" disabled={blocked} onClick={() => void command("end")}><Square size={16} />End session</button>}
          {onBreak && !ready && <button className="desk-text-action" disabled={blocked} onClick={() => void command("skip-break")}><SkipForward size={17} />Skip break</button>}
          </div>}
        </div>
        {pendingChoice && <div className="focus-task-finish" role="status"><p className="desk-kicker">STUDY TIME SAVED</p><h3>{pendingChoice.title}</h3><p>Is this task finished, or would you like to come back to it?</p><div><button className="desk-primary" disabled={blocked} onClick={() => void finishTask({ id: pendingChoice.taskId, title: pendingChoice.title, version: pendingChoice.taskVersion })}>Mark complete</button><button className="desk-outline-button" disabled={blocked} onClick={() => void command("continue-later")}>Continue later</button></div></div>}
        {!pendingChoice && info && !info.task.completed && activeTask && active.taskId === info.task.id && <button className="desk-text-action focus-complete-task" disabled={blocked} onClick={() => void finishTask(info.task)}>Complete task</button>}
        {!subjects.length && !loading && !preview && <Link className="desk-text-action" href={base + "/subjects"}>Add your first subject</Link>}
        <div className="focus-footer"><span>{activeTask ? `${active.timingMode === "task" ? "Task time" : "Pomodoro"} · ${(active.breakDurationMs ?? breakMinutes * 60000) / 60000} min break` : `${studyMinutes} min study · ${breakMinutes} min break`}</span><button className="desk-text-action" onClick={() => setImmersive(v => !v)}>{immersive ? "Leave Focus Mode" : "Distraction-free view"}</button></div>
        <div className="focus-awake-control"><label className="focus-awake"><input type="checkbox" checked={screenAwake.requested} disabled={screenAwake.supported !== true} aria-describedby="screen-awake-status" onChange={event => screenAwake.change(event.target.checked)} /><span>Keep screen on</span></label><p id="screen-awake-status" className="focus-hint focus-awake-note" role="status" aria-live="polite">{screenAwake.message}</p></div>
      </section>
      <section className="focus-secondary focus-summary" aria-labelledby="focus-progress">
        <div className="desk-section-heading"><div><p className="desk-kicker">SMALL STEPS, SAVED</p><h2 id="focus-progress">Your day, so far.</h2></div><span className="focus-today-label">Today</span></div>
        <div className="focus-day-total">
          <div className="focus-day-reading"><span><Target size={14} aria-hidden="true" />Study time</span><strong>{summaryReady ? timeLabel(totalSeconds) : "—"}</strong><small>{summaryReady ? `of your ${timeLabel(target * 60)} daily goal` : error ? "Progress couldn’t sync" : "Opening your progress…"}</small></div>
          <span className="desk-ring focus-day-ring" style={{ "--p": dailyPercent } as CSSProperties} role="progressbar" aria-label="Daily study goal" aria-valuemin={0} aria-valuemax={100} aria-valuenow={summaryReady ? dailyPercent : undefined} aria-valuetext={summaryReady ? `${timeLabel(totalSeconds)} of ${timeLabel(target * 60)}` : "Progress not available yet"}><b>{summaryReady ? `${dailyPercent}%` : "—"}</b></span>
          <p>{!summaryReady ? "Your saved study time will appear here." : Math.max(0, target * 60 - totalSeconds) ? `${timeLabel(Math.max(0, target * 60 - totalSeconds))} of possibility ahead.` : "Daily goal reached. A little progress, saved."}</p>
        </div>
        <details className="focus-goal-editor"><summary><Pencil size={16} aria-hidden="true" /><span>Edit daily goal</span><small>{timeLabel(target * 60)}</small><ChevronDown size={15} aria-hidden="true" /></summary>
          <form className="focus-goal-form" onSubmit={async event => { event.preventDefault(); const value = Number(goal); if (!Number.isInteger(value) || value < 15 || value > 720) { setGoalError("Use 15–720 whole minutes."); return; } setGoalError(""); if (!await saveGoal(value)) setGoalError("Your goal couldn’t save. Check your connection and try again."); }}><label htmlFor="focus-goal">Daily goal <span>(minutes)</span></label><div><input id="focus-goal" type="number" min="15" max="720" step="1" inputMode="numeric" value={goal} onChange={e => setGoal(e.target.value)} disabled={preview || busy} /><button className="desk-outline-button" disabled={preview || busy || loading || !data}>{busy ? "Saving…" : "Save goal"}</button></div>{goalError && <p role="alert">{goalError}</p>}</form>
        </details>
        <div className="focus-subject-progress">{subjectProgress.length > 0 && <h3>One subject at a time.</h3>}{subjectProgress.map(subject => {
          const colour = subjects.find(item => item.id === subject.subjectId)?.colour;
          return <div className={`focus-subject-row${colour ? ` subject-colour-${colour}` : ""}`} key={subject.subjectId}>
            <span className="focus-subject-symbol"><StudyBook size={19} aria-hidden="true" /></span><span className="focus-subject-copy"><strong>{subject.name}</strong><small>{subject.goalMinutes ? `${timeLabel(subject.goalMinutes * 60)} daily intention` : "At your own pace"}</small></span><b>{timeLabel(subject.seconds)}</b>
            {subject.goalMinutes && <progress className="focus-subject-track" aria-label={`${subject.name} daily goal`} value={Math.min(subject.seconds, subject.goalMinutes * 60)} max={subject.goalMinutes * 60} />}
          </div>;
        })}</div>
        <p className="focus-hint focus-day-timezone">Your day follows {data?.settings.timezone || "your device timezone"}. Only study time counts.</p>
      </section>
      <section className="focus-secondary focus-history" aria-labelledby="focus-history-title"><div className="desk-section-heading"><div><p className="desk-kicker">A LITTLE PROGRESS, KEPT</p><h2 id="focus-history-title">Recent focus.</h2></div><span className="focus-history-mark"><Timer size={17} aria-hidden="true" /></span></div>
        {!data?.recent.length ? <div className="focus-history-empty"><span><StudyBook size={25} aria-hidden="true" /></span><p>{!summaryReady ? error ? "Reconnect to open your saved sessions." : "Opening your saved sessions…" : "Your first focused minute starts here."}</p></div> : <ul>{data.recent.map(item => {
          const colour = subjects.find(subject => subject.name === item.name)?.colour;
          return <li key={item.id} className={colour ? `subject-colour-${colour}` : undefined}><span className="focus-history-symbol"><StudyBook size={17} aria-hidden="true" /></span><span className="focus-history-copy"><strong>{item.taskTitle || item.name}</strong><small>{item.taskTitle ? `${item.name} · ` : ""}{new Date(item.startedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })} · {item.status === "running" ? "In progress" : item.status === "paused" ? "Paused" : "Saved"}</small></span><b>{timeLabel(item.seconds)}</b></li>;
        })}</ul>}
      </section>
      <p className="focus-secondary focus-hint">Your saved timer follows its timestamps when you lock your phone or leave the app. Background alarms aren’t supported; reopen StudyDesk to see the current phase. A new study block always needs your tap.</p>
    </div>
    <TaskStudyConfirmation title={confirmTask?.title ?? null} active={confirmTask ? linkedStudy(data?.active, confirmTask.id) : null} busy={taskFocus.busy} error={taskFocus.error} onClose={() => setConfirmTask(null)} onConfirm={options => { if (confirmTask) void finishTask(confirmTask, options); }} />
    <TaskCompletionToast celebration={celebration.celebration} onDismiss={celebration.dismiss} />
  </>;
}
