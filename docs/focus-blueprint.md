# Focus, timer and daily study goals

## Purpose and scope

Give a student one trustworthy study block tied to a saved subject, then record real elapsed study time toward daily goals. Keep StudyDesk's green hero, rounded paper sheet, readable text, floating navigation, theme support and short section transitions. Planner tasks can link to a session; Calendar events remain separate dated commitments.

Default cycle: 45 minutes study, then 10 minutes break; both lengths can be changed in Settings and apply to the next session (a running timer keeps its stored lengths). One active session per account across browser tabs/devices. Starting another subject requires ending the current session. After a completed break, starting the next study block requires a tap; the app never chains unattended study blocks.

## Controls and behaviour

- Select a saved subject and start. A subject's Open Focus link supplies its ID.
- Pause/resume either study or break. Paused time and break time never count as study.
- End early to keep the partial study time. End during a break retains the preceding study time.
- Skip break to become ready; a fresh study block still needs Start next session.
- Show current phase, a timestamp-derived countdown, subject and recent saved sessions.
- Show today's total, overall goal and per-subject actual versus goal. Default overall goal is 120 minutes; save 15–720 whole minutes. Per-subject goals stay in the subject editor.
- Focus Mode hides navigation and secondary content, keeps essential controls and an explicit exit, and supports Escape. It is an app layout mode rather than a promise of native iPhone fullscreen.
- Optional Keep screen on requests a browser wake lock when supported. Failure does not affect timekeeping. No audible background alarms or push notifications are claimed.

## Accurate time and interruptions

The server owns start times, phase deadlines and recorded intervals; the browser cannot submit elapsed time, durations or arbitrary credits. Browser ticks only update the visible countdown. Refreshing, leaving a section or locking the phone does not pause a running schedule. On return, refresh from the server. Signing out also leaves the capped schedule intact; logging back in recovers it. Use End session when stopping study.

A study block is capped at its planned end. A break starts at that exact end, even if reconciliation happens later. If the app remains closed longer than the entire cycle, it returns Ready with only that one study block credited. It does not count the whole absence. Pause/end accrue the current study interval once; state/version checks prevent duplicate credits.

Only the Focus screen ticks once per second while visible. The shared provider polls every 15 seconds during running study/break and every minute otherwise; visibility, focus, pageshow, online and other-tab updates also refresh it. A one-shot deadline refresh handles phase changes. Requests have bounded waiting, stale reads cannot overwrite a newer mutation, and a failed change remains visible with Sync now. Nothing is queued as falsely saved. Starting uses a stable request ID so retries cannot create another session.

Browser restrictions: [background timer throttling](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) makes interval-tick accounting unreliable. [Wake locks](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API) can be released when a page is hidden or system power policy requires it. Reacquire on visibility when requested; saved server timestamps remain authoritative.

## Daily totals and timezone

Use the saved settings timezone, initially the browser's IANA timezone (UTC fallback). Display which timezone defines the study day. Split each study interval at local midnight; do not attribute a whole cross-midnight block to its starting date. Find actual local date boundaries so DST days may be 23 or 25 hours. No timestamp or timezone sent by a client changes previously credited server intervals.

Today totals include the current running study interval up to now, capped by its deadline, plus saved intervals intersecting that day. Show seconds for very short sessions and hours/minutes for longer totals. Home reads the same shared state; sample data remains explicitly separate. Summary display can trail the live countdown by the provider refresh interval. A visible local-midnight boundary schedules its own refresh.

## Storage and concurrency

`study_sessions`: owner, subject ID/name snapshot, idempotency key, active/status/phase, server start/end/deadline, accumulated study/break milliseconds, disjoint study intervals and version.

Indexes enforce one active record per owner, unique start key per owner, and owner/time access. Commands use compare-and-swap versions. A start transaction verifies/locks its subject against deletion and checks the active session. Competing starts or stale controls return 409, followed by state refresh. The interface locks controls while changing state. Resume is bounded after 500 recorded intervals; the student can always end and start a fresh session.

`study_settings`: owner ID, daily goal and timezone. No client-supplied owner is accepted.

Deleting a subject marks it deleting and ends its active timer in the same subject transaction. Starts cannot race past that deletion. Previously recorded study history is retained with its subject name snapshot, including today's actual time, while the deleted subject's goal no longer applies.

## API

`GET /api/focus?timezone=Asia%2FKolkata`: active timer, server clock, own subjects, settings, today totals and up to eight recent records. No-store.

`POST /api/focus`: `{ action: "start", subjectId, requestId }`, or `{ action: "pause" | "resume" | "skip-break" | "end", sessionId, version }`.

`PATCH /api/focus`: `{ goalMinutes, timezone }`.

Every endpoint verifies the database session. Mutations require a trusted Origin, bounded JSON and strictly allowed fields. All reads and writes filter by authenticated owner. Server errors are generic; failures never authorize access. No public test-duration or timestamp override exists.

## Verification and remaining limits

`npm run test:focus:clock` covers partial time, paused/break exclusion, unattended caps, read immutability/idempotence, timezone validation, DST days and midnight splitting.

`npm run test:focus` is restricted to localhost and a `studydesk_auth_test*` database. It exercises authenticated API actions, ownership, races, idempotent starts, version conflicts, transitions, deletion and saved goals. Only that isolated test DB can be adjusted to reach a phase boundary quickly. Cleanup targets only random test users and their records.

Browser acceptance: phone widths including 320px, both themes, real start/pause/resume/end, refresh recovery, cross-tab changes, subject selection, Focus Mode/exit, offline sync failure/retry and Home goal persistence. Physical installed-iPhone locking and wake-lock behaviour must still be checked; browser emulation is not proof of native background delivery.

