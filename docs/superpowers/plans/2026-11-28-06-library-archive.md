# Plan 06: Library and Archive Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Anyone can search what KMU has already studied, filter it, and open a record; signed-in KMU users can download thesis PDFs; institute admins bring old theses in from Excel (with PDFs) so new titles are checked against them, and can undo an import for 24 hours.

**Architecture:** Library search runs on Postgres full-text search (a stored, weighted `tsvector` over title, keywords and abstract) with a trigram fallback on the title for typos. Facet counts are grouped queries over the same filtered set. PDFs live in the private Neon bucket; downloads are 5-minute presigned URLs issued after a permission check. Imports are parsed in the browser, sent to the server in batches of 200, and embedded by queue jobs of 100 titles.

**Tech Stack:** as before.

**Spec:** sections 6.7, 8 (archive records are compared), 11 (files), 12.

## Global Constraints

- Everything in plans 01 to 05.
- Library shows: research in `title_approved` or `completed`, and archive records not hidden. Never drafts, waiting, rejected or withdrawn research.
- Public fields: title, abstract, keywords, year, institute, program, supervisor, student names (spec open question 5 default). PDFs per `rules.pdfAccess` (`kmu_users`: any signed-in user with an active membership).
- 20 results per page. Sort: relevance (default with a query), newest (default without), oldest, title A to Z.
- Thesis PDFs: PDF only, 25 MB.
- Archive import: Title and Year required; year 1990 to the current year; at most 5,000 rows per import; undo within 24 hours deletes the import's rows and files.
- Every imported record gets an embedding (job `archive_embed_batch`), so the duplication check sees it.

## File Structure

```
src/domain/archive.ts                  column guessing, row schema, file-level checks
src/server/repos/library.server.ts     search, facets, record lookups
src/server/services/library.server.ts
src/server/services/archive.server.ts  start, add batch, finish, undo, attach PDFs
src/server/services/pdf.server.ts      download link with permission check
src/server/jobs/archive.jobs.server.ts archive_embed_batch
src/routes/library.tsx, research.$code.tsx, archive.$id.tsx
src/routes/_app/admin/archive.tsx, _app/admin/archive.$importId.tsx
```

---

### Task 1: Search index

**Files:**

- Custom migration `…_library_search.sql`
- Modify: `src/server/db/schema.server.ts` (`research.hidden boolean not null default false`, `research.searchTsv` declared as a custom type, read-only)
- Test: `src/server/repos/__tests__/library-index.db.test.ts`

```sql
ALTER TABLE research ADD COLUMN search_tsv tsvector GENERATED ALWAYS AS (
  setweight(to_tsvector('english', f_unaccent(coalesce(title, ''))), 'A') ||
  setweight(to_tsvector('english', f_unaccent(coalesce(array_to_string(keywords, ' '), ''))), 'B') ||
  setweight(to_tsvector('english', f_unaccent(coalesce(abstract, ''))), 'C')
) STORED;
--> statement-breakpoint
CREATE INDEX research_search_gin ON research USING gin (search_tsv);
--> statement-breakpoint
CREATE INDEX research_library_idx ON research (year DESC, id) WHERE (stage IN ('title_approved','completed') OR source = 'archive') AND NOT hidden;
```

`array_to_string` is immutable only for non-polymorphic text arrays; if Postgres rejects the generated column, add `CREATE FUNCTION f_kw(text[]) RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT array_to_string($1, ' ') $$;` and use `f_kw(keywords)`.

- [x] **Step 1: Write the failing test**: insert an archive record "Reliability of the Urdu version of the Oswestry Disability Index"; `select id from research where search_tsv @@ websearch_to_tsquery('english', 'oswestry urdu')` returns it; a `draft` with the same words is excluded by the library predicate.

- [x] **Step 2: Run, write the migration, pass, commit**

```bash
git add -A && git commit -m "feat(library): weighted full-text search column and library index"
```

---

### Task 2: Search, facets and records

**Files:**

- Create: `src/server/repos/library.server.ts`, `src/server/services/library.server.ts`, `src/features/library/library.functions.ts`, `library.queries.ts`
- Test: `src/server/services/__tests__/library.db.test.ts`

**Interfaces:**

