# KMU Research Hub MVP: Implementation Spec

Status: ready to build, pending KMU sign-off of the overview page.
Date: 28 November 2026.
Visual source of truth: the design system artifact (https://claude.ai/artifact/FKNrQefL6rGpCbRaKwtxbd), version 10.
Product source of truth: the overview page (https://claude.ai/artifact/XRqmCEzfpyfPM1KLCq4FFR), version 5.

This document collects every decision made so far and turns it into rules an engineer can build against. The plans in `docs/superpowers/plans/` implement it. When a plan and this spec disagree, this spec wins and the plan is fixed.

---

## 1. What the MVP does

One job: stop students repeating research KMU has already done, and keep every thesis in one searchable library.

In scope:

1. Institutes: KMU adds constituent institutes. Other institutes ask to join with a public form, and KMU reviews the request. An institute goes through setup before it is live.
2. Accounts: students register themselves. The supervisor a student sends research to confirms who the student is before accepting it. Faculty register themselves, choose their institute and are active at once; their institute admin checks them and can deactivate them. Admins are set up by KMU.
3. Research: a student enters a title, and if they like up to 6 keywords and an abstract. A duplication check scores it against every record in KMU. The student chooses a supervisor, who accepts or declines. A blocked title needs the supervisor's permission. On approval the research gets a permanent Research ID.
4. Group research: up to 20 students on one thesis, one lead author, co-authors join by accepting an invitation.
5. Co-supervisor: at most one per research, read and comment only.
6. Library: a public, searchable library of research sent to supervisors (marked Unverified until the title is approved, then Verified) and archived research, with filters.
7. Archive: the institute admin imports old theses from Excel, with optional PDFs.
8. People directory: a public page of students and supervisors, found by research interest and skill, where anyone can write to a person without seeing their email address.

Out of scope (later phases): the 7-stage journey after title approval (synopsis, ethics, defence), plagiarism checks of full text, WhatsApp, the AI assistant, analytics and HEC reports, certificates as PDFs, Urdu interface.

## 2. Decisions already made

| #   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Source                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| D1  | Students choose their supervisor. The supervisor accepts or declines.                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | User                                        |
| D2  | Faculty register themselves and choose their institute; the account is active at once and their institute admin can deactivate it. Admins never self-register.                                                                                                                                                                                                                                                                                                                                                                              | User, 22 and 25 Dec                         |
| D3  | The student form fields: University (fixed to KMU), Institute (the form's "Department"), Institute status (Constituent or Affiliated, from the institute), Institute city (from the institute), Program name, Program level (from the program), Semester, Enrollment number, Registration number, Mobile number, CNIC or B-Form number, Batch. CNIC was dropped on 29 Nov and brought back on 13 Dec (see D12); confirm with Prof. Sajida Mazhar. Since 26 Dec only Institute and Program are required (the Research ID is made from them). | Prof. Sajida Mazhar, changed by User 29 Nov |
| D4  | Institute and program lists end with "Other, please specify".                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Prof. Sajida Mazhar                         |
| D5  | A thesis can have up to 20 students. One co-supervisor per thesis. A group takes one supervisor place.                                                                                                                                                                                                                                                                                                                                                                                                                                      | User                                        |
| D6  | Students from different programs and batches of the same institute may work on one thesis; the supervisor sees a note. A student from another institute only as an exception approved by both institute admins.                                                                                                                                                                                                                                                                                                                             | Prof. Sajida Mazhar                         |
| D7  | Institutes must be registered and live before their students can submit research.                                                                                                                                                                                                                                                                                                                                                                                                                                                           | User                                        |
| D8  | Institute admins do not add supervisors (no sign-in slips, invitations or faculty list imports for supervisors). They check each self-registered faculty member (name, designation, CNIC, mobile) and deactivate anyone not on their faculty.                                                                                                                                                                                                                                                                                               | User, 22 Dec                                |
| D9  | No official accounts: people sign in with a personal email address. Nothing depends on a KMU email domain.                                                                                                                                                                                                                                                                                                                                                                                                                                  | User, 28 Nov                                |
| D10 | Supabase is the database and the PDF store (Supabase Storage). Sign-in is Better Auth in our own Worker and database. (Was Neon for all three until 22 Dec 2026, when Neon's free quota took production down; sign-in was Supabase Auth until 25 Dec.)                                                                                                                                                                                                                                                                                      | User, 22 Dec                                |
| D11 | Hosting: Cloudflare Workers (app, queues, cron, Workers AI), connected to Supabase Postgres through Hyperdrive.                                                                                                                                                                                                                                                                                                                                                                                                                             | This spec (was "maybe Cloudflare")          |
| D12 | No student list and no email verification for students. The supervisor confirms the identity of every student on a research (the lead and each joined co-author) before accepting it, again for each research. Students give a CNIC or B-Form number (13 digits, one account per number across KMU, since 13 Dec), which the supervisor sees with the other details. "No student list" means KMU does not import a roster: the people directory (D13) only shows people who registered themselves or were added as supervisors.             | User, 29 Nov                                |
| D13 | A public directory at `/people` lists students and supervisors of all live institutes. No sign-in is needed to browse it. People are listed by default and can hide themselves.                                                                                                                                                                                                                                                                                                                                                             | User, 13 Dec                                |
| D14 | Anyone can message a listed person from the directory. The receiver's email address never reaches the browser. The mail's Reply-To is the sender's address.                                                                                                                                                                                                                                                                                                                                                                                 | User, 13 Dec                                |
| D15 | Interests and skills are picked from a catalogue stored in the database: MeSH headings for interests, ESCO skills for skills. There are no free-text tags. Only the KMU admin adds, renames or retires tags.                                                                                                                                                                                                                                                                                                                                | User, 13 Dec                                |
| D16 | Supervisor "Areas of expertise" is replaced by "Research interests" and "Skills" from the catalogue. Old expertise text is dropped; every supervisor picks again.                                                                                                                                                                                                                                                                                                                                                                           | User, 13 Dec                                |

## 3. Organisation model

```
University (KMU)      one row, fixed
 └ Institute          own admin, own code (IPMR), Constituent or Affiliated, city, stage
    └ Program         own code (DPT), level, belongs to one institute
       └ Batch        a text label such as "2021 to 2026", entered by the student
          └ People    a student belongs to one institute; a supervisor has one home institute
```

- Institute stages: `requested` → `setting_up` → `live`; `suspended` from any stage after `setting_up`. Students only see `live` institutes in the registration list.
- Institute and program codes: uppercase letters and digits, 2 to 8 characters, unique (institute codes across KMU, program codes within an institute). A code locks the moment the first Research ID uses it.
- Shared across KMU: the duplication check, the library, the university rules.
- Kept per institute: people, programs, faculty list, archive imports.

## 4. Roles and permissions

Authentication (who you are) is Better Auth. Authorisation (what you may do) lives in `memberships`. Better Auth runs inside our server functions and has no public endpoints and no admin role of its own, so nothing goes around our institute boundaries.

| Action                                                                                      | KMU admin | Institute admin | Supervisor   | Co-supervisor | Student | Public        |
| ------------------------------------------------------------------------------------------- | --------- | --------------- | ------------ | ------------- | ------- | ------------- |
| Add an institute, review requests, set university rules                                     | yes       |                 |              |               |         |               |
| Manage own institute: profile, programs, faculty                                            |           | own             |              |               |         |               |
| Check self-registered faculty, deactivate accounts                                          |           | own             |              |               |         |               |
| Confirm a student's identity for a research                                                 |           |                 | own requests |               |         |               |
| Import old theses                                                                           |           | own             |              |               |         |               |
| Approve outside co-supervisors, approve cross-institute group members                       |           | own             |              |               |         |               |
| Accept or decline supervision requests, approve titles, grant permission for blocked titles |           |                 | own students |               |         |               |
| Add a co-supervisor                                                                         |           |                 | own students |               |         |               |
| Read and comment on a research                                                              |           | own institute   | own          | assigned      | own     |               |
| Submit research, choose a supervisor, invite co-authors                                     |           |                 |              |               | yes     |               |
| Manage the interest and skill catalogue                                                     | yes       |                 |              |               |         |               |
| Browse the people directory, write to a listed person                                       | yes       | yes             | yes          | yes           | yes     | yes           |
| Search the library, read records                                                            | yes       | yes             | yes          | yes           | yes     | yes           |
| Download full thesis PDFs                                                                   | yes       | yes             | yes          | yes           | yes     | no (rule R10) |

A person can hold more than one membership (a supervisor who is also the institute admin).

## 5. Rules and numbers

All of these live in `university_rules` and are changed only by the KMU admin. Every change is a new version row with who changed it.

| Rule                                     | Value                               |
| ---------------------------------------- | ----------------------------------- |
| R1 Similarity warning                    | 50%                                 |
| R2 Similarity blocked                    | 80%                                 |
| R3 Students per research                 | up to 20 (1 lead + 19 co-authors)   |
| R4 Co-supervisors per research           | 1                                   |
| R5 Supervisor places used by a group     | 1                                   |
| R6 Co-author invitation expiry           | 7 days                              |
| R7 Admin invitation link expiry          | 7 days                              |
| R8 (removed 26 Dec: no sign-in slips)    | -                                   |
| R9 Supervision request reminder to admin | after 7 days                        |
| R10 Full thesis PDFs                     | signed-in KMU users (any institute) |
| R11 Keywords per research                | up to 6, none required              |
| R12 Research ID format                   | `CODE-PROG-YYYY-NNN`, fixed         |

## 6. Flows

### 6.1 Institute joins

- KMU adds a constituent institute: name, code, status, city and, optionally, a focal person (name, personal email, a password KMU chooses). The institute is created in `setting_up`. When a focal person is given, their institute admin account is made at once, with no email. KMU hands the email and password over in person; the password is the focal person's own, with no forced change and no expiry.
- Every institute on KMU's published list (`docs/kmu-institutes.md`: 24 constituent, 255 affiliated) is loaded with `scripts/seed-institutes.ts`, in `setting_up` and without an admin. Website short names become codes; a short name that is too long, holds other characters or repeats is cut and numbered (`GCN`, `GCN2`). A repeated institute name gets its city appended. It also adds the BS programs the list gives for 194 of them (532 programs, level undergraduate, fixed codes such as `BSN`, `BSNPRN`, `BSRAD`), skipping any code an institute already has. The script skips institutes already there (same name, or same code and city) and is safe to run again.
- Student and faculty registration pick an institute with a server-side search: only 20 matches load at a time ("Showing 20 of 284. Keep typing"), matching every word typed in name, code or city. Each option shows its city and, in plain words, whether the institute is "Open" (live) or "Getting ready" (setting up). KMU's audit log filter filters its list the same way in the browser.
- An institute in `setting_up` or `live` without an active institute admin shows "No admin" in KMU's institute list (with a count of such institutes) and a "No admin set up" notice with "Add an admin" on its page.
- KMU's institute list at `/kmu/institutes` shows 25 institutes a page, requests to review first, then by name. Search runs as the admin types: every word must appear in the name, code or city. Stage tab, search and page live in the URL.
- KMU can edit any institute that is not a pending request, from its page (`Edit`): name, code (until it is locked by a Research ID), status, city, and the focal person's name, sign-in email and password. A new password works at once and signs the focal person out everywhere; blank keeps the current one. For an institute without an admin, the same dialog can add the first one (all three fields, or none). No email is sent.
- An institute asks to join: public form at `/institutes/request` with institute details, code, status, affiliation number, head of institute, focal person, programs, and an authorisation letter PDF signed by the head. The request is stored as an institute in `requested` with a reference such as `REQ-2026-0007`. KMU approves (→ `setting_up`, focal person invited), asks for changes (email with the note, the same link reopens the form), or declines (email with the reason).
- Setup checklist before go-live. Required: institute profile and at least one program with a code. Faculty are not part of the checklist: they register themselves (section 6.2), before or after go-live. Recommended: past theses imported. "Go live" stays disabled until the required items are done.

### 6.1a Sign in

- `/sign-in` has four tabs: Student, Supervisor, Institute admin, KMU admin (`?as=` in the URL; a redirect to sign in opens the tab of the page asked for, otherwise Student). The Supervisor tab also lets in co-supervisors from outside KMU.
- After the password check, an account without an active role of the chosen tab is signed out again and refused: "This account cannot sign in as a supervisor. Choose the tab that matches your account." A wrong password gives the same answer on every tab, so the tabs reveal nothing to someone without the password. A person with several roles lands on the home of the tab they chose. The tab only picks the way in; every server function still checks the role.
- Each tab says how to get an account: students create one, faculty register themselves, institute admins get theirs from KMU, KMU admins from another KMU admin.

### 6.2 Faculty register themselves

- At `/register` a person chooses "I am a student" or "I am faculty". Faculty go to `/register/faculty`: full name, personal email, password (same rules as students), institute (institutes that are `setting_up` or `live`, so faculty can join before go-live), designation, CNIC (13 digits) and mobile. Turnstile and the registration rate limit apply. No email verification and no staff card photo.
- One CNIC, one account across KMU: `profiles.cnic` is unique for students and faculty alike.
- The account is active at once: the person is signed in, fills in their profile (designation, optional research interests and skills, section 6.8; places per session, typed as any whole number from 1 up, default 8; optional one-line bio), and students can choose them straight away.
- The institute admin's supervisors list shows every faculty member with designation, CNIC, mobile, registration date, account state and waiting requests. Faculty the admin has not checked yet show as "New" and come first; the admin overview counts them. "Mark checked" sets `supervisors.admin_seen_at`.
- "Deactivate" (with a reason, kept in the audit log) takes away the supervisor role: students can no longer choose them, and the auth user is banned unless the person holds another active role. "Reactivate" undoes both. A lost password goes through "Forgot password".
- KMU admins are made by us from the command line with `scripts/bootstrap-kmu-admin.ts`. We choose the password (same rules as everyone, section 6.3) and hand over the email and password in person. It is a normal password: no one-time password, no expiry, no forced change. The script refuses when a KMU admin exists unless `--another` is passed. (Until 26 Dec 2026 it printed a one-time password.)

### 6.3 Student registers

1. Account: full name, personal email, password (8+ characters, not the email or name). No email verification: the student continues straight away.
2. Academic details: institute (any institute that is setting up or live, plus "Other, please specify"; the chosen one is explained under the field: open, or getting ready with sending a title waiting until it goes live), status and city fill in from the institute, program (that institute's programs, plus "Other, please specify", which adds a program name field under the list and can be undone by choosing a listed program), level fills in from the program, semester (1 to 10), enrollment number, registration number, mobile number (`03XX-XXXXXXX`), CNIC or B-Form number (`XXXXX-XXXXXXX-X`, stored as 13 digits; a number another account holds is refused with "This CNIC is already registered"), batch, an optional student card photo (JPG, PNG or PDF, up to 5 MB), and research interests and skills (section 6.8). Only the institute and program are required; anything else may be left empty and added later. Throughout the app a required field has a red asterisk after its label and an optional one says "(optional)".
3. An enrollment number, when given, is unique within an institute. If it is already used, the student sees "This enrollment number is already registered. Ask your institute admin." and cannot finish.
4. The account is ready: the student can search the library, test titles, submit research and send it to a supervisor. Identity is confirmed later, by the supervisor, for each research (section 6.4).
5. Institute "Other", or one still setting up: the student can search the library and test titles but cannot send research until the institute is live (the account reads as limited). The KMU admin sees counts of students per unlisted institute. When that institute goes live, the student picks it in their profile.

### 6.4 Research is submitted and approved

1. The student enters a title (10 to 300 characters), and optionally up to 6 keywords (R11) and an abstract (up to 2,000 characters). "Test title similarity" runs the same check on its own; when the title passes, "Submit this title" opens this form with the title and keywords filled in. The check runs when they press "Check title" (or Enter in the title) and again on save.
2. Duplication check (section 8) returns an overall score, a band and the closest 5 matches with per-layer scores.
3. The student chooses a supervisor from their institute's supervisors (full supervisors are greyed out) and sends. This creates a supervision request. A group request is only sent once every open co-author invitation is answered or withdrawn. Sending records the program the student has at that moment; if it is still missing at approval, the lead's current program is used.
4. The supervisor first confirms the identity of every student on the research (the lead, and each joined co-author for a group), from their academic details and student card photo if there is one, and only then can accept. Or the supervisor declines (decline needs a reason the student sees, such as "I could not confirm you are my student"). After a student's first confirmation they can no longer change their academic details themselves. Accepting uses one place (R5 for groups). Places count research the supervisor accepted in the current calendar year (Asia/Karachi) that is not rejected or withdrawn; a supervisor whose places are full is greyed out and cannot be sent new requests. (Default until KMU defines a session; changing it later is one query.)
5. The supervisor approves the title, asks for a revision (with a note), or rejects. If the latest check is blocked (≥ R2), approval requires the supervisor to tick "I allow this title despite the similarity" and write a reason; this is the permission record.
6. From the moment it is sent, the research is listed in the library as Unverified, under the year it was sent. If the supervisor declines (back to draft), rejects it, or the student withdraws it, it leaves the library. On approval, the server issues the Research ID in the same transaction (section 9), sets the year, and the record shows as Verified. Archive records also show as Verified.

### 6.5 Co-supervisor

- The main supervisor adds one co-supervisor: a KMU supervisor from any institute (searchable by name, interest or skill), or someone from outside KMU (name, personal email, organisation, reason). Outside co-supervisors need the institute admin's approval, then get an invitation email and a limited account for that research only.
- A co-supervisor can read the research and comment. All decisions stay with the main supervisor.

### 6.6 Group research

- The lead student creates the research and finds co-authors by typing a registration number or a full CNIC (an enrollment number works too). After 4 letters or digits the server lists up to 8 students, the closest number first; a CNIC matches only when all 13 digits are typed and is never shown. Each student is checked: ready to invite, already in another active research, from another institute (needs both institute admins), team full (R3). The lead can pick co-authors on the submit form itself, before the research is saved; saving the research then invites them and opens the research page, and it is sent to a supervisor once every invitation is answered. Later changes happen on the team page.
- Each co-author sees the research and joins or declines. Invitations expire after 7 days (R6). A declined or expired invitation frees its place.
- Different programs and batches of the same institute may mix; the supervisor's request shows a note listing them.
- The lead edits title and abstract. Everyone comments. Every change records who made it.
- Citations list the first 6 authors, then "et al.".

### 6.7 Library and archive

- Homepage at `/` for people who are not signed in; signed-in people go to their dashboard. It is built from the library's newest page and needs no data of its own: the newest records as thesis spines on a shelf (pointing at or focusing one names it, opening it shows the record), the search box with the popular keywords, one made-up title followed from idea to shelf, the six newest records, and the ways to register or ask to join.
  - The homepage is the one page allowed animated entrances, against the design system's motion rule. GSAP (loaded only on this page) moves the shelf with the pointer and plays the title's story with the scroll. Under Reduce Motion nothing moves and the story is a plain list.
- Public headers name the Business Incubation Center (BIC) beside the Research Hub wordmark; on tablets and phones only "BIC" shows.
- The library opens with a band naming the Khyber Medical University Business Incubation Center, a header with Home, Library and People, a welcome to the hub, and a card for each main task: submit research, track progress, supervisor review, test a title. Visitors see every card and sign in on the way; signed-in people see the ones their role can open. After a search the welcome steps aside so the results come first.
- Public library at `/library`: search by title, keyword or abstract text; filter by program, year, supervisor, institute, "has thesis PDF" (filters never depend on the data: every institute that joined or is joining, every program code in use, every year range and every active supervisor is offered, with its count in the current results; an option with none is greyed out until chosen; long groups have a search box); sort by relevance, newest, oldest, title. Results are a table: each column heading sorts or filters its own column, and a row number opens the abstract and full names under the row. 20 results per page; on phones the rows are a list, the filters open in a sheet and "Load 20 more" replaces page numbers.
  - Search is Postgres full-text over title (weighted highest), keywords and abstract. When it finds nothing, a trigram word-similarity match on the title (`<%`, so one misspelt word in a long title still matches) returns up to 20 results with a "Did you mean" title.
  - Year filter buckets: each of the last six years, then "2015 to {year − 6}" and "Before 2015".
- Record page at `/research/<ResearchID>` for approved research (and `/research/<id>` for unverified research, which has no Research ID yet), and `/archive/<id>` for archived records without a Research ID. A student's own research pages live under `/my-research/` so they never shadow these public links. It credits the lead student and the co-authors separately (an archive record lists its students), the institute with its city, the supervisor and the co-supervisor with their designations (a co-supervisor from outside KMU shows the designation and organisation of the approved request), and shows the PDF size next to the download, a ready citation and up to three related records (nearest embeddings). Search results name both supervisors and the institute in full.
- Archive import (institute admin): upload Excel or CSV; the columns are read from their headings, with no matching step (Title, Year or batch, and an author column are required, and the file is refused with the missing ones named; Student name, Student CNIC, Student registration number, Supervisor name, Supervisor CNIC, Program, Institute, Keywords, Abstract, Thesis PDF file name are read when present). The check step shows the file as a table in its own column order, each column headed by what it is read as ("Not used" when it is not). A thesis with no CNIC or registration number for any author is left out, on the server too; the admin can add one on the check step. Each problem (missing title or year, repeated title, another institute, missing author, unreadable CNIC or registration number, one registration number given to two people) colours its cell. A bar above the table shows the selected cell, the name, CNIC and registration number read from it and what is wrong, and corrects it; "Next problem" goes through them, and filters show the rows that need a look, are left out or were corrected. Programs not in the program list are kept as written. Then import. Several columns can hold authors (one per author); they are joined, and every author counts the same because the files do not say who led. Without a Year column the batch or session gives the year: its last year. The admin can correct a flagged row on the check step without changing the file. PDFs are uploaded afterwards and matched by file name. For a title repeated inside the file the admin chooses which copy to import (the first by default). Rows whose Institute names another institute (compared by code or name, ignoring anything after a comma) and titles the institute already has are left out and listed with the reason. Rows go to the server in batches of 200; an interrupted import carries on when the admin chooses the same file again. An import can be undone for 24 hours. Every imported record gets an embedding through the queue.
- Past theses by CNIC or registration number: the CNICs and registration numbers in an import (their own columns, or typed beside a name) are stored with the record for matching, kept out of the public names and never sent to a browser from the record. A student whose account has the same CNIC, or the same registration number at the same institute, and a supervisor whose account has the same CNIC, sees the thesis under "Your past theses" on their dashboard with the names of all its authors, marked "Uploaded by the <CODE> admin". Matching happens on every visit, so it does not matter which came first, the account or the import. Importing a title again with CNICs or registration numbers updates those of the existing record. The match only shows the record: it gives no right to edit it.

### 6.8 People directory and messages

Full design: `2026-12-13-people-directory-design.md`.

- Catalogue: students and supervisors may pick any number of research interests and skills. Interests come from MeSH and skills from ESCO, loaded with `scripts/seed-tags.ts`; the KMU admin can add more. Interests, skills and the directory switch stay editable after a supervisor has confirmed the student.
- The KMU admin manages the catalogue at `/kmu/tags`: search, add, rename, retire and restore. A name is unique within its kind, in any letter case. A retired tag is no longer offered in pickers or filters but stays on the profiles that have it. Tags are never deleted. Every change is written to the audit log.
- Directory at `/people`: public, with Students and Supervisors tabs, a name search, and filters for interest, skill and institute (every open institute is offered; interests and skills show the most common among the results and search the whole catalogue). A person matches when they hold every chosen interest and skill. The filters live in the URL.
- Listed people have the "Show me in the public directory" switch on (the default), a live institute, a finished profile, an active account, and at least one interest and one skill.
- A card shows the name, institute, program and semester (students) or designation (supervisors), interests and skills. It never shows an email address, mobile, CNIC, enrollment or registration number, card photo or research.
- "Send a message" asks for the sender's name, email, subject (up to 120 characters) and message (20 to 2,000 characters). The server takes the person's profile id, never an address, and mails them with Reply-To set to the sender. The mail explains how to stop messages and carries a reference for reporting misuse. Where mail is paused, the message is logged but not delivered.

## 7. Architecture

| Part            | Choice                                                                                                                                                                                                                                   |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime         | Cloudflare Workers, one Worker: `fetch` (TanStack Start app), `queue` (background jobs), `scheduled` (hourly cron, production only, so the database can sleep). `fetch` is placed next to the database (`placement` in `wrangler.jsonc`) |
| App             | TanStack Start (React 19, SSR), TanStack Router and Query, zod 4                                                                                                                                                                         |
| Database        | Supabase Postgres 17 in `ap-south-1` (Mumbai, the closest region), extensions `pg_trgm`, `unaccent`, `vector` (pgvector). The Data API is off; the app connects as the database owner through Hyperdrive                                 |
| DB access       | Drizzle ORM + `pg` through a Hyperdrive binding on Workers; direct `DATABASE_URL` for migrations, scripts and tests                                                                                                                      |
| Auth            | Better Auth on our own Postgres tables, called in-process on the server only, httpOnly cookies on our own domain. Email and password (no email verification), scrypt password hashes, password reset                                     |
| Files           | Supabase Storage, one private bucket `theses` (thesis PDFs, authorisation letters, student card photos), reached from the Worker with the secret key; downloads through short-lived signed URLs                                          |
| Embeddings      | Workers AI `@cf/baai/bge-m3` (1,024 dimensions), called only from our Worker. Titles never go to outside AI services                                                                                                                     |
| Background work | Cloudflare Queue `jobs`: embeddings, emails, archive imports                                                                                                                                                                             |
| Email           | Resend: app emails (invitations, requests, decisions) over its HTTP API, including password reset emails. One provider, one domain                                                                                                       |
| Bot protection  | Cloudflare Turnstile on the public institute request form and student registration; Workers Rate Limiting on sign-in-adjacent server functions                                                                                           |
| Local dev       | Podman Postgres (`pgvector/pgvector:pg18`) for the app and tests; no deployed preview: production is the only deployed environment                                                                                                       |

Better Auth sends no email: for a password reset it only makes the token, and we send the link ourselves like every other email. Resend is the one service outside Supabase and Cloudflare. Until a `RESEND_API_KEY` is set, app mail is paused: messages are dropped and only the recipient and subject are logged (never the body, which can hold tokens).

### 7.1 Code layout

The same boundaries as the HLA-Trans project:

- `src/domain/`: pure logic (zod schemas, normalisers, scoring, Research ID formatting, rules). No React, no `pg`, no `node:*`.
- `src/server/**`: server-only, every file named `*.server.ts`. All SQL in `src/server/repos/`. Repos take an `Executor` (db or transaction). Services in `src/server/services/` own transactions.
- `src/features/<area>/`: `*.functions.ts` (thin `createServerFn`: zod validator → one service call), `*.queries.ts`, `*.mutations.ts`.
- `src/routes/`: thin route files.
- `src/components/rh/`: the design system components, ported from the design system bundle to typed TSX.
- `src/styles/`: tokens and component CSS, ported from the design system.

## 8. Duplication check

Input: title (required) and keywords (used with the title for the meaning layer). Compared against every research record in KMU that has been sent to a supervisor (waiting, accepted, in revision, approved, completed) and every archive record, excluding the research being checked. Drafts are never compared, because showing another student's unsent idea would leak it and let people game the check. Rejected and withdrawn records are not compared.

1. Normalise the title: lowercase, `unaccent`, replace `&` with `and`, strip punctuation, collapse spaces, remove a fixed stop list of study-design filler words ("a", "an", "the", "of", "in", "on", "among", "study", "effect", "effects").
2. Exact layer: 100 if the normalised title equals a record's normalised title, else 0.
3. Wording layer: `round(similarity(normalised_a, normalised_b) * 100)` from `pg_trgm`, candidates found with the `%` operator through a GIN trigram index (threshold set per query with `set_limit(0.3)`).
4. Meaning layer: cosine similarity between bge-m3 embeddings of `title + ". " + keywords`, through an HNSW index. Mapped to 0 to 100 with `clamp((cos - 0.55) / (0.92 - 0.55), 0, 1) * 100`, rounded. The two constants are calibrated in plan 04 against 50 hand-labelled pairs from the IPMR archive and stored in `university_rules`.
5. Candidate set: top 20 by wording plus top 20 by meaning, merged. Each candidate's score is the maximum of its three layers. The overall score is the highest candidate score. The band is Looks original (< R1), Similar work exists (R1 to < R2), Blocked (≥ R2).
6. Every check is stored (append-only) with the title it checked, the score, the band and the top 5 matches, so a supervisor sees exactly what the student saw.
7. If the embedding call fails, the check still runs the exact and wording layers, scores the meaning layer as 0 and stores the check with `meaning_skipped = true`. The report then shows: "The meaning check was not available just now. Wording was checked; check again before you send."

## 9. Research ID

- Format `INSTITUTE-PROGRAM-YEAR-NNN`, for example `IPMR-DPT-2026-045`. NNN is zero-padded to 3 digits and grows to 4 if a program passes 999 in a year.
- Year: the calendar year of approval in Asia/Karachi time.
- Issued inside the approval transaction from the generic `counters (key, last_number)` table with key `RID:<institute_id>:<program_id>:<year>`, using `INSERT ... ON CONFLICT (key) DO UPDATE SET last_number = counters.last_number + 1 RETURNING last_number`, so two approvals can never get the same number. Institute request references (`REQ-2026-0007`) use the same table with key `REQ:<year>`.
- Issuing an ID sets `code_locked_at` on the institute and the program if not already set.
- IDs are never reused, even if a research is later withdrawn.

## 10. Data

Postgres tables (all ids are prefixed text from `newId(prefix)`; all timestamps are written by app code; `audit_log`, `similarity_checks`, `rule_versions` are append-only by trigger):

- `institutes`, `programs`, `university_rules` (current) and `rule_versions` (history)
- `profiles` (one per auth user: name, email, mobile, CNIC (unique), `listed` for the people directory), `memberships` (user, role, institute, status)
- `supervisors` (designation, places, bio, when the institute admin checked them, deactivation)
- `students` (academic details, optional student card file, `first_confirmed_at`)
- `research`, `research_members`, `supervision_requests`, `supervision_confirmations` (one row per request and student: who confirmed the identity and when), `similarity_checks`, `research_comments`, `research_events` (who changed what), `counters`
- `cosupervisor_requests` (outside co-supervisors waiting for admin approval)
- `files` (object key, kind, owner, size, content type, sha256)
- `tags` (the interest and skill catalogue: kind, name, source `mesh`, `esco` or `kmu`, source reference, `retired_at`) and `person_tags` (who picked which)
- `contact_messages` (directory messages: recipient, sender name and email, hashed IP; never the body)
- `archive_imports`
- `jobs_outbox` (rows written in the same transaction as the change, sent to the queue after commit)
- `audit_log`

Better Auth's tables are `auth_users` (one per person, with a `banned` flag), `auth_sessions`, `auth_accounts` (the password hash) and `auth_verifications` (password reset tokens, stored only as hashes). Only `src/server/auth/` touches them. `profiles.id` equals the auth user id, with no foreign key. Ending a user's sessions deletes their rows, so it works at once. Hashing a password takes tens of milliseconds of CPU, over the 10 ms a request gets on the Workers Free plan, so production needs Workers Paid.

## 11. Security and privacy

- Every server function has a role check (`requireRole`) and an institute boundary check. A test in each feature proves another institute's admin is refused.
- CSRF: TanStack Start CSRF middleware on server functions, as in HLA-Trans.
- Files: the bucket is private. Downloads use signed URLs valid for 5 minutes, issued only after the permission check (R10 for theses; admins only for letters; a student card photo only for that student's institute admin and a supervisor the student sent a request to). Uploads go through the Worker, which checks type by magic bytes (`%PDF-`, JPEG, PNG) and size (PDF 25 MB, image 5 MB).
- Invitation tokens: 128 bits of randomness, stored only as an HMAC-SHA-256 hash (`TOKEN_PEPPER`). The queued invitation email holds the link only until it is sent: a done job's payload is cleared.
- Audit: every admin action, identity confirmation, approval, permission and rule change is written to `audit_log` with the actor.
- People directory: the server maps each person to the public card fields (section 6.8) before anything leaves it, and the page is `noindex`. Messages need Turnstile and are limited to 5 an hour per IP address and 10 a day per recipient, counted in `contact_messages`. The IP address is stored only as an HMAC-SHA-256 hash, the message body is never stored, and rows are deleted after 90 days.
- Turnstile on public forms; rate limits (Workers Rate Limiting, which counts per 10 or 60 seconds) on sign-in, registration and password reset (10 per minute per IP), the institute request form (5 per minute per IP) and the title check (20 per minute per user).

## 12. Quality bar

- Student pages: designed at 375px, initial JS under 200 KiB gzip, usable on 3G. Staff pages: designed at 1280px.
- On screens wider than 900px the signed-in sidebar collapses to icons (each named on hover and to screen readers); the choice is remembered in that browser.
- WCAG 2.2 AA in both themes; every status carries an icon and a word.
- Copy follows the design system's voice rules. Fixed band words: "Looks original", "Similar work exists", "Blocked". Never the word "plagiarism".
- Fonts are self-hosted with `@fontsource` (Source Serif 4, IBM Plex Sans, IBM Plex Mono) instead of Google Fonts, to save a DNS lookup and a connection on slow networks. Weights as in the design system.
- Every commit passes typecheck, lint, unit tests and DB tests.

## 13. Open questions (defaults in force until KMU answers)

1. Similarity limits 50% and 80%: default yes, tuned in the pilot.
2. Who can allow a blocked title: default the main supervisor only.
3. Program codes and yearly restart: default codes like DPT, MSPT; numbering restarts yearly per program.
4. Old theses: format unknown. The importer accepts Excel and CSV with column matching.
5. Public visibility: default title, abstract, year, institute, program, supervisor and student names; PDFs for signed-in KMU users.
6. Pilot programs at PIC: needed before the institute is set up.
7. Pilot admins: one at IPMR, one at PIC, one KMU admin (Directorate of Research or ORIC).
8. Faculty list with personal emails for IPMR and PIC.
9. Supervisor places: default 8 per session, set by each supervisor between 4 and 12.
10. Affiliated colleges may request to join on their own: default yes.
11. Departments under institutes: default no.
12. A supervisor with no email at all: not supported in the MVP (Managed Auth has no username sign-in). If KMU needs it, the fallback is a generated sign-in address on our own domain.
13. Web address: a Worker can only use a custom domain whose DNS is on Cloudflare. Options: KMU delegates a subdomain such as `researchhub.kmu.edu.pk` to Cloudflare (NS records for that subdomain only), or the project uses its own domain. Until decided, the pilot runs on the `workers.dev` address.
