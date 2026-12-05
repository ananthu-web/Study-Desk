---
name: studydesk-ui
description: Preserve StudyDesk's accepted visual identity and interaction rules when building, reviewing or changing its frontend, responsive layouts, themes, motion, loading states and student-facing feedback. Read on every StudyDesk task; apply UI guidance where the task affects the experience.
---

# StudyDesk UI design rules

## Read first and preserve the direction

Read this file at the start of every task or continuation before planning changes. Read the relevant section blueprint and inspect the existing components before editing UI. For backend-only tasks, preserve the visible behaviours described here without expanding the task into a redesign.

The user's latest explicit direction takes precedence. This file records the current accepted UI direction; earlier examples and historical notes in the project plan may describe superseded designs. When the user approves a new design decision, update this file and the affected blueprint. Do not treat this skill as authorization to deploy, change accounts or perform unrelated work.

## Product character

StudyDesk is a mobile-first personal study desk. Every screen should support comfortable studying, easy reading and a welcoming mood. Calm should have character: thoughtful editorial typography, meaningful colour, custom study artwork and precise spacing. Avoid generic AI dashboard templates, arbitrary decoration, bland repeated cards and unnecessary visual noise. Keep content and actions understandable to a student.

Home is the visual reference for the authenticated app. New sections should share its colour zones, reading surfaces, subject colours, icon treatment and hierarchy. Reuse the existing design rather than introducing another visual language per page.

## Palette and surfaces

Use existing CSS variables and subject colour classes; extend them deliberately when needed.

| Surface | Light mode | Dark mode |
| --- | --- | --- |
| Reading canvas `--paper` | Warm stone `#f1efe8` | Charcoal `#202120` |
| App contained surface `--desk-surface` | Warm paper `#fffdf7` | `#282b28` |
| Input `--input` | `#fffefa` | `#292a28` |
| Main text `--ink` | Deep green `#263a31` | Warm white `#eeece4` |
| App hero `--hero` | Green `#2b6350` | Green `#2d6049` |
| Entry background `--panel` | Green `#254a3c` | Deep green `#203f33` |

- Welcome, login and signup use green edge to edge. Keep all accepted wording, the desk illustration and floating logo/theme capsules. Do not restore an outer cream surround or inset green card border.
- Entry logo capsule and theme button use matching warm cream `#f1efe8` in light mode and charcoal `#292a28` in dark mode. Preserve the accepted always-visible capsule treatment rather than making its appearance depend on hover.
- Authenticated pages keep green headers and cream/charcoal reading sheets. Rounded sheet edges connect the header and content.
- Reuse Home's `--row-sage`, `--row-sand`, `--row-clay`, `--desk-sage` and related tokens. Subject rows/artwork use `subject-colour-*`, `--subject-tone` and `--subject-edge` for sage, sand, clay, slate, olive and rose.
- Give surfaces a clear purpose. Use open lists and separators where appropriate; do not put every element into another box or capsule.

## Typography, icons and controls

- Follow [the shared typography blueprint](../../../docs/typography-blueprint.md) and `components/dashboard/typography.css`: workspace page titles 34–46px serif, sections 26–30px serif, functional titles 17px semibold system sans, body 15px with 1.65 leading, labels 14px, metadata 13px (compact counts 12px), kickers 11px and form inputs at least 16px. Preserve selective italics, logo lettering and the large timer. Use these roles across all six study pages instead of independent size choices.

- Keep practical subject/task names upright and semibold in the system sans-serif on Home, Subjects and Focus. Reserve italic emphasis for a short phrase in a main page heading; form/dialog emphasis stays upright. Descriptions remain regular.
- Retain `--serif` for editorial headings, with selective italic emphasis. Body text and controls use the readable existing sans-serif stack. Do not make all text thin, italic or bold.
- Body copy is generally 15–16px; form input text stays 16px on phones. Labels/buttons have enough weight to identify actions. Helper text can be smaller but must remain readable and have sufficient contrast.
- Keep capsule inputs, primary buttons and established rounded controls. Avoid square-looking native selects: preserve the native picker with a styled, rounded trigger when needed, including Safari.
- Text floor: sentences and helper text at least 12px, uppercase micro-labels (kickers, type chips) at least 11px. Never go below that to make something fit.
- Colour contrast: normal text needs 4.5:1. Use `--clay-text` (not `--clay`) when clay/terracotta colours text; `--clay` is for icons, edges and dots. Calendar deadlines use `--deadline` (the sand subject edge). Do not hard-code new hex colours in section CSS.
- Use at least 44px touch targets. The Edit daily goal capsule is at least 48px high. Keep visible keyboard focus, native semantics, labels and meaningful disabled states.
- Use the shared `StudyBook` open-book mark with its page lines consistently in branding, loading and related app artwork. Preserve its established size inside the logo capsule.
- Make action affordances explicit. For example, “Edit daily goal” has a pencil, soft sage background, visible border, saved value on the right and a chevron that turns when expanded. Information-only rows should not resemble unexplained actions.

