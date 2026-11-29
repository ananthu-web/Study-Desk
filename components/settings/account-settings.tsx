"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, Eye, EyeOff, KeyRound, Pencil, UserRound } from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { authClient } from "@/components/auth/auth-client";

type Panel = "none" | "name" | "password";

export function AccountSettings({ name, email, preview }: { name: string; email: string; preview: boolean }) {
  const router = useRouter(), [panel, setPanel] = useState<Panel>("none"), [notice, setNotice] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [draftName, setDraftName] = useState(name), [current, setCurrent] = useState(""), [next, setNext] = useState(""), [again, setAgain] = useState(""), [show, setShow] = useState(false), [others, setOthers] = useState(true);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(""), 4000); return () => clearTimeout(timer); }, [notice]);
  const open = (target: Panel) => { setError(""); setNotice(""); setDraftName(name); setCurrent(""); setNext(""); setAgain(""); setShow(false); setPanel(panel === target ? "none" : target); };

  async function saveName(event: FormEvent) {
    event.preventDefault(); if (busy || preview) return;
    const value = draftName.trim();
    if (!value || value.length > 100) { setError("Use a name between 1 and 100 characters."); return; }
    if (value === name) { setPanel("none"); return; }
    setBusy(true); setError("");
    try {
      const result = await authClient.updateUser({ name: value });
      if (result.error) throw new Error();
      setPanel("none"); setNotice("Your name is saved."); router.refresh();
    } catch { setError("Couldn’t save your name. Check your connection and try again."); }
    finally { setBusy(false); }
  }
  async function savePassword(event: FormEvent) {
    event.preventDefault(); if (busy || preview) return;
    if (!current) { setError("Enter your current password."); return; }
    if (next.length < 8) { setError("Use at least 8 characters for your new password."); return; }
    if (next.length > 128) { setError("Use no more than 128 characters."); return; }
    if (next === current) { setError("Choose a password different from your current one."); return; }
    if (next !== again) { setError("Your new passwords don’t match."); return; }
    setBusy(true); setError("");
    try {
      const result = await authClient.changePassword({ currentPassword: current, newPassword: next, revokeOtherSessions: others });
      if (result.error) { setError(result.error.status === 429 ? "Too many tries. Wait a minute and try again." : "That current password isn’t right, or the change couldn’t be saved."); return; }
      setPanel("none"); setCurrent(""); setNext(""); setAgain(""); setNotice(others ? "Your password is changed. Other devices were signed out." : "Your password is changed.");
    } catch { setError("Couldn’t change your password. Check your connection and try again."); }
    finally { setBusy(false); }
  }

  return <section className="desk-settings-section" aria-labelledby="set-account-title">
    <div className="set-heading"><span aria-hidden="true"><UserRound size={20} /></span><div><h2 id="set-account-title">Your account</h2><p>{preview ? "Fictional student for this design preview." : "Signed in to your private study space."}</p></div></div>
    <dl className="set-details"><div><dt>Name</dt><dd className="desk-settings-name">{name}</dd></div>{(email || preview) && <div><dt>Email</dt><dd>{preview ? "alex@example.com" : email}</dd></div>}</dl>
    <div className="set-account-actions">
      <button type="button" className="set-action" aria-expanded={panel === "name"} disabled={preview} onClick={() => open("name")}><Pencil size={16} aria-hidden="true" />Change name</button>
      <button type="button" className="set-action" aria-expanded={panel === "password"} disabled={preview} onClick={() => open("password")}><KeyRound size={16} aria-hidden="true" />Change password</button>
    </div>
    {panel === "name" && <form className="plan-form set-form set-panel" onSubmit={saveName} aria-busy={busy}><fieldset disabled={busy}><label htmlFor="set-name">Your name</label><input id="set-name" value={draftName} onChange={e => setDraftName(e.target.value)} maxLength={100} autoComplete="name" autoFocus /></fieldset>
      {error && <p className="field-error" role="alert">{error}</p>}<div className="set-actions"><button className="desk-primary" disabled={busy}>{busy ? "Saving…" : "Save name"}<Check size={16} /></button><button type="button" className="desk-outline-button" disabled={busy} onClick={() => open("none")}>Cancel</button></div></form>}
    {panel === "password" && <form className="plan-form set-form set-panel" onSubmit={savePassword} aria-busy={busy}><fieldset disabled={busy}>
      <label htmlFor="set-current">Current password</label><input id="set-current" type={show ? "text" : "password"} value={current} onChange={e => setCurrent(e.target.value)} autoComplete="current-password" autoFocus />
      <label htmlFor="set-new">New password</label><input id="set-new" type={show ? "text" : "password"} value={next} onChange={e => setNext(e.target.value)} autoComplete="new-password" maxLength={128} aria-describedby="set-new-hint" />
      <p id="set-new-hint" className={`set-help${next.length >= 8 ? " is-met" : ""}`}>{next.length >= 8 ? "✓ " : ""}Use at least 8 characters.</p>
      <label htmlFor="set-again">Confirm new password</label><input id="set-again" type={show ? "text" : "password"} value={again} onChange={e => setAgain(e.target.value)} autoComplete="new-password" maxLength={128} />
      <button type="button" className="set-link" aria-pressed={show} onClick={() => setShow(!show)}>{show ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}&nbsp;{show ? "Hide passwords" : "Show passwords"}</button>
      <label className="set-check"><input type="checkbox" checked={others} onChange={e => setOthers(e.target.checked)} />Sign out my other devices</label></fieldset>
      {error && <p className="field-error" role="alert">{error}</p>}<div className="set-actions"><button className="desk-primary" disabled={busy}>{busy ? "Saving…" : "Change password"}<Check size={16} /></button><button type="button" className="desk-outline-button" disabled={busy} onClick={() => open("none")}>Cancel</button></div></form>}
    <div className="plan-feedback" role="status" aria-live="polite">{notice}</div>
    <p className="set-help">Forgot your password? Recovery by email arrives once email sending is set up. You can change it here while signed in.</p>
    {preview ? <p className="desk-dialog-note">Logout is available in your signed-in workspace.</p> : <LogoutButton />}
  </section>;
}
