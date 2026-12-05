# Subjects — complete section blueprint

Updated 4 November 2026. Implementation is complete for the scope below, tested locally with an isolated database and real private B2 storage. Production environment setup and physical iPhone verification remain deployment checks.

## Purpose and journey

Subjects → subject workspace → chapter folder → PDF or class link, with Quick notes beside Materials. Keep the accepted warm stone/charcoal, green subject panel, shared book logo, serif headings, readable body text, capsule controls, and mobile bottom navigation. No ambient motion in study workspaces. Materials/Notes changes preserve scroll; opening another subject resets the workspace to its heading.

## Implemented features

- Subjects: authenticated create/read/update/delete, six colours, descriptions, optional daily goals, unique names per student. Home shows saved subjects. Samples remain separate in-memory examples.
- Folders: create, rename, move within the subject, browse nested folders with breadcrumbs, and recursively delete with confirmation. Five levels maximum; 100 folders per subject; case-insensitive sibling names; no cycles or cross-subject parents.
- Materials: private PDFs and HTTPS resource/class links. Create links, rename/move resources, edit link addresses, delete individual resources, and open links safely in a new tab. Up to 200 materials per subject. PDFs and links must belong to a folder; the subject root shows folders only.
- PDFs: choose/upload, actual progress and cancellation, completion validation, unfinished-upload recovery/removal, canvas reader with page navigation and zoom, download original, rename/move/delete. Downloads use the latest displayed title. Private signed access is checked before every URL is issued.
- Notes: one plain-text quick note per subject; 20,000 characters; automatic saving after 900ms of inactivity; visible saving/saved/unsaved/error states; retry; version-based conflict rejection; copy draft and reload saved note actions. Session-local drafts recover interrupted editing where browser storage is available. Warn before leaving with unsaved changes. Browser history/navigation cannot guarantee a save while offline; recovered drafts are the fallback.

## Screens and interactions

Shelf: header/action, book-like cards (the own/sample switch was removed at handover on 29 November 2026; samples remain only in the development preview), optional daily intention, Add/Edit form, empty/error/retry states. Subject form: name required 1–60 characters after trimming/collapsing whitespace; description up to 160; palette radio group; optional 15–480 whole minutes. Subject goal is separate from the dashboard's daily goal.

Workspace: subject identity, edit action, daily intention, Focus link (timer functionality belongs to Stage 4), Materials/Quick notes tabs. Materials has breadcrumbs, New folder, Upload PDF, Add link, capacity display, folder cards and resource rows. Rename/move uses a destination selector. Destructive dialogs explicitly describe recursive deletion. Native dialogs trap focus, support Escape and close controls, and keep their close button visible while long forms scroll. Pending destructive requests cannot be accidentally dismissed.

Subject/tab/folder URL state uses query parameters and supports Back/Forward. Saved IDs survive reload; missing/foreign IDs show unavailable states. Sample and development preview subjects remain temporary, clearly labelled, and never write to account storage. Development preview URLs are not exposed in production.

## Data, ownership, and concurrency

MongoDB driver, existing Better Auth sessions. Every read/write derives userId from the verified session and scopes subjects, folders, notes and resources to that owner. Client-provided userId and unknown fields are rejected. Mutations require a configured trusted Origin; JSON bodies are bounded. Public DTOs omit storage keys, owner IDs, internal flags and credentials. Auth failures return 401; inaccessible/missing records return the same 404. Responses are no-store.

Subjects have unique `{userId, normalisedName}` plus owner/time indexes. Folders use unique `{userId, subjectId, parentId, normalisedName}`. Notes are unique per user/subject. Folder/resource/note transactions update the parent subject to serialize workspace changes, preventing creation into deleting folders and folder move cycles. Subject name edits are last-write-wins; note edits use version comparison and never silently overwrite a newer saved version.

Delete operations mark content as deleting, remove B2 versions before releasing quota/removing metadata, and preserve retry state if storage cleanup fails. Folder deletion removes its descendants and materials; subject deletion also removes its note. Notes are unaffected by deleting a folder. Daily maintenance retries interrupted cleanup. Long/large deletions may need retry if a hosting request times out; already completed cleanup is preserved.

## File storage and limits

Private Backblaze B2 via S3. 20 MB/PDF; 100 MB total PDFs per student, including reservations for unfinished uploads. Reserve quota transactionally before issuing a scoped upload URL; at most five unfinished uploads per user. Browser sends files directly to B2, avoiding Vercel request-size limits. PUT signatures include the exact content length/type and expire after two minutes. Reservations expire after ten minutes to allow slow in-flight uploads. Completion verifies actual object size/type and a PDF header, then pins its B2 version. This is file-format validation, not malware scanning.

