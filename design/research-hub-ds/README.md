Research Hub is the research registry of Khyber Medical University. Students submit research ideas, the system checks them against every thesis KMU has on record, supervisors accept students and approve titles, and approved work joins a public library. The first users are the Institute of Physical Medicine and Rehabilitation (IPMR) and the Peshawar Institute of Cardiology (PIC).

The interface should feel like a well-kept university registry: calm, exact, trustworthy, quick on a cheap phone. The research is the hero; the interface steps back.

## Principles

1. **The research comes first.** Research titles are always set in the serif (`thesis-*` styles). Everything else is the sans. A screen should read like a list of studies, not a dashboard.
2. **Advice, not accusation.** The similarity check helps students choose a better topic. Every verdict says what the student can do next. Never use the word "plagiarism" for title similarity.
3. **One decision per screen.** Each screen has one primary action (`Button` `primary`). Supervisors accept or decline; admins import or fix; students send or edit.
4. **Phone first for students, desk first for staff.** Student screens are designed at 375px and work on 3G. Supervisor and admin screens are designed at 1280px for a working day of reviews.
5. **Show the record.** Dates, IDs and who acted are always visible: "Dr. Farah Naz · 14 Nov". It is a registry, and people need to trust it.

## Voice and copy

- Plain English, short sentences, sentence case everywhere: "Send to supervisor", not "Send To Supervisor".
- Speak to the person as "you". The system is not "we" except for verification ("We check these against the IPMR student list").
- Buttons are verb first and say what happens: "Accept student", "Decline and notify", "Import 1,271 records". Never "OK" or "Submit" alone.
- Errors say what went wrong and how to fix it: "This registration number is already linked to another account. Contact the IPMR admin."
- Names keep their titles: "Dr. Farah Naz". Students are named by full name.
- Dates are "26 Nov 2026" in lists and "26 November 2026" on records; times are "10:20". Use "Today" and "2 days ago" only within a week.
- Numbers use thousands separators (1,284) and tabular figures in columns.
- Research IDs are always uppercase with hyphens in the mono face: `IPMR-DPT-2026-045`.
- The home greeting is "Assalam-o-Alaikum, Ayesha". No other greetings, no exclamation marks, no emoji.
- Similarity bands have fixed words: **Looks original** (below 50%), **Similar work exists** (50 to 79%), **Blocked** (80% and above).

## Colour

The palette comes from the bound thesis on a library shelf: burgundy cloth (`binding`) with gold foil lettering (`brass`), on paper-grey pages (`canvas`).

- Page background is `canvas`; panels, inputs and the sidebar are `surface`; recessed areas (table headers, chips, hover) are `surface-sunken`; dialogs and sticky bars are `surface-raised`.
- Text is `ink`; secondary text is `ink-muted`. Both pass 4.5:1 on every surface in both themes.
- `binding` is the action colour: primary buttons, links, active navigation, checked boxes and the current step. It is never a status. Text on a binding fill is `on-binding`, never literal white (binding turns light in the dark theme).
- `brass` is reserved for Research IDs, completed theses and Research of the Month. Never for buttons or links.
- Similarity has its own three colours, separate from the brand: `original` (blue), `review` (amber), `blocked` (vermilion, leaning to orange so it stays apart from the burgundy brand), each with a `-soft` background. Original is blue, not green, so it never reads as an approval and stays distinct from blocked for colour-blind readers. Every use carries an icon and a word too.
- Statuses reuse those colours: revision and pending verification use `review`; rejected and declined use `blocked`; approved, accepted and verified use `approved` (green), and so do success notices; completed uses `brass`.
- `line` is for hairlines between rows and around panels. Control borders (inputs, checkboxes, secondary buttons) use `line-strong`, which keeps 3:1 against every surface.
- Both light and dark themes are complete. Dark is a true dark theme, not an inversion: accents lighten and text on them darkens.

## Typography