## Mobile layout and navigation

- Home supports saved-account name capsules above its study card, following [account-switching-blueprint.md](../../../docs/account-switching-blueprint.md). The user requested filled ↔ fresh ordinary accounts without sample/test/demo labels. Add account requires a real sign-in once per device; later switches use signed device cookies. Preserve 44px targets, accessible sign-in, persistent retry errors and strict account-data isolation. Never embed passwords or restore a fake data-mode toggle.

- Design for phones first, including 320px widths, long subject names, keyboard-open forms and iPhone safe areas. Adapt desktop composition rather than stretching phone fields indefinitely.
- Keep Home, Subjects, Planner and Calendar in independent floating navigation bubbles, with a raised Focus circle. Their parent stays transparent; do not restore a shared rectangular navbar surface. Keep labels, active states, touch targets and bottom content clearance.
- While a text field, textarea or picker is focused on a phone (the on-screen keyboard is open), the floating navigation slides away so it never covers Save/Cancel; it returns when focus leaves the field. Buttons and checkboxes do not trigger this. Verified in a browser; confirmed by the user's real iPhone screenshot of the problem.
- Keep the logo capsule and theme toggle comfortably sized. Preserve their accepted treatment on desktop too.
- The mobile header moves with a transform over a stable scroll area. Do not resize the viewport during scrolling or introduce header/content gaps. Status/notch colours must follow the currently visible surface through light/dark mode, navigation, loading and Focus Mode.
- Welcome/auth should fit the dynamic viewport when content fits. Adapt spacing and illustration size while retaining accepted text. Allow internal scrolling for small heights, zoom, keyboards and validation rather than clipping fields or shrinking text beyond readability.
- Keep subject cards two per row on phones, with wrapped names and accessible edit controls. Preserve established desktop layouts. Folder cards inside a subject use three per row on phones and desktop, with wrapping names and 44px edit/delete targets; use compact padding without shrinking text. Give folders a small top tab, soft parent-subject tint and subtle edge using existing subject tokens; retain clear Open folder and separate edit/delete actions.

## Subject materials

- Subject roots list folders only. Keep New folder, Upload PDF and Add link together at the root and inside folders. Root material actions ask for an existing destination folder (show the subject and nested folder path); inside a folder default to the current folder. With no folders, disable material actions and explain that a folder must be created first. Materials always require a folder; enforce this on the server as well as the UI. Material moves require a folder; subfolders may still move to the subject root. Keep Quick notes separate. Legacy root materials move atomically into a General folder on workspace access, preserving file keys, versions, links and quota; never hide or delete them to enforce the rule.

- Group the materials title/storage, breadcrumb path and New folder/Upload PDF/Add link actions in one compact rounded two-tone header panel: a soft parent-subject tint behind the heading/storage and a paper/charcoal area for the path and actions, with a subtle border and the shared 4px bottom lip (`--lip`) requested by the user. At the subject root only this header is contained. Inside an open folder extend the same panel around its subfolders and files. Put storage beside the kicker and give the title a full-width row. On phones keep the three material actions in equal columns with at least 48px height and readable wrapping labels. Follow it with open Folders and Files & links groups with honest loaded counts; avoid empty resource-list gaps. Inside folders, use the folder name as the heading and keep the full path close below it; put the 44px Edit this folder pencil beside the path so it does not add a mostly empty action row. Preserve the three-column folder grid and readable file tiles, with empty states only when there are no folders or materials.