Read/download URLs are issued only after ownership checks and expire after five minutes. The PDF reader uses locally bundled PDF.js worker/fonts/CMaps/WASM. Canvas rendering does not provide selectable text; download the original for native accessibility tools. Damaged or password-protected PDFs may require the original/native reader. Physical Safari behaviour remains to be checked.

Cleanup deletes actual B2 versions, not just hide markers. A signed upload URL can be reused briefly, so deferred cleanup removes abandoned/repeated versions after expiry while retaining the validated version of a live PDF. A daily protected Vercel job handles users who never return; workspace visits also sweep eligible work. Existing unrelated bucket CORS rules are preserved and bucket privacy is unchanged.

## Routes

`/api/subjects` and `/api/subjects/[id]`: subject CRUD.
`/[id]/workspace`: current folder contents and the complete folder tree/capacity.
`/[id]/folders` and `/[id]/folders/[item]`: folder create/update/delete.
`/[id]/resources` and `.../resources/[item]`: start upload/create link, update, delete.
`.../resources/[item]/complete`: verify and finalize PDF.
`.../resources/[item]/file`: obtain a short-lived read/download URL.
`/[id]/note`: read/versioned save.
`/api/maintenance/storage`: daily cleanup, restricted by a strong CRON_SECRET bearer token.

## Deployment

See [storage setup](storage-setup.md). Set all five B2 settings and CRON_SECRET privately in Vercel Production, then redeploy. The source includes the daily cron schedule; requests are rejected if its secret is missing or invalid. A generated local cleanup secret is in ignored `.env.local`. Never expose storage credentials through NEXT_PUBLIC variables. Use a fresh bucket-scoped B2 key before public launch because the earlier key was disclosed in chat.

## Verification

Build and TypeScript passed. `npm run test:subjects` verifies subject CRUD/ownership; `npm run test:materials` refuses remote DB/app targets, uses disposable local accounts, and creates/removes exact tiny test keys in B2. Integration checks passed nested depth/cycle/duplicate constraints, cross-user access, HTTPS links, quota reservations/releases, PDF signature/size validation, private upload/read/download, version pinning and protected deferred cleanup, rename/move, note persistence/conflicts, recursive cleanup, and deletion.

Phone Chrome checks passed real browser B2 upload, PDF page navigation/zoom, resource moves, note autosave/refresh, conflicts, failed-save retry, and full subject deletion. Layouts were checked at 320×640, 390×844, and 1440×1000; light-mode material and PDF screenshots were inspected. Physical iPhone/PWA testing and production configuration remain distinct from local browser verification. No real Atlas student records were created or deleted during tests.


Phone subject shelf: display two subject cards per row, including at 320px. Use compact cover artwork, responsive 20–24px subject headings and reduced horizontal padding. Keep descriptions and goals visible with wrapping, preserve 44px edit targets, and let cards grow for long content. Retain the folder/paper styling, colour choices and Add subject tile. Tablet/desktop layouts and individual subject workspaces are unchanged.

Two-column phone verification: browser checks passed at 320/360/390/430/560px with no horizontal/text overflow, preserved 44px edit targets and wrapping for long names/descriptions. Subject opening still works and desktop retains three columns. Inspected the light phone screenshot and captured both themes. CSS-only change; no data or backend changes.


Performance: subject, tab and folder URL changes use the Next-integrated native History API because these query parameters select client views, not server page data. Back/Forward still works and tab/folder changes keep scroll position. Opening a different subject retains its existing scroll reset. Material/note APIs continue verifying every request. Browser checks confirm zero RSC requests for these local view changes.


Focus integration: Open Focus includes the subject ID. Deleting a subject transactionally ends that subject's active timer; its recorded study history is retained privately with a name snapshot. New starts lock against deleting subjects. Existing folder/PDF/link/note cleanup semantics are unchanged.

Planner integration: subject deletion removes the association from saved tasks in the same transaction while retaining their titles, notes, dates, estimates and completion. Subject-linked creates/edits lock against deletion. Tasks and recorded Focus history are retained; material cleanup semantics are unchanged.


## Subject popup alignment — 29 November 2026

The subject dialog explicitly uses auto margins so the native modal stays centred on both axes. Tailwind's margin reset previously left it at the viewport's top-left despite its constrained width. Preserve the existing rounded surface, responsive width/height limits, fixed close control and internally scrolling form, including on short screens.

Verification: Chrome and WebKit passed both themes at 320×568, 390×844, 414×896, 430×932, 390×380 and 1440×900. The dialog was centred with viewport clearance, no horizontal form overflow, internally reachable submit/cancel actions and a reachable close button while scrolled; dismissal passed and no browser runtime errors occurred. Reviewed the WebKit phone screenshot. These are browser checks, not a physical iPhone keyboard/PWA test.


## Earlier two-column phone folders — 29 November 2026 (superseded below)