- Produces:
  - `type LibraryQuery = { q?: string; program?: string[]; year?: number[] | { from: number; to: number }; supervisor?: string[]; institute?: string[]; hasPdf?: boolean; sort?: "relevance" | "newest" | "oldest" | "title"; page?: number }` (zod `libraryQuery` in `src/domain/library.ts`, used as the route's `validateSearch`).
  - `searchLibrary(deps, q: LibraryQuery): Promise<{ total: number; page: number; results: LibraryItem[]; facets: { program: Facet[]; year: Facet[]; supervisor: Facet[]; institute: Facet[]; hasPdf: number }; didYouMean: string | null }>` where `LibraryItem = { id, researchCode, title, abstractSnippet, students: string, supervisor: string | null, program: string | null, institute: string, year: number | null, hasPdf: boolean, href: string }` and `Facet = { value: string; label: string; count: number }`.
  - Facet counts apply every filter except the facet's own (so ticking "DPT" still shows MSPT's count). Year facet buckets: each of the last 6 years, then "2015 to {y-6}" and "Before 2015".
  - When the full-text query finds nothing, fall back to `title_norm % normaliseTitle(q)` ordered by similarity (top 20) and set `didYouMean` to the best title.
  - `researchRecord(deps, viewer, code)`: approved research by Research ID with members (joined, lead first), supervisor, co-supervisor, institute, program, year, keywords, abstract, citation (`formatCitation`), `pdf: { available: boolean; canDownload: boolean }`.
  - `archiveRecord(deps, viewer, id)`: the same shape for archive rows (authors from `studentNames`, supervisor from `supervisorName`, no Research ID).

- [x] **Step 1: Write the failing tests**: seed 30 records across two institutes, three programs, years 2014–2026, some with PDFs; cover: query relevance puts a title match above an abstract match; program facet counts ignore their own filter; hasPdf filter; pagination totals; sort by title; the typo "oswestri" returns the Oswestry record through the fallback with `didYouMean`; a draft never appears; a hidden archive row never appears.

- [x] **Step 2: Run, implement, pass, commit**

```bash
git add -A && git commit -m "feat(library): search with facets, typo fallback, record lookups"
```

---

### Task 3: PDF download and upload

**Files:**

