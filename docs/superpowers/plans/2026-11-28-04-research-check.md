# Plan 04: Research Submission and the Duplication Check Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The product's core: a registered student enters a research idea, sees a three-layer similarity check against everything KMU has, chooses a supervisor and sends it; the supervisor confirms the student is theirs, then accepts, or declines, then approves (with explicit permission if blocked), asks for a revision, or rejects; approval issues a permanent Research ID.

**Architecture:** Each research is one row with a stage. A check normalises the title in TypeScript (`normaliseTitle`), embeds `title + keywords` with bge-m3, and runs one SQL query that unions the top 20 trigram candidates and the top 20 vector candidates, then scores each candidate in TypeScript as the maximum of exact, wording and meaning. Every stored check is append-only. Research IDs come from `counters` inside the approval transaction.

**Tech Stack:** as before; `pg_trgm` GIN index, pgvector HNSW index (cosine), Workers AI `@cf/baai/bge-m3`.

**Spec:** sections 5, 6.4, 8, 9, 12.

## Global Constraints

- Everything in plans 01 to 03.
- Band words and limits come from `readRules()`; never hard-code 50 or 80 outside `DEFAULT_RULES`.
- Meaning score: `round(clamp((cos - meaningFloor) / (meaningCeil - meaningFloor), 0, 1) * 100)`.
- Compared set: stages `awaiting_supervisor`, `accepted`, `revision`, `title_approved`, `completed`, plus `source = 'archive'`; never drafts, rejected or withdrawn; never the research itself.
- A student can send only when their academic details are complete, at a `live` institute, with no other active research (one active research per student; groups in plan 05).
- Spec D12: the supervisor confirms the identity of every student on a request before accepting it: here the lead; plan 05 adds joined co-authors through `studentsToConfirm`. A student's first confirmation also sets `students.firstConfirmedAt`, which locks their academic details.
- Research ID `CODE-PROG-YYYY-NNN`, year in Asia/Karachi, from `nextCounter("RID:<instituteId>:<programId>:<year>")`, issued only by `issueResearchId` inside the approval transaction.
- Title 10–300 characters, abstract 50–2,000, keywords `rules.keywordsMin`–`rules.keywordsMax`, each 2–40 characters, no duplicates (case-insensitive).
- Copy as in `ScreenSubmit`, `ScreenStudentPhone`, `ScreenSupervisor`, `ScreenRecord`. Never the word "plagiarism".

## File Structure

```
src/domain/research.ts          stages, transitions, input schema, Research ID format
src/domain/scoring.ts           meaningScore, scoreCandidates
src/server/repos/research.server.ts         CRUD, active-research check, supervisor places
src/server/repos/similarity.server.ts       candidate query, store check
src/server/services/check.server.ts         runCheck (embed + query + score), testTitle
src/server/services/research.server.ts      create/update draft, send, withdraw, revise
src/server/services/supervision.server.ts   accept, decline, approve (with permission), ask revision, reject
src/server/services/research-id.server.ts   issueResearchId
src/server/jobs/research.jobs.server.ts     embed_research, request reminders
scripts/calibrate-meaning.ts
src/features/research/  src/features/supervision/
src/routes/_app/home.tsx (student home), _app/research/new.tsx, _app/research/$id.tsx
src/routes/_app/supervisor/index.tsx (requests), _app/supervisor/review.tsx, _app/supervisor/students.tsx
```

---

### Task 1: Research schema

**Files:**

- Modify: `src/server/db/schema.server.ts`
- Create: migration via `bun run db:generate`, plus custom `…_research_indexes.sql`
- Test: `src/server/repos/__tests__/research-schema.db.test.ts`

**Interfaces:**

- Produces tables:
  - `research`: `id`, `source` (`"submitted" | "archive"`), `instituteId`, `programId` (nullable for archive rows without a matched program), `programLabel` (text, for archive rows), `leadStudentId` (nullable for archive), `title`, `titleNorm`, `keywords text[]`, `abstract`, `stage` (`"draft" | "awaiting_supervisor" | "accepted" | "revision" | "title_approved" | "rejected" | "withdrawn" | "completed"`), `supervisorId` (nullable), `supervisorName` (text, archive), `studentNames` (text, archive), `coSupervisorId` (plan 05), `researchCode` (unique, nullable), `year` (int, nullable), `latestCheckId`, `permission` (jsonb `{ by, reason, score, at }` nullable), `revisionNote`, `rejectNote`, `embedding vector(1024)` (nullable), `embeddingModel` (text), `acceptedAt`, `approvedAt`, `pdfFileId` (plan 06), `importId` (plan 06), `version` (int), `createdAt`, `updatedAt`.
  - `similarityChecks` (append-only): `id`, `researchId` (nullable for "test a title"), `userId`, `titleChecked`, `keywordsChecked text[]`, `overall int`, `band`, `matches jsonb` (`MatchView[]`), `rulesVersion int`, `createdAt`.
  - `supervisionRequests`: `id`, `researchId`, `supervisorId`, `status` (`"pending" | "accepted" | "declined" | "withdrawn"`), `declineReason`, `createdAt`, `decidedAt`, `remindedAt`.
  - `supervisionConfirmations`: `requestId`, `studentId`, `confirmedBy`, `confirmedAt`; primary key (`requestId`, `studentId`). A new request after a decline starts with no confirmations.
  - `researchEvents` (append-only): `id`, `researchId`, `actorId`, `kind` (text: `created`, `edited`, `sent`, `student_confirmed`, `accepted`, `declined`, `revision_requested`, `approved`, `rejected`, `withdrawn`, `permission_granted`), `data jsonb`, `createdAt`.
- Indexes (custom SQL, because Drizzle cannot express the operator classes cleanly):

```sql
CREATE INDEX research_title_trgm ON research USING gin (title_norm gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX research_embedding_hnsw ON research USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
--> statement-breakpoint
CREATE UNIQUE INDEX research_code_uq ON research (research_code) WHERE research_code IS NOT NULL;
--> statement-breakpoint
-- One active research per lead student (groups add co-authors in plan 05 with their own rule).
CREATE UNIQUE INDEX research_one_active_per_lead ON research (lead_student_id)
  WHERE stage IN ('draft','awaiting_supervisor','accepted','revision','title_approved') AND lead_student_id IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX supervision_one_pending ON supervision_requests (research_id) WHERE status = 'pending';
--> statement-breakpoint
CREATE TRIGGER similarity_checks_append_only BEFORE UPDATE OR DELETE ON similarity_checks FOR EACH ROW EXECUTE FUNCTION forbid_change();
--> statement-breakpoint
CREATE TRIGGER research_events_append_only BEFORE UPDATE OR DELETE ON research_events FOR EACH ROW EXECUTE FUNCTION forbid_change();
```

Use Drizzle's `vector("embedding", { dimensions: 1024 })` from `drizzle-orm/pg-core`.

- [x] **Step 1: Write the failing test**

