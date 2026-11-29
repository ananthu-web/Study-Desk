"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Plus, X, Check, Pencil, ChevronLeft, ChevronRight, RotateCw, CalendarDays, Clock3, Trash2, ListChecks, GraduationCap, Flag, Sparkles } from "lucide-react";
import { StudyBook } from "@/components/study-book";
import { PageHero } from "@/components/dashboard/page-hero";
import { useFocus } from "@/components/focus/focus-provider";
import { exampleSubjects } from "@/components/subjects/subject-data";
import { usePlans } from "@/components/planner/use-plans";
import { addDays, dateInZone, dayLabel, validDay } from "@/components/planner/dates";
import { eventKinds, type CalEvent, type EventInput, type EventKind } from "./types";
import { useEvents } from "./use-events";
import "@/components/planner/planner.css";
import "./calendar.css";

const kindIcon = { exam: GraduationCap, deadline: Flag, event: Sparkles } as const;
const kindName = (kind: EventKind) => eventKinds.find(item => item.id === kind)!.label;
const timeLabel = (time: string) => new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date(`1970-01-01T${time}:00Z`));
const monthStart = (day: string) => day.slice(0, 7) + "-01";
function gridStart(month: string) { const weekday = new Date(month + "T12:00:00Z").getUTCDay(); return addDays(month, -((weekday + 6) % 7)); }
function moveMonth(month: string, direction: number) { const date = new Date(month + "T12:00:00Z"); date.setUTCMonth(date.getUTCMonth() + direction); return date.toISOString().slice(0, 10); }
function distance(from: string, to: string) { return Math.round((Date.parse(to + "T12:00:00Z") - Date.parse(from + "T12:00:00Z")) / 86400000); }
function when(day: string, today: string) {
  const gap = distance(today, day);
  return gap === 0 ? "Today" : gap === 1 ? "Tomorrow" : gap === -1 ? "Yesterday" : gap > 1 ? `In ${gap} days` : `${-gap} days ago`;
}
type Editor = { kind: "form"; event: CalEvent | null; requestId: string } | { kind: "delete"; event: CalEvent };
function samples(today: string): CalEvent[] { return [
  { id: "sample-e1", title: "Mathematics mid-term", notes: "Chapters 3 to 6. Bring a calculator.", subjectId: exampleSubjects[0].id, date: addDays(today, 5), time: "09:30", kind: "exam", version: 1 },
  { id: "sample-e2", title: "Physics lab report due", notes: "", subjectId: exampleSubjects[1].id, date: addDays(today, 2), time: null, kind: "deadline", version: 1 },
  { id: "sample-e3", title: "Study group", notes: "", subjectId: null, date: addDays(today, 9), time: "17:00", kind: "event", version: 1 },
]; }

export function CalendarSection({ base = "/dashboard", preview = false }: { base?: string; preview?: boolean }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // Local date and locale resolve after hydration, so server and phone text cannot disagree.
  if (!mounted) return <><PageHero><div className="desk-heading plan-heading"><div><p className="desk-kicker">A LITTLE LOOK AHEAD</p><h1>Good things <em>ahead.</em></h1><p>A home for the dates that matter to you.</p></div><button className="desk-primary" disabled><Plus size={18} />Add an event</button></div></PageHero><div className="desk-sheet plan-sheet"><div className="plan-loading" role="status"><CalendarDays size={23} /><p>Opening your calendar…</p><span /><span /></div></div></>;
  return <CalendarWorkspace base={base} preview={preview} />;
}