- Inside an open folder use a four-column computer-style file grid in the extended panel: document/link icon, two-line filename and honest size/status. Keep full filenames in accessible labels, title attributes and the file-options dialog. A 44px vertical three-dot action sits at the upper-right of each file tile, in its own space before the icon without overlapping the Open target, and opens labelled Download/Rename or move/Delete controls (and Check upload/Retry deletion where relevant); retain all existing confirmation and private-access behaviour. Keep metadata at least 12px and wrap it on narrow phones. Subject folder cards remain three per row.


## Focus page decisions

- The timer is the main visual focus: subject heading, compact phase badge, large tabular countdown and a circular remaining-time ring with subtle dial marks. Use sage for study and warm sand for breaks, with explicit state text. Ready sessions return to the study palette.
- Keep one clear capsule Start/Pause/Resume action; End and Skip break stay quieter below it. Focus Mode hides navigation and secondary content and has a clear exit/Escape path.
- “Your day, so far” follows Home: sage study-time panel, actual-versus-goal comparison and percentage ring; subject-coloured rows with small book marks and goal tracks. Recent focus uses paper rows, subtle separators and small duration capsules.
- Goal editing uses the explicit expandable “Edit daily goal” capsule. Keep validation, failed drafts and retry accessible beside its controls.
- Label the wake control “Keep screen on”. Detect support after mounting. Unsupported controls are disabled with an explanation; distinguish a request from active/released access. Rejection unchecks the request and allows retry. Preserve cancellation, release and visibility recovery behaviour.
- **Centre both the Keep screen on row and its helper text** (including “Applies while this page is visible”) in a width-capped group. Do not indent or left-align the explanation under the checkbox text; the user explicitly corrected that interpretation.
- Timer bookkeeping remains server-authoritative. Visual changes must not change credited study time, pause/break exclusion or background recovery. Do not imply the phone is guaranteed to remain awake or that background alarms exist.

## Planner page decisions

- Retain the readable agenda composition and Today/Tomorrow/Week/Month views. Use a contained paper summary with sage remaining-work panel, estimated time and a task-completion ring matching Home. Label partial counts and include overdue/undated scope honestly; completion never credits study time.
- Task rows use a soft subject-colour wash and slim colour edge. Preserve the shared subtle 4px bottom lip (`--lip`) under Planner task cards, in both themes. Keep explicit Edit/Study task actions below the copy for long titles. Overdue styling is gentle and text-labelled; completed work is quieter and expandable.
- The Add/Edit form keeps capsule fields and native pickers, with a soft date/estimate group and clear Today/Tomorrow/No date choices. Stack paired fields on very narrow phones when needed to keep dates readable. Preserve saving, failed drafts, retries, version conflicts and confirmed deletion.

- After a real task completion is saved from Planner or Home, show a calm “Congratulations!” toast with the task name and “Task complete—one more step forward.” Dismiss after four seconds or via its 44px close button. Use paper/charcoal, sage check mark, readable type and a brief reduced-motion-aware entrance; keep it above the phone navigation without focus stealing, sound or continuous confetti. Reopening, failed/offline changes and preview actions do not celebrate.

- Task-to-Focus integration (3 December 2026) follows `docs/task-focus-integration-plan.md`: Study task carries task identity, explicit Task time/Pomodoro choices, saved progress and durable completion. Keep the compact sage task context above the timer, separate task progress from the session countdown, show a duration placeholder while loading, and explain personal-subject selection and existing-session conflicts. Preserve the native Save study time and complete task confirmation from Focus/Planner/Home and the four-second congratulations after saved completion. Reuse existing timer/accounting rules; never auto-complete a task or overwrite an active session.

## Calendar page decisions

- Events are dated commitments and stay separate from Planner tasks; tasks due on a day appear only as a read-only reminder with a link to Planner.
- Use the Home-aligned paper month card with sage/sand/clay summary chips, a month grid with small coloured dots (clay exam, gold deadline, green other, outlined task due) and the selected day's events below with the matching colour wash and edge.
- Add/Edit reuses Planner's dialog and capsule form: Exam/Deadline/Other, optional subject and time, Today/Tomorrow/All day shortcuts, confirmed removal. Keep failed drafts, conflicts and retries.

## Settings page decisions