```ts
import { sql } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { seedInstitute, seedStudent } from "@/server/__tests__/seed"
import { research } from "@/server/db/schema.server"

afterAll(closeTestDb)
beforeEach(() =>
  resetTestDb([
    "research_events",
    "similarity_checks",
    "supervision_requests",
    "research",
    "students",
    "memberships",
    "profiles",
    "programs",
    "institutes",
  ])
)

const draft = (id: string, lead: string) => ({
  id,
  source: "submitted" as const,
  instituteId: "ins_ipmr",
  programId: "prg_dpt",
  leadStudentId: lead,
  title: "Core stability in nurses with low back pain",
  titleNorm: "core stability nurses low back pain",
  keywords: ["low back pain", "nurses", "core"],
  abstract: "x".repeat(60),
  stage: "draft" as const,
  version: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
})

describe("research schema", () => {
  it("allows one active research per lead student", async () => {
    await seedInstitute(testDb())
    await seedStudent(testDb(), "usr_ayesha")
    await testDb().insert(research).values(draft("res_1", "usr_ayesha"))
    await expect(
      testDb().insert(research).values(draft("res_2", "usr_ayesha"))
    ).rejects.toThrow()
    await testDb()
      .update(research)
      .set({ stage: "withdrawn" })
      .where(sql`id = 'res_1'`)
    await testDb().insert(research).values(draft("res_2", "usr_ayesha"))
  })
  it("keeps checks append-only", async () => {
    await testDb().execute(
      sql`insert into similarity_checks (id, user_id, title_checked, keywords_checked, overall, band, matches, rules_version, created_at) values ('chk_1','u','t','{}',10,'original','[]',1,now())`
    )
    await expect(
      testDb().execute(sql`update similarity_checks set overall = 0`)
    ).rejects.toThrow(/append-only/)
  })
})
```

Create `src/server/__tests__/seed.ts` with `seedInstitute(db, { id = "ins_ipmr", code = "IPMR", stage = "live" } = {})` (also inserts program `prg_dpt` code `DPT`), `seedStudent(db, userId, { detailsDone = true, instituteId = "ins_ipmr" } = {})` (profile, student membership, student row with academic details and `detailsCompletedAt` when `detailsDone`), `seedSupervisor(db, userId, { instituteId = "ins_ipmr", places = 8 } = {})`, and `viewerFor(userId, memberships)`. Later plans reuse it.

- [x] **Step 2: Run it and see it fail** → FAIL.

- [x] **Step 3: Write the schema and migrations**, run `bun run db:generate`, then `bunx drizzle-kit generate --custom --name research_indexes` with the SQL above. Add `"chk"`, `"sreq"`, `"evt"` usages (already in `IdPrefix`). In `listInstitutes` (plan 03) add the approved research count join.

- [x] **Step 4: Run and commit**

```bash
git add -A && git commit -m "feat(research): research, checks, supervision requests, events, trigram and vector indexes"
```

---

### Task 2: Scoring and Research ID in the domain

**Files:**

- Create: `src/domain/scoring.ts`, `src/domain/research.ts`
- Test: `src/domain/__tests__/scoring.test.ts`, `src/domain/__tests__/research.test.ts`

**Interfaces:**

- Produces:
  - `type Candidate = { id: string; title: string; titleNorm: string; researchCode: string | null; year: number | null; programCode: string | null; instituteCode: string; supervisorName: string | null; source: "submitted" | "archive"; wording: number /* 0..1 trigram similarity */; cosine: number | null }`
  - `type MatchView = { id: string; title: string; researchCode: string | null; year: number | null; program: string | null; institute: string; supervisor: string | null; exact: number; wording: number; meaning: number; score: number }`
  - `meaningScore(cos: number | null, floor: number, ceil: number): number`
  - `scoreCandidates(titleNorm: string, cands: Candidate[], rules: Pick<UniversityRules, "warnAt" | "blockAt" | "meaningFloor" | "meaningCeil">): { overall: number; band: Band; matches: MatchView[] }` — matches sorted by score desc, then year desc; top 5.
  - `RESEARCH_STAGES`, `type Stage`, `ACTIVE_STAGES`, `COMPARED_STAGES`, `canTransition(from: Stage, to: Stage): boolean`
  - `researchInput(rules)` → zod schema `{ title, keywords, abstract, programId? }`
  - `formatResearchId(instituteCode: string, programCode: string, year: number, n: number): string`

- [x] **Step 1: Write the failing tests**

`src/domain/__tests__/scoring.test.ts`:

```ts
import { describe, expect, it } from "vitest"
import { meaningScore, scoreCandidates } from "@/domain/scoring"
import type { Candidate } from "@/domain/scoring"

const rules = { warnAt: 50, blockAt: 80, meaningFloor: 0.55, meaningCeil: 0.92 }
const c = (over: Partial<Candidate>): Candidate => ({
  id: "r",
  title: "T",
  titleNorm: "t",
  researchCode: null,
  year: 2021,
  programCode: "DPT",
  instituteCode: "IPMR",
  supervisorName: null,
  source: "submitted",
  wording: 0,
  cosine: null,
  ...over,
})

describe("meaningScore", () => {
  it("maps cosine onto 0..100 between floor and ceiling", () => {
    expect(meaningScore(0.55, 0.55, 0.92)).toBe(0)
    expect(meaningScore(0.92, 0.55, 0.92)).toBe(100)
    expect(meaningScore(0.735, 0.55, 0.92)).toBe(50)
    expect(meaningScore(0.2, 0.55, 0.92)).toBe(0)
    expect(meaningScore(null, 0.55, 0.92)).toBe(0)
  })
})

describe("scoreCandidates", () => {
  it("takes the highest of the three layers for each candidate", () => {
    const r = scoreCandidates(
      "core stability nurses low back pain",
      [
        c({ id: "a", wording: 0.84, cosine: 0.9 }),
        c({ id: "b", wording: 0.3, cosine: 0.6 }),
      ],
      rules
    )
    expect(r.matches[0]).toMatchObject({
      id: "a",
      wording: 84,
      meaning: 95,
      exact: 0,
      score: 95,
    })
    expect(r.overall).toBe(95)
    expect(r.band).toBe("blocked")
  })
  it("scores an exact normalised title as 100", () => {
    const r = scoreCandidates(
      "core stability nurses",
      [c({ id: "x", titleNorm: "core stability nurses", wording: 1 })],
      rules
    )
    expect(r.matches[0]).toMatchObject({ exact: 100, score: 100 })
  })
  it("is original with no candidates", () => {
    expect(scoreCandidates("x", [], rules)).toEqual({
      overall: 0,
      band: "original",
      matches: [],
    })
  })
  it("keeps the top five, newest first on ties", () => {
    const many = Array.from({ length: 8 }, (_, i) =>
      c({ id: `r${i}`, wording: 0.6, year: 2015 + i })
    )
    const r = scoreCandidates("t2", many, rules)
    expect(r.matches.map((m) => m.id)).toEqual(["r7", "r6", "r5", "r4", "r3"])
    expect(r.band).toBe("review")
  })
})
```

`src/domain/__tests__/research.test.ts`:

```ts
import { describe, expect, it } from "vitest"
import {
  canTransition,
  formatResearchId,
  researchInput,
} from "@/domain/research"
import { DEFAULT_RULES } from "@/domain/rules"

describe("research domain", () => {
  it("formats Research IDs with at least three digits", () => {
    expect(formatResearchId("IPMR", "DPT", 2026, 45)).toBe("IPMR-DPT-2026-045")
    expect(formatResearchId("IPMR", "DPT", 2026, 1045)).toBe(
      "IPMR-DPT-2026-1045"
    )
  })
  it("allows only the defined stage changes", () => {
    expect(canTransition("draft", "awaiting_supervisor")).toBe(true)
    expect(canTransition("awaiting_supervisor", "accepted")).toBe(true)
    expect(canTransition("awaiting_supervisor", "draft")).toBe(true) // declined or withdrawn request
    expect(canTransition("accepted", "title_approved")).toBe(true)
    expect(canTransition("revision", "accepted")).toBe(true) // student resends after revision
    expect(canTransition("title_approved", "draft")).toBe(false)
    expect(canTransition("draft", "title_approved")).toBe(false)
  })
  it("validates keywords against the rules", () => {
    const s = researchInput(DEFAULT_RULES)
    const ok = {
      title:
        "Effect of core stability exercises on chronic low back pain in nurses",
      keywords: ["low back pain", "nurses", "core stability"],
      abstract:
        "A randomised trial in three Peshawar hospitals comparing core stability with routine physiotherapy.",
    }
    expect(s.safeParse(ok).success).toBe(true)
    expect(s.safeParse({ ...ok, keywords: ["a1", "a1", "b2"] }).success).toBe(
      false
    )
    expect(s.safeParse({ ...ok, keywords: ["one", "two"] }).success).toBe(false)
  })
})
```

- [x] **Step 2: Run them and see them fail** → FAIL.

- [x] **Step 3: Write the code**

`src/domain/scoring.ts`:

```ts
import { bandFor } from "./similarity-bands"
import type { Band } from "./similarity-bands"
import type { UniversityRules } from "./rules"

export type Candidate = {
  id: string
  title: string
  titleNorm: string
  researchCode: string | null
  year: number | null
  programCode: string | null
  instituteCode: string
  supervisorName: string | null
  source: "submitted" | "archive"
  wording: number
  cosine: number | null
}
export type MatchView = {
  id: string
  title: string
  researchCode: string | null
  year: number | null
  program: string | null
  institute: string
  supervisor: string | null
  exact: number
  wording: number
  meaning: number
  score: number
}

export function meaningScore(
  cos: number | null,
  floor: number,
  ceil: number
): number {
  if (cos === null || Number.isNaN(cos)) return 0
  const t = Math.min(1, Math.max(0, (cos - floor) / (ceil - floor)))
  return Math.round(t * 100)
}

export function scoreCandidates(
  titleNorm: string,
  cands: Candidate[],
  rules: Pick<
    UniversityRules,
    "warnAt" | "blockAt" | "meaningFloor" | "meaningCeil"
  >
): { overall: number; band: Band; matches: MatchView[] } {
  const all = cands.map<MatchView>((c) => {
    const exact = c.titleNorm === titleNorm ? 100 : 0
    const wording = Math.round(Math.min(1, Math.max(0, c.wording)) * 100)
    const meaning = meaningScore(
      c.cosine,
      rules.meaningFloor,
      rules.meaningCeil
    )
    return {
      id: c.id,
      title: c.title,
      researchCode: c.researchCode,
      year: c.year,
      program: c.programCode,
      institute: c.instituteCode,
      supervisor: c.supervisorName,
      exact,
      wording,
      meaning,
      score: Math.max(exact, wording, meaning),
    }
  })
  all.sort((a, b) => b.score - a.score || (b.year ?? 0) - (a.year ?? 0))
  const overall = all[0]?.score ?? 0
  return { overall, band: bandFor(overall, rules), matches: all.slice(0, 5) }
}
```

`src/domain/research.ts`:

```ts
import { z } from "zod"
import type { UniversityRules } from "./rules"

export const RESEARCH_STAGES = [
  "draft",
  "awaiting_supervisor",
  "accepted",
  "revision",
  "title_approved",
  "rejected",
  "withdrawn",
  "completed",
] as const
export type Stage = (typeof RESEARCH_STAGES)[number]
export const ACTIVE_STAGES: Stage[] = [
  "draft",
  "awaiting_supervisor",
  "accepted",
  "revision",
  "title_approved",
]
export const COMPARED_STAGES: Stage[] = [
  "awaiting_supervisor",
  "accepted",
  "revision",
  "title_approved",
  "completed",
]

const NEXT: Record<Stage, Stage[]> = {
  draft: ["awaiting_supervisor", "withdrawn"],
  awaiting_supervisor: ["accepted", "draft", "withdrawn"],
  accepted: ["title_approved", "revision", "rejected", "withdrawn"],
  revision: ["accepted", "withdrawn"],
  title_approved: ["completed"],
  rejected: [],
  withdrawn: [],
  completed: [],
}
export const canTransition = (from: Stage, to: Stage) => NEXT[from].includes(to)

export const formatResearchId = (
  inst: string,
  prog: string,
  year: number,
  n: number
) => `${inst}-${prog}-${year}-${String(n).padStart(3, "0")}`

export const researchInput = (
  rules: Pick<UniversityRules, "keywordsMin" | "keywordsMax">
) =>
  z.object({
    title: z
      .string()
      .trim()
      .min(10, "Use at least 10 characters.")
      .max(300, "Use at most 300 characters."),
    keywords: z
      .array(
        z
          .string()
          .trim()
          .min(2, "Each keyword needs at least 2 characters.")
          .max(40)
      )
      .min(rules.keywordsMin, `Add at least ${rules.keywordsMin} keywords.`)
      .max(rules.keywordsMax, `Use at most ${rules.keywordsMax} keywords.`)
      .refine(
        (k) => new Set(k.map((x) => x.toLowerCase())).size === k.length,
        "Each keyword only once."
      ),
    abstract: z
      .string()
      .trim()
      .min(50, "Write at least 50 characters.")
      .max(2000, "Use at most 2,000 characters."),
  })
```

- [x] **Step 4: Run and commit**

Run: `bunx vitest run src/domain` → PASS.

```bash
git add -A && git commit -m "feat(domain): similarity scoring, research stages, Research ID format"
```

---

### Task 3: The check query and the check service

**Files:**

- Create: `src/server/repos/similarity.server.ts`, `src/server/services/check.server.ts`
- Test: `src/server/services/__tests__/check.db.test.ts`

**Interfaces:**

- Produces:
  - `findCandidates(ex, input: { titleNorm: string; embedding: number[] | null; excludeId: string | null }): Promise<Candidate[]>`
  - `embeddingText(title: string, keywords: string[]): string` → `"${title}. ${keywords.join(", ")}"`
  - `runCheck(deps, viewer, input: { researchId: string | null; title: string; keywords: string[] }): Promise<{ checkId: string; overall: number; band: Band; matches: MatchView[]; rulesVersion: number }>` — stores the check; when `researchId` is set, the viewer must be a member of that research and `research.latestCheckId` is updated.
  - `testTitle(deps, viewer, input: { title; keywords })` — same, `researchId: null`, allowed for any signed-in student (including limited ones).

- [x] **Step 1: Write the failing test**

`src/server/services/__tests__/check.db.test.ts`:

