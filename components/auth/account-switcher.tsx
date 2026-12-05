"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Eye, EyeOff, Plus, RotateCw, X } from "lucide-react";
import "./account-switcher.css";
type DeviceAccount = { user: { id: string; name: string; email: string }; session: { token: string } };
class AccountError extends Error { constructor(message: string, public status: number) { super(message); } }
async function request(path: string, body?: unknown, signal?: AbortSignal) {
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 20000);
  const abort = () => controller.abort(); signal?.addEventListener("abort", abort, { once: true }); if (signal?.aborted) controller.abort();
  try {
    const response = await fetch(`/api/auth/${path}`, { method: body ? "POST" : "GET", cache: "no-store", signal: controller.signal, ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new AccountError(response.status === 429 ? "Too many attempts. Wait a minute and try again." : response.status >= 500 ? "Accounts couldn’t sync. Try again." : path === "sign-in/email" ? "Email or password is incorrect." : "That sign-in expired. Add the account again.", response.status);
    return data;
  } finally { clearTimeout(timeout); signal?.removeEventListener("abort", abort); }
}
function openAccount(userId: string) {
  try { localStorage.setItem("studydesk-active-account", JSON.stringify({ userId, at: Date.now() })); } catch { /* BroadcastChannel covers storage-disabled browsers where available. */ }
  if (typeof BroadcastChannel !== "undefined") { const channel = new BroadcastChannel("studydesk-accounts"); channel.postMessage({ userId }); channel.close(); }
  // A full document navigation discards all previous-user component and router caches.
  window.location.assign("/dashboard");
}
export function AccountSwitcher({ userId, name }: { userId: string; name: string }) {
  const [accounts, setAccounts] = useState<DeviceAccount[]>([]), [error, setError] = useState(""), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [adding, setAdding] = useState(false), [visible, setVisible] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null), mutation = useRef(false), alive = useRef(true), controller = useRef<AbortController | null>(null);
  const load = useCallback(async () => {
    if (mutation.current) return;
    controller.current?.abort(); const read = new AbortController(); controller.current = read; setLoading(true);
    try { const data = await request("multi-session/list-device-sessions", undefined, read.signal); if (alive.current && !read.signal.aborted) { setAccounts((data as DeviceAccount[]).sort((a, b) => a.user.email.localeCompare(b.user.email))); setError(""); } }
    catch { if (alive.current && !read.signal.aborted) setError("Saved accounts couldn’t load. Retry to switch."); }
    finally { if (alive.current && !read.signal.aborted) setLoading(false); }
  }, []);
  useEffect(() => { alive.current = true; void load(); const sync = () => { if (document.visibilityState === "visible") void load(); }; document.addEventListener("visibilitychange", sync); window.addEventListener("online", sync); return () => { alive.current = false; controller.current?.abort(); document.removeEventListener("visibilitychange", sync); window.removeEventListener("online", sync); }; }, [load]);
  useEffect(() => { if (adding && !dialog.current?.open) dialog.current?.showModal(); else if (!adding) dialog.current?.close(); }, [adding]);
  const close = () => { if (!mutation.current) { setAdding(false); setVisible(false); setError(""); dialog.current?.querySelector<HTMLFormElement>("form")?.reset(); } };
  async function recoverIdentity() {
    try {
      const data = await request("get-session");
      if (!data?.user?.id) { window.location.assign("/"); return true; }
      if (data.user.id !== userId) { openAccount(data.user.id); return true; }
      return false;
    } catch { window.location.assign("/dashboard"); return true; }
  }
  async function change(account: DeviceAccount) {
    if (mutation.current || account.user.id === userId) return;
    mutation.current = true; setBusy(true); setError("");
    try { const data = await request("multi-session/set-active", { sessionToken: account.session.token }); if (!data?.user?.id) throw new Error(); openAccount(data.user.id); }
    catch (error) { if (await recoverIdentity()) return; setError(error instanceof AccountError ? error.message : "Couldn’t switch accounts. Reconnect and retry."); mutation.current = false; setBusy(false); }
  }
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (mutation.current) return;
    const form = event.currentTarget, fields = new FormData(form);
    mutation.current = true; controller.current?.abort(); setBusy(true); setError("");
    try { const data = await request("sign-in/email", { email: String(fields.get("email") || "").trim(), password: String(fields.get("password") || ""), rememberMe: true }); if (!data?.user?.id) throw new Error(); form.reset(); setVisible(false); openAccount(data.user.id); }
    catch (error) { if (await recoverIdentity()) return; setError(error instanceof AccountError ? error.message : "Couldn’t sign in. Check your connection and retry."); mutation.current = false; setBusy(false); }
  }
  return <div className="account-switcher">
    <div className="account-switch-options" role="group" aria-label="Switch account" aria-busy={loading || busy}>
      {!accounts.some(account => account.user.id === userId) && <button className="account-switch-option" aria-pressed="true" disabled={busy}><Check size={14} /><span>{name}</span></button>}
      {accounts.map(account => <button key={account.user.id} className="account-switch-option" title={account.user.email} aria-label={`Switch to ${account.user.name} (${account.user.email})`} aria-pressed={account.user.id === userId} disabled={busy || loading} onClick={() => void change(account)}>{account.user.id === userId && <Check size={14} />}<span>{account.user.name}</span></button>)}
      <button className="account-switch-add" aria-label="Add another account" disabled={busy || loading} onClick={() => { setError(""); setAdding(true); }}><Plus size={16} /><span>Add account</span></button>
    </div>
    {error && !adding && <div className="account-switch-error" role="alert"><span>{error}</span><button onClick={() => void load()} disabled={busy || loading}><RotateCw size={14} />Retry</button></div>}
    <dialog ref={dialog} className="desk-dialog account-dialog" aria-labelledby="account-dialog-title" onCancel={event => { if (busy) event.preventDefault(); else close(); }} onClose={() => { if (!mutation.current) setAdding(false); }}>
      <button className="desk-dialog-close desk-icon-button" aria-label="Close account sign-in" disabled={busy} onClick={close}><X size={18} /></button>
      <h2 id="account-dialog-title">Add account</h2><p>Sign in once to switch between accounts on this device.</p>
      <form onSubmit={event => void signIn(event)} aria-busy={busy}><fieldset disabled={busy}><label htmlFor="switch-email">Email</label><input id="switch-email" name="email" type="email" autoComplete="username" required maxLength={254} />
      <label htmlFor="switch-password">Password</label><div className="account-switch-password"><input id="switch-password" name="password" type={visible ? "text" : "password"} autoComplete="current-password" required maxLength={128} /><button type="button" className="desk-icon-button" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(value => !value)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></fieldset>
      {adding && error && <p className="field-error" role="alert">{error}</p>}<button className="desk-primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button></form>
    </dialog>
  </div>;
}
