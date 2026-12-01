---
name: UniPortal
description: IIT's student intranet shell (white topbar, dark sidebar, serif titles) around live timetable data.
colors:
  canvas: "#f5f5f4"
  surface: "#ffffff"
  sunken: "#e9e9e7"
  ink: "#18181b"
  ink-soft: "#333338"
  muted: "#57575e"
  line: "#dcdcda"
  line-strong: "#8c8c90"
  accent: "#2647a8"
  accent-hover: "#3459c4"
  accent-soft: "#e8edfb"
  on-accent: "#ffffff"
  night: "#18181b"
  night-raised: "#27272b"
  night-line: "#3a3a3f"
  night-ink: "#d4d4d6"
  night-muted: "#a8a8ad"
  highlight: "#a9bcf2"
  danger: "#9b1c1c"
  danger-soft: "#fdecec"
  danger-line: "#f2b8b8"
  success: "#1d6b3a"
  success-soft: "#e5f4ea"
  warn: "#8a4b06"
  warn-soft: "#fdf3e1"
  warn-line: "#ecc98a"
  info: "#1f4f86"
  info-soft: "#e5effa"
typography:
  display:
    fontFamily: "Playfair Display, Georgia, serif"
    fontSize: "3rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.03em"
    fontFeature: "lnum"
  headline:
    fontFamily: "Playfair Display, Georgia, serif"
    fontSize: "clamp(1.9rem, 3vw, 2.6rem)"
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: "-0.03em"
    fontFeature: "lnum"
  title:
    fontFamily: "Playfair Display, Georgia, serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
    fontFeature: "lnum"
  body:
    fontFamily: "Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Public Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.33
    fontFeature: "tnum"
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
  xl: "12px"
  full: "999px"
spacing:
  xs: "6px"
  sm: "12px"
  md: "20px"
  lg: "24px"
  xl: "40px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  button-quiet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "7px 14px"
  button-quiet-hover:
    textColor: "{colors.accent}"
  field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "7px 10px"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.xl}"
    padding: "24px"
  nav-item:
    textColor: "{colors.night-ink}"
    rounded: "{rounded.lg}"
    padding: "0 14px"
    height: "44px"
  nav-item-hover:
    backgroundColor: "{colors.night-raised}"
    textColor: "{colors.on-accent}"
  nav-item-active:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
  segment:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.lg}"
    padding: "6px 14px"
  segment-active:
    backgroundColor: "{colors.night}"
    textColor: "{colors.on-accent}"
  chip-cancelled:
    backgroundColor: "{colors.danger-soft}"
    textColor: "{colors.danger}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  chip-kind:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  date-panel:
    backgroundColor: "{colors.night}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.xl}"
    padding: "16px 20px"
---

# Design System: UniPortal

## Overview

**Creative North Star: "The Campus Intranet Shell"**

UniPortal looks like IIT's own intranet: a white topbar carrying the IIT logo and search, a near-black sidebar down the left, and a serif title opening every page. Inside that frame sit white panels of live data (classes, dates, notices, tables) on a neutral grey ground. The shell stays fixed and quiet so the day's data reads first, and the dashboard turns away from the generic SaaS layout of a top nav over a grid of cards.

Colour comes from the Graphite scheme: cobalt on neutral grey. Cobalt marks what you can act on (the current page in the sidebar, links, primary buttons, times and dates) and nothing else. Every colour reads from the `:root` block in `src/app/globals.css`, so the whole app can switch scheme by replacing that block; the alternatives live in `docs/colour-schemes.md`, which this file points to rather than repeats.

Density is moderate. Panels hold lists divided by hairlines, not nested cards, and motion is one authored moment (the coming-up timeline drawing in) plus quiet feedback.

**Key Characteristics:**
- A fixed shell: 72px white topbar, 256px night sidebar from 1024px up, a drawer below that.
- Playfair Display for page and panel titles, Public Sans for everything else.
- One accent, cobalt, for action and time; status colours never change with the scheme.
- White 12px-radius panels with hairline borders and soft two-layer shadows.
- All movement sits behind `prefers-reduced-motion: no-preference`.

## Colors

Cobalt on a warm-neutral grey, with a near-black shell and a fixed set of status colours.

### Primary
- **Graphite Cobalt** (accent): the current sidebar item, links, primary buttons, focus outlines, text selection, class times and timeline dates. Its hover step (accent-hover) only lightens buttons; its soft tint (accent-soft) backs the search-result kind chip and the file-picker hover.
- **Pale Cobalt** (highlight): a light tint used only for text on night panels, such as "Today," on the date panel and "in one place." on the sign-in headline.

