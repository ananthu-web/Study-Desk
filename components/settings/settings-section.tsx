"use client";
import { useEffect, useState } from "react";
import { Check, RotateCw, Timer, Palette, Globe2 } from "lucide-react";
import { PageHero } from "@/components/dashboard/page-hero";
import { ThemePreference } from "@/components/dashboard/theme-preference";
import { AccountSettings } from "./account-settings";
import { useFocus } from "@/components/focus/focus-provider";
import "@/components/planner/planner.css";
import "./settings.css";

const STUDY = [15, 25, 30, 45, 50, 60, 90], BREAK = [5, 10, 15, 20, 30], GOAL = [30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 480];
type Draft = { studyMinutes?: number; breakMinutes?: number; goalMinutes?: number; timezone?: string };
const withCurrent = (list: number[], current: number) => [...new Set([...list, current])].sort((a, b) => a - b);
const minutesLabel = (minutes: number) => minutes >= 60 ? `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}` : `${minutes} min`;
function deviceZone() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; } }
function zones(current: string) {
  let list: string[] = []; try { list = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.("timeZone") || []; } catch { list = []; }
  return [...new Set([current, deviceZone(), "UTC", ...list])].sort();
}

export function SettingsSection({ name, email, preview = false }: { name: string; email: string; preview?: boolean }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const hero = <PageHero><div className="desk-heading"><div><p className="desk-kicker">MAKE YOURSELF AT HOME</p><h1>Your space, <em>your way.</em></h1><p>A few small choices for a more comfortable desk.</p></div></div></PageHero>;
  // Timezone names and locale resolve after hydration, so server and phone text cannot disagree.
  if (!mounted) return <>{hero}<div className="desk-sheet"><div className="plan-loading" role="status"><Timer size={23} /><p>Opening your settings…</p><span /><span /></div></div></>;
  return <>{hero}<SettingsBody name={name} email={email} preview={preview} /></>;
}

function SettingsBody({ name, email, preview }: { name: string; email: string; preview: boolean }) {
  const focus = useFocus(), data = focus.data;
  const saved = { studyMinutes: data?.settings.studyMinutes ?? 45, breakMinutes: data?.settings.breakMinutes ?? 10, goalMinutes: data?.settings.goalMinutes ?? 120, timezone: data?.settings.timezone ?? deviceZone() };
  const [draft, setDraft] = useState<Draft>({}), [notice, setNotice] = useState(""), [failed, setFailed] = useState(false), [online, setOnline] = useState(true);
  const value = { ...saved, ...draft };
  const changes = (Object.keys(draft) as (keyof Draft)[]).filter(key => draft[key] !== saved[key]);
  const waiting = !preview && !data, blocked = preview || waiting || focus.busy || !online;
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(""), 4000); return () => clearTimeout(timer); }, [notice]);
  useEffect(() => { const sync = () => setOnline(navigator.onLine); sync(); window.addEventListener("online", sync); window.addEventListener("offline", sync); return () => { window.removeEventListener("online", sync); window.removeEventListener("offline", sync); }; }, []);
  const set = <K extends keyof Draft>(key: K, next: Draft[K]) => { setNotice(""); setFailed(false); setDraft(previous => ({ ...previous, [key]: next })); };
  async function save() {
    if (!changes.length || blocked) return;
    const body = Object.fromEntries(changes.map(key => [key, draft[key]]));
    if (await focus.saveSettings(body)) { setDraft({}); setFailed(false); setNotice("Your settings are saved."); } else setFailed(true);
  }
  const device = deviceZone();
  return <div className="desk-sheet set-sheet">
    {preview && <p className="plan-notice">Design preview · changes here aren’t saved. Sign in to set your own.</p>}
    <section className="desk-settings-section"><div className="set-heading"><span aria-hidden="true"><Palette size={20} /></span><div><h2>Appearance</h2><p>Choose what feels comfortable. System follows your device.</p></div></div><ThemePreference /></section>
    <section className="desk-settings-section" aria-labelledby="set-study-title"><div className="set-heading"><span aria-hidden="true"><Timer size={20} /></span><div><h2 id="set-study-title">Study timer</h2><p>Set the rhythm that works for you.</p></div></div>
      {waiting && !focus.error ? <div className="plan-loading" role="status"><p>Opening your settings…</p><span /></div> : <form className="plan-form set-form" onSubmit={event => { event.preventDefault(); void save(); }} aria-busy={focus.busy}><fieldset disabled={preview || waiting || focus.busy}>
        <div className="set-pair"><div><label htmlFor="set-study">Study block</label><select id="set-study" value={value.studyMinutes} onChange={e => set("studyMinutes", Number(e.target.value))}>{withCurrent(STUDY, value.studyMinutes).map(m => <option key={m} value={m}>{minutesLabel(m)}</option>)}</select></div><div><label htmlFor="set-break">Break</label><select id="set-break" value={value.breakMinutes} onChange={e => set("breakMinutes", Number(e.target.value))}>{withCurrent(BREAK, value.breakMinutes).map(m => <option key={m} value={m}>{minutesLabel(m)}</option>)}</select></div></div>
        <p className="set-help">Applies to your next session. A timer already running keeps its length.</p>
        <label htmlFor="set-goal">Daily study goal</label><select id="set-goal" value={value.goalMinutes} onChange={e => set("goalMinutes", Number(e.target.value))}>{withCurrent(GOAL, value.goalMinutes).map(m => <option key={m} value={m}>{minutesLabel(m)}</option>)}</select>
        <p className="set-help">Applies right away on Home and Focus.</p>
        <label htmlFor="set-zone"><Globe2 size={14} aria-hidden="true" /> Timezone</label><select id="set-zone" value={value.timezone} onChange={e => set("timezone", e.target.value)}>{zones(value.timezone).map(zone => <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>)}</select>
        {value.timezone !== device && <button type="button" className="set-link" onClick={() => set("timezone", device)}>Use this device’s timezone · {device.replaceAll("_", " ")}</button>}
        <p className="set-help">Your study day runs from midnight to midnight in this timezone. Study time already recorded is kept.</p>
      </fieldset>
        {(focus.error || failed) && <div className="plan-notice is-error" role="alert"><p>{focus.error || "Couldn’t save your settings. Check the message and try again."}</p><button type="button" className="desk-outline-button" disabled={focus.busy} onClick={() => void focus.refresh()}><RotateCw size={16} />Try again</button></div>}
        {!online && <p className="set-help" role="status">You’re offline. Reconnect to save changes.</p>}
        <div className="set-actions"><button className="desk-primary" disabled={blocked || !changes.length}>{focus.busy ? "Saving…" : "Save settings"}<Check size={16} /></button>{!!changes.length && !focus.busy && <button type="button" className="desk-outline-button" onClick={() => { setDraft({}); setFailed(false); }}>Undo changes</button>}</div>
        <div className="plan-feedback" role="status" aria-live="polite">{notice}</div></form>}
    </section>
    <AccountSettings name={name} email={email} preview={preview} />
  </div>;
}
