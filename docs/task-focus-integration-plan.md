# Planner tasks connected to Focus

Status: implemented locally and browser-verified on 3 December 2026. Agreed direction: 29 November 2026. Physical iPhone/PWA review of the deployed version remains.

## The problem and intended result

Before this integration, Open Focus passed only a subject ID. A task estimated at 30 minutes opened the student's saved 45-minute study block without task identity. This implementation replaces that shortcut with the task journey below.

Replace this shortcut with Study task. The student should see the task name, subject, estimated time, recorded study time and the duration they are about to start. Example: “Practise integration” → Mathematics → 30 minutes estimated → Study task → a 30-minute study session. Starting always requires a tap; opening a link never starts recording.

The following records the agreed specification. Implementation and verification details appear below.

## 1. Entry and duration choice

- Planner and Home task actions pass `taskId`, not just `subjectId`, to Focus. Task estimates remain planning estimates rather than proof of work.
- Focus loads the owned task and server-derived progress. Show the task title, subject, estimate and actual recorded time above the existing timer.
- Offer **Task time** and **Pomodoro**. Task time is the default when a positive estimated remainder exists. Pomodoro uses the saved study-block length. Explain the chosen duration before Start.
- Task time uses the estimate minus time already recorded for that task across sessions and days. A new 30-minute task starts at 30:00; after a saved 10-minute partial session, the next task-time session offers 20:00. Use milliseconds from server intervals, including a partial final minute; never invent study credit through rounding.
- Estimates already permit 1–720 whole minutes. Limit one task-time study block to at most 180 minutes; for a longer remainder explicitly show the block and overall estimate, e.g. “3h this session · 4h estimated remaining.” Further blocks require another Start tap. Ordinary timer settings retain their existing limits.
- A task with no estimate offers the normal saved Pomodoro duration, with “No estimate set.” If recorded time meets/exceeds the estimate but the task is unfinished, show that honestly and offer another Pomodoro or task completion. Never start a zero/negative countdown or automatically complete the task.
- Personal tasks stay supported: if no subject is assigned, ask the student to select one of their own subjects before starting, so existing subject-based study tracking remains valid. Say that this subject is used for the session; do not silently edit the task's subject. Subject-linked tasks use their saved subject, validated on the server.
- Choosing a task duration affects that session only. It must not overwrite Settings or the student's normal Pomodoro lengths. A session keeps its saved duration even if the estimate/settings change later.

## 2. One active timer and recovery

- Keep one active session per student across tabs/devices. If the selected task already has the active timer, show that session and Resume when paused.
- If another task/subject has an active timer, show its identity. Offer Continue current session or explicitly End current session before starting the new one. Do not overwrite it, transfer its credited time, or start two timers.
- Save the task identity, selected subject, duration/mode and timing state in the database. Recovery must not depend on a URL query or a browser-only draft.
- Successfully saved Pause survives refresh, screen lock, browser/app closure and signing back in. Resume uses the remaining session time. Paused and break time never count as study.
- Preserve the existing running schedule: screen-off/closure does not implicitly pause it. On return reconcile from server timestamps, cap at one scheduled study block plus its break, and never chain unattended study blocks.
- A failed/offline Pause is not shown as saved. Retain Sync now and explicit retry. Do not queue a false success or trust client-submitted elapsed time.
- Keep the existing break duration from Settings, study/break colours, Focus Mode, wake-control support detection and reduced-motion behaviour. No background alarm guarantee is added.

## 3. Task progress and student feedback

- Attribute the same recorded study intervals to the task, selected subject and daily total. This is one set of intervals viewed in three places, not three separately incremented counters.
- Planner/Home show the task's recorded versus estimated time, e.g. “10m studied · 30m estimated”. An overrun stays visible; the estimate is not a hard cap on total work across sessions.
- In Focus show both the active-session countdown and total task progress. Keep them visually distinct: “This session” versus “Time on this task”.
- At the end of a study block, or when deliberately ending early, offer **Mark task complete** or **Continue later**. Starting the normal break must not force task completion.
- After a refresh/late return, recover any pending completion choice from the linked saved session/task state. Do not lose it merely because a modal was closed or the app was suspended.
- Manual completion from Planner remains valid without a timer. It does not generate study time. Timer expiry alone never marks a task complete.
- If a linked study timer is still running/paused, use an explicit “Save study time and complete task” confirmation. Settle/end that study session and complete the task atomically. If it has already entered its break, completion can leave that break running. State/version conflicts refresh both views without a partial-success message.
- The existing congratulations toast appears only after task completion is saved. It lasts four seconds. Choosing Continue later preserves partial progress and leaves the task unfinished.
- Reopening a completed task retains its study history; it never resets time or changes daily totals. If the estimate is already met, offer normal Pomodoro study or allow editing the estimate. Repeated work can be a new task.

