# StudyDesk typography and hierarchy

Updated 3 December 2026. Shared workspace implementation: `components/dashboard/typography.css`, imported by the root layout and scoped to `.desk-app`. Use this alongside the saved StudyDesk UI skill for all six study sections.

## Reading roles

| Role | Size | Treatment |
| --- | --- | --- |
| Page title | 34–46px, responsive | Existing editorial serif, regular weight, 1.12 line height, restrained italic emphasis |
| Section heading | 26–30px, responsive | Serif, regular weight, 1.22 line height |
| Functional card/task title | 17px | Native system sans-serif, semibold, 1.4 line height |
| Reading copy | 15px | System sans-serif, regular, 1.65 line height |
| Form/action label | 14px | Medium/semibold, clear action wording |
| Supporting detail | 13px; compact counts 12px | Regular, readable existing muted colour |
| Uppercase kicker | 11px | Semibold, modest .12em tracking |
| Form input | 16px minimum | Readable native controls; no phone focus zoom from small text |

Use the existing Iowan/Palatino/Georgia serif stack for expressive headings and selective italics. Use the device-native system sans-serif for functional content, with Segoe UI/Arial fallbacks. No font download or new dependency. Preserve the established logo font and timer scale; align timer and progress digits with tabular numerals.

Page titles lead; section headings divide content; practical task, event and Settings titles are quieter semibold sans-serif. Avoid turning all text bold or italic. Give paragraphs comfortable leading, use balanced heading wrapping and keep muted copy readable in both themes. Keep subject names upright and semibold in the system sans-serif on Home, the subject shelf/workspace and Focus; keep folder/file names compact and semibold, and existing four-column material grids intact. Keep all accepted wording.

The shared pass covers Home, Subjects, Focus, Planner, Calendar and Settings. Entry screens and branding retain their established typography; this is scoped to the study workspace. Preserve the green/stone/charcoal palette, capsule controls, floating navigation, icons and animations. Small screens may scroll rather than shrink text or hide content.

## Verification

Chrome and WebKit preview checks cover all six pages at 320/390/768/1440px, light/dark themes, no horizontal overflow and no runtime errors. Screenshots are reviewed for mobile title/body contrast and hierarchy. These are visual checks using development preview data; no student records or backend behaviour are changed. Physical iPhone review remains separate.

TypeScript and the isolated production build passed. No backend, student data or authentication behaviour changed. The user requested publishing this visual pass to main on 3 December 2026; physical iPhone review remains a separate deployment check.

Approved weight refinement — 3 December 2026: practical subject/task names and actions use upright semibold text. Home’s Up next task title uses 20px system sans; subject-folder names use 17px. Subject cards/workspace and the selected Focus subject share this stronger functional treatment. Keep serif page/section introductions, with a slightly stronger italic accent only on a short phrase in the main page title. Form/dialog emphasis stays upright. Descriptions remain regular, never universally bold.
