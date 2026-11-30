# Product

<!-- impeccable:product-schema 1 -->

Facts below come from the README, docs/it-handover.md and the old IIT intranet prototype. Vidul was not interviewed for this file; lines marked (inferred) are my reading of the repo and should be confirmed.

## Platform

web

## Users

- Students at the Informatics Institute of Technology (IIT), Sri Lanka, checking their day between classes, mostly on phones and campus laptops.
- Lecturers, batch reps and content managers who read the same pages and post notices.
- Admin staff and system admins who run the Google Sheets sync, change roles and read the audit log.

## Product Purpose

One place for a student's timetable, modules, calendar dates, notices and quick links, fed from the department Google Sheets every morning. Success is a student finding today's classes and the next deadline within seconds of signing in.

## Positioning

It is IIT's own intranet: personalised by programme, year and group, signed in with the IIT Google account, and kept current from the sheets departments already maintain.

## Operating Context

- Google sign-in limited to @iit.ac.lk. Campus time is Asia/Colombo.
- Department staff keep timetables and lists in Google Sheets; a daily sync and CSV uploads copy them in. The portal never writes back.
- Pilot (MVP) status; built for the 5COSC021C Agile Team Project at the University of Westminster.

## Capabilities and Constraints

- Pages: dashboard, timetable (day and week, cohort filters), modules and module detail, search, admin (users and roles, role history, audit log, Sheets sync).
- Next.js 16 App Router, Tailwind 4, Postgres with Drizzle, Auth.js.
- CI runs lint, typecheck, unit tests, a production build, Playwright flows and axe WCAG 2.1 AA checks on every PR.

## Brand Commitments

- The old IIT intranet prototype (`D:\Codex\iit-landing\site`, served at uniportal.live) is the layout and UX guide: dark sidebar shell, serif headings. Colours stay on the Graphite scheme Vidul chose (`docs/colour-schemes.md`), not the intranet red, because UniPortal is a separate system. (Vidul, 2026-11-30.)
- Plain, direct copy in British English.

## Evidence on Hand

- UniPortal logo (Glow Tunnel): `public/uniportal-mark.svg`, with the favicon in `src/app/icon.svg` and `src/app/apple-icon.png`. It replaces the IIT logo everywhere in the app. (Vidul, 2026-11-30.)
- Demo data from `scripts/seed.ts` uses made-up names. No real student data, testimonials or usage numbers exist; none may be invented.

## Product Principles

- Today first: what is on now and next outranks everything else on the dashboard.
- Every item is real data from the sync; no placeholder links or "coming soon" tiles. (inferred)
- Status (cancelled, pinned, sync failures) is never carried by colour alone.

## Accessibility & Inclusion

WCAG 2.1 AA, checked by axe in CI. Motion respects prefers-reduced-motion.