- **Source Serif 4** (`serif`) for research titles only: `thesis-display` on a record page, `thesis-lg` for a proposed title, `thesis-md` in lists and requests, `thesis-sm` inside match lists.
- **IBM Plex Sans** (`sans`) for the interface: `page-title` once per screen, `section-title` for panels, `body` for text, `small` for metadata, `label` for form labels, `overline` for uppercase column headings, `figure` for the similarity score.
- **IBM Plex Mono** (`mono`) for identifiers: Research IDs, enrollment and registration numbers, spreadsheet column names (`id`).
- **Noto Nastaliq Urdu** (`urdu`) for Urdu consent forms and participant information (`urdu-body`). Nastaliq is what Urdu readers expect, but it is tall: keep line height near 2.2 times the size or lines collide, and set `dir="rtl"`. Urdu does not appear in the interface chrome in this release.
- Abstracts and help text are limited to `measure` (68 characters per line).
- Fonts load from Google Fonts with `display=swap` and only the weights in use (400, 500, 600; serif 500 and 600; mono 500).

## Layout and spacing

- Spacing follows a 4px base: `space-1` 4px to `space-14` 56px. Use `gap` on flex and grid containers, not margins.
- Desktop app: `AppShell` with a `sidebar-width` (248px) sidebar, a 60px top bar and content up to `content-max` (1120px) with `space-10` side padding.
- Public pages: `PublicHeader`, then a 1200px column. The library puts facets in a 248px left column.
- Phones: 16px side gutter (`space-4`), a 56px `MobileTopBar`, a 64px `BottomNav` or an `ActionBar` for the screen's actions.
- List-detail on desktop (supervisor requests): list 400px, detail fills the rest.
- Inputs are `input-height` (44px) everywhere, which is also the minimum touch target.

## Shape and depth

- Radii are small and few: `radius-xs` 3px for badges, chips and ID stamps; `radius-sm` 5px for buttons and inputs; `radius-md` 8px for panels and notices; `radius-lg` 12px for dialogs only; `radius-pill` for avatars, counts and the similarity track.
- Borders separate; shadows lift. Only dialogs, menus and sheets use `shadow-overlay`; only phone action bars use `shadow-bar`.
- Lists are separated by hairlines, not boxed into cards. A page never shows a grid of identical cards.

## Iconography

- One set, drawn for this product on a 24px grid with a 1.75px stroke and round ends (`Icon`, 45 icons). It inherits `currentColor`.
- Sizes: 14px in badges, 16px in small buttons, 18px in buttons, inputs and navigation, 20px in notices, 22px in the phone bottom bar.
- An icon that carries meaning alone gets a `title` or sits in a button with a screen-reader label (`iconOnly`). Status icons always sit beside a word.
- No emoji, no illustrations, no stock photos. Empty states use an icon in a sunken well.

## Similarity: the core pattern

- The overall score is the highest of three checks: exact title, wording (trigram) and meaning (embeddings). Show it with `SimilarityMeter` once per report, `SimilarityBadge` in lists, `MatchItem` for each past record and `LayerScores` when someone asks why.
- The scale always shows the 50 and 80 limits so people see how far they are from the next band.
- Below 50: student can send. 50 to 79: student can send, sees a `Notice` `review` with how to show the difference. 80 and above: Send becomes "Ask … for permission".
- Show at most five matches, highest first. Each opens the past record.

## States and interaction

- Focus: a 2px solid `focus` ring with 2px offset on every interactive element. It follows `binding`, so it matches buttons and links.
- Hover changes background (`surface-sunken`) or fill (`binding-hover`) only; nothing moves.
- Disabled controls use `surface-sunken` with `ink-disabled` text and always have a reason nearby.
- Loading keeps the label and adds a spinner ("Checking similarity"). Lists show skeleton rows in `surface-sunken` after 300ms.
- Selected rows use `binding-soft`; the selected request card has a binding outline.
- Every destructive or irreversible action goes through a `Dialog` whose confirm button repeats the verb.

## Motion

