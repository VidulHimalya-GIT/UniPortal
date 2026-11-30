---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/app/signin/page.tsx","src/components/site-header.tsx"]
---

Scope: whole signed-in app shell plus sign-in; visitor mode Operate (Persuade-lite on sign-in). Code-led.
Audience and job: IIT students and staff checking today's classes, next dates and notices; admins running sync and roles.
Constraints: keep every route, label and accessible name the e2e and axe specs use; WCAG 2.1 AA; reduced motion honoured.

## Direction contract

THESIS: UniPortal becomes the IIT intranet it was meant to replace: a branded campus shell (white topbar with the IIT logo, dark sidebar, serif page titles) wrapped around live timetable data. It refuses the generic SaaS top-nav-and-cards dashboard.

OWN-WORLD: Graphite cobalt #2647a8 (user-chosen scheme, pinned over the intranet red) for the active nav, links and primary buttons; near-black #18181b sidebar and date panel; neutral grey #f5f5f4 ground; white 12px-radius panels with hairline borders and soft offset shadows; Playfair Display page titles over Inter UI text; a light cobalt tint for the one highlighted phrase on dark panels.

STORY: The student sees a greeting and today's date, their quick links, today's classes and a dated timeline of what is coming, with notices beside it. They act by opening a class, the timetable or a link.

FIRST VIEWPORT: Topbar (logo left, search centre, account right), sidebar left, then the serif greeting with the one-line dark date panel on its right, and the two-column panels: today's classes and the coming-up timeline (wide) beside notices. Quick links sit below the panels so today's first class stays in the phone first viewport.

FORM: Intranet shell, position 1 of 1. seed: none (pinned) "using the old IIT intranet as the visual/UX guide".

Motion: one authored moment, the coming-up timeline drawing its rail and placing each date in turn; quiet feedback elsewhere (drawer slide, hover arrows, press); sign-in headline reveals line by line. All movement sits behind prefers-reduced-motion: no-preference.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
