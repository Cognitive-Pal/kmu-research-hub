# People directory: interests, skills and contact

Date: 13 Dec 2026. Status: built (approved by User, 13 Dec 2026). Extends the MVP spec (`2026-11-28-kmu-research-hub-mvp-spec.md`), which now carries its decisions as D13 to D16 and a summary in section 6.8.

## 1. Goal

Students and supervisors describe themselves with research interests and skills picked from a fixed catalogue. Anyone, signed in or not, can browse students and supervisors of every live institute by those interests and skills, and can send any listed person a message without seeing their email address.

## 2. Decisions

| #   | Decision                                                                                                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D13 | A public directory at `/people` lists students and supervisors of all live institutes. No sign-in is needed to browse it. People are listed by default and can hide themselves.                              |
| D14 | Anyone can message a listed person from the directory. The receiver's email address never reaches the browser. The mail's Reply-To is the sender's address.                                                  |
| D15 | Interests and skills are picked from a catalogue stored in the database: MeSH headings for interests, ESCO skills for skills. There are no free-text tags. Only the KMU admin adds, renames or retires tags. |
| D16 | Supervisor "Areas of expertise" is replaced by "Research interests" and "Skills" from the catalogue. Old expertise text is dropped; every supervisor picks again.                                            |

D12 ("No student list") still holds in its original sense: KMU does not import a roster of students. The directory only shows people who registered themselves or were added as supervisors.

## 3. Data

New tables and columns (Drizzle schema plus one hand-written migration for the extension and index):

- `tags`: `id` (text, prefix `tag`), `kind` (enum `interest` | `skill`), `name`, `source` (enum `mesh` | `esco` | `kmu`), `source_ref` (MeSH descriptor UI or ESCO URI; null for `kmu`), `created_at`, `updated_at`, `retired_at`. Unique on (`kind`, lower(`name`)). Trigram index (`pg_trgm`, GIN) on `name` for type-ahead.
- `person_tags`: `user_id` (references `profiles.id`), `tag_id` (references `tags.id`), `created_at`. Primary key (`user_id`, `tag_id`). Index on `tag_id`. One table serves students and supervisors.
- `profiles.listed`: boolean, not null, default true. Off hides the person from the directory and refuses messages to them.
- `contact_messages`: `id` (prefix `msg`), `recipient_id` (references `profiles.id`), `sender_name`, `sender_email`, `ip_hash` (HMAC-SHA-256 with `TOKEN_PEPPER`), `created_at`. The message body is never stored. Rows are kept 90 days (deleted by the existing daily `scheduled` job) and serve abuse reports and rate limits.
- `supervisors.expertise` is dropped.

### 3.1 Catalogue seed

`scripts/seed-tags.ts` loads both sources idempotently (upsert on `source_ref`; never deletes; a tag missing from a new source file is left alone):

- Interests: MeSH descriptors from the NLM yearly file (public domain). Kept: descriptors under tree branches C (Diseases), E (Analytical, Diagnostic and Therapeutic Techniques), F (Psychiatry and Psychology), G (Phenomena and Processes) and N (Health Care), at every depth, because common topics such as Stroke and Low Back Pain sit deep in the tree. Size: about 12,700 (2026 file).
- Skills: ESCO skills CSV (CC BY 4.0), downloaded by hand from the ESCO portal. Kept: skills in health, care, research and data-analysis groups. Expected size: a few thousand.
- The script takes the file paths as arguments. Downloaded files are never committed.
- The site footer carries the ESCO attribution line ESCO's licence asks for.

## 4. Rules

- Every student and every supervisor has at least 1 interest and at least 1 skill. No maximum.
- Only tags of the right kind and not retired can be picked. A retired tag stays on profiles that have it until the person edits them, and is not offered in pickers or filters.
- Directory filters combine with AND: a person matches when they hold every chosen tag. Name search is a case-insensitive substring match.
- Public card fields. Students: full name, institute, program, semester, interests, skills. Supervisors: full name, institute, designation, interests, skills. Never public: email, mobile, CNIC, enrollment number, registration number, card photo, research.
- Listed means: `profiles.listed` true, institute live, profile complete (student academic details done, or supervisor profile completed), not deactivated, and at least one interest and one skill.

