# Planner — full feature blueprint

## Purpose

Turn an intention into manageable work. A task is work to do, not a calendar event or a recorded study session. Keep the established green hero, warm paper sheet, floating navigation bubbles, restrained serif headings and readable sans-serif task text. The interface should feel like a personal agenda, with clear breathing room rather than a wall of boxed cards.

## Screens and views

Today is the default. Tomorrow prepares the next day. Week runs Monday through Sunday; Month follows the calendar month with a compact workload grid and dated agenda. Week and Month have previous/next/current period controls. Tasks in a date group share a heading. A separate overdue group shows all unfinished tasks before today, so old work does not disappear; an undated group keeps flexible intentions visible in every view. Completed tasks are tucked into a disclosure and can be reopened.

Add a task from the header or empty state. The native modal traps focus, supports Escape and provides explicit Cancel/Close. Required title: 1–160 characters. Optional subject, date (1900–2199), estimated whole minutes (1–720) and up to 2,000 note characters. New tasks default to the view's first day; date can be cleared. Editing changes all details; move overdue work to today in one tap. Removing a task requires confirmation. Saved feedback lasts four seconds. Errors stay visible with retry, and editor contents survive failed submissions.

The summary shows unfinished loaded tasks and their estimated minutes, including the overdue and undated groups. Unknown estimates do not invent time. Reads are paginated at 100; load more for the rest, with shown/partial labels when more remain. Month workload counts are also labelled as shown if incomplete. Empty/loading/offline/failure states preserve the shared hero and sheet. No horizontal overflow; 44px controls, 16px form input text, accessible names, readable contrast, both themes and reduced motion. Small screens and keyboards can scroll the modal.

## Connections

Current implementation: unfinished tasks have Study task, passing the task ID to Focus. It shows task identity, estimated/recorded time and Task time/Pomodoro choices. Task time uses its exact remaining estimate, capped at three hours per block; personal tasks ask for an owned subject. Opening never auto-starts. Completing a linked running/paused study requires Save study time and complete task confirmation; it settles time and completion atomically. Timer expiry never completes a task automatically. Task rows show recorded progress separately from the estimate. Focus's saved timezone defines today; until available, use the device timezone. Due dates remain date-only strings, so travel/DST does not move planned dates.

Deleting a subject retains its tasks and removes the subject association within the deletion transaction. Keep completion, date, estimate and notes. Task deletion never deletes recorded study time. Home shows up to four of today’s saved tasks with completion controls and a link to the full Planner. Its range-only query avoids overdue/undated work crowding out today. Calendar events remain a separate later feature.

## Storage and security

`plans`: Mongo ID, authenticated owner, idempotency UUID, title, notes, optional subject ID, optional YYYY-MM-DD due date, optional minute estimate, completion flag/server timestamp, created/updated timestamps and version.

GET `/api/plans?from=YYYY-MM-DD&to=YYYY-MM-DD&timezone=...&cursor=...` returns the selected range, unfinished overdue work and undated tasks. Ranges are limited to six weeks; response limit is 100 plus an opaque next ID cursor. `scope=range` excludes the additional overdue/undated groups for Home’s dated agenda. Every filter includes the database-verified user ID. A saved timezone takes precedence over the hint.

POST `/api/plans` creates a task with a stable request UUID. Retries return its original record. PATCH `/api/plans/:id` changes allowed fields with the current version. DELETE uses that version and requires confirmation in the UI. Unknown fields, forged owners, invalid dates, durations and completion states are rejected. Trusted Origin required for mutations, JSON size bounded, responses no-store. Concurrent updates use version checks and transactions; stale edits fail with 409 and refresh instead of silently overwriting.

Subject-linked creates/changes lock the owned subject against deletion. Subject deletion detaches tasks in the same transaction. Indexes cover owner/request UUID (unique), owner/date/completion, owner/subject and owner/ID pagination. No client timestamps or duration credits accepted.

## Sync and resilience

Load only on the Planner screen. Refresh on visibility, reconnection, relevant in-app events and other-tab broadcasts. Abort obsolete reads and prevent stale responses replacing newer results. Mutations are locked until settled, have bounded requests, refresh actual server state on failure, and never claim offline work was saved. Create retries reuse the form UUID. Preview uses fictional data and disables mutations without sending account API calls.

## Acceptance and verification

Verify account isolation, invalid input, idempotent creates, two-editor version conflicts, subject deletion races/detachment, rescheduling, completion/reopening, date-only and DST boundaries, and cursor pagination in an isolated local database. Verify mobile/desktop layouts in Chrome and WebKit, keyboard/modal controls, both themes, offline recovery, error retention, preview isolation and subject-to-Focus navigation. Local verification results are recorded below. Physical iPhone keyboard and installed-app behaviour remain device checks.

## Verification — 29 November 2026

Pure date tests passed leap-year validation, year/week/month transitions, Monday-based weeks, date arithmetic across DST and Kolkata midnight. Isolated API tests passed ownership/Origin checks, validation, idempotent starts, conflicting edits, completion/reopening, rescheduling, overdue/undated filtering, pagination, retained tasks on subject deletion and a concurrent subject-delete/create race. Task completion created no Focus time. Existing Focus clock/API and Subjects regression tests passed. Focus now emits its day key as YYYY-MM-DD to match the date-only Planner contract.