function CalendarWorkspace({ base, preview }: { base: string; preview: boolean }) {
  const focus = useFocus(), timezone = focus.data?.settings.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const today = focus.data?.today.date || dateInZone(new Date(), timezone);
  const [month, setMonth] = useState(monthStart(today)), [selected, setSelected] = useState(today), [editor, setEditor] = useState<Editor | null>(null), [notice, setNotice] = useState(""), [formError, setFormError] = useState("");
  const from = gridStart(month), to = addDays(from, 41);
  const events = useEvents(from, to, preview), plans = usePlans(from, to, timezone, preview, true);
  const subjects = preview ? exampleSubjects : focus.data?.subjects || [], dialog = useRef<HTMLDialogElement>(null), addButton = useRef<HTMLButtonElement>(null);
  const blocked = events.busy || !events.online || preview;
  const list = preview ? samples(today) : events.events, tasks = preview ? [] : plans.tasks.filter(task => task.dueDate && task.dueDate >= from && task.dueDate <= to);
  const dayEvents = list.filter(event => event.date === selected), dayTasks = tasks.filter(task => task.dueDate === selected);
  const inMonth = list.filter(event => event.date.startsWith(month.slice(0, 7))), exams = inMonth.filter(event => event.kind === "exam").length, deadlines = inMonth.filter(event => event.kind === "deadline").length;
  const next = list.filter(event => event.date >= today).sort((a, b) => a.date.localeCompare(b.date) || (a.time || "").localeCompare(b.time || ""))[0];
  useEffect(() => { if (editor && dialog.current && !dialog.current.open) dialog.current.showModal(); if (!editor && dialog.current?.open) dialog.current.close(); }, [editor]);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(""), 4000); return () => clearTimeout(timer); }, [notice]);
  const open = (event: CalEvent | null) => { setFormError(""); setEditor({ kind: "form", event, requestId: crypto.randomUUID() }); };
  const close = () => { if (events.busy) return; setEditor(null); setFormError(""); };
  function go(direction: number) { const target = moveMonth(month, direction); setMonth(target); setSelected(target.slice(0, 7) === today.slice(0, 7) ? today : target); }
  function card(event: CalEvent) {
    const subject = subjects.find(item => item.id === event.subjectId), Icon = kindIcon[event.kind];
    return <li key={event.id} className={`cal-event is-${event.kind}${subject ? ` subject-colour-${subject.colour}` : ""}`}>
      <span className="cal-event-icon" aria-hidden="true"><Icon size={18} /></span>
      <div className="cal-event-copy"><h3>{event.title}</h3>{event.notes && <p className="plan-task-notes">{event.notes}</p>}
        <div className="plan-task-meta"><span className={`cal-kind is-${event.kind}`}>{kindName(event.kind)}</span><span><Clock3 size={12} aria-hidden="true" />{event.time ? timeLabel(event.time) : "All day"}</span><span>{when(event.date, today)}</span>{subject && <span className={`plan-subject subject-colour-${subject.colour}`}><StudyBook size={13} aria-hidden="true" />{subject.name}</span>}</div>
        <div className="plan-task-actions"><button className="plan-edit" aria-label={`Edit ${event.title}`} disabled={blocked} onClick={() => open(event)}><Pencil size={14} aria-hidden="true" />Edit</button></div></div>
    </li>;
  }
  return <>
    <PageHero><div className="desk-heading plan-heading"><div><p className="desk-kicker">A LITTLE LOOK AHEAD</p><h1>Good things <em>ahead.</em></h1><p>A home for the dates that matter to you.</p></div><button className="desk-primary" ref={addButton} disabled={blocked} onClick={() => open(null)}><Plus size={18} />Add an event</button></div></PageHero>
    <div className="desk-sheet plan-sheet">
      {preview && <p className="plan-notice">Design preview · sample events. Sign in to save your own calendar.</p>}
      {!events.online && <p className="plan-notice" role="status">You’re offline. Saved events stay visible; reconnect to make changes.</p>}
      {events.error && <div className="plan-notice is-error" role="alert"><p>{events.error}</p><button className="desk-outline-button" disabled={events.busy || events.loading} onClick={() => void events.refresh()}><RotateCw size={16} />Try again</button></div>}
      <div className="plan-feedback" role="status" aria-live="polite">{notice}</div>
      <section className="cal-card" aria-labelledby="cal-month-title">
        <div className="cal-head"><div><p className="desk-kicker">{month.slice(0, 7) === today.slice(0, 7) ? "THIS MONTH" : "ANOTHER MONTH"}</p><h2 id="cal-month-title">{dayLabel(month, { month: "long", year: "numeric" })}</h2></div>
          <div className="plan-period"><button aria-label="Previous month" onClick={() => go(-1)}><ChevronLeft size={19} /></button><button onClick={() => { setMonth(monthStart(today)); setSelected(today); }}>Today</button><button aria-label="Next month" onClick={() => go(1)}><ChevronRight size={19} /></button></div></div>
        <div className="cal-summary"><span><b>{exams}</b>{exams === 1 ? "exam" : "exams"}</span><span><b>{deadlines}</b>{deadlines === 1 ? "deadline" : "deadlines"}</span>{next ? <span className="cal-next">Next: {next.title} · {when(next.date, today).toLowerCase()}</span> : <span className="cal-next">{events.loading ? "Looking ahead…" : "Nothing coming up in this view"}</span>}</div>
        <div className="cal-weekdays" aria-hidden="true">{["M", "T", "W", "T", "F", "S", "S"].map((day, index) => <span key={index}>{day}</span>)}</div>
        <div className="cal-grid" role="group" aria-label="Choose a day">{Array.from({ length: 42 }, (_, index) => {
          const day = addDays(from, index), dayList = list.filter(event => event.date === day), taskCount = tasks.filter(task => task.dueDate === day && !task.completed).length, outside = !day.startsWith(month.slice(0, 7));
          const label = `${dayLabel(day, { weekday: "long", month: "long", day: "numeric" })}${day === today ? ", today" : ""}: ${dayList.length} ${dayList.length === 1 ? "event" : "events"}${taskCount ? `, ${taskCount} ${taskCount === 1 ? "task" : "tasks"} due` : ""}`;
          return <button key={day} aria-label={label} aria-pressed={day === selected} className={`cal-day${day === today ? " is-today" : ""}${outside ? " is-outside" : ""}`} onClick={() => setSelected(day)}><b>{Number(day.slice(8))}</b><i aria-hidden="true">{dayList.slice(0, 3).map(event => <em key={event.id} className={`is-${event.kind}`} />)}{taskCount > 0 && <em className="is-task" />}</i></button>;
        })}</div>
        <p className="cal-legend" aria-hidden="true"><span className="is-exam">Exam</span><span className="is-deadline">Deadline</span><span className="is-event">Other</span><span className="is-task">Task due</span></p>
      </section>
      <section className="plan-group" aria-live="polite"><div className="plan-group-heading"><h2>{selected === today ? "Today" : dayLabel(selected, { weekday: "long", month: "short", day: "numeric" })}</h2><span>{dayEvents.length} {dayEvents.length === 1 ? "event" : "events"}</span></div>
        {events.loading && !list.length ? <div className="plan-loading" role="status"><CalendarDays size={23} /><p>Opening your calendar…</p><span /></div> : dayEvents.length ? <ul className="cal-events">{dayEvents.map(card)}</ul> : <div className="plan-empty cal-empty"><span><CalendarDays size={28} strokeWidth={1.3} /></span><h2>Nothing on this day.</h2><p>{events.error ? "Reconnect to see your saved events." : "Add an exam, a deadline or anything worth remembering."}</p><button className="desk-outline-button" disabled={blocked} onClick={() => open(null)}><Plus size={16} />Add an event</button></div>}
        {!!dayTasks.length && <div className="cal-tasks"><h3><ListChecks size={16} aria-hidden="true" />Tasks due this day</h3><ul>{dayTasks.map(task => <li key={task.id} className={task.completed ? "is-complete" : ""}><span>{task.completed && <Check size={13} aria-hidden="true" />}</span>{task.title}</li>)}</ul><Link href={`${base}/planner`} className="cal-planner-link">Manage tasks in Planner</Link></div>}
        {(events.more || plans.cursor) && <p className="plan-footnote">Some items in this view are not shown. Open a smaller range, or manage tasks in Planner.</p>}
      </section>
      <p className="plan-footnote">Dates follow {timezone}. Events are dated commitments; tasks stay in Planner and only appear here as a reminder.</p>
    </div>
    <dialog ref={dialog} className="desk-dialog plan-dialog" aria-labelledby="cal-dialog-title" onCancel={event => { if (events.busy) event.preventDefault(); else close(); }} onClose={() => { setEditor(null); setFormError(""); requestAnimationFrame(() => addButton.current?.focus({ preventScroll: true })); }}>
      <button className="desk-dialog-close desk-icon-button" aria-label="Close event editor" disabled={events.busy} onClick={close}><X size={18} /></button>
      {editor?.kind === "form" ? <><p className="desk-kicker">A DATE WORTH KEEPING</p><h2 id="cal-dialog-title">{editor.event ? "A small change of date." : "Mark the day."}</h2><EventForm key={editor.requestId} event={editor.event} date={selected} today={today} subjects={subjects} pending={events.busy} error={formError ? events.error || formError : ""} onSubmit={async body => { setFormError(""); if (await events.save(editor.event, body, editor.requestId)) { setEditor(null); setSelected(body.date); setMonth(monthStart(body.date)); setNotice(editor.event ? "Your changes are saved." : "Your event is saved."); } else setFormError("Couldn’t save this event. Check the message and retry. If it changed elsewhere, close this editor and reopen it."); }} onDelete={editor.event ? () => { setFormError(""); setEditor({ kind: "delete", event: editor.event! }); } : undefined} onCancel={close} /></> : editor?.kind === "delete" ? <><p className="desk-kicker">JUST CHECKING</p><h2 id="cal-dialog-title">Remove this event?</h2><p>{editor.event.title}</p><p>Only this calendar event is removed. Your tasks and study time stay.</p>{formError && <p className="field-error" role="alert">{events.error || formError}</p>}<div className="plan-form-actions"><button className="desk-outline-button" disabled={events.busy} onClick={close}>Keep event</button><button className="plan-danger" disabled={events.busy} onClick={async () => { if (await events.remove(editor.event)) { setEditor(null); setNotice("Event removed."); } else setFormError("Couldn’t remove this event. Close, refresh and try again."); }}><Trash2 size={16} />{events.busy ? "Removing…" : "Remove event"}</button></div></> : null}
    </dialog>
  </>;
}

