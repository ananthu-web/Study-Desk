# StudyDesk

Mobile-first study workspace with welcome/login/sign-up UI and email/password authentication through Better Auth and MongoDB.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:3000 for the welcome screen, then choose Get started or the existing-account sign-in option. The forms are also available directly at `/login` and `/signup`.

## Local account configuration

Use `.env.example` as a reference for `.env.local`:

- `MONGODB_URI`: your private Atlas connection string, with a database user/password and network access configured in Atlas.
- `MONGODB_DB`: application database name; defaults to `studydesk`.
- `BETTER_AUTH_SECRET`: a stable, random secret of at least 32 characters. A local secret was generated during setup; do not share it or regenerate it between normal restarts.
- `BETTER_AUTH_URL`: the application origin, currently `http://127.0.0.1:3000`. Both localhost loopback origins are trusted during development. Production requires the actual HTTPS origin.

Credentials belong only in the ignored `.env.local` file or deployment environment. Restart the development server after changing configuration. No private configuration is included in the browser bundle.

## Verify

```sh
npm run typecheck
npm run build
```

The production build uses Next.js's supported Webpack compiler because Turbopack encountered a worker-port restriction in the execution environment. Development also uses Webpack.

`npm run test:auth` runs integration checks against a separate application server at `http://127.0.0.1:3001` and a local MongoDB replica set at port 27028, using `studydesk_auth_test`. Start the local replica set and the second dev server with these test-only environment overrides: `STUDYDESK_AUTH_TEST=1`, `MONGODB_URI=mongodb://127.0.0.1:27028/?replicaSet=studydesk-test`, `MONGODB_DB=studydesk_auth_test`, and `BETTER_AUTH_URL=http://127.0.0.1:3001`; run the second server on port 3001. The second server uses an ignored `.next-auth-test` build directory. The test runner refuses remote servers/databases and removes only the random accounts it creates. It does not run against Atlas.

## Current scope

- Responsive login and sign-up pages with shared layout.
- Persistent mobile green panel: welcome content fades into login/sign-up, with Back to welcome, real route URLs, reduced-motion support, and internal form scrolling.
- Warm editorial styling, custom vector desk artwork, and reduced-motion-aware transitions.
- Persistent light/dark theme selection.
- Client-side validation, password visibility, and server-side input validation.
- Real registration, sign-in, persistent database-backed sessions, and logout.
- Protected dashboard and shared app shell with mobile tabs, desktop navigation, section landing pages, and private `/api/me` endpoint.
- First-use and explicitly labelled sample dashboard views, saved daily goals, labelled subject previews, and temporary sample plan completion.
- Persistent Light/Dark/System preferences in Settings.
- Cookie-only proxy redirects backed by authoritative session checks in pages and APIs.
- Database-backed rate limits and trusted-origin checks.

The dashboard, Subjects, saved Focus tracking and Planner are implemented; calendar events remain unconnected. Real accounts start with an empty desk; sample data is explicitly labelled and local interactions are temporary. Use `/preview/dashboard` locally for a fictional student design preview without logging in; the preview is unavailable in production. Password recovery and email verification are not connected yet because no email provider is configured. Do not treat Stage 1 as fully complete or launch publicly until those account flows and deployment settings are reviewed. The frontend remains viewable without database configuration; actual account actions return a clear unavailable message until configuration works.

See [the project plan](docs/studydesk-project-plan.md), [login frontend blueprint](docs/login-frontend-blueprint.md), and [authentication backend blueprint](docs/authentication-backend-blueprint.md).

See [the dashboard frontend blueprint](docs/dashboard-frontend-blueprint.md) for Stage 2 interaction and integration boundaries.

Subjects: `/dashboard/subjects` has a saved shelf, authenticated Add/Edit/Delete operations, colour and goal choices, subject workspaces, real nested folders, private PDF uploads/reading, HTTPS links, and saved quick notes. Review locally at `/preview/dashboard/subjects`. Own subjects persist in MongoDB. The separate sample shelf and development-only preview remain temporary. Sample subjects retain their labelled illustrative materials. See [Subjects blueprint](docs/subjects-blueprint.md).

`npm run test:subjects` runs subject CRUD/ownership/validation checks against the isolated server at port 3001 and local replica set at port 27028, using database `studydesk_auth_test_subjects`. Start that server with `STUDYDESK_AUTH_TEST=1`, `MONGODB_URI=mongodb://127.0.0.1:27028/?replicaSet=studydesk-test`, `MONGODB_DB=studydesk_auth_test_subjects`, and `BETTER_AUTH_URL=http://127.0.0.1:3001`. The script refuses remote targets and removes only its disposable accounts and subject records. It never tests against Atlas.

The complete saved Subjects section supports folder/resource moves, recursive deletion, direct private B2 uploads, PDF pages/zoom/download, and versioned note autosave. See [storage setup](docs/storage-setup.md) before deploying: Vercel needs B2_KEY_ID, B2_APPLICATION_KEY, B2_BUCKET_NAME, B2_ENDPOINT, B2_REGION, and CRON_SECRET. Daily authenticated maintenance cleans abandoned uploads and surplus versions. `npm run test:materials` exercises the local test server/database and tiny real B2 objects with cleanup. PDF.js worker/font assets are generated by predev/prebuild and are not committed.

Focus: `/dashboard/focus` runs a saved 45-minute study / 10-minute break schedule per subject, with pause/resume/end/skip break, daily totals, saved goals, recent sessions and distraction-free Focus Mode. Home reads the same real progress. One active session per account and idempotent starts prevent duplicate timers. Time is server-authoritative and capped at one unattended study block; background sound/push alarms are not implemented. Optional screen wake lock depends on browser/system support. See [Focus blueprint](docs/focus-blueprint.md).

`npm run test:focus:clock` runs pure timing/timezone tests without a server. `npm run test:focus` requires the isolated local app on port 3001, replica set on port 27028 and database `studydesk_auth_test_focus` (use the same test environment variables as Subjects with that database name). It refuses remote targets and cleans only its random test records. Physical iPhone background/lock behaviour still needs review.

Planner: `/dashboard/planner` supports saved tasks, subject/date/estimate/notes, Today/Tomorrow/Week/Month, overdue and undated work, completion/reopening, editing/rescheduling/deletion, and subject-linked Open Focus. Home shows today’s saved agenda. See [Planner blueprint](docs/planner-blueprint.md). `npm run test:planner:dates` is a pure date-boundary check. `npm run test:planner` uses the isolated app at port 3001 and local replica set at 27028 with `studydesk_auth_test_planner`; use the same test-only server environment overrides as Focus with that database name. It refuses remote targets and cleans only its generated test users.