## 5. Flows

### 5.1 Picking interests and skills

- A `TagPicker` component (design system style, one file under `src/components/rh/`) searches the catalogue through a public server function (`kind`, query, at most 20 results, trigram ranking) and shows picks as removable chips.
- Student registration, academic step: "Research interests" and "Skills" pickers after the existing fields. The academic summary shows both.
- Student profile and supervisor profile: same two pickers, and a switch "Show me in the public directory" with the hint "When off, nobody can find or message you here."
- Supervisor onboarding profile form: "Areas of expertise" is replaced by the two pickers.
- Faculty import and the add-supervisor dialog lose the expertise column; the supervisor picks their own tags at onboarding.

### 5.2 Existing accounts

Students and supervisors without at least one interest and one skill are sent to an onboarding step on their next sign-in and cannot use the app until they add them. The step reuses the profile pickers.

### 5.3 Directory

- `/people`, public, same public shell as `/library` (`PublicHeader`, facets, paged results). Tabs: Students, Supervisors. Filters: interests, skills, institute, name. URL search params hold the filters so results can be shared.
- The page sets `noindex` so search engines do not list people.
- Each card has "Send a message".

### 5.4 Sending a message

- Dialog fields: your name, your email, subject (up to 120 characters), message (20 to 2,000 characters), Turnstile check.
- The server function takes the recipient's profile id, never an address. It checks: Turnstile, recipient listed, rate limits, then sends through `MailerPort` with Reply-To set to the sender and logs a `contact_messages` row.
- Mail footer: "Sent through KMU Research Hub by someone who found you in the people directory. Your email address was not shown to them. To stop messages, turn off 'Show me in the public directory' in your profile. To report misuse, forward this mail to the KMU admin; it carries reference <message id>." The KMU admin looks the reference up in `contact_messages`.
- Rate limits, counted from `contact_messages`: at most 5 messages per hour from one IP hash, at most 10 messages per day to one recipient. Over the limit: "Too many messages. Please try again later."
- Success: "Message sent. They will reply to your email if they wish."
- Until a mail key is set on an environment, the mailer is paused there, so messages are logged but not delivered.

### 5.5 KMU admin catalogue page

`/kmu/tags`: search by name and kind, add a tag (source `kmu`), rename, retire and restore. Every change writes an `audit_log` row.

### 5.6 Existing searches

- The student's supervisor picker shows a supervisor's interests instead of expertise.
- Co-supervisor search matches name or any interest or skill name.

## 6. Code layout

- `src/domain/tags.ts`: tag pick schema (ids, min 1 per kind), tag admin schemas.
- `src/domain/directory.ts`: directory filter schema, public card mapper that keeps only the public fields, contact message schema.
- `src/server/repos/tags.server.ts`, `src/server/repos/directory.server.ts`, `src/server/repos/contact-messages.server.ts`: SQL only.
- `src/server/services/tags.server.ts`, `src/server/services/directory.server.ts`, `src/server/services/contact.server.ts`.
- `src/features/people/`: directory page parts, message dialog, functions, queries, mutations.
- `src/features/tags/`: tag picker queries, KMU admin page parts.
- `src/routes/people.tsx`, `src/routes/_app/kmu/tags.tsx`.

## 7. Tests

- Domain: public card mapper drops every private field; tag pick schema needs one of each kind; contact message schema limits.
- DB: unlisted, deactivated, incomplete and not-live-institute people are never returned; AND filtering; retired tags not offered but kept on profiles; message to an unlisted person refused; both rate limits refuse the next message; no directory or contact response contains an email address; only the KMU admin can change tags (an institute admin is refused); registration fails without one interest and one skill.
- E2E: register a student with tags, find them on `/people` signed out, send a message (fake mailer records it with Reply-To set and the recipient address hidden from the page).
- Walkthrough with `agent-browser` at 375 px and 1280 px, light and dark.

## 8. Out of scope

User-suggested tags, messaging inside the app, message history, blocking single senders, ranking people by match strength.