function EventForm({ event, date, today, subjects, pending, error, onSubmit, onCancel, onDelete }: { event: CalEvent | null; date: string; today: string; subjects: { id: string; name: string }[]; pending: boolean; error: string; onSubmit: (input: EventInput) => Promise<void>; onCancel: () => void; onDelete?: () => void }) {
  const [title, setTitle] = useState(event?.title || ""), [notes, setNotes] = useState(event?.notes || ""), [subjectId, setSubject] = useState(event?.subjectId || ""), [day, setDay] = useState(event?.date || date), [time, setTime] = useState(event?.time || ""), [kind, setKind] = useState<EventKind>(event?.kind || "exam");
  const [validation, setValidation] = useState(""); const form = useRef<HTMLFormElement>(null);
  async function submit(submitted: FormEvent) {
    submitted.preventDefault(); if (pending) return;
    if (!title.trim()) { setValidation("Give your event a short title."); form.current?.querySelector<HTMLInputElement>("[name=title]")?.focus(); return; }
    if (!validDay(day)) { setValidation("Choose a valid date for this event."); return; }
    setValidation(""); await onSubmit({ title: title.trim(), notes: notes.trim(), subjectId: subjectId || null, date: day, time: time || null, kind });
  }
  return <form ref={form} className="plan-form" onSubmit={submit} aria-busy={pending}><fieldset disabled={pending}>
    <label htmlFor="cal-title">What is coming up?</label><input id="cal-title" name="title" value={title} onChange={e => setTitle(e.target.value)} maxLength={160} autoComplete="off" autoFocus placeholder="e.g. Chemistry mid-term" required />
    <div className="plan-date-shortcuts" role="group" aria-label="Event type">{eventKinds.map(item => <button type="button" key={item.id} aria-pressed={kind === item.id} onClick={() => setKind(item.id)}>{item.label}</button>)}</div>
    <label htmlFor="cal-subject">Subject <span>optional</span></label><select id="cal-subject" value={subjectId} onChange={e => setSubject(e.target.value)}><option value="">No subject</option>{event?.subjectId && !subjects.some(s => s.id === event.subjectId) && <option value={event.subjectId}>Subject unavailable · choose another</option>}{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
    <div className="plan-form-pair"><div><label htmlFor="cal-date">Date</label><input id="cal-date" type="date" min="1900-01-01" max="2199-12-31" value={day} onChange={e => setDay(e.target.value)} required /></div><div><label htmlFor="cal-time">Time <span>optional</span></label><input id="cal-time" type="time" value={time} onChange={e => setTime(e.target.value)} /></div></div>
    <div className="plan-date-shortcuts" role="group" aria-label="Quick event date"><button type="button" aria-pressed={day === today} onClick={() => setDay(today)}>Today</button><button type="button" aria-pressed={day === addDays(today, 1)} onClick={() => setDay(addDays(today, 1))}>Tomorrow</button><button type="button" aria-pressed={!time} onClick={() => setTime("")}>All day</button></div>
    <label htmlFor="cal-notes">A little detail <span>optional</span></label><textarea id="cal-notes" rows={3} value={notes} onChange={e => setNotes(e.target.value)} maxLength={2000} placeholder="Room, chapters, what to bring." />
  </fieldset>{(validation || error) && <p className="field-error" role="alert">{validation || error}</p>}<div className="plan-form-actions"><button type="button" className="desk-outline-button" disabled={pending} onClick={onCancel}>Cancel</button><button className="desk-primary" disabled={pending}>{pending ? "Saving…" : event ? "Save changes" : "Save event"}<Check size={16} /></button></div>{onDelete && <button type="button" className="plan-delete-link" disabled={pending} onClick={onDelete}><Trash2 size={15} />Remove event</button>}</form>;
}