```ts
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { testDeps } from "@/server/__tests__/deps"
import { seedInstitute, seedStudent, viewerFor } from "@/server/__tests__/seed"
import { research, similarityChecks } from "@/server/db/schema.server"
import { runCheck } from "@/server/services/check.server"
import { embeddingText } from "@/server/repos/similarity.server"
import { normaliseTitle } from "@/domain/text"
import { fakeEmbedder } from "@/server/ai/fake-embedder.server"

afterAll(closeTestDb)
beforeEach(async () => {
  await resetTestDb([
    "similarity_checks",
    "research",
    "students",
    "memberships",
    "profiles",
    "programs",
    "institutes",
  ])
  await seedInstitute(testDb())
  await seedStudent(testDb(), "usr_ayesha")
})

async function addRecord(
  id: string,
  title: string,
  stage: "draft" | "title_approved" | "rejected",
  source: "submitted" | "archive" = "submitted"
) {
  const keywords = ["low back pain", "nurses", "exercise"]
  const [embedding] = await fakeEmbedder().embed([
    embeddingText(title, keywords),
  ])
  await testDb()
    .insert(research)
    .values({
      id,
      source,
      instituteId: "ins_ipmr",
      programId: "prg_dpt",
      leadStudentId: null,
      title,
      titleNorm: normaliseTitle(title),
      keywords,
      abstract: "x".repeat(60),
      stage,
      embedding,
      embeddingModel: "fake",
      year: 2021,
      researchCode:
        stage === "title_approved" ? `IPMR-DPT-2021-0${id.slice(-2)}` : null,
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
}

describe("runCheck", () => {
  it("finds a near-identical approved title and blocks it", async () => {
    await addRecord(
      "res_a01",
      "Effect of core stability exercises on chronic non-specific low back pain among nurses",
      "title_approved"
    )
    const t = testDeps()
    const r = await runCheck(
      t.deps,
      viewerFor("usr_ayesha", [{ role: "student", instituteId: "ins_ipmr" }]),
      {
        researchId: null,
        title:
          "Effect of core stability exercise on chronic low back pain among nurses",
        keywords: ["low back pain", "nurses", "exercise"],
      }
    )
    expect(r.band).toBe("blocked")
    expect(r.matches[0]?.id).toBe("res_a01")
    expect(r.matches[0]?.wording).toBeGreaterThan(75)
  })
  it("includes archive records and ignores drafts and rejected ones", async () => {
    await addRecord(
      "res_d01",
      "Core stability exercises for low back pain in nurses",
      "draft"
    )
    await addRecord(
      "res_r01",
      "Core stability exercises for low back pain in nurses of Peshawar",
      "rejected"
    )
    await addRecord(
      "res_x01",
      "Core stability exercises for low back pain in hospital nurses",
      "title_approved",
      "archive"
    )
    const t = testDeps()
    const r = await runCheck(
      t.deps,
      viewerFor("usr_ayesha", [{ role: "student", instituteId: "ins_ipmr" }]),
      {
        researchId: null,
        title: "Core stability exercises for low back pain in nurses",
        keywords: ["low back pain", "nurses", "exercise"],
      }
    )
    expect(r.matches.map((m) => m.id)).toEqual(["res_x01"])
  })
  it("calls an unrelated title original and stores every check", async () => {
    await addRecord(
      "res_a02",
      "Prevalence of dental anxiety among school children in Swat",
      "title_approved"
    )
    const t = testDeps()
    const r = await runCheck(
      t.deps,
      viewerFor("usr_ayesha", [{ role: "student", instituteId: "ins_ipmr" }]),
      {
        researchId: null,
        title:
          "Reliability of the Urdu Oswestry Disability Index in cardiac rehabilitation",
        keywords: ["oswestry", "urdu", "reliability"],
      }
    )
    expect(r.band).toBe("original")
    expect((await testDb().select().from(similarityChecks)).length).toBe(1)
  })
})
```

- [x] **Step 2: Run it and see it fail** → FAIL.

- [x] **Step 3: Write the query**

`src/server/repos/similarity.server.ts`:

```ts
import { sql } from "drizzle-orm"
import type { Executor } from "../db/client.server"
import type { Candidate } from "@/domain/scoring"

export const embeddingText = (title: string, keywords: string[]) =>
  `${title.trim()}. ${keywords.join(", ")}`
const vec = (v: number[]) => `[${v.map((x) => x.toFixed(6)).join(",")}]`

/** Top 20 by trigram wording ∪ top 20 by meaning, over the compared set. Run inside a transaction (set_config is local). */
export async function findCandidates(
  ex: Executor,
  input: {
    titleNorm: string
    embedding: number[] | null
    excludeId: string | null
  }
): Promise<Candidate[]> {
  await ex.execute(
    sql`select set_config('pg_trgm.similarity_threshold', '0.3', true)`
  )
  const compared = sql`(r.source = 'archive' or r.stage in ('awaiting_supervisor','accepted','revision','title_approved','completed')) and (${input.excludeId}::text is null or r.id <> ${input.excludeId})`
  const e = input.embedding ? vec(input.embedding) : null
  const rows = await ex.execute<{
    id: string
    title: string
    title_norm: string
    research_code: string | null
    year: number | null
    program_code: string | null
    program_label: string | null
    institute_code: string
    supervisor_name: string | null
    source: "submitted" | "archive"
    wording: number
    cosine: number | null
  }>(sql`
    with wording as (
      select r.id from research r where r.title_norm % ${input.titleNorm} and ${compared}
      order by similarity(r.title_norm, ${input.titleNorm}) desc limit 20
    ),
    meaning as (
      select r.id from research r where ${e}::text is not null and r.embedding is not null and ${compared}
      order by r.embedding <=> ${e}::vector limit 20
    ),
    ids as (select id from wording union select id from meaning)
    select r.id, r.title, r.title_norm, r.research_code, r.year, p.code as program_code, r.program_label, i.code as institute_code,
           coalesce(sp.full_name, r.supervisor_name) as supervisor_name, r.source,
           similarity(r.title_norm, ${input.titleNorm}) as wording,
           case when ${e}::text is null or r.embedding is null then null else 1 - (r.embedding <=> ${e}::vector) end as cosine
    from ids join research r on r.id = ids.id
    join institutes i on i.id = r.institute_id
    left join programs p on p.id = r.program_id
    left join profiles sp on sp.id = r.supervisor_id`)
  return rows.rows.map((r) => ({
    id: r.id,
    title: r.title,
    titleNorm: r.title_norm,
    researchCode: r.research_code,
    year: r.year,
    programCode: r.program_code ?? r.program_label,
    instituteCode: r.institute_code,
    supervisorName: r.supervisor_name,
    source: r.source,
    wording: Number(r.wording),
    cosine: r.cosine === null ? null : Number(r.cosine),
  }))
}
```

- [x] **Step 4: Write the service**

`src/server/services/check.server.ts`:

```ts
import { eq } from "drizzle-orm"
import type { Deps } from "../deps.server"
import { research, similarityChecks } from "../db/schema.server"
import { embeddingText, findCandidates } from "../repos/similarity.server"
import { readRules } from "./rules.server"
import { isResearchMember } from "../repos/research.server"
import { hasRole } from "@/domain/authz"
import type { Viewer } from "@/domain/authz"
import { newId } from "@/domain/ids"
import { scoreCandidates } from "@/domain/scoring"
import { normaliseTitle } from "@/domain/text"
import { AppError } from "@/lib/app-error"

export async function runCheck(
  deps: Deps,
  viewer: Viewer,
  input: { researchId: string | null; title: string; keywords: string[] }
) {
  if (!hasRole(viewer, "student"))
    throw new AppError("FORBIDDEN", "Only students check titles.")
  if (
    input.researchId &&
    !(await isResearchMember(deps.db, input.researchId, viewer.userId))
  )
    throw new AppError("FORBIDDEN", "You do not have access to this research.")
  const title = input.title.trim()
  if (title.length < 10)
    throw new AppError("VALIDATION", "Use at least 10 characters.", {
      title: "Use at least 10 characters.",
    })
  const { rules, version } = await readRules(deps)
  const titleNorm = normaliseTitle(title)
  let embedding: number[] | null = null
  try {
    ;[embedding] = (await deps.ports.embedder.embed([
      embeddingText(title, input.keywords),
    ])) as [number[]]
  } catch (e) {
    // The meaning layer is skipped, never the whole check. The stored check records it.
    console.error("[check] embedding failed:", e)
  }
  return deps.db.transaction(async (tx) => {
    const cands = await findCandidates(tx, {
      titleNorm,
      embedding,
      excludeId: input.researchId,
    })
    const scored = scoreCandidates(titleNorm, cands, rules)
    const checkId = newId("chk")
    await tx.insert(similarityChecks).values({
      id: checkId,
      researchId: input.researchId,
      userId: viewer.userId,
      titleChecked: title,
      keywordsChecked: input.keywords,
      overall: scored.overall,
      band: scored.band,
      matches: scored.matches,
      rulesVersion: version,
      meaningSkipped: embedding === null,
      createdAt: new Date(),
    })
    if (input.researchId)
      await tx
        .update(research)
        .set({ latestCheckId: checkId, updatedAt: new Date() })
        .where(eq(research.id, input.researchId))
    return {
      checkId,
      ...scored,
      rulesVersion: version,
      meaningSkipped: embedding === null,
    }
  })
}

export const testTitle = (
  deps: Deps,
  viewer: Viewer,
  input: { title: string; keywords: string[] }
) => runCheck(deps, viewer, { researchId: null, ...input })
```

Add `meaningSkipped boolean not null default false` to `similarity_checks` (migration). When `meaningSkipped` is true the report shows a small notice: "The meaning check was not available just now. Wording was checked; check again before you send."

`isResearchMember(ex, researchId, userId)` in `src/server/repos/research.server.ts`: true if `lead_student_id = userId` (plan 05 extends it to joined co-authors).

- [x] **Step 5: Run and commit**

Run: `bun run test:db` → PASS.

```bash
git add -A && git commit -m "feat(check): three-layer duplication check with trigram and vector candidates"
```

---

### Task 4: Calibrate the meaning layer

**Files:**

- Create: `scripts/calibrate-meaning.ts`, `docs/calibration/README.md`, `docs/calibration/pairs.example.csv`
- Test: `scripts/__tests__/calibrate.test.ts` (the pure part)

**Interfaces:**

- Produces: `bestThresholds(pairs: { cos: number; label: "same" | "similar" | "different" }[]): { floor: number; ceil: number; accuracy: number }` — searches floor and ceil on a 0.01 grid (floor 0.30–0.80, ceil floor+0.05–0.99) maximising the share of pairs whose meaning score falls in the right band (same ≥ 80, similar 50–79, different < 50).
- The script reads `docs/calibration/pairs.csv` (`title_a,keywords_a,title_b,keywords_b,label`), embeds both sides through the Workers AI REST API (`POST https://api.cloudflare.com/client/v4/accounts/{CF_ACCOUNT_ID}/ai/run/@cf/baai/bge-m3`, `Authorization: Bearer {CF_AI_TOKEN}`, body `{ "text": [..] }`), prints the confusion table, the best constants, and the exact rule change to make in `/kmu/rules`.

- [x] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest"
import { bestThresholds } from "../calibrate-meaning"

describe("bestThresholds", () => {
  it("separates clearly labelled pairs", () => {
    const pairs = [
      ...Array.from({ length: 10 }, (_, i) => ({
        cos: 0.93 + i * 0.005,
        label: "same" as const,
      })),
      ...Array.from({ length: 10 }, (_, i) => ({
        cos: 0.78 + i * 0.005,
        label: "similar" as const,
      })),
      ...Array.from({ length: 10 }, (_, i) => ({
        cos: 0.4 + i * 0.02,
        label: "different" as const,
      })),
    ]
    const r = bestThresholds(pairs)
    expect(r.accuracy).toBeGreaterThanOrEqual(0.9)
    expect(r.floor).toBeLessThan(r.ceil)
  })
})
```

- [x] **Step 2: Run, implement, pass.** The pure function imports `meaningScore` from `@/domain/scoring`; the script part is guarded by `if (import.meta.main)`.

- [x] **Step 3: Write the calibration guide** (`docs/calibration/README.md`): how to build 50 pairs from IPMR's archive with Prof. Sajida (15 "same study, reworded", 15 "similar topic, different study", 20 "different"), how to run the script, and that the result is applied through the rules page with the note "Calibrated on <date> with <n> pairs, accuracy <x>%". Commit `pairs.example.csv` with 6 made-up rows showing the format.

- [x] **Step 4: Commit**

```bash
git add -A && git commit -m "feat(check): calibration script for the meaning layer"
```

---

### Task 5: Drafts, sending and Research ID issuance

**Files:**

- Modify: `src/server/repos/research.server.ts`
- Create: `src/server/services/research.server.ts`, `src/server/services/research-id.server.ts`, `src/server/jobs/research.jobs.server.ts`
- Test: `src/server/services/__tests__/research.db.test.ts`

**Interfaces:**

- Produces:
  - `saveDraft(deps, viewer, input: { researchId?: string; title; keywords; abstract; expectedVersion?: number }): Promise<{ researchId: string; version: number }>` — student only; creates the draft at the student's institute and program, or updates it (draft or revision stage only; optimistic `expectedVersion` → `CONFLICT` "Someone else changed this research. Reload to see the latest."); records a `research_events` row `created` or `edited` with the changed fields.
  - `supervisorOptions(deps, viewer)`: supervisors of the student's institute `{ userId, name, designation, expertise, placesLeft, full }[]`, sorted by name; `placesLeft = placesPerSession - acceptedThisYear`.
  - `sendToSupervisor(deps, viewer, { researchId, supervisorId }): Promise<{ requestId: string }>` — checks: student's academic details complete, institute live, research in `draft` or (after a decline) back in `draft`, latest check exists and was made on the current title and keywords (otherwise runs a fresh check first), supervisor belongs to the institute, is active, not full; creates the request, stage → `awaiting_supervisor`, event, email job to the supervisor, `embed_research` job.
  - `withdrawRequest(deps, viewer, researchId)` → stage back to `draft`, request `withdrawn`.
  - `resendAfterRevision(deps, viewer, researchId)` → requires a fresh check; stage `revision` → `accepted`; event; email to the supervisor.
  - `issueResearchId(tx, research: { id; instituteId; programId }, at: Date): Promise<string>`.
  - Job `embed_research` `{ researchId }`: embeds title + keywords and stores `embedding`, `embeddingModel`.

- [x] **Step 1: Write the failing tests**

`src/server/services/__tests__/research.db.test.ts`:

```ts
import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { testDeps } from "@/server/__tests__/deps"
import {
  seedInstitute,
  seedStudent,
  seedSupervisor,
  viewerFor,
} from "@/server/__tests__/seed"
import {
  research,
  supervisionRequests,
  institutes,
  programs,
} from "@/server/db/schema.server"
import { saveDraft, sendToSupervisor } from "@/server/services/research.server"
import { issueResearchId } from "@/server/services/research-id.server"
import { drainPendingJobs } from "@/server/jobs/jobs.server"