Folder cards inside a subject now display two per row on phones, matching the subject shelf. Keep the existing desktop two-column layout. Compact phone padding gives names room to wrap, including unbroken names, and keeps the separate edit/delete controls at 44px. The development sample folders follow the same grid.

Folder actions align at the bottom of each phone row even when neighbouring names wrap to different heights.

Verification: Chrome and WebKit passed light/dark layouts at 320, 360, 390, 430, 560, 768 and 1440px. Both sample folders and saved-card DOM fixtures retained two columns with no horizontal card/text overflow; long spaced and unbroken names wrapped, text remained 16px, and edit/delete targets remained 44px. Existing sample folder navigation passed; phone screenshots reviewed. Saved-card fixtures were used for layout only, with no account data or backend changes. Physical iPhone verification remains.


## Folder visual identity — 29 November 2026

Use a small top folder tab, a soft parent-subject tint and a subtle edge/shadow from existing subject colour tokens. Saved folders receive the parent subject colour explicitly; sample folders use the same treatment. Keep the current three-column folder grid, wrapped readable names, aligned action rows, native buttons and visible keyboard focus. The tab is decorative and never intercepts taps. This is a visual change to existing folder controls; folder operations remain unchanged.

Visual verification: TypeScript passed. Chrome and WebKit passed the existing two-column size checks in both themes from 320px to desktop, sample folder navigation, 44px action targets and long-name wrapping. Saved-card DOM fixtures checked all six subject colours, name/helper contrast of at least 4.5:1, a visible focus outline and decorative tabs with pointer-events disabled. Light/dark WebKit phone screenshots reviewed. No real account data changed; physical iPhone and saved-folder operation checks were not repeated for this visual change.


## Three-column folders — 29 November 2026

The user's latest decision is three folders per row on phone and desktop, superseding the earlier two-column folder layout. Preserve the folder tab and subject tint; use compact phone padding and 10px gaps. Names wrap at the existing readable size. Edit/delete controls retain 44px targets and wrap onto separate rows on the narrowest cards rather than shrinking or overflowing. Subject cards remain two per row on phones.

Verification: Chrome and WebKit passed three-column saved-card fixtures at 320, 360, 390, 430, 560, 768 and 1440px in light/dark mode, with no horizontal folder/text overflow, wrapping long names and 44px edit/delete targets. Subject-colour contrast/focus checks and sample folder navigation still passed. Phone screenshot reviewed; no account data changed.


## Folders-only subject root — 29 November 2026

The subject root lists folders only and keeps New folder, Upload PDF and Add link together. Empty subjects say “Create a folder to add your study materials”; upload/link actions are disabled until a folder exists. At the root, Upload PDF opens a folder-path picker before the file chooser; Add link requires a destination folder in its form. Inside a folder, Upload PDF uses the current folder and Add link preselects it. Resource destination pickers require an existing folder; folder moves can still use Subject root. Quick notes remain a separate subject tab. Backend creates and moves reject null/missing folder destinations.

On workspace access, legacy root materials are moved in one subject-locked transaction into an existing non-deleting root General folder or a new one. A deleting/name-colliding General uses the next free numbered name. File keys, pinned versions, statuses, links and quota remain unchanged; concurrent visits do not duplicate migration folders. Recovery can create one folder above the normal 100-folder cap so materials are never hidden. Subsequent regular folder creates still respect the cap. Upload completion also organises legacy root uploads before completing them. Production records migrate only when this version is deployed and their workspace is opened.

Latest button placement: retain Upload PDF and Add link beside New folder at the subject root as well as inside folders. Folder destination options include the subject and full nested path. Subject-root material listing remains folders-only.


Folder-rule verification: the new local-only `npm run test:materials:folders` passed 32 API responses plus assertions for root rejection, valid folder links/moves, cross-user isolation, concurrent/repeated migration, General reuse/deleting-name collision, recovery at the folder cap, retained PDF keys/version/status, pending uploads/cleanup, and unchanged quota. The existing subject API regression suite and TypeScript passed. The B2 materials suite was updated to use folder destinations; real B2 transfer tests were not repeated.

Chrome and WebKit disposable-account checks passed: no-folder material actions disabled with a create-folder prompt; folder creation; root PDF destination selection before the native file chooser; direct inside-folder PDF selection; root/inside link creation and required folder destinations; nested folders; migrated PDF visibility; light/dark layouts at 320/390/1440px with no workspace overflow. PDF upload-ticket requests were intercepted to verify destination IDs without uploading B2 objects. Programmatic closes no longer clear a freshly reopened material dialog through a delayed native close event. Physical iPhone file-picker/PWA verification remains.


## Materials arrangement — 29 November 2026

