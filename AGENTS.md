<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## StudyDesk UI — mandatory project context

At the start of every task or continuation, before planning or editing, read [.agents/skills/studydesk-ui/SKILL.md](.agents/skills/studydesk-ui/SKILL.md). Follow it whenever work affects UI, layouts, copy, themes, motion, loading or student-facing states. Backend-only tasks must preserve those visible contracts without adding unrelated UI work.

This skill records the user's accepted mobile-first StudyDesk design. Read the relevant section blueprint it links before changing that section. The user's latest explicit direction takes precedence; when a new visual decision is approved, update the skill and affected blueprint. Preserve the generated Next.js instructions above.