Short and functional: `duration-fast` (120ms) for hover and press, `duration-base` (200ms) for facets opening, sheets and the similarity needle, always `ease-standard`. No bounce, no parallax, no animated entrances. Everything respects `prefers-reduced-motion`.

## Accessibility

- WCAG 2.2 AA: text 4.5:1, large text, icons, control borders and focus 3:1, checked in both themes.
- Colour is never the only signal: every status and band has an icon and a word.
- Labels sit above fields and stay visible; placeholders are examples only.
- Touch targets are 44px or larger; inputs use 16px text on phones so the browser does not zoom.
- Tables scroll inside their own frame; the page never scrolls sideways.

## Performance on real phones

92% of phones in Pakistan run Android and typical mobile speeds are near 19 Mbps, with many students on weaker connections. Keep the student pages light: no images in the interface, system-drawn icons, four font files at most on first load, native selects that open the phone's own picker, drafts saved automatically.

## Logo and KMU identity

The product sign is three thesis spines, two in `binding` with `brass` foil bands and one leaning in `ink`, beside "Research Hub" (`Wordmark`, `Mark`). It is the product's mark, not KMU's. KMU's official crest was not supplied; when it is, it appears in the public footer and on certificates, never combined with the product mark and never redrawn.

## Screens

Seventeen reference screens show the system at work. Example names and titles in them are made up.

- Public: the research library and a research record.
- Accounts: student registration on a phone (8 steps, both outcomes) and on a computer (7 steps, including an institute or program not in the list), sign in and password reset for every role, adding supervisors (with a sign-in slip or an invitation email, one at a time or from the faculty list), and the supervisor invitation (email, set password, profile).
- Students: submitting a title with the live check, and the student on a phone (home, similarity report).
- Supervisors: reviewing supervision requests, and adding a co-supervisor (with what the co-supervisor and the student see).
- Group research: one thesis by several students, from building the team to the library record.
- Institute admins: the setup checklist and programs, verifying students against the official list, and importing past theses.
- KMU admin: all institutes, reviewing an institute's request, adding an institute, and university rules.
- Institutes: the public request form for colleges that want to join.

Accounts follow one rule: students register themselves and are verified against the official student list; supervisors and admins never sign up. The institute admin adds supervisors and chooses how each one gets in: a printed sign-in slip with a one-time password and no email, or an invitation email. The one-time password works once, for 14 days, and only to choose a new password, so the admin who saw it can never act as the supervisor.

## People on a research

- A research has one **lead author** and up to 19 **co-authors** (20 students in all, from the same institute, each verified and in no other active research). Co-authors join by accepting an invitation. A declined invitation frees its place. Use `Team` to list them, with status filters and search once a team passes six people, and `AvatarStack` with the names in text wherever space is short ("Ayesha Khan and 17 others").
- It has one **main supervisor**, who decides, and at most one **co-supervisor**, who reads and comments. An outside co-supervisor needs the admin's approval and sees only that research.
- One research, one Research ID, one similarity check, shared by everyone on it. A group takes one supervisor place.
- Roles are always written the same way: Lead author, Co-author, Main supervisor, Co-supervisor.
- Confirmed with IPMR: up to 20 students per thesis, one co-supervisor, one place per group. Programs and batches of one institute may mix (the supervisor sees a note); a student from another institute joins only as an exception both institute admins approve.
- Citations list the first six authors, then "et al."; the library record lists everyone.

## Institutes

- Research Hub is one system for KMU. Each institute (IPMR, PIC, INS and later affiliated colleges) has its own admin, programs, faculty list, student list and Research ID code. Everything meets in one library, and the duplication check always compares against every institute.
- Two admin levels: the **KMU admin** creates institutes, reviews requests to join and sets university rules; the **institute admin** manages one institute only.
- An institute moves through four stages, always shown with the same words: Request to review, Setting up, Live, Suspended. Only live institutes appear in student registration.
- Institute and program codes are set in the mono face, are unique, and lock once a Research ID uses them.
- Confirmed by IPMR: the student form's Department, Department status and Department city are the institute's name, status (Constituent or Affiliated) and city. Screens say "Institute".
- The form's three "Other" fields are mobile number, CNIC or B-Form number, and batch. The CNIC is stored encrypted and shown only to the student's institute admin, masked everywhere else.
- The institute and program lists end with "Other, please specify". An unlisted program goes to the institute admin's check list; an unlisted institute gives the student a limited account (library and title tests only) and is reported to the KMU admin.

