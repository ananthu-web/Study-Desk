# Calendar blueprint

Stage 6. A private calendar of dated commitments: exams, deadlines and other events.

## Decisions

- **Events and tasks stay separate.** An event is a dated commitment (`events` collection). A task is work (`plans`, Planner). The Calendar shows tasks due on a day as a read-only reminder with a link to Planner; it never copies or edits them.
- **Event fields:** title (up to 160), notes (up to 2,000), date, optional time, type (Exam, Deadline, Other), optional subject.
- **Dates and time.** The date is a plain `YYYY-MM-DD` day in the student's timezone (same source as Planner). The time is an optional wall-clock `HH:MM` shown as typed, with no timezone conversion. No time means all day.
- **Safety, same as Planner:** every request is owner-scoped; changes carry a version and a stale edit or delete returns a conflict; creates carry a `requestId` so a retry never duplicates; subject links are checked inside a transaction.
- **Deleting a subject keeps its events** and clears the subject link.
- **Limits:** a read covers up to six weeks (the 6-row month grid) and returns at most 200 events, with a `more` flag.

## API

`GET /api/events?from&to` (range), `GET /api/events?scope=upcoming&timezone=` (next 5 from today, ready for Home), `POST /api/events`, `PATCH` and `DELETE /api/events/[id]`. Code: `server/calendar/`, `app/api/events/`.

## Interface

Home's look: green header, paper month card with a sage/sand/clay summary (exams and deadlines this month, next event), a month grid with coloured dots (clay exam, gold deadline, green other, outlined task due) and the selected day's events below. Event rows use the matching wash and edge. Add/Edit reuses Planner's dialog and capsule form with Exam/Deadline/Other choices, Today/Tomorrow/All day shortcuts and confirmed removal. Empty, loading, offline, error-with-retry and "some items not shown" states are included. The Your desk / Sample desk switch shows labelled sample events (preview only).

## Verification

Type-check passed. Against a disposable local MongoDB: 24 API checks passed (create, idempotent retry, validation, range and six-week limit, ordering, edit, stale edit/delete conflicts, delete, untrusted origin, signed-out 401, subject link and detach on subject delete). In Chrome at 390px, a signed-in account added an event through the form; the notice, dot, summary and day list updated with no horizontal overflow; light and dark previews checked. The disposable database and account were removed afterwards.

## Home's Coming up

On Your desk, Home's "Coming up" reads `scope=upcoming`: the next event as the main block (type, title, subject, countdown, date and time, subject art) and up to two later events as quiet rows. It refreshes when events change. Loading, error and empty states are honest; the Sample desk keeps its labelled example. Checked in Chrome at 390px with seeded events on a disposable database, which was then removed.

Responsive review: every section (Home, Subjects, Focus, Planner, Calendar, Settings) loaded at 320, 360, 390, 768, 1024 and 1440px with a very long name, long subject and event titles and seeded data, with no horizontal overflow; 320px and desktop screenshots reviewed. Helper text is 12–13px and form fields show a visible keyboard focus ring.

Not yet done: a physical iPhone review.


Typography refinement — 3 December 2026: follow [the shared typography hierarchy](typography-blueprint.md) for consistent page/section/card titles, readable supporting text, form labels and mobile wrapping. Preserve this section’s palette, layout, data and interactions.

Copy adjustment — 5 December 2026: removed only the Calendar subtitle “A home for the dates that matter to you.” from both loading and loaded headers, at the user’s request. Other copy and behaviour stay unchanged.
