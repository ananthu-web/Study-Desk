"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Pause, Play, Square, SkipForward, Maximize2, Minimize2, RotateCw, Coffee, Timer } from "lucide-react";
import { PageHero } from "@/components/dashboard/page-hero";
import { exampleSubjects } from "@/components/subjects/subject-data";
import { useFocus } from "./focus-provider";
import "./focus.css";

export function timeLabel(seconds: number) {
  const value = Math.max(0, Math.floor(seconds));
  if (value < 60) return `${value}s`;
  return `${Math.floor(value / 3600) ? `${Math.floor(value / 3600)}h ` : ""}${Math.floor(value % 3600 / 60)}m`;
}
function clock(milliseconds: number) { const seconds = Math.max(0, Math.ceil(milliseconds / 1000)); return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`; }
export function FocusSection({ base = "/dashboard" }: { base?: string }) {
  const { data, receivedAt, loading, error, busy, preview, refresh, command, saveGoal } = useFocus();
  const query = useSearchParams(), initial = query.get("subject");
  const [selected, setSelected] = useState(""), [tick, setTick] = useState(Date.now()), [immersive, setImmersive] = useState(false), [goal, setGoal] = useState("120"), [goalError, setGoalError] = useState(""), [awake, setAwake] = useState(false), [wakeError, setWakeError] = useState("");
  const subjects = preview ? exampleSubjects : data?.subjects || [], active = data?.active;
  const timerRef = useRef<HTMLElement>(null), appliedInitial = useRef<string | null>(null);
  useEffect(() => { if (data?.settings.goalMinutes) setGoal(String(data.settings.goalMinutes)); }, [data?.settings.goalMinutes]);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (initial && initial !== appliedInitial.current && subjects.some(s => s.id === initial)) { appliedInitial.current = initial; setSelected(initial); }
    else setSelected(current => subjects.some(s => s.id === current) ? current : subjects[0]?.id || "");
  }, [data?.subjects, preview, initial]);
  useEffect(() => { const update = () => { if (document.visibilityState === "visible") setTick(Date.now()); }; update(); const timer = setInterval(update, 1000); document.addEventListener("visibilitychange", update); return () => { clearInterval(timer); document.removeEventListener("visibilitychange", update); }; }, []);
  useEffect(() => {
    const app = timerRef.current?.closest<HTMLElement>(".desk-app");
    if (app) app.dataset.focusMode = String(immersive);
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setImmersive(false); };
    document.addEventListener("keydown", escape);
    return () => { if (app) delete app.dataset.focusMode; document.removeEventListener("keydown", escape); };
  }, [immersive]);
  useEffect(() => {
    let lock: WakeLockSentinel | null = null, stopped = false;
    const acquire = async () => {
      if (!awake || document.visibilityState !== "visible" || !("wakeLock" in navigator)) return;
      try { const acquired = await navigator.wakeLock.request("screen"); if (stopped) await acquired.release(); else lock = acquired; }
      catch { if (!stopped) setWakeError("Screen awake isn’t available here. Your timer still keeps time."); }
    };
    void acquire(); document.addEventListener("visibilitychange", acquire);
    return () => { stopped = true; document.removeEventListener("visibilitychange", acquire); void lock?.release().catch(() => undefined); };
  }, [awake]);
  const running = active?.status === "running", paused = active?.status === "paused", ready = active?.status === "ready", onBreak = active?.phase === "break";
  const serverNow = data ? data.serverNow + Math.max(0, tick - receivedAt) : tick;
  const remaining = running && active?.endsAt ? Math.max(0, active.endsAt - serverNow) : active?.remainingMs ?? 45 * 60000;
  const total = (onBreak ? 10 : 45) * 60000, progress = active && !ready ? Math.max(0, Math.min(1, 1 - remaining / total)) : 0;
  const totalSeconds = data?.today.totalSeconds || 0, target = data?.settings.goalMinutes || 120;
  const chosen = active && !ready ? active.subjectId : selected;
  const chosenName = active && !ready ? active.subjectName : subjects.find(s => s.id === chosen)?.name;
  const blocked = busy || (!preview && (loading || !data || !!error));
  return <>
    <div className="focus-hero"><PageHero><div className="desk-heading"><div><p className="desk-kicker">ONE THING AT A TIME</p><h1>Find your focus.</h1><p>A little space. One subject. Your next 45 minutes.</p></div></div></PageHero></div>
    <div className="desk-sheet focus-sheet">
      {preview && <p className="focus-notice">Design preview · sign in to run a saved timer.</p>}
      {error && <div className="focus-notice is-error" role="alert"><p>{error}</p><button className="desk-outline-button" onClick={() => void refresh()} disabled={busy}><RotateCw size={16} />Sync now</button></div>}
      <section ref={timerRef} className={`focus-card${onBreak && !ready ? " is-break" : ""}`} data-state={ready ? "ready" : paused ? "paused" : running ? "running" : "idle"} aria-labelledby="focus-title">
        <div className="focus-card-top"><span className="focus-phase">{onBreak && !ready ? <Coffee size={16} /> : <Timer size={16} />}{ready ? "Ready when you are" : paused ? "Paused" : onBreak ? "A little breathing room" : "Study time"}</span><button type="button" className="desk-icon-button" aria-label={immersive ? "Leave Focus Mode" : "Enter Focus Mode"} onClick={() => setImmersive(v => !v)}>{immersive ? <Minimize2 size={19} /> : <Maximize2 size={19} />}</button></div>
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
            <div className="focus-clock" role="timer" aria-live="off" aria-label={`${ready ? "45:00" : clock(remaining)} remaining`}>{ready ? "45:00" : clock(remaining)}</div>
            <span className="focus-dial-caption">{paused ? "Timer paused" : ready ? "Minutes of possibility" : onBreak ? "Break remaining" : "Study remaining"}</span>
          </div>
        </div>
        <p className="focus-status" role="status">{ready ? "Study saved. Start again when you’re ready." : running ? onBreak ? "Rest a little. Break time doesn’t count as studying." : "One small step, with your full attention." : paused ? "Take your time. Paused minutes won’t be counted." : "Choose a subject and settle in."}</p>
        <div className="focus-choice"><label htmlFor="focus-subject">Your subject</label><select id="focus-subject" value={chosen} disabled={busy || !!active && !ready} onChange={event => setSelected(event.target.value)}>{!subjects.length && <option value="">{loading ? "Opening subjects…" : "Create a subject first"}</option>}{active && !subjects.some(s => s.id === active.subjectId) && !ready && <option value={active.subjectId}>{active.subjectName}</option>}{subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></div>
        <div className="focus-actions">
          <div className="focus-primary-action">{!active || ready ? <button className="desk-primary" disabled={blocked || preview || !chosen} onClick={() => void command("start", chosen)}><Play size={18} fill="currentColor" />{busy ? "Starting…" : ready ? "Start next session" : "Start studying"}</button> : <button className="desk-primary" disabled={blocked} onClick={() => void command(paused ? "resume" : "pause")}>{paused ? <Play size={18} /> : <Pause size={18} />}{busy ? "Saving…" : paused ? "Resume" : "Pause"}</button>}</div>
          {active && <div className="focus-secondary-actions">
          {active && <button className="desk-outline-button" disabled={blocked} onClick={() => void command("end")}><Square size={16} />End session</button>}
          {onBreak && !ready && <button className="desk-text-action" disabled={blocked} onClick={() => void command("skip-break")}><SkipForward size={17} />Skip break</button>}
          </div>}
        </div>
        {!subjects.length && !loading && !preview && <Link className="desk-text-action" href={base + "/subjects"}>Add your first subject</Link>}
        <div className="focus-footer"><span>45 min study · 10 min break</span><button className="desk-text-action" onClick={() => setImmersive(v => !v)}>{immersive ? "Leave Focus Mode" : "Distraction-free view"}</button></div>
        <label className="focus-awake"><input type="checkbox" checked={awake} onChange={e => { setAwake(e.target.checked); setWakeError(""); }} />Keep screen awake when supported</label>{wakeError && <p className="focus-hint">{wakeError}</p>}
      </section>
      <section className="focus-secondary focus-summary" aria-labelledby="focus-progress"><div className="desk-section-heading"><div><p className="desk-kicker">SMALL STEPS, SAVED</p><h2 id="focus-progress">Your day, so far.</h2></div><strong>{timeLabel(totalSeconds)}</strong></div><p>{Math.max(0, target * 60 - totalSeconds) ? `${timeLabel(Math.max(0, target * 60 - totalSeconds))} remaining of your ${timeLabel(target * 60)} goal.` : "Your daily goal is reached. Every extra minute is a bonus."}</p><progress aria-label="Daily study goal" value={Math.min(totalSeconds, target * 60)} max={target * 60} /><form className="focus-goal-form" onSubmit={async event => { event.preventDefault(); const value = Number(goal); if (!Number.isInteger(value) || value < 15 || value > 720) { setGoalError("Use 15–720 whole minutes."); return; } setGoalError(""); await saveGoal(value); }}><label htmlFor="focus-goal">Daily goal <span>(minutes)</span></label><div><input id="focus-goal" type="number" min="15" max="720" step="1" inputMode="numeric" value={goal} onChange={e => setGoal(e.target.value)} disabled={preview || busy} /><button className="desk-outline-button" disabled={preview || blocked}>Save goal</button></div>{goalError && <p role="alert">{goalError}</p>}</form><p className="focus-hint">Your day follows {data?.settings.timezone || "your device timezone"}. Only study time counts.</p>
        <div className="focus-subject-progress">{data?.today.subjects.map(subject => <div key={subject.subjectId}><span>{subject.name}</span><strong>{timeLabel(subject.seconds)}{subject.goalMinutes ? ` / ${timeLabel(subject.goalMinutes * 60)}` : ""}</strong></div>)}</div>
      </section>
      <section className="focus-secondary focus-history"><div className="desk-section-heading"><h2>Recent focus.</h2></div>{!data?.recent.length ? <p>Your first focused minute starts here.</p> : <ul>{data.recent.map(item => <li key={item.id}><span><strong>{item.name}</strong><small>{new Date(item.startedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })} · {item.status === "running" ? "In progress" : item.status === "paused" ? "Paused" : "Saved"}</small></span><b>{timeLabel(item.seconds)}</b></li>)}</ul>}</section>
      <p className="focus-secondary focus-hint">Your saved timer follows its timestamps when you lock your phone or leave the app. Background alarms aren’t supported; reopen StudyDesk to see the current phase. A new study block always needs your tap.</p>
    </div>
  </>;
}