---

## Consuming this system (generated — do not edit)

Every path named below is under `project/` in this design system: read `project/api/tokens.md`, not `api/tokens.md`.

`components/bundle.js` defines `window.ResearchHub` (39 components); `components/bundle.css` is its stylesheet; `tokens.css` is every token as a CSS variable plus `@font-face` for the fonts. `components/bundle.css` reads its variables from `tokens.css`. The bundle needs react 18 (not packed in this system: bring your own copy) (`window.React`), react-dom 18 (not packed in this system: bring your own copy) (`window.ReactDOM`), loaded before it. Build any UI by mounting these components; never hand-build a control or draw an icon the system provides.

- **Standalone page:** inline `tokens.css` and `components/bundle.css` in a `<style>`, then the library files and `components/bundle.js` as classic scripts (a file containing `</style`, `</script` or `<!--` breaks an inline element: write the sequence `<\/style`, `<\/script` or `\x3C!--` in your copy, or load that file by URL).
- **Design canvas:** bring `tokens.css`, `components/bundle.css`, `components/bundle.js` and `components/index.d.ts` (for the editor’s props panel) onto the canvas in full, as the canvas type’s design-system components reference says (a server-side copy first where it offers one); in each artboard that uses this system, right after the `support.js` line, load `tokens.css` first, then the stylesheet, then the script; skip the library files (the artboard supplies React); mount with `<x-import component-from-global-scope="ResearchHub.<Comp>" …>`.
- **Slides deck, or any surface that cannot run the bundle:** tokens only — the values are on `api/tokens.md`; the deck takes `tokens.json` by file path for its colour pickers.

**Read, per thing:** a component’s props, parts and examples: `api/components/<Comp>.md`; token values: `api/tokens.md`. After this README, fetch the cards and fonts you need in ONE message as parallel calls — none depends on another.

**Two rules.** Before you use a thing — a component, a token group, an icon, an asset — read its card from the index below; a value you did not read from a card is a guess. `tokens.json`, `manifest.json`, `components/index.d.ts` and `design-system.json` are sources for tools: hand them over. `components/<Comp>/README.md` is the long-form second read a card links to; `SKILL.md` and `artifact-type/` beside them are authoring guidance, not needed to consume the system.

## Index (generated — do not edit)

**Tokens**

- `api/tokens.md` — Every token: surface, text, fill, palette, type, spacing, radius, shadow, size, timing. (14.8k)

**Components** (`api/components/<Comp>.md`, 52; 13 of them showcase pages)