Group title/storage, the breadcrumb path, material actions and the root folder-destination helper into a compact header with a quiet separator. Inside a folder, its name becomes the heading. Keep labels and path wrapping readable without large disconnected gaps. Loaded folders and resources use separate open Folders and Files & links groups with counts; avoid rendering a blank resource-list block. File rows retain their actions and show a soft subject-tone icon. Show the full empty state only when both folders and materials are absent. Preserve three-column folders, 44px actions, upload/link destinations, modal behaviour and all backend operations.

Inside-folder editing uses a labelled 44px pencil beside the breadcrumb path; deletion-retry retains its explicit accessible label. It no longer wraps into a separate toolbar row.

Arrangement verification: TypeScript and Chrome/WebKit checks passed with disposable local accounts. Verified the compact header gaps (8px), 44px header controls, 11px kicker, folder/file group labels, no empty resource-list block, root and inside-folder actions, and long unbroken folder headings without workspace overflow at 320/390/768/1440px. Both theme screenshots were reviewed. Existing PDF destination selection and native file choosers were exercised with upload requests intercepted before B2; link saves used the isolated DB. No production student data changed. The optional contained header panel discussed afterward has not been added.


## Contained materials header — 29 November 2026

The user approved a box around the materials header only: use the existing paper/charcoal surface, rounded corners and a slim subject-colour edge, without a heavy shadow. Storage sits beside the kicker; the title has a full-width row, followed by path and controls. On phones the three actions share equal columns with 48px minimum height and readable wrapping labels. Folder and file groups remain outside the panel. This supersedes the earlier separator-only header treatment; retain all existing folder destinations and operations.


Alternative header design — 29 November 2026: replace the plain panel/left stripe with a two-tone organiser panel. A soft subject-tint band contains the kicker, storage and full-width title; path, edit control and the three actions sit in the paper/charcoal lower area. Preserve existing content, accessible control sizes and open folder/file groups below. This is the latest design being reviewed.


The Settings/Focus-style trial was reverted at the user’s request. The previous two-tone organiser panel is restored; earlier folder and upload-path changes remain.

The restored two-tone header also keeps the user-requested subtle bottom shade: `0 4px 0 var(--lip)`, matching the shared Home/Focus card edge in both themes.


## Unified file rows — 29 November 2026

Each saved material now uses one rounded paper/charcoal surface containing both the file/link identity and its controls. Add visible Download/Edit/Delete labels while retaining filename-specific accessible names and existing handlers. Phone actions sit under a light internal divider; desktop actions share the row with a quiet vertical divider. Keep 44px targets, long-name wrapping and unfinished-upload/cleanup states. The list uses 10px gaps and the subject footer starts 18px below its workspace, avoiding the previous detached action row and excess spacing. No resource or storage behaviour changes.


## Open-folder file browser — 29 November 2026

Latest user direction supersedes the file-row trial: extend the existing two-tone panel down around an open folder's contents. Keep the subject-root folder shelf three per row. Files/links display as four computer-style icon tiles per row with names underneath, two-line visual clamping, full title/accessibility names and size/status at 12px minimum. A 44px three-dot action opens the existing native dialog with the full filename and labelled file actions; Rename or move and Delete reuse the existing forms/confirmation. Unfinished and deleting materials keep honest states with Check upload/Retry deletion. Private viewing/download semantics are unchanged. Root folders and Quick notes are unchanged.

File options placement: the user moved the vertical three-dot action from below the filename to the upper-right of its tile. Reserve its own 44px tap area before the icon, keeping the Open action unobstructed and the four-column layout intact.

File-browser verification: TypeScript and Chrome/WebKit checks passed for four columns inside the extended folder panel at 320/390/430/768/1440px, both themes, long names and 44px controls. Verified upper-right vertical options, PDF reader opening, download dispatch, real isolated-DB link rename/move, deletion confirmation and retry, pending-upload recovery, and three-column subject-root folders. PDF access responses were mocked and download dispatch used a test URL; original B2 bytes were not revalidated. Temporary services and review accounts were cleaned up; physical iPhone verification remains.


Typography refinement — 3 December 2026: follow [the shared typography hierarchy](typography-blueprint.md) for consistent page/section/card titles, readable supporting text, form labels and mobile wrapping. Preserve this section’s palette, layout, data and interactions.

Copy adjustment — 5 December 2026: removed only the Subjects page subtitle “Your subjects, each with a space of their own.” at the user’s request. Keep the heading, controls and other copy unchanged.

Copy adjustment — 5 December 2026: removed the repeated “YOUR SUBJECT” label beneath saved subject cards. Subject names, descriptions, goals and edit/open controls remain; development-only preview disclosure stays explicit.

Copy adjustment — 5 December 2026: removed the bottom Subjects shelf sentence “A subject for each thing you’re curious about. No need to organise it all at once.” No other copy changed.