afterAll(closeTestDb)
beforeEach(async () => {
  await resetTestDb([
    "research_events",
    "similarity_checks",
    "supervision_requests",
    "research",
    "supervisors",
    "students",
    "memberships",
    "profiles",
    "programs",
    "institutes",
    "jobs_outbox",
    "counters",
    "audit_log",
  ])
  await seedInstitute(testDb())
  await seedStudent(testDb(), "usr_ayesha")
  await seedSupervisor(testDb(), "usr_farah")
})
const ayesha = viewerFor("usr_ayesha", [
  { role: "student", instituteId: "ins_ipmr" },
])
const idea = {
  title:
    "Effect of core stabilization exercise on chronic low back pain in night-shift nurses",
  keywords: ["low back pain", "nurses", "core stability"],
  abstract:
    "A randomised trial in three Peshawar hospitals comparing core stabilisation with routine physiotherapy over eight weeks.",
}

describe("drafts and sending", () => {
  it("saves a draft and sends it to a supervisor with an email and an embedding job", async () => {
    const t = testDeps()
    const { researchId } = await saveDraft(t.deps, ayesha, idea)
    await sendToSupervisor(t.deps, ayesha, {
      researchId,
      supervisorId: "usr_farah",
    })
    const [r] = await testDb()
      .select()
      .from(research)
      .where(eq(research.id, researchId))
    expect(r?.stage).toBe("awaiting_supervisor")
    expect(r?.latestCheckId).toBeTruthy()
    await drainPendingJobs(testDb(), t.deps.ports, {
      olderThanMs: 0,
      limit: 10,
    })
    expect(t.mailer.outbox[0]?.to).toBe("usr_farah@example.com")
    const [after] = await testDb()
      .select({ e: research.embedding })
      .from(research)
      .where(eq(research.id, researchId))
    expect(after?.e).toHaveLength(1024)
  })
  it("refuses to send before the student has entered academic details", async () => {
    await seedStudent(testDb(), "usr_hamza", { detailsDone: false })
    const t = testDeps()
    const hamza = viewerFor("usr_hamza", [
      { role: "student", instituteId: "ins_ipmr" },
    ])
    const { researchId } = await saveDraft(t.deps, hamza, idea)
    await expect(
      sendToSupervisor(t.deps, hamza, { researchId, supervisorId: "usr_farah" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })
  it("refuses a supervisor whose places are full", async () => {
    await seedSupervisor(testDb(), "usr_full", { places: 0 })
    const t = testDeps()
    const { researchId } = await saveDraft(t.deps, ayesha, idea)
    await expect(
      sendToSupervisor(t.deps, ayesha, { researchId, supervisorId: "usr_full" })
    ).rejects.toMatchObject({ code: "VALIDATION" })
  })
  it("refuses a stale version", async () => {
    const t = testDeps()
    const { researchId, version } = await saveDraft(t.deps, ayesha, idea)
    await saveDraft(t.deps, ayesha, {
      ...idea,
      researchId,
      expectedVersion: version,
      title: idea.title + " a",
    })
    await expect(
      saveDraft(t.deps, ayesha, {
        ...idea,
        researchId,
        expectedVersion: version,
      })
    ).rejects.toMatchObject({ code: "CONFLICT" })
  })
})

describe("issueResearchId", () => {
  it("numbers per program and year, and locks the codes", async () => {
    const at = new Date("2026-11-28T06:00:00Z")
    const ids = await testDb().transaction(async (tx) => [
      await issueResearchId(
        tx,
        { id: "r1", instituteId: "ins_ipmr", programId: "prg_dpt" },
        at
      ),
      await issueResearchId(
        tx,
        { id: "r2", instituteId: "ins_ipmr", programId: "prg_dpt" },
        at
      ),
    ])
    expect(ids).toEqual(["IPMR-DPT-2026-001", "IPMR-DPT-2026-002"])
    const [i] = await testDb().select().from(institutes)
    const [p] = await testDb().select().from(programs)
    expect(i?.codeLockedAt).not.toBeNull()
    expect(p?.codeLockedAt).not.toBeNull()
  })
})
```

- [x] **Step 2: Run them and see them fail** → FAIL.

- [x] **Step 3: Implement**

`src/server/services/research-id.server.ts`:

```ts
import { and, eq, isNull } from "drizzle-orm"
import type { Tx } from "../db/client.server"
import { institutes, programs } from "../db/schema.server"
import { nextCounter } from "../repos/counters.server"
import { karachiYear } from "@/domain/dates"
import { formatResearchId } from "@/domain/research"
import { AppError } from "@/lib/app-error"

/** The only place Research IDs are made. Call inside the approval transaction. */
export async function issueResearchId(
  tx: Tx,
  r: { id: string; instituteId: string; programId: string | null },
  at: Date
): Promise<string> {
  if (!r.programId)
    throw new AppError(
      "VALIDATION",
      "This research has no program, so it cannot get a Research ID."
    )
  const [i] = await tx
    .select({ code: institutes.code })
    .from(institutes)
    .where(eq(institutes.id, r.instituteId))
  const [p] = await tx
    .select({ code: programs.code })
    .from(programs)
    .where(eq(programs.id, r.programId))
  if (!i || !p)
    throw new AppError("NOT_FOUND", "Institute or program not found.")
  const year = karachiYear(at)
  const n = await nextCounter(tx, `RID:${r.instituteId}:${r.programId}:${year}`)
  await tx
    .update(institutes)
    .set({ codeLockedAt: at })
    .where(
      and(eq(institutes.id, r.instituteId), isNull(institutes.codeLockedAt))
    )
  await tx
    .update(programs)
    .set({ codeLockedAt: at })
    .where(and(eq(programs.id, r.programId), isNull(programs.codeLockedAt)))
  return formatResearchId(i.code, p.code, year, n)
}
```

`saveDraft`, `sendToSupervisor`, `withdrawRequest`, `resendAfterRevision` in `src/server/services/research.server.ts` per the interfaces. Key queries in `research.server.ts` repo:

```ts
/** Research the supervisor accepted this calendar year (Karachi) and that is still alive. Groups count once (one row). */
export async function acceptedThisYear(
  ex: Executor,
  supervisorId: string,
  now: Date
): Promise<number> {
  const y = karachiYear(now)
  const r = await ex.execute<{ n: number }>(sql`
    select count(*)::int as n from research
    where supervisor_id = ${supervisorId} and accepted_at is not null
      and extract(year from accepted_at at time zone 'Asia/Karachi') = ${y}
      and stage not in ('rejected','withdrawn')`)
  return r.rows[0]?.n ?? 0
}
```

`src/server/jobs/research.jobs.server.ts` registers `embed_research` (read title and keywords, `ports.embedder.embed`, update `embedding` and `embeddingModel = "@cf/baai/bge-m3"`) and is imported from `register-all.server.ts`. Email template `newSupervisionRequest({ supervisorName, studentName, title, band, score, link })`: subject "New supervision request from {student}".

- [x] **Step 4: Run and commit**

```bash
git add -A && git commit -m "feat(research): drafts, sending to a supervisor, places, Research ID issuance"
```

---

### Task 6: Supervisor decisions

**Files:**

- Create: `src/server/services/supervision.server.ts`
- Test: `src/server/services/__tests__/supervision.db.test.ts`

**Interfaces:**

- Produces:
  - `requestsInbox(deps, viewer, { status: "pending" | "decided" })`: `{ requestId, researchId, student: { name, program, semester, enrollmentNo }, title, band, score, when, keywords, group?: { size, names } }[]`, oldest first for pending.
  - `requestDetail(deps, viewer, requestId)`: research, the student's academic details (name, institute, program, semester, batch, enrollment and registration numbers, mobile, email), a 5-minute presigned URL for the student card photo if there is one, `toConfirm: { studentId, name, confirmedAt: Date | null }[]`, the latest check with matches, history events.
  - `studentsToConfirm(ex, researchId): Promise<string[]>` in `research.server.ts` repo: the lead's user id (plan 05 extends it to joined co-authors).
  - `confirmStudent(deps, viewer, { requestId, studentId })`: the supervisor of a `pending` request only, and `studentId` must be in `studentsToConfirm`; inserts the `supervision_confirmations` row (`on conflict do nothing`, so twice is harmless); sets `students.firstConfirmedAt` and `firstConfirmedBy` if still null; event `student_confirmed` with the student id; audit `student.confirmed`.
  - `acceptRequest(deps, viewer, requestId)`: the supervisor of the request only; refuses with `VALIDATION` "Confirm every student first." while any id from `studentsToConfirm` has no confirmation row; refuses when full; request `accepted`, research `accepted`, `supervisorId`, `acceptedAt`; event; email to the student "Dr. {name} accepted your request".
  - `declineRequest(deps, viewer, requestId, reason (10–500))`: request `declined`, research back to `draft`; email with the reason.
  - `approveTitle(deps, viewer, { researchId, allowBlocked?: boolean; permissionReason?: string })`: research's supervisor only, stage `accepted`; if the latest check's band is `blocked`, `allowBlocked` must be true and `permissionReason` 20–500 characters, stored in `research.permission` and an event `permission_granted`; issues the Research ID; stage `title_approved`, `approvedAt`, `year`; email "Your title is approved: {ID}"; enqueues `embed_research`.
  - `askRevision(deps, viewer, { researchId, note (10–1000) })`: stage `revision`, `revisionNote`; email.
  - `rejectTitle(deps, viewer, { researchId, note (10–1000) })`: stage `rejected`, `rejectNote`; email. The student can start a new research.

- [x] **Step 1: Write the failing tests**

```ts
// setup as in research.db.test.ts (also import `students` from the schema and `confirmStudent` from the service), plus helper sentResearch(t) that saves a draft and sends it to usr_farah, returning { researchId, requestId }
const farah = viewerFor("usr_farah", [
  { role: "supervisor", instituteId: "ins_ipmr" },
])
const other = viewerFor("usr_other", [
  { role: "supervisor", instituteId: "ins_ipmr" },
])

it("accepts, then approves and issues the Research ID", async () => {
  const t = testDeps()
  const { researchId, requestId } = await sentResearch(t)
  await confirmStudent(t.deps, farah, { requestId, studentId: "usr_ayesha" })
  await acceptRequest(t.deps, farah, requestId)
  await approveTitle(t.deps, farah, { researchId })
  const [r] = await testDb()
    .select()
    .from(research)
    .where(eq(research.id, researchId))
  expect(r).toMatchObject({ stage: "title_approved" })
  expect(r?.researchCode).toMatch(/^IPMR-DPT-\d{4}-001$/)
})

it("only the chosen supervisor can confirm or decide", async () => {
  const t = testDeps()
  const { requestId } = await sentResearch(t)
  await expect(
    confirmStudent(t.deps, other, { requestId, studentId: "usr_ayesha" })
  ).rejects.toMatchObject({ code: "FORBIDDEN" })
  await expect(acceptRequest(t.deps, other, requestId)).rejects.toMatchObject({
    code: "FORBIDDEN",
  })
})

it("needs the student confirmed before accepting, and remembers the first confirmation", async () => {
  const t = testDeps()
  const { requestId } = await sentResearch(t)
  await expect(acceptRequest(t.deps, farah, requestId)).rejects.toMatchObject({
    code: "VALIDATION",
  })
  await confirmStudent(t.deps, farah, { requestId, studentId: "usr_ayesha" })
  await acceptRequest(t.deps, farah, requestId)
  const [s] = await testDb()
    .select()
    .from(students)
    .where(eq(students.userId, "usr_ayesha"))
  expect(s).toMatchObject({ firstConfirmedBy: "usr_farah" })
})

it("needs explicit permission and a reason to approve a blocked title", async () => {
  const t = testDeps()
  await addApprovedRecord(
    "Effect of core stabilization exercise on chronic low back pain in night-shift nurses"
  ) // identical title already approved
  const { researchId, requestId } = await sentResearch(t)
  await confirmStudent(t.deps, farah, { requestId, studentId: "usr_ayesha" })
  await acceptRequest(t.deps, farah, requestId)
  await expect(
    approveTitle(t.deps, farah, { researchId })
  ).rejects.toMatchObject({ code: "VALIDATION" })
  await expect(
    approveTitle(t.deps, farah, {
      researchId,
      allowBlocked: true,
      permissionReason: "short",
    })
  ).rejects.toMatchObject({ code: "VALIDATION" })
  await approveTitle(t.deps, farah, {
    researchId,
    allowBlocked: true,
    permissionReason:
      "Different population and setting: cardiac nurses at PIC, not general wards.",
  })
  const [r] = await testDb()
    .select()
    .from(research)
    .where(eq(research.id, researchId))
  expect(r?.permission).toMatchObject({ by: "usr_farah", score: 100 })
})

it("decline sends the research back to draft with the reason emailed", async () => {
  const t = testDeps()
  const { researchId, requestId } = await sentResearch(t)
  await declineRequest(
    t.deps,
    farah,
    requestId,
    "My places for this year are taken by a cardiac group."
  )
  const [r] = await testDb()
    .select()
    .from(research)
    .where(eq(research.id, researchId))
  expect(r?.stage).toBe("draft")
  await drainPendingJobs(testDb(), t.deps.ports, { olderThanMs: 0, limit: 20 })
  expect(t.mailer.outbox.at(-1)?.text).toContain("My places for this year")
})

it("two approvals at once never share a Research ID", async () => {
  const t = testDeps()
  // two students, two researches, both accepted by farah
  const a = await sentResearch(t, "usr_s1")
  const b = await sentResearch(t, "usr_s2")
  for (const [r, studentId] of [
    [a, "usr_s1"],
    [b, "usr_s2"],
  ] as const) {
    await confirmStudent(t.deps, farah, { requestId: r.requestId, studentId })
    await acceptRequest(t.deps, farah, r.requestId)
  }
  await Promise.all([
    approveTitle(t.deps, farah, { researchId: a.researchId }),
    approveTitle(t.deps, farah, { researchId: b.researchId }),
  ])
  const codes = (
    await testDb().select({ c: research.researchCode }).from(research)
  ).map((r) => r.c)
  expect(new Set(codes).size).toBe(2)
})
```

- [x] **Step 2: Run them and see them fail** → FAIL.

- [x] **Step 3: Implement** with `canTransition` guarding every stage change (`CONFLICT` "This research has moved on. Reload to see where it is now." when the stage is not the expected one). Each decision runs in one transaction that locks the research row (`select … for update`).

- [x] **Step 4: Run and commit**

```bash
git add -A && git commit -m "feat(supervision): confirm student, accept, decline, approve with permission for blocked titles, revision, reject"
```

---

### Task 7: Student and supervisor screens

**Files:**

- Create: `src/features/research/research.functions.ts`, `research.queries.ts`, `research.mutations.ts`; `src/features/supervision/supervision.functions.ts`, `supervision.queries.ts`
- Create: `src/routes/_app/home.tsx` (replace placeholder), `_app/research/new.tsx`, `_app/research/$id.tsx`, `_app/test-a-title.tsx`, `_app/supervisor/index.tsx`, `_app/supervisor/review.tsx`, `_app/supervisor/students.tsx`
- Create: `src/components/app/similarity-report.tsx`, `src/hooks/use-debounced-check.ts`
- Test: `src/hooks/__tests__/use-debounced-check.test.ts` (debounce and stale-result logic as a pure reducer), plus the server-function tests already written

**Interfaces:**

- Consumes all services above.
- Produces the screens:
  - Student home (`ScreenStudentPhone` frame 2): greeting, "My research" card with stage badge, title in the serif, Research ID stamp when approved, `JourneyTrack` (Idea submitted → Supervisor accepted → Title approved → Synopsis approval "Opens in Phase 2"), recent activity from `research_events`. Limited students (institute "Other") see the account status card from plan 02 and "Test a title".
  - New / edit research (`ScreenSubmit`): title (serif input), `KeywordInput`, abstract with a character count, the live check panel on the right (desktop) or below (phone): `SimilarityMeter`, `LayerScores`, `MatchItem` list. The check runs 800 ms after typing stops, only when the normalised title changed and is at least 10 characters, and the last result wins (drop responses older than the latest request). Then "Choose a supervisor" (list with places left; full ones disabled with "No places left this year") and "Send to supervisor", or "Ask permission" when the band is blocked (same action, the request shows it as a permission request).
  - Research page (`/research/$id`): status, the latest report, the supervisor's notes (revision or decline), history, and the actions allowed in the current stage.
  - Test a title (`/test-a-title`): title and keywords only, the same report, nothing saved except the check row.
  - Supervisor requests (`ScreenSupervisor`): list 400 px (`RequestCard`, oldest first, amber age after `rules.requestReminderDays`), detail with the report and the student's details (card photo when there is one). "Confirm student" opens a dialog: "I confirm {name} is my student" with the details shown again; after confirming, the panel shows "Confirmed by you" and "Accept student" is enabled once every student in `toConfirm` is confirmed. Decline (dialog with reason, suggested reason "I could not confirm you are my student.") is always available.
  - Titles to review: accepted and revision research; Approve title (if blocked: the permission checkbox "I allow this title despite the similarity" and the reason field), Ask for revision, Reject.
  - My students: accepted and approved research with Research IDs.

`src/hooks/use-debounced-check.ts` keeps `{ requestSeq, latestSeq, result }` in a reducer: a response is applied only if its `seq` equals `latestSeq`. Test that reducer directly.

- [x] **Step 1: Write the reducer test, see it fail, implement, pass.**

```ts
import { describe, expect, it } from "vitest"
import { checkReducer, initialCheckState } from "@/hooks/use-debounced-check"

describe("checkReducer", () => {
  it("ignores a response that arrives after a newer request", () => {
    let s = checkReducer(initialCheckState, { type: "request" }) // seq 1
    s = checkReducer(s, { type: "request" }) // seq 2
    s = checkReducer(s, {
      type: "response",
      seq: 1,
      result: { overall: 10 } as never,
    })
    expect(s.result).toBeNull()
    s = checkReducer(s, {
      type: "response",
      seq: 2,
      result: { overall: 64 } as never,
    })
    expect(s.result).toMatchObject({ overall: 64 })
  })
})
```

- [x] **Step 2: Build the screens**, checking each against its design frame at 375 px and 1280 px, in light and dark.

- [ ] **Step 3: Manual end-to-end on `dev`**: student registers, writes a title similar to a seeded approved record, sees "Similar work exists", sends; supervisor confirms the student, accepts, approves; the student home shows the Research ID.

- [x] **Step 4: Commit**

```bash
git add -A && git commit -m "feat(ui): research submission with live check, student home, supervisor requests and reviews"
```

---

### Task 8: Reminders and admin visibility

**Files:**

- Modify: `src/server.ts` (hourly tasks), `src/server/jobs/research.jobs.server.ts`, `src/server/services/staff.server.ts` (`supervisorsList.waitingRequests`), `src/routes/_app/admin/index.tsx`
- Test: `src/server/jobs/__tests__/reminders.db.test.ts`

**Interfaces:**

- Produces:
  - `runHourlyTasks(db, ports)`: called from `scheduled` when `new Date().getUTCMinutes() < 5`; enqueues one `email` per institute admin listing requests pending longer than `rules.requestReminderDays` (sets `reminded_at` so each request is reminded once per 7 days); enqueues `expire_invitations` (plan 05 fills it).
  - `supervisorsList` now fills `waitingRequests` and `oldestWaitingDays` from pending requests.
  - Institute overview `/admin` (live institutes): pending requests older than the reminder limit (with supervisor names), supervisors who never signed in with waiting requests, research by stage this year.

- [x] **Step 1: Write the failing test**: a request created 8 days ago produces exactly one reminder email to the IPMR admin across two runs; a request created 2 days ago produces none.

- [x] **Step 2: Implement, run, commit**

```bash
git add -A && git commit -m "feat(research): request reminders to institute admins and the institute overview"
```

---

## Self-review

- Spec 6.4 steps 1–6: Tasks 3, 5, 6, 7. Spec 8: normalisation (plan 01), layers and candidates (Task 3), scoring (Task 2), stored checks (Task 3), calibration (Task 4). Spec 9: Task 5 (`issueResearchId`), concurrency test (Task 6). Spec 5 R9: Task 8.
- The compared set never includes drafts (Task 3 test). Places use the calendar-year default from the spec (Task 5).
- Names reused later: `isResearchMember` (plan 05 extends), `runCheck`, `issueResearchId`, `embed_research`, `acceptedThisYear`, `requestsInbox` (plan 05 adds group info), `similarity-report.tsx`.
