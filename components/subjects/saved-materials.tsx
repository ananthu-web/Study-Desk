"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight, MoreVertical, RotateCw, Download, FileText, Folder, FolderPlus, Link2, Pencil, Plus, Trash2, Upload, X } from "lucide-react";
import { subjectApi, SubjectRequestError } from "./use-stored-subjects";
import { PdfReader, downloadPdf } from "./pdf-reader";
import type { StudyFolder, StudyResource, WorkspaceData } from "./workspace-types";
import type { SubjectColour } from "./subject-data";

type Dialog = { kind: "actions"; resource: StudyResource } | { kind: "upload" } | { kind: "folder"; folder?: StudyFolder } | { kind: "link"; resource?: StudyResource } | { kind: "resource"; resource: StudyResource } | { kind: "deleteFolder"; folder: StudyFolder } | { kind: "deleteResource"; resource: StudyResource } | null;
export function SavedMaterials({ subjectId, subjectName, subjectColour, folderId, onFolder }: { subjectId: string; subjectName: string; subjectColour: SubjectColour; folderId: string | null; onFolder: (id?: string) => void }) {
  const [data, setData] = useState<WorkspaceData | null>(null), [loading, setLoading] = useState(true), [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null), [formError, setFormError] = useState(""), [title, setTitle] = useState(""), [url, setUrl] = useState(""), [destination, setDestination] = useState("");
  const [busy, setBusy] = useState(false), [uploading, setUploading] = useState(false), [progress, setProgress] = useState(0), [uploadName, setUploadName] = useState(""), [viewer, setViewer] = useState<StudyResource | null>(null), [feedback, setFeedback] = useState("");
  const alive = useRef(true), uploadDestination = useRef<string | null>(null);
  const modal = useRef<HTMLDialogElement>(null), chooser = useRef<HTMLInputElement>(null), xhr = useRef<XMLHttpRequest | null>(null), uploadId = useRef<string | null>(null), active = useRef(false);
  const reload = useCallback(async (signal?: AbortSignal) => {
    setLoading(true); setError("");
    try { const next = await subjectApi<WorkspaceData>(`/${subjectId}/workspace${folderId ? `?folder=${folderId}` : ""}`, { signal }); if (!signal?.aborted) setData(next); }
    catch (error) { if (!signal?.aborted) setError(error instanceof Error ? error.message : "Your materials couldn’t load. Please try again."); }
    finally { if (!signal?.aborted) setLoading(false); }
  }, [subjectId, folderId]);
  useEffect(() => { const abort = new AbortController(); void reload(abort.signal); return () => abort.abort(); }, [reload]);
  useEffect(() => { alive.current = true; return () => { alive.current = false; xhr.current?.abort(); const pending = uploadId.current; if (pending) void subjectApi(`/${subjectId}/resources/${pending}`, { method: "DELETE" }).catch(() => undefined); }; }, [subjectId]);
  useEffect(() => { if (dialog && modal.current && !modal.current.open) modal.current.showModal(); if (!dialog && modal.current?.open) modal.current.close(); }, [dialog]);
  function open(next: Exclude<Dialog, null>) {
    setFormError(""); setDialog(next);
    setTitle(next.kind === "folder" ? next.folder?.name ?? "" : "resource" in next ? next.resource?.title ?? "" : "");
    setUrl("resource" in next ? next.resource?.url ?? "" : "");
    setDestination(next.kind === "folder" ? next.folder ? next.folder.parentId ?? "" : folderId ?? "" : "resource" in next && next.resource ? next.resource.folderId ?? "" : folderId ?? "");
  }
  function close() { if (active.current) return; modal.current?.close(); setDialog(null); setFormError(""); }
  async function submit(event: React.FormEvent) {
    event.preventDefault(); if (!dialog || dialog.kind === "actions" || active.current) return;
    if (dialog.kind === "upload") {
      if (!destination) { setFormError("Choose a folder for your PDF."); return; }
      uploadDestination.current = destination;
      // Close the native modal first so its inert backdrop does not block the file input.
      close();
      chooser.current?.click();
      return;
    }
    active.current = true; setBusy(true); setFormError("");
    try {
      const selected = dialog;
      if (selected.kind === "folder") await subjectApi(`/${subjectId}/folders${selected.folder ? `/${selected.folder.id}` : ""}`, { method: selected.folder ? "PATCH" : "POST", body: JSON.stringify({ name: title, parentId: destination || null }) });
      else if (selected.kind === "link" || selected.kind === "resource") await subjectApi(`/${subjectId}/resources${selected.resource ? `/${selected.resource.id}` : ""}`, { method: selected.resource ? "PATCH" : "POST", body: JSON.stringify({ title, folderId: destination || null, ...((selected.kind === "link" || selected.resource.type === "link") ? { url } : {}), ...(!selected.resource ? { type: "link" } : {}) }) });
      else if (selected.kind === "deleteFolder") await subjectApi(`/${subjectId}/folders/${selected.folder.id}`, { method: "DELETE" });
      else await subjectApi(`/${subjectId}/resources/${selected.resource.id}`, { method: "DELETE" });
      modal.current?.close(); setDialog(null); setFeedback(selected.kind.startsWith("delete") ? "Deleted. Your materials are up to date." : "Saved to your subject.");
      if (selected.kind === "deleteFolder" && selected.folder.id === folderId) onFolder(selected.folder.parentId ?? undefined); else await reload();
    } catch (error) { setFormError(error instanceof Error ? error.message : "This change couldn’t finish. Please try again."); }
    finally { active.current = false; setBusy(false); }
  }
  function chooseUpload() {
    if (!folderId) { open({ kind: "upload" }); return; }
    uploadDestination.current = folderId;
    chooser.current?.click();
  }
  async function upload(file: File, targetFolder: string | null) {
    if (uploading) return;
    if (!targetFolder) { setActionError("Choose a folder before uploading a PDF."); return; }
    setActionError(""); setFeedback("");
    if (file.size > 20 * 1024 * 1024 || file.size < 8 || !(await file.slice(0, 8).text()).startsWith("%PDF-")) { setActionError("Choose a PDF document up to 20 MB."); return; }
    setUploading(true); setProgress(0); setUploadName(file.name);
    try {
      const ticket = await subjectApi<{ resource: StudyResource; uploadUrl: string }>(`/${subjectId}/resources`, { method: "POST", body: JSON.stringify({ title: file.name.replace(/\.pdf$/i, "").slice(0, 120) || "Document", folderId: targetFolder, type: "pdf", size: file.size }) });
      uploadId.current = ticket.resource.id;
      if (!alive.current) { await subjectApi(`/${subjectId}/resources/${ticket.resource.id}`, { method: "DELETE" }); uploadId.current = null; return; }
      await new Promise<void>((resolve, reject) => {
        const request = new XMLHttpRequest(); xhr.current = request;
        request.open("PUT", ticket.uploadUrl); request.setRequestHeader("Content-Type", "application/pdf");
        request.upload.onprogress = event => { if (event.lengthComputable) setProgress(Math.round(event.loaded / event.total * 100)); };
        request.onload = () => request.status >= 200 && request.status < 300 ? resolve() : reject(new Error("The file upload was refused. Please try again."));
        request.onerror = () => reject(new Error("Upload connection lost. Check your connection and try again."));
        request.onabort = () => reject(new Error("Upload cancelled."));
        request.timeout = 180000; request.ontimeout = () => reject(new Error("Upload timed out. Please try again.")); request.send(file);
      });
      await subjectApi(`/${subjectId}/resources/${ticket.resource.id}/complete`, { method: "POST" });
      uploadId.current = null; setFeedback(`${file.name} uploaded and ready to read.`);
    } catch (error) {
      const pending = uploadId.current;
      if (pending) { try { await subjectApi(`/${subjectId}/resources/${pending}`, { method: "DELETE" }); uploadId.current = null; } catch { /* Keep the unfinished row available for cleanup retry. */ } }
      setActionError(error instanceof Error ? error.message : "The upload didn’t finish. You can remove an unfinished item below.");
    } finally { xhr.current = null; setUploading(false); await reload(); }
  }
  async function finish(resource: StudyResource) {
    if (active.current) return; active.current = true; setBusy(true); setActionError("");
    try { await subjectApi(`/${subjectId}/resources/${resource.id}/complete`, { method: "POST" }); setFeedback("Upload checked and ready to read."); await reload(); }
    catch (error) { setActionError(error instanceof Error ? error.message : "The upload couldn’t be completed. Remove it and upload again."); }
    finally { active.current = false; setBusy(false); }
  }
  const all = data?.folders ?? [], current = all.find(folder => folder.id === folderId), children = all.filter(folder => folder.parentId === folderId);
  const breadcrumbs: StudyFolder[] = []; let cursor = current; for (let i = 0; cursor && i < 5; i++) { breadcrumbs.unshift(cursor); cursor = all.find(folder => folder.id === cursor?.parentId); }
  const deleting = dialog?.kind === "deleteFolder" || dialog?.kind === "deleteResource";
  const invalidDestination = new Set<string>(); if (dialog?.kind === "folder" && dialog.folder) { invalidDestination.add(dialog.folder.id); for (let i = 0; i < 5; i++) for (const folder of all) if (folder.parentId && invalidDestination.has(folder.parentId)) invalidDestination.add(folder.id); }
  return <div className={`saved-materials subject-colour-${subjectColour}`}><div className={folderId ? "workspace-panel" : "workspace-root"}><header className="workspace-header"><div className="subject-material-heading"><div><p className="desk-kicker">EVERYTHING IN ITS PLACE</p><h2>{current?.name || "Study materials"}</h2></div>{data && <span className="subject-status-chip">{(data.usedBytes / 1024 / 1024).toFixed(1)} / 100 MB</span>}</div>
    <div className="workspace-path-row"><nav className="subject-breadcrumbs" aria-label="Folder path"><button disabled={uploading} onClick={() => onFolder()}>{subjectName}</button>{breadcrumbs.map(folder => <span className="workspace-crumb" key={folder.id}><ChevronRight size={14} /><button disabled={uploading} onClick={() => onFolder(folder.id)} aria-current={folder.id === folderId ? "location" : undefined}>{folder.name}</button></span>)}</nav>{current && <button className="subject-edit-button workspace-folder-edit" disabled={uploading || busy} aria-label={current.deleting ? "Retry folder deletion" : "Edit this folder"} title={current.deleting ? "Retry folder deletion" : "Edit this folder"} onClick={() => open({ kind: current.deleting ? "deleteFolder" : "folder", folder: current })}>{current.deleting ? <Trash2 size={17} /> : <Pencil size={17} />}</button>}</div>
    <div className="workspace-toolbar">
      <button className="desk-outline-button" disabled={loading || uploading || busy || current?.deleting} onClick={() => open({ kind: "folder" })}><FolderPlus size={17} />New folder</button>
      <button className="desk-outline-button" disabled={loading || uploading || busy || current?.deleting || !all.some(folder => !folder.deleting)} onClick={chooseUpload}><Upload size={17} />Upload PDF</button>
      <button className="desk-outline-button" disabled={loading || uploading || busy || current?.deleting || !all.some(folder => !folder.deleting)} onClick={() => open({ kind: "link" })}><Link2 size={17} />Add link</button>
      <input ref={chooser} type="file" accept="application/pdf,.pdf" className="sr-only" tabIndex={-1} aria-label="Choose PDF" onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void upload(file, uploadDestination.current); }} />

    </div>
    {!folderId && !loading && !error && children.length > 0 && <p className="subject-section-help">Choose a destination folder when adding PDFs or links.</p>}
    </header>
    {feedback && <p className="subject-live-feedback" role="status">{feedback}</p>}
    {uploading && <div className="workspace-upload" role="status"><strong>{uploadName}</strong><span>{progress === 100 ? "Checking your PDF…" : `Uploading · ${progress}%`}</span><progress max={100} value={progress} /><button className="desk-text-action" disabled={!xhr.current} onClick={() => xhr.current?.abort()}>Cancel upload</button></div>}
    {(error || actionError) && <div className="workspace-error" role="alert"><p>{error || actionError}</p><button className="desk-outline-button" onClick={() => { setActionError(""); void reload(); }}>Refresh materials</button>{folderId && <button className="desk-text-action" onClick={() => onFolder()}>Back to subject</button>}</div>}
    {loading ? <p className="subject-load-state" role="status">Opening your materials…</p> : data && <>
      {children.length > 0 && <section className="workspace-group" aria-label="Folders"><div className="workspace-group-heading"><h3>Folders</h3><span>{children.length} {children.length === 1 ? "folder" : "folders"}</span></div><div className="subject-folder-grid">{children.map(folder => <article className="saved-folder" key={folder.id}><button className="saved-folder-open" disabled={uploading || folder.deleting} onClick={() => onFolder(folder.id)}><Folder size={29} /><strong>{folder.name}</strong><span>{folder.deleting ? "Cleanup pending" : "Open folder"}<ChevronRight size={16} /></span></button><div className="saved-row-actions"><button className="subject-edit-button" disabled={uploading || folder.deleting} onClick={() => open({ kind: "folder", folder })} aria-label={`Edit folder ${folder.name}`}><Pencil size={16} /></button><button className="subject-edit-button" disabled={uploading} onClick={() => open({ kind: "deleteFolder", folder })} aria-label={`Delete folder ${folder.name}`}><Trash2 size={16} /></button></div></article>)}</div></section>}
      {!children.length && !data.resources.length && !error && !actionError && <div className="subject-material-empty"><Folder size={36} /><h3>Room for your next chapter.</h3><p>{folderId ? "Upload your PDFs, add a class link, or create a subfolder here." : "Create a folder to add your study materials."}</p>{!folderId && <button className="desk-primary" onClick={() => open({ kind: "folder" })}><FolderPlus size={17} />Create a folder</button>}<span>{folderId ? "PDFs up to 20 MB · private to your account" : "Keep each chapter or topic together."}</span></div>}
      {data.resources.length > 0 && <section className="workspace-group" aria-label="Files and links">
        <div className="workspace-group-heading"><h3>Files &amp; links</h3><span>{data.resources.length} {data.resources.length === 1 ? "item" : "items"}</span></div>
        <div className="workspace-file-grid">{data.resources.map(resource => {
          const content = <><span className="saved-file-symbol" aria-hidden="true">{resource.type === "pdf" ? <FileText size={28} /> : <Link2 size={25} />}</span><strong>{resource.title}</strong><small>{resource.status === "ready" ? resource.type === "pdf" ? `PDF · ${(resource.size / 1024 / 1024).toFixed(1)} MB` : "Website link" : resource.status === "uploading" ? "Unfinished upload" : "Cleanup pending"}</small></>;
          return <article key={resource.id} className="saved-file">
            <button className="subject-edit-button saved-file-more" disabled={uploading || busy} aria-label={`Actions for ${resource.title}`} onClick={() => open({ kind: "actions", resource })}><MoreVertical size={20} /></button>
            {resource.type === "link" && resource.status === "ready" ? <a href={resource.url} target="_blank" rel="noopener noreferrer" className="saved-file-open" title={resource.title} aria-label={`Open ${resource.title} in a new tab`}>{content}</a> : <button className="saved-file-open" title={resource.title} aria-label={`Open ${resource.title}`} disabled={resource.status !== "ready" || uploading} onClick={() => setViewer(resource)}>{content}</button>}
          </article>;
        })}</div>
      </section>}
    </>}
    </div>
    <dialog ref={modal} className="desk-dialog subject-dialog" aria-labelledby="workspace-dialog-title" onCancel={event => { if (busy) event.preventDefault(); else setDialog(null); }}>
      <button className="desk-icon-button desk-dialog-close" disabled={busy} aria-label="Close material dialog" onClick={close}><X size={19} /></button>
      <div className="subject-dialog-body">
        <p className="desk-kicker">EVERYTHING IN ITS PLACE</p>
        <h2 id="workspace-dialog-title">{dialog?.kind === "actions" ? dialog.resource.title : deleting ? "Ready to let this go?" : dialog?.kind === "folder" ? dialog.folder ? "A little reorganisation." : "Room for a new chapter." : dialog?.kind === "upload" ? "A home for your PDF." : dialog?.kind === "resource" ? "Keep it organised." : "Keep a useful link."}</h2>
        {formError && <p role="alert" className="workspace-error">{formError}</p>}
        {dialog?.kind === "actions" ? <div className="workspace-file-actions">
          <p>{dialog.resource.status === "uploading" ? "This upload has not finished yet." : dialog.resource.status === "deleting" ? "Cleanup is pending. You can retry deletion." : dialog.resource.type === "pdf" ? `PDF · ${(dialog.resource.size / 1024 / 1024).toFixed(1)} MB` : "Website link · opens in a new tab"}</p>
          {dialog.resource.status === "uploading" && <button className="desk-outline-button" onClick={() => { const resource = dialog.resource; close(); void finish(resource); }}><RotateCw size={18} />Check upload</button>}
          {dialog.resource.type === "pdf" && dialog.resource.status === "ready" && <button className="desk-outline-button" onClick={() => { const resource = dialog.resource; close(); void downloadPdf(subjectId, resource.id).catch(() => setActionError("The download couldn’t start. Please try again.")); }}><Download size={18} />Download</button>}
          <button className="desk-outline-button" disabled={dialog.resource.status !== "ready"} onClick={() => open({ kind: "resource", resource: dialog.resource })}><Pencil size={18} />Rename or move</button>
          <button className="desk-outline-button is-danger" onClick={() => open({ kind: "deleteResource", resource: dialog.resource })}><Trash2 size={18} />{dialog.resource.status === "deleting" ? "Retry deletion" : "Delete"}</button>
          <button className="desk-outline-button" onClick={close}>Done</button>
        </div> : <form className="workspace-form" onSubmit={event => void submit(event)}><fieldset disabled={busy}>
          {deleting ? <p>{dialog?.kind === "deleteFolder" ? `Delete “${dialog.folder.name}” and every subfolder and material inside it?` : dialog?.kind === "deleteResource" ? `Permanently delete “${dialog.resource.title}”?` : ""} This can’t be undone. If file cleanup fails, you can retry deletion safely.</p> : <>
            {dialog?.kind !== "upload" && <><label htmlFor="workspace-item-title">{dialog?.kind === "folder" ? "Folder name" : "Title"}</label><input id="workspace-item-title" value={title} onChange={event => setTitle(event.target.value)} required maxLength={dialog?.kind === "folder" ? 60 : 120} placeholder={dialog?.kind === "folder" ? "e.g. Chapter one" : "A title you’ll recognise"} /></>}
            {(dialog?.kind === "link" || dialog?.kind === "resource" && dialog.resource.type === "link") && <><label htmlFor="workspace-item-url">Website address</label><input id="workspace-item-url" type="url" value={url} onChange={event => setUrl(event.target.value)} placeholder="https://…" required maxLength={2048} /></>}
            {dialog?.kind === "upload" && <p>Choose the folder where you want to keep this PDF, then select your file.</p>}
            <label htmlFor="workspace-destination">{dialog?.kind === "folder" ? "Inside" : "Folder"}</label>
            <select id="workspace-destination" required={dialog?.kind !== "folder"} value={destination} onChange={event => setDestination(event.target.value)}>
              {dialog?.kind === "folder" ? <option value="">Subject root</option> : <option value="" disabled>Choose a folder</option>}
              {all.filter(folder => !invalidDestination.has(folder.id) && !folder.deleting).map(folder => <option value={folder.id} key={folder.id}>{subjectName} / {breadcrumbsFor(all, folder)}</option>)}
            </select>
          </>}
          <div className="subject-form-actions"><button type="button" className="desk-outline-button" onClick={close}>Cancel</button><button type="submit" className={deleting ? "subject-danger-button" : "desk-primary"}>{busy ? deleting ? "Deleting…" : "Saving…" : deleting ? "Delete permanently" : dialog?.kind === "upload" ? "Choose PDF" : "Save"}</button></div>
        </fieldset></form>}
      </div>
    </dialog>
    {viewer && <PdfReader subjectId={subjectId} resource={viewer} onClose={() => setViewer(null)} />}
  </div>;
}
function breadcrumbsFor(all: StudyFolder[], folder: StudyFolder) { const names = [folder.name]; let parent = folder.parentId; for (let i = 0; parent && i < 5; i++) { const entry = all.find(item => item.id === parent); if (!entry) break; names.unshift(entry.name); parent = entry.parentId; } return names.join(" / "); }