- **Brand**: `Icon` — The Research Hub icon set: 45 line icons drawn for this product on a 24px grid with a 1.75px stroke, round caps and round joins · `Wordmark` — The product's sign: three thesis spines, two in binding burgundy with brass foil bands and one leaning in ink, beside "Research Hub" set in the interface face
- **Actions**: `Button` — Buttons start an action; links go somewhere
- **Forms**: `Field` — Wraps one form control with its label, an optional counter, and a hint or an error · `TextInput` — A single-line text input, 44px tall so it is also a comfortable touch target · `TextArea` — Multi-line text for abstracts, comments and reasons · `Select` — A native select with the system's border, height and chevron · `Checkbox` — An 18px checkbox with its label · `KeywordInput` — Collects 3 to 6 keywords as removable chips · `SearchBar` — The library search field. lg (default) is 48px with a Search button for public pages; md is a 44px filter field for lists inside the app
- **Records**: `StatusBadge` — Shows where a research record or an account stands · `ResearchId` — The permanent identifier a title receives when the supervisor approves it: institute, program, year and a three-digit number · `ResearchCard` — One result in the research library: title in the serif, student and supervisor, two lines of abstract, then Research ID, program, institute, year and whether… · `JourneyTrack` — Shows a research record's stages and where it is now · `Steps` — A short numbered progress indicator for multi-step forms: registration (3 steps) and the archive import (4 steps) · `MetaList` — Label and value pairs for record details
- **Similarity**: `SimilarityBadge` — The similarity score in one line: percentage, band icon and band word · `SimilarityMeter` — The verdict of the duplication check: the score, the band in words, a one-sentence explanation of what to do next, and the 0 to 100 scale with the 50 and 80 li… · `LayerScores` — Breaks one match into the three checks: exact title, wording (trigram similarity) and meaning (AI embeddings) · `MatchItem` — One past research record that resembles the new idea: its title in the serif, Research ID, year, program, supervisor, the wording and meaning bars, and the ove…
- **Data**: `FacetGroup` — A collapsible group of checkbox filters with result counts, for the library sidebar · `DataTable` — A plain table for admin and supervisor lists · `Panel` — A bordered surface with an optional header row (title and one action) · `ColumnMapper` — Lets the admin match the columns of an uploaded Excel or CSV file to Research Hub fields, with a sample value from each column
- **People**: `Avatar` — Initials in a circle · `Person` — An avatar with a name and one line of context · `AvatarStack` — Overlapping initials for a group of people, used where a research has more than one student · `Team` — The people on one research: student authors and supervisors, each with their role and whether they have joined · `RequestCard` — A student's request for supervision, as the supervisor sees it: who, their program and enrollment number, the proposed title, its similarity score, and the acc…
- **Feedback**: `Notice` — An inline message about the state of the page or record · `EmptyState` — What a list shows when it has nothing in it yet · `Dialog` — A modal for decisions that need one more piece of information or a confirmation
- **Navigation**: `Tabs` — Switch between views of the same list · `Pagination` — Moves through long result lists · `AppShell` — The signed-in desktop layout: a 248px sidebar with the wordmark, navigation sections and the signed-in person, a 60px top bar with breadcrumbs, and a content c… · `PublicHeader` — The header of public pages (library, research records): wordmark, public sections, Register and Sign in · `MobileTopBar` — The 56px top bar on phones · `BottomNav` — The student's main navigation on phones: Home, Submit, Library, Profile · `ActionBar` — A bar pinned to the bottom of a phone screen holding the screen's one or two actions, so they stay in thumb reach while the content scrolls
- **Screens**: `ScreenAdminImport` (showcase page) — KMU's old records exist in unknown formats · `ScreenAdminVerification` (showcase page) — Most students are verified automatically when their numbers match the official student list the admin uploads · `ScreenCoSupervisor` (showcase page) — A second supervisor who brings expertise the main supervisor does not have, such as a cardiologist for a cardiac rehabilitation study at PIC · `ScreenGroupResearch` (showcase page) — One thesis written by a group of students, up to 20 · `ScreenLibrary` (showcase page) — The public front door: anyone can search what KMU has already studied without an account · `ScreenRecord` (showcase page) — One thesis, public · `ScreenRegisterPhone` (showcase page) — The complete path from "Create account" to a usable home screen, in eight phone screens · `ScreenRegisterWeb` (showcase page) — The same flow as the phone version, laid out for a laptop in the computer lab · `ScreenSignIn` (showcase page) — One sign-in for every role · `ScreenStudentPhone` (showcase page) — Most students will use Research Hub on an Android phone over mobile data (92% of phones in Pakistan run Android; typical speeds are around 19 Mbps) · `ScreenSubmit` (showcase page) — The student's main task · `ScreenSupervisor` (showcase page) — A supervisor with 8 students and a full teaching load needs to decide quickly and fairly · `ScreenSupervisorAdd` (showcase page) — The institute admin adds supervisors with a sign-in slip or an invitation email · `ScreenSupervisorInvite` (showcase page) — The invitation email path: set password and profile