### Neutral
- **Grey Ground** (canvas): the page background, the search well and the notice date tiles.
- **Paper White** (surface): panels, the topbar, fields and quiet buttons.
- **Recessed Grey** (sunken): table headers, empty-state wells, disabled fields and hover fills on light ground.
- **Graphite Ink** (ink): body text and headings. Ink-soft carries secondary lines inside panels; muted carries metadata, captions and helper text.
- **Hairline** (line) divides list rows and frames panels; **Rule Grey** (line-strong) borders fields and quiet buttons, where a 3:1 border is required, and colours inactive timeline dots.
- **Night** (night, night-raised, night-line, night-ink, night-muted, on-night): the sidebar, the date panel and the sign-in story panel. Night-raised is the sidebar hover fill.
- **Selected** (selected, on-selected): the current segmented tab, admin sub-nav item and the timetable's "Today" chip. Night in light, near-white in dark, so the current tab always stands out from the surface.

### Dark scheme
The same Graphite world after hours, switched by the device's `prefers-color-scheme`. Surfaces step up from a #111113 ground (surface #1b1b1e, sunken #26262a); the night shell sinks below it (#09090b); cobalt lifts to #8da4ee with dark on-accent text; status colours keep their hue with lightness raised to 4.5:1 or better. Every page is checked by axe in both schemes.

### Status
- **Danger, Success, Warn, Info**, each with a soft background and, for danger and warn, a border step. They mark cancelled classes, sync results, audit actions, pinned notices and online sessions.

### Named Rules
**The Fixed Status Rule.** Danger, success, warn and info keep the same hues in every scheme, so "Cancelled" and "Pinned" never change meaning; only the dark scheme lifts their lightness, for contrast. No scheme may use red or amber as its accent; red belongs to danger status (and to the IIT logo, which is an image, not a token).

**The Night Highlight Rule.** Highlight is for text on night surfaces only, at 7:1 or better. When a scheme changes, retint highlight from the new accent.

**The Not By Colour Alone Rule.** Status always has a word: a cancelled class gets a "Cancelled" chip and a line-through title, and a pinned notice says "Pinned".

## Typography

**Display Font:** Playfair Display (with Georgia, serif), loaded at 600 and 700
**Body Font:** Public Sans (with ui-sans-serif, system-ui, sans-serif)

**Character:** A bold, tightly tracked serif gives each page an institutional title, and Public Sans, a civic, institutional sans with honest tabular figures, keeps the timetable data plain and legible underneath it. (Inter was retired because it reads as the default face of generated UI.)

### Hierarchy
- **Display** (700, 2.25rem rising to 3rem from 640px, 1.1, -0.03em): the dashboard greeting and the sign-in headline, which grows to 3.75rem on wide screens.
- **Headline** (700, clamp(1.9rem, 3vw, 2.6rem), 1.12, -0.03em): the page title on every inner page, through the page-head component.
- **Title** (700, 1.5rem, 1.2, -0.02em): panel titles such as "Today's classes" and "Notices".
- **Body** (400, 0.875rem in panels and tables, 1rem for page intros, 1.5): list rows, notice text and table cells. Item names inside lists use 600 at 1rem.
- **Label** (700, 0.75rem, tabular figures): class times and timeline dates, set in accent.

### Named Rules
**The Lining Figures Rule.** Every serif heading uses lining figures, because Playfair's old-style numbers make dates and day numbers wobble.

**The Tabular Data Rule.** Times, dates and table cells use tabular figures so columns line up.

## Layout

Signed-in pages sit in a shell: a sticky 72px topbar, then a fixed 256px sidebar from 1024px up, with the main column padded 256px left. Below 1024px the sidebar becomes a drawer that slides in from the left over a night backdrop at 50% opacity.

The page column is capped at 1280px and padded 16px on phones, 24px from 640px and 40px from 1024px, with 24px to 32px top padding. Panels pad 20px on phones and 24px from 640px.

The dashboard runs two columns from 1024px: a wide column (1.6fr) stacking today's classes over the coming-up timeline, and a notices column at least 18rem wide. Columns and stacked panels sit 20px apart; quick-link cards sit 12px apart in an auto-fit grid of 15rem minimum. Inner pages open with the page-head title, an optional muted intro, then panels at 20px intervals.

The sign-in page splits in half from 1024px: a night story panel on the left and the sign-in card centred on canvas on the right. On phones the card comes first.

## Elevation & Depth

Depth is low and soft. Panels lift off the grey ground with a two-layer shadow, and hovering a linked card raises it to a stronger one. The shell itself is flat except for the phone drawer, which casts a large shadow over the page while open. Night surfaces carry the visual weight that shadows would carry elsewhere.

### Shadow Vocabulary
- **Card** (`box-shadow: 0 1px 2px rgb(20 22 25 / 0.04), 0 6px 18px rgb(20 22 25 / 0.05)`): every panel and quick-link card at rest.
- **Lift** (`box-shadow: 0 2px 4px rgb(20 22 25 / 0.05), 0 14px 32px rgb(20 22 25 / 0.09)`): the sign-in card, and linked cards on hover.
- **Drawer** (`box-shadow: 0 25px 50px -12px rgb(0 0 0 / 0.25)`): the phone sidebar only; it drops to none from 1024px.