Verified on 29 November 2026: production build, clock tests, isolated Focus API tests, existing subject regression tests, and Chrome/WebKit browser flows passed. Browser checks covered responsive widths, both themes, refresh recovery, cross-tab updates, offline controls, a lost start response, capped unattended time, Focus Mode and Home goal persistence. WebKit also verified capsule input styling and the wake-lock request/release flow with a browser stub; physical iPhone behaviour remains unverified. The production build still reports the existing Next.js dependency security advisory; this feature does not resolve it.

## Timer card visual refinement

Use one circular remaining-time ring around a large, tabular countdown instead of the thin horizontal track. A restrained twelve-mark dial and soft central sage tint give the study card more presence. Keep the selected subject above it, a compact Study/Break badge, one full-width capsule primary action, and quieter End/Skip controls below. Break uses a warm sand accent; pause freezes the ring and changes its text label. Keep the existing server timing and controls unchanged. Phase colour changes are brief; no continuous decorative animation, and reduced motion disables ring interpolation. The SVG is decorative; the countdown retains its non-announcing timer semantics and controls retain explicit accessible names.

Visual verification: production build/TypeScript passed. Chrome and WebKit checks covered circular geometry without overflow at 320/390/430/768/1440px, 48px-plus primary controls, light/dark themes, paused/break colour fixtures, Focus Mode/escape and reduced-motion disabling. Reviewed light/dark and partially elapsed ring screenshots. Phase fixtures were visual-only; no study records were created and the timer/API logic was not changed. The existing Next.js dependency advisory remains.

## Home-aligned secondary sections

Your day, so far uses the same sage stat surface and percentage-ring tokens as Home, with larger actual time, goal comparison and a quiet remaining-time line. Goal editing lives in a native keyboard-accessible disclosure, retaining the saved goal action and validation. Subject progress uses the subject shelf’s colour tokens, a small book mark, wrapped names and capped per-subject goal tracks. Recent focus uses paper rows, subtle rules, subject-coloured marks and small duration capsules. Empty/loading/error states remain explicit. Focus Mode still hides both sections. No saved-time or API behaviour changes. Development previews show clearly labelled example subjects with zero time; regular users continue seeing only their own data.

Secondary-section verification: production build/TypeScript passed. Chrome and WebKit passed empty/populated states, percentage/goal comparison, subject colours, long names at 320/360/390/430/768/801/1024/1440px without overflow, keyboard disclosure operation, real saved goal changes, failed-save draft retention and direct retry, both themes and Focus Mode hiding/restoring the sections. Reviewed phone summary/history screenshots. Example sessions and accounts were created only in an isolated local test DB, then removed; zero test users/sessions remained. No production student data was used. Build still reports the existing Next.js dependency advisory.

Goal-editor affordance: label the expandable control “Edit daily goal” with a pencil icon, soft sage capsule surface, visible border and 48px minimum height. Keep the saved goal on the right and rotate the chevron when open. Retain native disclosure keyboard behaviour and the existing goal field/save flow.

## Screen-awake availability

Label the control “Keep screen on”. Detect secure-context Wake Lock support after mounting; disable it while checking and when unavailable, with an explicit explanation below. Keep the native checkbox and 44px label target. Show requesting, active and released states without promising that an unchecked/failed request keeps the phone awake. Rejection unchecks the request and shows a retry message. Release on uncheck/navigation, release requests that resolve after cancellation, avoid duplicate pending/active requests, and reacquire on visibility when still requested. No simulated wake lock, hidden video, polling loop or change to recorded timer time. System power/browser settings can still deny or release an available API, per [MDN’s Screen Wake Lock documentation](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API). Physical iPhone behaviour remains a separate device check.

Wake-control verification: TypeScript and production build passed. Chrome and WebKit browser stubs verified missing API and insecure-context disabled states, 320px explanation wrapping, successful requests, released-state feedback, visibility reacquisition, duplicate-request prevention, rejected requests with unchecked UI/retry, cancellation of pending requests and release after component unmount. These validate application behaviour; they do not prove physical iPhone power-management behaviour. No account data or timer records were modified. The existing Next.js dependency advisory remains.

Screen-awake helper alignment: centre the checkbox/label row and its explanation within one width-capped group. The helper text is centred without a checkbox indent, as clarified by the user. Preserve the 44px label target and centred wrapping for unsupported/released/error messages.


## Task-linked sessions — 3 December 2026

See [Planner tasks connected to Focus](task-focus-integration-plan.md). Focus supports ordinary subject sessions and task-linked sessions. Study task loads the task identity and progress, defaults to its positive estimated remainder (at most three hours per block), and offers saved Pomodoro without changing Settings. Personal tasks require an owned session subject. Session snapshots and paused state survive refresh; a saved completion choice survives early end/expiry. Complete task settles running study only after explicit confirmation, atomically with completion; breaks may continue. Task, subject and daily totals reuse the same credited interval engine. See the linked plan for APIs, regression/browser verification and remaining physical iPhone limits.


Typography refinement — 3 December 2026: follow [the shared typography hierarchy](typography-blueprint.md) for consistent page/section/card titles, readable supporting text, form labels and mobile wrapping. Preserve this section’s palette, layout, data and interactions.

Copy adjustment — 5 December 2026: removed only the bottom paragraph beginning “Your saved timer follows its timestamps…” at the user’s request. Timer recovery, background-alarm limitations and explicit next-session Start behaviour remain unchanged and documented above.