- Create: `src/server/services/pdf.server.ts`
- Modify: `src/server/services/upload-route.server.ts` (`thesis-pdf`: institute admin of the record's institute; query `researchId`; PDF only; 25 MB; after `receiveUpload` sets `research.pdfFileId`, replacing and deleting any previous file object)
- Test: `src/server/services/__tests__/pdf.db.test.ts`

**Interfaces:**

- Produces: `pdfDownloadLink(deps, viewer: Viewer | null, researchId): Promise<{ url: string; expiresInSeconds: 300 }>` — `UNAUTHENTICATED` "Sign in with your Research Hub account to download the full thesis." for signed-out viewers when `pdfAccess = kmu_users`; `NOT_FOUND` if no PDF; file name `{ResearchID or 'KMU-archive'}-{slug(title, 60)}.pdf`; audit `pdf.downloaded` (actor, record) for counts in a later phase.

- [x] **Step 1: Write the failing tests**: signed-out viewer refused under `kmu_users`, allowed when the rule is `public`; a signed-in student from PIC can download an IPMR thesis; the URL comes from `storage.presignGet` with `expiresIn 300`; an upload by another institute's admin is refused; replacing a PDF deletes the old object from storage.

- [x] **Step 2: Run, implement, pass, commit**

```bash
git add -A && git commit -m "feat(library): permission-checked PDF downloads and thesis PDF uploads"
```

---

### Task 4: Archive import

**Files:**

- Create: `src/domain/archive.ts`, `src/server/services/archive.server.ts`, `src/server/jobs/archive.jobs.server.ts`, `src/features/archive/archive.functions.ts`
- Modify: schema (table `archiveImports`: `id`, `instituteId`, `fileName`, `status` (`"importing" | "done" | "undone"`), `rowCount`, `importedCount`, `skipped jsonb`, `createdBy`, `createdAt`, `finishedAt`, `undoUntil`, `undoneAt`, `undoneBy`)
- Test: `src/domain/__tests__/archive.test.ts`, `src/server/services/__tests__/archive.db.test.ts`

**Interfaces:**

- Produces:
  - Domain: `ARCHIVE_FIELDS = ["title", "year", "studentNames", "supervisorName", "program", "institute", "keywords", "abstract", "pdfFileName"]`; `guessArchiveColumn(header)`; `archiveRow` zod (title 5–400, year 1990–current, keywords split on `;` or `,` into at most 10); `fileChecks(rows): { missingYear: number[]; duplicateTitles: { title: string; rows: number[] }[]; badYear: number[] }` (row numbers are 1-based spreadsheet rows, header = 1).
  - `startArchiveImport(deps, viewer, { instituteId, fileName, rowCount }): Promise<{ importId }>`
  - `addArchiveBatch(deps, viewer, { importId, rows: ArchiveRow[] (≤ 200), firstRowNumber: number }): Promise<{ imported: number; skipped: { row: number; reason: string }[] }>` — maps `program` text to the institute's program by code or name (case-insensitive), else keeps `programLabel`; skips titles already in Research Hub for this institute (`title_norm` equal) with reason "Already in Research Hub"; inserts `source 'archive'`, `stage 'completed'`, `importId`; enqueues one `archive_embed_batch` job per batch with the new ids.
  - `finishArchiveImport(deps, viewer, importId)`: status `done`, `undoUntil = now + 24 h`, audit.
  - `undoArchiveImport(deps, viewer, importId)`: before `undoUntil` only; deletes the import's research rows (only `source 'archive'` with that `importId`) and their PDF objects and file rows; status `undone`; audit.
  - Job `archive_embed_batch` `{ ids: string[] }`: one `embedder.embed` call for up to 100 texts, then updates each row.
  - `attachArchivePdfs(deps, viewer, { importId })` returns `{ researchId, pdfFileName }[]` still missing a PDF, so the browser can match selected files by name and upload each to `/api/files/thesis-pdf?researchId=…`.

- [x] **Step 1: Write the failing tests**

Domain: header guessing ("Thesis Title" → title, "Name of Student" → studentNames, "Supervisor" → supervisorName, "Degree" → program, "Key words" → keywords, "Session" → null with a hint to map it to Year by hand), file checks for missing years and duplicate titles.

Service: a 450-row import in three batches imports 450 and enqueues three embed jobs; running the jobs fills every embedding (fake embedder); a duplicate of an existing title is skipped with the reason; program "dpt" maps to the DPT program; undo within 24 hours deletes everything from that import (and nothing else); undo after 24 hours → `VALIDATION` "This import can no longer be undone. Hide single records instead."; another institute's admin is refused at every step; after the import, `runCheck` finds an imported title.

- [x] **Step 2: Run, implement, pass, commit**

```bash
git add -A && git commit -m "feat(archive): batched Excel import with checks, embeddings and 24-hour undo"
```

---

### Task 5: Screens

**Files:**

- Create: `src/routes/library.tsx`, `src/routes/research.$code.tsx`, `src/routes/archive.$id.tsx`, `src/routes/_app/admin/archive.tsx`, `src/routes/_app/admin/archive.$importId.tsx`
- Modify: `src/routes/index.tsx` (public home: redirects to `/library` for signed-out visitors, to `homePathFor` for signed-in ones)

**Interfaces:** per `ScreenLibrary`, `ScreenRecord`, `ScreenAdminImport`:

- `/library` (public, SSR): `PublicHeader`, hero "Search {total} theses from KMU institutes" with the search bar and popular searches (the 4 most frequent keywords of the last year), facets column (`FacetGroup` per facet, "Clear all"), results (`ResearchCard` list with the query highlighted), active filter chips, sort select, `Pagination`. All state lives in the URL search params (`validateSearch: libraryQuery`), so results are shareable and the back button works. Loader: `ensureQueryData(libraryQuery(search))`.
- `/research/$code` and `/archive/$id` (public, SSR): title in `thesis-display`, authors, supervisor and co-supervisor, `MetaList` (Research ID stamp, program, institute, year), keywords, abstract, citation with a "Copy citation" button, "Download thesis PDF" (or "Sign in to download the full thesis"), "Check a similar idea" link to `/test-a-title` with the title prefilled. Sets `<title>` and a meta description from the abstract.
- `/admin/archive`: past imports (file, rows, imported, status, undo deadline) and "Import past theses".
- `/admin/archive/$importId` (or the new-import wizard): Steps "Upload file → Match columns → Check → Import". Match columns uses `ColumnMapper` with `guessArchiveColumn`; Check shows `fileChecks` results and the "What will be imported" panel; Import sends batches of 200 with a progress bar and can resume from the last finished batch if the tab reloads (the server reports `importedCount`); then "Add PDFs": select many files, matched by name to `pdfFileName`, uploaded 3 at a time with per-file status; then "Undo import" available until the deadline.

- [x] **Step 1: Build each screen against its design frame at 375 px and 1280 px, light and dark.**

- [x] **Step 2: Manual end-to-end on `dev`**: import a 300-row sample file with 10 PDFs, search for one of the titles in the library, open its record, download the PDF signed in and get refused signed out, test a near-identical title and see it blocked by the archive record, undo the import and see it gone.

- [x] **Step 3: Commit**

```bash
git add -A && git commit -m "feat(ui): public library, record pages, archive import wizard with PDFs"
```

---

## Self-review

- Spec 6.7: library (Tasks 1, 2, 5), record pages (Tasks 2, 5), archive import with checks, PDFs and undo (Tasks 3, 4, 5). Archive records feed the check (Task 4 test). Spec 11 files: Task 3.
- Names reused later: `searchLibrary`, `pdfDownloadLink`, `archive_embed_batch`.