## 4. Changes, deletion and existing records

- Read current task data before Start and validate its version. A stale/deleted/foreign/completed task cannot silently create a new task session.
- Edits during a running session apply to future sessions. The current session retains its duration and subject snapshot; show that a changed estimate/subject applies next time. Historical time is not reassigned to a newly selected subject.
- Deleting a task ends/settles its linked active timer in the same transaction, after the existing deletion confirmation explains this. Preserve recorded time with the task-name snapshot. Do not delete study history.
- Subject deletion keeps the existing subject-timer settlement and task detachment rules. A detached task can later be studied by explicitly choosing another owned subject.
- Historical subject-only sessions remain valid with no task ID. Do not guess task associations or backfill time based on matching names/subjects.
- Materials selection/PDF-in-timer viewing is a separate future connection. This work does not claim that a task automatically opens a specific PDF or folder.

## 5. Backend and data contract

Extend the existing focus/session services rather than adding a second timer engine.

`study_sessions` additions:

- Optional task ID and task-title snapshot.
- Timing mode: task time or saved Pomodoro.
- Existing immutable session study/break durations and subject snapshot remain authoritative.
- Recoverable completion-choice state tied to a specific study session, so a dismissed prompt is not treated as completed.

Server responsibilities:

- Load/verify the owned task and subject; derive duration from the saved task/progress/settings. Do not accept a URL countdown or arbitrary client elapsed time as authoritative.
- Start with the existing idempotency key and one-active-session uniqueness constraint. Include the expected task version and serialize with task/subject edits/deletion using consistent transaction lock ordering.
- Compute task progress from stored intervals, including capped active study. Never increment credit on refresh or maintain an independent task-time counter that can double count.
- Index owner/task lookup. Add progress for a loaded task page using a bounded aggregate, not one network/database request per task row.
- Legacy sessions without task metadata must still load, pause, resume, end and contribute to existing totals.

Implemented APIs:

- `GET /api/plans/:id/focus`: owned task, version, actual task study time, estimated remainder and allowed task block. Active-session conflicts come from the existing authenticated Focus state.
- Extend `POST /api/focus` Start with task ID, expected task version and timing choice; personal tasks may supply an explicitly chosen owned subject. Ordinary subject-only starts stay compatible. Server derives the actual session duration.
- Extend PATCH `/api/plans/:id` with transactional completion carrying task/session versions and explicit permission to settle an active study session. It returns the saved task; the client refreshes authoritative Focus state after success. Both database changes commit together.
- Include task identity/progress in Focus responses and relevant Home/Planner reads. Trigger existing refresh/broadcast mechanisms after changes; keep visible per-second ticks limited to Focus.
- Preserve authenticated ownership, trusted Origin, bounded/strict JSON, no-store responses, conflict responses and recoverable errors for every new path.

## 6. Build order

1. **Data and server rules:** task-session metadata, duration derivation, progress aggregation, transaction/ownership guards and compatibility for old sessions.
2. **Planner/Home entry:** Study task link and loading/retry, including personal-task subject selection and active-timer conflicts.
3. **Focus screen:** task identity, explicit Task time/Pomodoro choice, session countdown and total task progress, start/pause/resume/recovery.
4. **Completion and deletion:** durable finish choice, atomic completion/settlement, Continue later, toast integration, task/subject changes and retained history.
5. **Verification and polish:** UI checks in both themes, failed/offline states, physical iPhone/PWA checks, documentation and deployment review.

Do not label this integration implemented until the complete user journey and recovery cases pass.

## 7. Acceptance checks

