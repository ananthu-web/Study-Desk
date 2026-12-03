"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type CSSProperties } from "react";
import { Plus, X, Check, Pencil, Play, ChevronLeft, ChevronRight, RotateCw, CalendarDays, ArrowRight, Clock3, LayoutList, Trash2 } from "lucide-react";
import { StudyBook } from "@/components/study-book";
import { PageHero } from "@/components/dashboard/page-hero";
import { useFocus } from "@/components/focus/focus-provider";
import { exampleSubjects } from "@/components/subjects/subject-data";
import { addDays, dateInZone, dayLabel, moveAnchor, validDay, viewRange, type PlannerView } from "./dates";
import type { PlanTask, TaskInput } from "./types";
import { usePlans } from "./use-plans";
import { TaskCompletionToast, useTaskCelebration } from "./task-completion-toast";
import { TaskStudyConfirmation, linkedStudy } from "./task-study-confirmation";
import type { CompletionOptions } from "./use-plans";
import "./planner.css";
const views: { id: PlannerView; label: string }[] = [{ id: "today", label: "Today" }, { id: "tomorrow", label: "Tomorrow" }, { id: "week", label: "Week" }, { id: "month", label: "Month" }];
const minutesLabel = (minutes: number) => minutes >= 60 ? `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ""}` : `${minutes} min`;
type Editor = { kind: "form"; task: PlanTask | null; requestId: string } | { kind: "delete"; task: PlanTask };
function samples(today: string): PlanTask[] { return [
  { id: "sample-1", title: "A few questions. A little more clarity.", notes: "Practice five integration questions and revisit anything that needs another look.", subjectId: exampleSubjects[0].id, dueDate: today, minutes: 45, completed: false, completedAt: null, version: 1 },
  { id: "sample-2", title: "Make sense of wave equations", notes: "", subjectId: exampleSubjects[1].id, dueDate: addDays(today, 1), minutes: 30, completed: false, completedAt: null, version: 1 },
  { id: "sample-3", title: "Gather your revision notes", notes: "", subjectId: null, dueDate: null, minutes: 15, completed: false, completedAt: null, version: 1 },
]; }
export function PlannerSection({ base = "/dashboard", preview = false }: { base?: string; preview?: boolean }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // Local date/locale is resolved after hydration, so server and phone text cannot disagree.
  if (!mounted) return <><PageHero><div className="desk-heading plan-heading"><div><p className="desk-kicker">A LITTLE INTENTION GOES A LONG WAY</p><h1>Make a little <em>plan.</em></h1><p>A place for what matters. Room to breathe between.</p></div><button className="desk-primary" disabled><Plus size={18} />Add a task</button></div></PageHero><div className="desk-sheet plan-sheet"><div className="plan-loading" role="status"><LayoutList size={23} /><p>Opening your plan…</p><span /><span /><span /></div></div></>;
  return <PlannerWorkspace base={base} preview={preview} />;
}
function PlannerWorkspace({ base, preview }: { base: string; preview: boolean }) {
  const taskCelebration = useTaskCelebration();
  const [completing, setCompleting] = useState<PlanTask | null>(null);
  const focus = useFocus(), timezone = focus.data?.settings.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const today = focus.data?.today.date || dateInZone(new Date(), timezone);
  const [view, setView] = useState<PlannerView>("today"), [anchor, setAnchor] = useState(today), [editor, setEditor] = useState<Editor | null>(null), [notice, setNotice] = useState(""), [formError, setFormError] = useState("");
  const range = viewRange(view, view === "today" || view === "tomorrow" ? today : anchor), plans = usePlans(range.from, range.to, timezone, preview);
  const subjects = preview ? exampleSubjects : focus.data?.subjects || [], dialog = useRef<HTMLDialogElement>(null), addButton = useRef<HTMLButtonElement>(null);
  const blocked = plans.busy || !plans.online || preview;
  const tasks = preview ? samples(today).filter(t => !t.dueDate || t.dueDate >= range.from && t.dueDate <= range.to) : plans.tasks;
  const pending = tasks.filter(task => !task.completed), done = tasks.filter(task => task.completed), overdue = pending.filter(task => task.dueDate && task.dueDate < today), undated = pending.filter(task => !task.dueDate);
  const dated = pending.filter(task => task.dueDate && task.dueDate >= today && task.dueDate >= range.from && task.dueDate <= range.to).sort((a,b) => a.dueDate!.localeCompare(b.dueDate!) || a.id.localeCompare(b.id));
  const days = [...new Set(dated.map(task => task.dueDate!))], estimate = pending.reduce((sum, task) => sum + (task.minutes || 0), 0);
  const completion = tasks.length ? Math.round(done.length / tasks.length * 100) : 0;
  useEffect(() => { if (editor && dialog.current && !dialog.current.open) dialog.current.showModal(); if (!editor && dialog.current?.open) dialog.current.close(); }, [editor]);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(""), 4000); return () => clearTimeout(timer); }, [notice]);
  const open = (task: PlanTask | null) => { setFormError(""); setEditor({ kind: "form", task, requestId: crypto.randomUUID() }); };
  const close = () => { if (plans.busy) return; setEditor(null); setFormError(""); };
  async function complete(task: PlanTask, options?: CompletionOptions) {
    if (!task.completed && !options && linkedStudy(focus.data?.active, task.id)) { setCompleting(task); return; }
    taskCelebration.dismiss(); setNotice("");
    if (await plans.complete(task, options)) {
      setCompleting(null);
      if (task.completed) setNotice("Task reopened.");
      else taskCelebration.celebrate(task.title);
    }
  }
  function card(task: PlanTask, late = false) {
    const subject = subjects.find(subject => subject.id === task.subjectId);
    return <li className={`plan-task${subject ? ` subject-colour-${subject.colour}` : ""}${late ? " is-overdue" : ""}${task.completed ? " is-complete" : ""}`} key={task.id}>
      <button className="plan-check" aria-label={`${task.completed ? "Reopen" : "Complete"} ${task.title}`} aria-pressed={task.completed} disabled={blocked} onClick={() => void complete(task)}>{task.completed && <Check size={18} />}</button>
      <div className="plan-task-copy"><h3>{task.title}</h3>{task.notes && <p className="plan-task-notes">{task.notes}</p>}<div className="plan-task-meta"><span className={subject ? `plan-subject subject-colour-${subject.colour}` : ""}>{subject && <StudyBook size={13} aria-hidden="true" />}{subject?.name || "Personal task"}</span>{task.minutes && <span><Clock3 size={12} aria-hidden="true" />{minutesLabel(task.minutes)}</span>}{late && <span className="plan-overdue">{dayLabel(task.dueDate!, { month: "short", day: "numeric" })} · overdue</span>}{task.completed && task.dueDate && <span><CalendarDays size={12} aria-hidden="true" />{dayLabel(task.dueDate, { month: "short", day: "numeric" })}</span>}</div>
      <p className="plan-task-progress">{task.studiedMs ? `${minutesLabel(Math.floor(task.studiedMs / 60000))} studied${task.minutes ? ` · ${minutesLabel(Math.max(0, Math.ceil((task.minutes * 60000 - task.studiedMs) / 60000)))} estimated left` : ""}` : "No study time recorded yet"}</p><div className="plan-task-actions">{!task.completed && <Link className="plan-focus-link" href={`${base}/focus?task=${encodeURIComponent(task.id)}`}><Play size={13} aria-hidden="true" />Study task</Link>}<button className="plan-edit" aria-label={`Edit ${task.title}`} disabled={blocked} onClick={() => open(task)}><Pencil size={14} aria-hidden="true" />Edit</button>{late && <button disabled={blocked} onClick={async () => { if (await plans.reschedule(task, today)) setNotice("Moved to today."); }}>Move to today<ArrowRight size={13} aria-hidden="true" /></button>}</div></div>
    </li>;
  }

  function group(title: string, items: PlanTask[], extra?: string) { return <section className="plan-group" key={title}><div className="plan-group-heading"><h2>{title}</h2><span>{extra || `${items.length} ${items.length === 1 ? "task" : "tasks"}`}</span></div><ul>{items.map(task => card(task, !!task.dueDate && task.dueDate < today && !task.completed))}</ul></section>; }
  return <>
    <PageHero><div className="desk-heading plan-heading"><div><p className="desk-kicker">A LITTLE INTENTION GOES A LONG WAY</p><h1>Make a little <em>plan.</em></h1><p>A place for what matters. Room to breathe between.</p></div><button className="desk-primary" ref={addButton} disabled={blocked} onClick={() => open(null)}><Plus size={18} />Add a task</button></div></PageHero>
    <div className="desk-sheet plan-sheet">
      {preview && <p className="plan-notice">Design preview · sample tasks. Sign in to save your own plan.</p>}
      <div className="plan-tabs" role="group" aria-label="Planner view">{views.map(item => <button key={item.id} aria-pressed={view === item.id} onClick={() => { setView(item.id); setAnchor(today); }}>{item.label}</button>)}</div>
      <div className="plan-date-heading"><div><p className="desk-kicker">{view === "today" ? "ONE DAY AT A TIME" : view === "tomorrow" ? "A LITTLE HEAD START" : "GIVE YOURSELF SOME ROOM"}</p><h2>{view === "month" ? dayLabel(range.from, { month: "long", year: "numeric" }) : view === "week" ? `${dayLabel(range.from, { month: "short", day: "numeric" })} — ${dayLabel(range.to, { month: "short", day: "numeric", year: "numeric" })}` : dayLabel(range.from, { weekday: "long", month: "long", day: "numeric" })}</h2></div>{(view === "week" || view === "month") && <div className="plan-period"><button aria-label="Previous period" onClick={() => { const day = moveAnchor(view, anchor, -1); if (validDay(day)) setAnchor(day); }}><ChevronLeft size={18} /></button><button onClick={() => setAnchor(today)}>Current</button><button aria-label="Next period" onClick={() => { const day = moveAnchor(view, anchor, 1); if (validDay(day)) setAnchor(day); }}><ChevronRight size={18} /></button></div>}</div>
      {!plans.online && <p className="plan-notice" role="status">You’re offline. Saved tasks stay visible; reconnect to make changes.</p>}
      {plans.error && <div className="plan-notice is-error" role="alert"><p>{plans.error}</p><button className="desk-outline-button" disabled={plans.busy || plans.loading} onClick={() => void plans.refresh()}><RotateCw size={16} />Try again</button></div>}
      <div className="plan-feedback" role="status" aria-live="polite">{notice}</div>
      {plans.loading && !tasks.length ? <div className="plan-loading" role="status"><LayoutList size={23} /><p>Opening your plan…</p><span /><span /><span /></div> : plans.error && !tasks.length ? <p className="plan-footnote">Your saved plan will appear when the connection is restored.</p> : <>
        <section className="plan-summary" aria-labelledby="plan-summary-title"><div className="plan-summary-heading"><h2 id="plan-summary-title">A little direction.</h2><span>{views.find(item => item.id === view)?.label}</span></div><div className="plan-summary-main"><div className="plan-summary-reading"><span>Still to do</span><strong>{pending.length}<small>{pending.length === 1 ? "task" : "tasks"}{plans.cursor ? " shown" : ""}</small></strong><p>{!pending.length && tasks.length ? <Check size={14} aria-hidden="true" /> : <Clock3 size={14} aria-hidden="true" />}{!pending.length ? tasks.length ? "All tasks complete" : "A little space to start." : estimate ? `${minutesLabel(estimate)} estimated` : "No time estimates yet"}</p></div><span className="desk-ring plan-completion-ring" style={{ "--p": completion } as CSSProperties} role="progressbar" aria-label="Task completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={completion} aria-valuetext={`${done.length} of ${tasks.length} ${plans.cursor ? "shown " : ""}tasks complete`}><b>{completion}%</b></span></div><div className="plan-summary-footer"><span><Check size={14} aria-hidden="true" />{done.length} complete</span>{overdue.length > 0 && <span className="plan-summary-overdue">{overdue.length} overdue</span>}{undated.length > 0 && <span>{undated.length} without a date</span>}</div><p className="plan-summary-note">{plans.cursor ? "Showing part of your plan. Load more below for the rest." : "Includes unfinished overdue work and tasks without a date."}</p></section>
        {view === "month" && <div className="plan-month" aria-label="Monthly workload"><div className="plan-month-labels">{["M", "T", "W", "T", "F", "S", "S"].map((day,index) => <span key={index} aria-hidden="true">{day}</span>)}</div><div className="plan-month-grid">{Array.from({ length: (new Date(range.from + "T12:00:00Z").getUTCDay() + 6) % 7 }, (_,index) => <span key={`blank-${index}`} />)}{Array.from({ length: Number(range.to.slice(-2)) }, (_,index) => { const date = addDays(range.from,index), count = tasks.filter(t => t.dueDate === date && !t.completed).length; return <span key={date} className={date === today ? "is-today" : ""} aria-label={`${dayLabel(date)}: ${count} unfinished tasks${plans.cursor ? " shown" : ""}`}><b>{index + 1}</b><small>{count ? `${count} ${count === 1 ? "task" : "tasks"}` : "·"}</small></span>; })}</div></div>}
        {overdue.length > 0 && group("A little overdue", overdue, "Pick it up when you can")}
        {days.map(day => group(day === today ? "Today’s intentions" : dayLabel(day, { weekday: "long", month: "short", day: "numeric" }), dated.filter(task => task.dueDate === day)))}
        {!dated.length && <section className="plan-empty"><span><CalendarDays size={31} strokeWidth={1.3} /></span><h2>A little room in your {view === "week" ? "week" : view === "month" ? "month" : "day"}.</h2><p>{plans.error ? "Reconnect to see your saved tasks." : "One small intention is a good place to begin."}</p><button className="desk-outline-button" disabled={blocked} onClick={() => open(null)}><Plus size={16} />Add a task</button></section>}
        {!!undated.length && group("When you have a moment", undated, "No date set")}
        {!!done.length && <details className="plan-completed"><summary><Check size={17} />Completed <span>{done.length}</span></summary><ul>{done.map(task => card(task))}</ul></details>}
        {plans.cursor && <button className="desk-outline-button plan-more" disabled={plans.loading || plans.busy} onClick={() => void plans.more()}>{plans.loading ? "Opening more…" : "Load more tasks"}</button>}
        <p className="plan-footnote">Dates follow {timezone}. Estimates help you plan; only Focus records study time.</p>
      </>}
    </div>
    <TaskStudyConfirmation title={completing?.title ?? null} active={completing ? linkedStudy(focus.data?.active, completing.id) : null} busy={plans.busy} error={plans.error} onClose={() => setCompleting(null)} onConfirm={options => { if (completing) void complete(completing, options); }} />
    <TaskCompletionToast celebration={taskCelebration.celebration} onDismiss={taskCelebration.dismiss} />
    <dialog ref={dialog} className="desk-dialog plan-dialog" aria-labelledby="plan-dialog-title" onCancel={event => { if (plans.busy) event.preventDefault(); else close(); }} onClose={() => { setEditor(null); setFormError(""); requestAnimationFrame(() => addButton.current?.focus({ preventScroll: true })); }}>
      <button className="desk-dialog-close desk-icon-button" aria-label="Close task editor" disabled={plans.busy} onClick={close}><X size={18} /></button>
      {editor?.kind === "form" ? <><p className="desk-kicker">MAKE ROOM FOR WHAT MATTERS</p><h2 id="plan-dialog-title">{editor.task ? "A little change of plan." : "One small intention."}</h2><TaskForm key={editor.requestId} task={editor.task} date={range.from} today={today} subjects={subjects} pending={plans.busy} error={formError ? plans.error || formError : ""} onSubmit={async body => { setFormError(""); if (await plans.save(editor.task, body, editor.requestId)) { setEditor(null); setNotice(editor.task ? "Your changes are saved." : "Your task is saved."); } else setFormError("Couldn’t save this task. Check the planner message and retry. If it changed elsewhere, close this editor and reopen it."); }} onDelete={editor.task ? () => { setFormError(""); setEditor({ kind: "delete", task: editor.task! }); } : undefined} onCancel={close} /></> : editor?.kind === "delete" ? <><p className="desk-kicker">JUST CHECKING</p><h2 id="plan-dialog-title">Remove this task?</h2><p>{editor.task.title}</p><p>Its saved plan will be removed and any study timer for this task will end. Your recorded Focus time stays.</p>{formError && <p className="field-error" role="alert">{plans.error || formError}</p>}<div className="plan-form-actions"><button className="desk-outline-button" disabled={plans.busy} onClick={close}>Keep task</button><button className="plan-danger" disabled={plans.busy} onClick={async () => { if (await plans.remove(editor.task)) { setEditor(null); setNotice("Task removed."); } else setFormError("Couldn’t remove this task. Close, refresh and try again."); }}><Trash2 size={16} />{plans.busy ? "Removing…" : "Remove task"}</button></div></> : null}
    </dialog>
  </>;
}
function TaskForm({ task, date, today, subjects, pending, error, onSubmit, onCancel, onDelete }: { task: PlanTask | null; date: string; today: string; subjects: { id: string; name: string }[]; pending: boolean; error: string; onSubmit: (input: TaskInput) => Promise<void>; onCancel: () => void; onDelete?: () => void }) {
  const [title, setTitle] = useState(task?.title || ""), [notes, setNotes] = useState(task?.notes || ""), [subjectId, setSubject] = useState(task?.subjectId || ""), [dueDate, setDate] = useState(task ? task.dueDate || "" : date), [minutes, setMinutes] = useState(task?.minutes ? String(task.minutes) : "");
  const [validation, setValidation] = useState(""); const form = useRef<HTMLFormElement>(null);
  async function submit(event: FormEvent) {
    event.preventDefault(); if (pending) return;
    if (!title.trim()) { setValidation("Give your task a short title."); form.current?.querySelector<HTMLInputElement>("[name=title]")?.focus(); return; }
    if (dueDate && !validDay(dueDate) || minutes && (!Number.isInteger(Number(minutes)) || Number(minutes) < 1 || Number(minutes) > 720)) { setValidation("Use a valid date and an estimate of 1–720 whole minutes, or leave them empty."); return; }
    setValidation(""); await onSubmit({ title: title.trim(), notes: notes.trim(), subjectId: subjectId || null, dueDate: dueDate || null, minutes: minutes ? Number(minutes) : null });
  }
  return <form ref={form} className="plan-form" onSubmit={submit} aria-busy={pending}><fieldset disabled={pending}><label htmlFor="plan-title">What would you like to do?</label><input id="plan-title" name="title" value={title} onChange={e => setTitle(e.target.value)} maxLength={160} autoComplete="off" autoFocus placeholder="e.g. Practice five integration questions" required /><label htmlFor="plan-subject">Subject <span>optional</span></label><select id="plan-subject" value={subjectId} onChange={e => setSubject(e.target.value)}><option value="">No subject · personal task</option>{task?.subjectId && !subjects.some(s => s.id === task.subjectId) && <option value={task.subjectId}>Subject unavailable · choose another</option>}{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select><div className="plan-form-pair"><div><label htmlFor="plan-date">Date <span>optional</span></label><input id="plan-date" type="date" min="1900-01-01" max="2199-12-31" value={dueDate} onChange={e => setDate(e.target.value)} /></div><div><label htmlFor="plan-minutes">Minutes <span>optional</span></label><input id="plan-minutes" type="number" inputMode="numeric" min="1" max="720" step="1" value={minutes} onChange={e => setMinutes(e.target.value)} placeholder="e.g. 45" /></div></div><div className="plan-date-shortcuts" role="group" aria-label="Quick task date"><button type="button" aria-pressed={dueDate === today} onClick={() => setDate(today)}>Today</button><button type="button" aria-pressed={dueDate === addDays(today, 1)} onClick={() => setDate(addDays(today, 1))}>Tomorrow</button><button type="button" aria-pressed={!dueDate} onClick={() => setDate("")}>No date</button></div><label htmlFor="plan-notes">A little detail <span>optional</span></label><textarea id="plan-notes" rows={3} value={notes} onChange={e => setNotes(e.target.value)} maxLength={2000} placeholder="Anything you want to remember." /></fieldset>{(validation || error) && <p className="field-error" role="alert">{validation || error}</p>}<div className="plan-form-actions"><button type="button" className="desk-outline-button" disabled={pending} onClick={onCancel}>Cancel</button><button className="desk-primary" disabled={pending}>{pending ? "Saving…" : task ? "Save changes" : "Save task"}<Check size={16} /></button></div>{onDelete && <button type="button" className="plan-delete-link" disabled={pending} onClick={onDelete}><Trash2 size={15} />Remove task</button>}</form>;
}