Chrome and WebKit passed authenticated task creation/editing/completion/reopening/rescheduling/deletion, Today/Tomorrow/Week/Month controls, subject-linked Focus without auto-start, Home’s saved agenda, offline recovery, a lost create response without duplicates, stale-editor draft retention, and preview isolation. Layout/editor checks passed at 320×568, 390×844, 430×932, 768×1024 and 1440×900 without horizontal overflow. Reviewed phone light/dark screenshots and settled dark theme contrast. Fixed server/client locale hydration mismatch by resolving Planner’s local date display after mounting while keeping the shared hero/loading sheet visible.

All test accounts/data were isolated locally and cleaned by their generated owner IDs; no Atlas student data or B2 objects were used. Physical iPhone keyboard/background behaviour remains a device review.

Final production build and TypeScript passed. Targeted WebKit failure checks confirmed initial read errors show no false zero-task summary, retry restores the agenda, and the editor displays the precise server conflict while retaining the draft. Zero generated test users and zero plans remained in the isolated database after cleanup. The build still reports the existing Next.js security advisory; this feature does not resolve that dependency issue.

Safari refinement: remove native select appearance and retain the platform picker with a styled capsule trigger. Targeted WebKit checks confirmed a 48px control, 999px radius and no native square rendering.

## Home-aligned visual refinement

Keep the existing green header, cream/charcoal reading sheet and independent navigation bubbles. The summary uses Home's contained paper surface, sage remaining-work panel and completion ring. Show unfinished count, estimated remaining time and completed count, with explicit loaded/partial labels and an explanation that overdue/undated work is included. Task completion is a task ratio, not study-time credit.

Agenda rows use subject-colour washes and a slim subject edge. Keep titles and notes readable; put explicit Edit, Study task and Move to today controls under the task copy so narrow screens have room for long titles. Overdue work gets a quiet clay edge and a text date marker; completed rows stay neutral inside an accessible disclosure. Keep the month workload contained and the four view controls visibly selected.

The task editor keeps its capsule inputs/native pickers, groups date and estimate on a soft surface, and offers clearly named Today/Tomorrow/No date shortcuts with selected feedback. At 320px the date/estimate fields stack for readable date values. Save is the clear primary action, with separate Cancel and confirmed deletion. Existing persistence, versions, retries, dates, ownership and Focus integration remain in place.

Visual-refinement verification: production build and TypeScript passed. Chrome and WebKit passed the revised task completion summary, Today/Tomorrow/No date choices, persisted create/edit/reschedule/complete/reopen/delete, view controls, subject-linked Focus, Home agenda, offline recovery, lost-create-response retry, stale-draft retention and preview isolation. Long subject names and form access passed at 320/390/430/768/801/1024/1440px without horizontal overflow. Reviewed phone light/dark, task-row and Safari editor screenshots; checked settled header alignment after resizing. Targeted WebKit checks passed empty/all-completed summaries and initial-load failure without misleading counts. Sample views remain; no sample account was created. Local disposable accounts/plans were removed, leaving zero review records. No production data or B2 objects were used. The existing Next.js dependency advisory remains; physical iPhone keyboard/PWA review is still separate.


## Encouraging completion feedback — 29 November 2026

After a real completion PATCH succeeds, Planner and Home show the shared congratulations toast: “Congratulations!”, the completed task name, and “Task complete—one more step forward.” It dismisses after four seconds, restarts for another successful completion and has a 44px close button. It uses the existing paper/charcoal/sage tokens, a 160ms mostly-visible entrance, polite live status and reduced-motion support. On phones it sits above the floating navigation; it never moves focus or credits study time. Reopening retains ordinary feedback; failed/offline mutations and development preview actions never celebrate. Other save/delete notices remain unchanged.

Completion-feedback verification: Chrome and WebKit passed real completion persistence, four-second auto-dismissal and reset on a new completion, manual dismissal, reopening without celebration, failed-save/offline/preview exclusions, and Home integration. Toast placement and long names passed at 320/390/430/768/1440px in both themes, with a 44px dismiss control and no navigation overlap or focus theft. Reduced motion disabled its entrance. Reviewed the light phone screenshot. No study sessions were credited. Tests used disposable local accounts and automatic test-service cleanup; no Atlas records were changed. Physical iPhone behaviour remains a device check.


## Task-to-timer integration — 3 December 2026

[Planner tasks connected to Focus](task-focus-integration-plan.md) is implemented locally: task identity, Task time/Pomodoro, server-derived progress, recovery and explicit saved completion. Shared confirmation and four-second toast work from Planner, Home and Focus. Deleting a task explains and settles its active timer while retaining history. Focus task/API/clock and Planner regressions passed; Chrome/WebKit verified mobile/desktop themes, failed/lost requests and cross-tab completion. Physical iPhone/PWA review remains.


Planner card shade — 29 November 2026: applied the shared `0 4px 0 var(--lip)` bottom edge to task cards, matching the existing app cards. It follows light/dark theme tokens and preserves the subject tint, coloured edge, spacing and all task/timer behaviour.


Typography refinement — 3 December 2026: follow [the shared typography hierarchy](typography-blueprint.md) for consistent page/section/card titles, readable supporting text, form labels and mobile wrapping. Preserve this section’s palette, layout, data and interactions.

Copy adjustment — 5 December 2026: removed only the Planner subtitle “A place for what matters. Room to breathe between.” from both loading and loaded headers, at the user’s request. Other copy and behaviour stay unchanged.

Copy adjustment — 5 December 2026: removed the bottom “Dates follow [timezone]. Estimates help you plan; only Focus records study time.” paragraph at the user’s request. Saved timezone, task estimates and Focus accounting are unchanged.