### Named Rules
**The Two Shadows Rule.** Light surfaces use card at rest and lift for hover or a lone focal card. Don't add a third shadow value.

## Shapes

Corners are gently rounded and consistent: 12px for panels, cards, the date panel and the sign-in card; 8px for buttons, fields, nav items, segmented tabs, notice date tiles and empty-state wells; 4px for status chips. Borders are 1px hairlines everywhere. The only circles are the coming-up timeline's dots, ringed in surface colour so they sit on the rail, and the Google mark on the sign-in button.

Icons come from one small stroke set on a 24px grid with a 1.8 stroke and round caps, sized 16px to 20px.

## Components

### Buttons
Solid and compact.
- **Shape:** 8px radius.
- **Primary:** cobalt fill, white 0.875rem semibold text, 8px by 16px padding; the sign-in button grows to 48px tall.
- **Hover / Focus:** lightens to accent-hover over 150ms; focus shows a 2px cobalt outline 2px off the edge; pressing nudges the button down 1px. Disabled drops to 55% opacity.
- **Quiet:** white with a rule-grey border and ink text, weight 500. On hover the border and text turn cobalt.

### Chips
- **Style:** 4px radius, 0.75rem semibold text on a soft status background (danger-soft with danger text for "Cancelled", info-soft for "Online", warn-soft for "Pinned", accent-soft for search-result kinds, and success, info or danger for audit actions).
- **State:** chips label state; they're never buttons.

### Cards / Containers
- **Corner Style:** 12px.
- **Background:** surface, on the canvas ground.
- **Shadow Strategy:** card at rest, lift on hover when the whole card is a link (see Elevation & Depth).
- **Border:** 1px hairline; a linked card's border shifts to cobalt at 40% on hover.
- **Internal Padding:** 20px, 24px from 640px; lists inside divide rows with hairlines instead of nesting cards.

### Inputs / Fields
- **Style:** 1px rule-grey border, 8px radius, white fill, 0.875rem ink text. The topbar search is a 44px well on canvas with a leading search icon.
- **Focus:** the 2px cobalt outline; the search well turns white and its border darkens.
- **Error / Disabled:** disabled fields fill with sunken. Errors appear as a danger-soft block with a danger-line border and danger text, announced as an alert.

### Navigation
- **Sidebar:** 44px rows, 8px radius, 0.875rem medium night-ink text with a muted icon. Hover fills night-raised and turns the text white while the icon shifts 2px right. The current page fills cobalt with white text and icon.
- **Segmented tabs and sub-nav:** the timetable's day/week and day pickers and the admin sub-nav. The current item fills night with white text; others stay surface with a rule-grey border, or bare muted text in the admin sub-nav.
- **Mobile:** a menu button in the topbar opens the sidebar as a drawer; it moves focus into the nav, closes on Escape and on navigation, and leaves the tab order while closed.

### Data table
Shared by admin and module pages: full width, 0.875rem tabular figures, a sunken header row in ink-soft at 0.8125rem, 10px by 12px cells and hairline row dividers.

### Coming-up timeline
The signature component. A 1px hairline rail runs down the left with a 13px dot per date, ringed in surface; deadlines take a cobalt dot, exams a night dot and holidays or term dates a rule-grey dot. Each entry shows the date as a cobalt label, the title in semibold and the kind in muted text. With motion allowed, the rail draws down over 700ms, then each date slides in 8px from the left with its dot scaling up, 70ms apart.

### Date panel
A night block beside the dashboard greeting: "Today," in highlight, the full date in white semibold and the class count in night-ink.

### Notice date tile
A 48px by 56px canvas tile with a hairline border: the day number in Playfair bold and the month in cobalt below it.

## Do's and Don'ts

### Do:
- **Do** read every colour from the `:root` variables, and switch schemes by swapping that block for one in `docs/colour-schemes.md`.
- **Do** fill the current sidebar page with cobalt, and fill the current segmented tab or admin sub-nav item with the selected token (night in light, near-white in dark).
- **Do** open every inner page with the serif page-head title, then white panels on the grey ground.
- **Do** keep list rows inside a panel and divide them with hairlines.
- **Do** keep all movement behind `prefers-reduced-motion: no-preference`, so with reduced motion content appears at once and colour and state changes still show.
- **Do** use the 2px cobalt outline, 2px offset, for focus on every interactive element.

### Don't:
- **Don't** use red or amber as the accent, or carry status by colour alone.
- **Don't** put highlight on light surfaces; it exists only for text on night.
- **Don't** nest cards inside panels or add shadow values beyond card, lift and the drawer.
- **Don't** set dates or day numbers in Playfair's old-style figures.
- **Don't** mark a row's kind with a bar down one side of a rounded box; give it a labelled chip (as the day planner does).
- **Don't** ship a control under 44px tall on a touch screen; `.btn`, `.btn-quiet`, `.field` and the segmented tabs grow on coarse pointers.
- **Don't** add a second authored animation; the coming-up timeline is the one moment, and the sign-in headline reveal belongs to sign-in.