- Keep the green "Your space, your way." header with paper cards, each led by a small sage icon tile and a serif heading: Appearance, Study timer, Your account.
- Study timer uses rounded native selects (study block, break, daily goal, timezone) with a single capsule Save settings and Undo changes. Say when each change takes effect: lengths apply to the next session, goal and timezone immediately. Keep failed drafts, offline and preview states honest.
- Your account shows name and email (read-only) with capsule Change name and Change password actions that expand a paper panel; keep Show passwords, the "Sign out my other devices" choice, honest errors and the note that email recovery is not available yet.
- Focus and Home read the saved lengths; never hard-code 45/10 in the interface.

## Artwork and motion

- Preserve the original desk illustration: purposeful object arrivals, directional lamp light, steady illumination after switch-on, subtle leaf sway and coffee steam. Page turns must respect lamp timing and object layering. Pause ambient entry motion while forms are focused and show a usable static scene for reduced motion.
- Add imagery only where it improves warmth, orientation or understanding. Use code-native SVG/CSS for existing icons, logos and simple graphics. When original raster imagery would help, use the image-generation workflow and integrate reviewed assets; prompts and placeholders alone are not finished images.
- Keep UI feedback brief and useful. Existing section entry is about 160ms with 4px movement, beginning mostly visible. Avoid replayed fades, long staggers, artificial loading delays and continuous decorative motion in study screens.
- Honour reduced-motion preferences. Keep timekeeping independent of animation frames. Avoid expensive scrolling effects, repeated full-page geometry reads, broad mutation observers and unnecessary animation libraries.

## Loading, data and feedback

- Keep the branded launch loader. Section loading retains the green hero and rounded reading sheet, restrained book/ring indicator and static skeletons so the design does not break apart.
- Preserve existing slow-load recovery and explicit retry/reload controls. Do not add automatic reload loops or reduce authenticated API checks to make navigation appear faster.
- Include honest empty, populated, loading, offline, validation, failure, success and recovery states. Do not show false zero totals or claim a failed/offline action was saved.
- Transient success notices generally use the accepted four-second duration. Errors remain understandable and actionable.
- The Your desk / Sample desk and Your subjects / Sample subjects switches were **removed on 29 November 2026** at the user's handover decision. Real accounts never show sample data and start empty. Sample fixtures remain only in the development-only design preview (`/preview/dashboard`, which returns not-found in production). Do not re-add the switches or create a sample account without a new request.
- Home's Coming up shows real saved Calendar events on real accounts; the labelled sample exam appears only in the development design preview. Do not present an illustrative exam or inactive control as a working saved feature.

## Workflow and verification

1. Read this skill, the relevant blueprint and current source. Preserve accepted choices; progress within the user's requested scope without repeatedly asking for already-granted approval.
2. Implement the affected states using existing components, tokens and assets. Read the installed Next.js guidance required by `AGENTS.md` before relevant code changes.
3. Inspect the changed UI at representative phone and desktop sizes, in both themes. Check long content, touch/keyboard access, safe areas and reduced motion when relevant. Include narrow desktop/tablet widths when changing columns.
4. Use proportionate checks: targeted visual/interaction checks for small UI changes; meaningful persistence, failure and recovery checks when behaviour changes. Do not add implementation-mirroring tests or rerun broad suites for a wording/alignment change. Documentation-only changes do not require an app build.
5. Use local/disposable data for routine verification. Report what was actually tested, distinguish browser stubs from physical iPhone evidence, and update the affected blueprint with accepted decisions and material limits.

## Reference paths

Paths below are relative to this skill directory:

- [Project plan](../../../docs/studydesk-project-plan.md): feature order and handover decisions.
- [Entry screens](../../../docs/login-frontend-blueprint.md): welcome/auth artwork, layout and forms.
- [Dashboard](../../../docs/dashboard-frontend-blueprint.md): shared shell, navigation, loading and performance.
- [Task-to-Focus plan](../../../docs/task-focus-integration-plan.md): implemented integration scope, recovery, duration and completion rules.
- [Subjects](../../../docs/subjects-blueprint.md), [Focus](../../../docs/focus-blueprint.md), [Planner](../../../docs/planner-blueprint.md), [Calendar](../../../docs/calendar-blueprint.md), [Settings](../../../docs/settings-blueprint.md): section-specific behaviour and accepted refinements.
- [Global tokens](../../../app/globals.css), [dashboard styling](../../../components/dashboard/dashboard-polish.css), [Focus styling](../../../components/focus/focus.css), [shared book mark](../../../components/study-book.tsx): inspect current implementation before extending it.