- A new 30-minute task offers a 30:00 task timer; choosing Pomodoro instead uses Settings (e.g. 45:00). Neither action changes Settings.
- A 1-minute estimate, remainder below a minute, long estimate split across blocks, no estimate and estimate already exceeded all have honest positive-duration flows.
- Ten minutes of credited work on a 30-minute task leaves 20 minutes estimated. Multiple sessions/days and midnight boundaries preserve totals without duplication.
- Task and subject identity survive pause/resume, refresh, tab switches, screen lock, app closure and login recovery. A lost Start response creates no duplicate session.
- Cross-tab starts/pauses, stale task edits, changed subject/estimate, completion/deletion races and the existing 500-interval limit return actionable states.
- Ordinary subject timers and historical sessions still work. Foreign/deleted tasks and foreign subjects are rejected.
- Break/paused time is excluded. Early end preserves partial study. Closing the app never credits unlimited unattended time.
- Timer finish offers completion but does not mark it automatically. Continue later leaves it unfinished. Completing a task without study generates no time. Active-study settlement plus completion is atomic.
- Reopening preserves time. Task/subject deletion retains recorded history and prevents a race from starting a deleted item.
- Planner, Home and Focus refresh consistently. Success appears only after saved completion; failures retain drafts/state and provide retry.
- UI passes 320px phones through desktop, both themes, long task names, 44px targets, keyboard/safe areas and reduced motion. Real iPhone/PWA lock/force-close checks remain distinct from browser emulation.
- Use disposable local accounts/databases for routine verification; never seed real student accounts with test sessions.

## 8. Planner card visual note

The user also flagged the missing bottom shade under Planner task cards. Apply the existing subtle `0 4px 0 var(--lip)` edge when refining those cards, matching the accepted app surfaces. This is a separate visual refinement; it must not change task progress, timer credit or completion logic. The shade was subsequently applied as a separate CSS-only refinement at the user’s request. Task-to-timer integration was subsequently implemented on 3 December 2026, as recorded below.


## Implementation and verification — 3 December 2026

Planner and Home now use Study task links carrying the task ID. Focus loads the owned task, defaults to exact positive task-time remainder, offers saved Pomodoro, caps one task-time block at three hours, requires an explicitly chosen owned subject for personal tasks, and retains session identity, duration, subject and completion choice in MongoDB. A loading duration placeholder prevents presenting the normal timer as a loaded task estimate.

Task, subject and daily totals share the existing study-session accounting. `studyMs` is the authoritative sum saved by that interval engine; the task aggregate adds only capped live study to that saved amount, and never increments a separate task counter. Loaded Planner pages aggregate their task IDs in one indexed query. Breaks, pauses and completion clicks add no study credit. Current-session snapshots stay fixed when a task or Settings changes; the UI explains task changes that apply next time.

Study expiry/early end retains a Mark complete / Continue later choice across reopening. A linked running/paused study requires the shared Save study time and complete task confirmation from Focus, Planner or Home. Completion and time settlement are transactional; a break may continue. Task deletion settles its active timer and preserves task-title history. Cross-tab broadcasts and visibility/poll recovery refresh actual state. Requests are bounded, errors stay actionable, and a failed mutation never celebrates.

Passed: `test:focus:tasks` (private local replica set) covers ownership, exact 30-minute/remainder durations, subminute remainders, one-minute and long estimates, missing/reached estimates, explicit personal subjects, idempotent starts, one active timer, paused recovery, pending choices, break completion, atomic completion races, edits, deletion/start races, unattended caps, shared totals and subject detachment. Existing Focus API/clock and Planner API regressions passed. The Planner regression now follows its cursor when locating a task after inserting more than one page of fixtures.

Chrome and WebKit passed real Planner/Home task entry, both duration modes without auto-start, pause/refresh recovery without a task URL, another-task conflict, durable completion choice, personal subject selection, saved completion/confirmation and four-second congratulations. Both themes were checked at 320/390/430/768/1440px without horizontal overflow or undersized primary targets; phone light/dark and confirmation screenshots were reviewed. Additional browser checks passed lost Start responses without duplicate sessions, failed Pause without a false saved pause, failed completion with persistent error/no celebration, and completion synchronization from another tab.

These checks use disposable local users/data, not Atlas students or B2 files. Physical iPhone/PWA lock, keyboard and background behaviour remain device checks. Materials/PDF selection within a timer stays outside this integration.

Production build and TypeScript passed using an isolated output directory. Local test users, tasks and sessions were removed after checks; the separate development server on port 3000 was preserved.
