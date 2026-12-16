# People Directory Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Students and supervisors pick research interests and skills from a stored catalogue; anyone can browse them at a public `/people` page and message them without seeing their email address.

**Architecture:** A `tags` catalogue (MeSH interests, ESCO skills, KMU additions) and one `person_tags` join table serve students and supervisors alike. A separate "directory profile" (interests, skills, listed switch) is saved by its own server function everywhere it appears, so it is never blocked by the academic-details lock. The public directory and the contact form are new public server functions behind Turnstile and DB-counted rate limits; mail goes out through `MailerPort` with a new `replyTo` field.

**Tech Stack:** TanStack Start (React 19) + Router + Query, Drizzle + `pg` on Postgres 18 (`pg_trgm`), zod, Vitest, Playwright, Bun.

**Spec:** `docs/superpowers/specs/2026-12-13-people-directory-design.md` (read it first). Code rules: `AGENTS.md`.

## Global Constraints

- Bun only: `bun install`, `bun run`, `bunx`. Never npm, npx, yarn or pnpm.
- Every commit passes `bun run typecheck`, `bun run lint`, `bun run test`, `bun run test:db` (run `bun run db:migrate:test` after each schema change).
- Pure logic in `src/domain/` (no React, `pg`, Drizzle, `node:*`). SQL only in `src/server/repos/`. Services own transactions. `*.functions.ts` are thin: `.validator(validate(schema))` then one service call.
- Timestamps from app code with `new Date()`. Never `now()` or `defaultNow()`.
- IDs are `text`, from `newId(prefix)`. New prefixes: `tag`, `msg`.
- Schema changes: edit `src/server/db/schema.server.ts`, run `bun run db:generate`, commit SQL and `meta/`. Extensions, trigram and expression indexes go in hand-written migrations. Never hand-edit `meta/` or `src/routeTree.gen.ts`.
- Prettier: no semicolons, double quotes, `es5` trailing commas. Conventional commits ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Public cards never contain: email, mobile, CNIC, enrollment number, registration number, card photo, research.
- At least 1 interest and 1 skill per student and supervisor. No maximum.
- Rate limits: 5 messages per hour per IP hash, 10 messages per day per recipient. Message body never stored. `contact_messages` rows kept 90 days.
- Copy: "Research interests", "Skills", "Show me in the public directory", "Send a message", "Message sent. They will reply to your email if they wish.", "Too many messages. Please try again later." Never the word "plagiarism".
- Every UI change: walkthrough with Vercel `agent-browser` (`--args "--no-sandbox"`, private `--session people`), 375 px and 1280 px, light and dark.
- Work in the worktree `/home/abdul-rehman/Projects/kmu-research-hub-people` (branch `feat/people-directory`). Another session works on `main` in the main folder: never switch branches there.

## File map

Create:

- `src/domain/tags.ts`: tag kinds, directory profile input, tag admin inputs.
- `src/domain/tag-sources.ts`: pure parsers for the MeSH ASCII file and ESCO CSV rows.
- `src/domain/directory.ts`: directory query schema, public card mapper, contact input.
- `src/server/repos/tags.server.ts`: catalogue and person tag SQL, `tagNamesSql`.
- `src/server/repos/directory.server.ts`: directory search SQL.
- `src/server/repos/contact-messages.server.ts`: message log, counts, purge.
- `src/server/services/tags.server.ts`: catalogue search, directory profile, needs-tags check, KMU admin changes.
- `src/server/services/directory.server.ts`: public search.
- `src/server/services/contact.server.ts`: send a message.
- `src/features/tags/tags.functions.ts`, `tags.queries.ts`, `directory-fields.tsx`, `tags-admin.tsx`.
- `src/features/people/people.functions.ts`, `people.queries.ts`, `people-search.tsx`, `person-card.tsx`, `message-dialog.tsx`.
- `src/components/rh/TagPicker.tsx`.
- `src/routes/people.tsx`, `src/routes/onboarding/interests.tsx`, `src/routes/_app/kmu/tags.tsx`.
- `scripts/seed-tags.ts`.
- Migrations: generated ones plus `src/server/db/migrations/00NN_tags_search.sql` (hand-written).

Modify: `schema.server.ts`, `ids.ts`, `ports.server.ts`, `mail/resend.server.ts`, `mail/templates.server.ts`, `jobs/hourly.server.ts`, `features/auth/auth.functions.ts`, `lib/guards.ts`, `domain/staff.ts`, `services/onboarding.server.ts`, `services/staff.server.ts`, `repos/staff.server.ts`, `repos/cosupervisors.server.ts`, `repos/research.server.ts`, `services/research.server.ts`, `features/onboarding/supervisor-profile-form.tsx`, `features/research/supervisor-picker.tsx`, `features/cosupervisor/add-cosupervisor-dialog.tsx`, `features/supervisors/faculty-columns.ts`, `features/supervisors/import-faculty-dialog.tsx`, `routes/register/academic.tsx`, `routes/_app/_student/profile.tsx`, `routes/_app/kmu.tsx`, `features/library/library-header.tsx`, `server/__tests__/seed.ts`, the MVP spec, `e2e/`.

---

### Task 1: Schema for tags, person tags, listing and messages

**Files:**

- Modify: `src/server/db/schema.server.ts`, `src/domain/ids.ts`
- Create: generated migration, `src/server/db/migrations/<next>_tags_search.sql`
- Test: `src/server/repos/__tests__/tags-schema.db.test.ts`

**Interfaces:**

- Produces: tables `tags`, `personTags`, `contactMessages`; enums `tagKind` (`interest` | `skill`), `tagSource` (`mesh` | `esco` | `kmu`); column `profiles.listed`; id prefixes `"tag"`, `"msg"`.

- [ ] **Step 1: Write the failing test**

```ts
// src/server/repos/__tests__/tags-schema.db.test.ts
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { personTags, profiles, tags } from "@/server/db/schema.server"
import { seedInstitute, seedStudent } from "@/server/__tests__/seed"

afterAll(closeTestDb)
beforeEach(async () => {
  await resetTestDb([
    "person_tags",
    "tags",
    "students",
    "memberships",
    "profiles",
    "programs",
    "institutes",
  ])
  await seedInstitute(testDb())
  await seedStudent(testDb(), "u_amna")
})

const tag = (id: string, name: string, kind: "interest" | "skill") => {
  const at = new Date()
  return {
    id,
    kind,
    name,
    source: "kmu" as const,
    createdAt: at,
    updatedAt: at,
  }
}

describe("tags schema", () => {
  it("lists people by default", async () => {
    const [p] = await testDb().select().from(profiles)
    expect(p!.listed).toBe(true)
  })
  it("refuses two tags of one kind with the same name in any case", async () => {
    await testDb()
      .insert(tags)
      .values(tag("tag_a", "Stroke", "interest"))
    await expect(
      testDb()
        .insert(tags)
        .values(tag("tag_b", "stroke", "interest"))
    ).rejects.toThrow()
    await testDb()
      .insert(tags)
      .values(tag("tag_c", "Stroke", "skill"))
  })
  it("links a person to a tag once", async () => {
    await testDb()
      .insert(tags)
      .values(tag("tag_a", "Stroke", "interest"))
    const row = { userId: "u_amna", tagId: "tag_a", createdAt: new Date() }
    await testDb().insert(personTags).values(row)
    await expect(testDb().insert(personTags).values(row)).rejects.toThrow()
  })
})
```

- [ ] **Step 2: Run it and watch it fail**

Run: `bunx vitest run --config vitest.db.config.ts src/server/repos/__tests__/tags-schema.db.test.ts`
Expected: FAIL, `tags` is not exported from the schema.

- [ ] **Step 3: Add the schema**

In `src/domain/ids.ts` add `| "tag"` and `| "msg"` to `IdPrefix`.

In `src/server/db/schema.server.ts`, next to the other enums:

```ts
export const tagKind = pgEnum("tag_kind", ["interest", "skill"])
export const tagSource = pgEnum("tag_source", ["mesh", "esco", "kmu"])
```

In `profiles`, after `mobile`:

```ts
    /** Shown in the public people directory and open to messages. */
    listed: boolean("listed").notNull().default(true),
```

At the end of the file:

```ts
/** The interest and skill catalogue. Rows are retired, never deleted. */
export const tags = pgTable(
  "tags",
  {
    id: text("id").primaryKey(),
    kind: tagKind("kind").notNull(),
    name: text("name").notNull(),
    source: tagSource("source").notNull(),
    /** MeSH descriptor UI or ESCO concept URI; null for KMU additions. */
    sourceRef: text("source_ref"),
    createdAt: ts("created_at").notNull(),
    updatedAt: ts("updated_at").notNull(),
    retiredAt: ts("retired_at"),
  },
  (t) => [uniqueIndex("tags_source_ref_uq").on(t.sourceRef)]
)

export const personTags = pgTable(
  "person_tags",
  {
    userId: text("user_id")
      .notNull()
      .references(() => profiles.id),
    tagId: text("tag_id")
      .notNull()
      .references(() => tags.id),
    createdAt: ts("created_at").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.tagId] }),
    index("person_tags_tag_idx").on(t.tagId),
  ]
)

/** One row per directory message. The body is never stored. */
export const contactMessages = pgTable(
  "contact_messages",
  {
    id: text("id").primaryKey(),
    recipientId: text("recipient_id")
      .notNull()
      .references(() => profiles.id),
    senderName: text("sender_name").notNull(),
    senderEmail: text("sender_email").notNull(),
    ipHash: text("ip_hash").notNull(),
    createdAt: ts("created_at").notNull(),
  },
  (t) => [
    index("contact_messages_recipient_idx").on(t.recipientId, t.createdAt),
    index("contact_messages_ip_idx").on(t.ipHash, t.createdAt),
  ]
)
```

Add `primaryKey` and `uniqueIndex` to the `drizzle-orm/pg-core` import if missing.

- [ ] **Step 4: Generate and hand-write migrations**

Run: `bun run db:generate` (creates the next numbered SQL and `meta/` entries). Then create the next migration by hand with `bunx drizzle-kit generate --custom --name tags_search` and fill it:

```sql
-- Case-insensitive uniqueness within a kind, and trigram search for the pickers.
CREATE UNIQUE INDEX "tags_kind_name_uq" ON "tags" ("kind", lower("name"));
--> statement-breakpoint
CREATE INDEX "tags_name_trgm_idx" ON "tags" USING gin ("name" gin_trgm_ops);
```

(`pg_trgm` is already created in `0000_extensions.sql`.)

- [ ] **Step 5: Migrate and run the test**

Run: `bun run db:migrate && bun run db:migrate:test && bunx vitest run --config vitest.db.config.ts src/server/repos/__tests__/tags-schema.db.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 6: Full checks and commit**

Run: `bun run typecheck && bun run lint && bun run test && bun run test:db`

```bash
git add src/domain/ids.ts src/server/db/schema.server.ts src/server/db/migrations src/server/repos/__tests__/tags-schema.db.test.ts
git commit -m "feat(db): add tag catalogue, person tags, directory listing and message log"
```

---

### Task 2: Domain schemas for tags, directory and contact

**Files:**

- Create: `src/domain/tags.ts`, `src/domain/directory.ts`
- Test: `src/domain/__tests__/tags.test.ts`, `src/domain/__tests__/directory.test.ts`

**Interfaces:**

- Produces:
  - `TAG_KINDS = ["interest", "skill"] as const`, `type TagKind`
  - `directoryProfileInput: z.ZodObject<{ interestIds: string[]; skillIds: string[]; listed: boolean }>`, `type DirectoryProfileInput`
  - `tagSearchInput: { kind: TagKind; q: string }`
  - `tagAddInput: { kind: TagKind; name: string }`, `tagRenameInput: { id: string; name: string }`, `tagRetireInput: { id: string; retired: boolean }`
  - `type Tag = { id: string; name: string }`
  - `PEOPLE_PAGE_SIZE = 20`, `PEOPLE_TABS = ["students", "supervisors"] as const`, `type PeopleTab`
  - `peopleQuery` (zod: `tab`, `q?`, `interest?: string[]`, `skill?: string[]`, `institute?: string[]`, `page?`), `type PeopleQuery`
  - `type PersonRow` (raw repo row) and `type PersonCard` (public), `toPersonCard(row: PersonRow): PersonCard`
  - `contactInput` (`recipientId`, `senderName`, `senderEmail`, `subject`, `message`, `turnstileToken`), `type ContactInput`
  - `CONTACT_LIMITS = { perIpPerHour: 5, perRecipientPerDay: 10, keepDays: 90 }`

- [ ] **Step 1: Write the failing tests**

```ts
// src/domain/__tests__/tags.test.ts
import { describe, expect, it } from "vitest"
import { directoryProfileInput, tagAddInput } from "@/domain/tags"

describe("directory profile input", () => {
  const ok = { interestIds: ["tag_a"], skillIds: ["tag_b"], listed: true }
  it("needs one interest and one skill", () => {
    expect(directoryProfileInput.safeParse(ok).success).toBe(true)
    const r = directoryProfileInput.safeParse({ ...ok, interestIds: [] })
    expect(r.error?.issues[0]?.message).toBe(
      "Pick at least one research interest."
    )
    const s = directoryProfileInput.safeParse({ ...ok, skillIds: [] })
    expect(s.error?.issues[0]?.message).toBe("Pick at least one skill.")
  })
  it("has no upper limit but drops repeats", () => {
    const many = Array.from({ length: 40 }, (_, i) => `tag_${i}`)
    const r = directoryProfileInput.parse({
      ...ok,
      interestIds: [...many, "tag_0"],
    })
    expect(r.interestIds).toHaveLength(40)
  })
  it("trims new tag names", () => {
    expect(tagAddInput.parse({ kind: "skill", name: "  SPSS " }).name).toBe(
      "SPSS"
    )
  })
})
```

```ts
// src/domain/__tests__/directory.test.ts
import { describe, expect, it } from "vitest"
import { contactInput, peopleQuery, toPersonCard } from "@/domain/directory"

const row = {
  userId: "u_amna",
  name: "Amna Khan",
  email: "amna@example.com",
  mobile: "03124567890",
  cnic: "1730112345671",
  enrollmentNo: "21-IPMR-0147",
  registrationNo: "KMU/2021/04718",
  institute: "Institute of Physical Medicine",
  program: "Doctor of Physical Therapy",
  semester: 7,
  designation: null,
  interests: ["Stroke"],
  skills: ["SPSS"],
}

describe("toPersonCard", () => {
  it("keeps only public fields", () => {
    const card = toPersonCard(row)
    expect(card).toEqual({
      id: "u_amna",
      name: "Amna Khan",
      institute: "Institute of Physical Medicine",
      line: "Doctor of Physical Therapy · Semester 7",
      interests: ["Stroke"],
      skills: ["SPSS"],
    })
    const text = JSON.stringify(card)
    for (const secret of ["amna@example.com", "0312", "17301", "0147", "04718"])
      expect(text).not.toContain(secret)
  })
  it("shows the designation for supervisors", () => {
    const card = toPersonCard({
      ...row,
      program: null,
      semester: null,
      designation: "Professor",
    })
    expect(card.line).toBe("Professor")
  })
})

describe("peopleQuery", () => {
  it("defaults to students and drops an empty search", () => {
    expect(peopleQuery.parse({ q: "  " })).toEqual({ tab: "students" })
  })
})

describe("contactInput", () => {
  const ok = {
    recipientId: "u_amna",
    senderName: "Dr Bilal",
    senderEmail: "bilal@example.com",
    subject: "Your stroke project",
    message: "I would like to talk about your interest in stroke rehab.",
    turnstileToken: "t",
  }
  it("accepts a normal message", () => {
    expect(contactInput.safeParse(ok).success).toBe(true)
  })
  it("refuses a too-short message", () => {
    const r = contactInput.safeParse({ ...ok, message: "hi" })
    expect(r.error?.issues[0]?.message).toBe("Write at least 20 characters.")
  })
})
```

- [ ] **Step 2: Run and watch them fail**

Run: `bunx vitest run src/domain/__tests__/tags.test.ts src/domain/__tests__/directory.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Write the domain code**

```ts
// src/domain/tags.ts
import { z } from "zod"

export const TAG_KINDS = ["interest", "skill"] as const
export type TagKind = (typeof TAG_KINDS)[number]
export type Tag = { id: string; name: string }

const ids = (message: string) =>
  z
    .array(z.string().min(1).max(64))
    .min(1, message)
    .max(500)
    .transform((list) => [...new Set(list)])

/** Interests, skills and the directory switch: saved together wherever they appear. */
export const directoryProfileInput = z.object({
  interestIds: ids("Pick at least one research interest."),
  skillIds: ids("Pick at least one skill."),
  listed: z.boolean(),
})
export type DirectoryProfileInput = z.infer<typeof directoryProfileInput>

/** What a picker sends while someone types. */
export const tagSearchInput = z.object({
  kind: z.enum(TAG_KINDS),
  q: z.string().trim().max(80),
})

const tagName = z
  .string()
  .trim()
  .min(2, "Use 2 to 120 characters.")
  .max(120, "Use 2 to 120 characters.")

export const tagAddInput = z.object({ kind: z.enum(TAG_KINDS), name: tagName })
export const tagRenameInput = z.object({
  id: z.string().min(1).max(64),
  name: tagName,
})
export const tagRetireInput = z.object({
  id: z.string().min(1).max(64),
  retired: z.boolean(),
})
export const tagListInput = z.object({
  kind: z.enum(TAG_KINDS),
  q: z.string().trim().max(80),
  page: z.number().int().min(1).max(1000).default(1),
})
```

```ts
// src/domain/directory.ts
import { z } from "zod"
import { turnstileToken } from "./human-check"

export const PEOPLE_PAGE_SIZE = 20
export const PEOPLE_TABS = ["students", "supervisors"] as const
export type PeopleTab = (typeof PEOPLE_TABS)[number]

const idList = z.array(z.string().max(64)).max(20).optional()

/** The directory's URL search params. Interest and skill filters hold tag ids and combine with AND. */
export const peopleQuery = z.object({
  tab: z.enum(PEOPLE_TABS).default("students"),
  q: z
    .string()
    .max(120)
    .transform((s) => s.trim() || undefined)
    .optional(),
  interest: idList,
  skill: idList,
  institute: z.array(z.string().max(20)).max(20).optional(),
  page: z.number().int().min(1).max(500).optional(),
})
export type PeopleQuery = z.infer<typeof peopleQuery>

/** A directory row as the repo returns it. It carries private fields, so it never leaves the server. */
export type PersonRow = {
  userId: string
  name: string
  email: string
  mobile: string | null
  cnic: string | null
  enrollmentNo: string | null
  registrationNo: string | null
  institute: string
  program: string | null
  semester: number | null
  designation: string | null
  interests: Array<string>
  skills: Array<string>
}

export type PersonCard = {
  id: string
  name: string
  institute: string
  line: string
  interests: Array<string>
  skills: Array<string>
}

/** The only shape a person takes on the public page (spec section 4). */
export function toPersonCard(r: PersonRow): PersonCard {
  const line =
    r.designation ??
    [r.program, r.semester ? `Semester ${r.semester}` : null]
      .filter(Boolean)
      .join(" · ")
  return {
    id: r.userId,
    name: r.name,
    institute: r.institute,
    line,
    interests: r.interests,
    skills: r.skills,
  }
}

export const CONTACT_LIMITS = {
  perIpPerHour: 5,
  perRecipientPerDay: 10,
  keepDays: 90,
} as const

export const contactInput = z.object({
  recipientId: z.string().min(1).max(64),
  senderName: z.string().trim().min(2, "Enter your name.").max(120),
  senderEmail: z.email("Enter a valid email address.").max(254),
  subject: z
    .string()
    .trim()
    .min(3, "Enter a subject.")
    .max(120, "Keep the subject under 120 characters."),
  message: z
    .string()
    .trim()
    .min(20, "Write at least 20 characters.")
    .max(2000, "Keep the message under 2,000 characters."),
  turnstileToken,
})
export type ContactInput = z.infer<typeof contactInput>
```

Note: `toPersonCard` must never spread `r`; it lists fields one by one so new private columns cannot leak.

- [ ] **Step 4: Run the tests**

Run: `bunx vitest run src/domain/__tests__/tags.test.ts src/domain/__tests__/directory.test.ts`
Expected: PASS.

- [ ] **Step 5: Checks and commit**

Run: `bun run typecheck && bun run lint && bun run test`

```bash
git add src/domain/tags.ts src/domain/directory.ts src/domain/__tests__/tags.test.ts src/domain/__tests__/directory.test.ts
git commit -m "feat(domain): tag, directory and contact schemas with a public card mapper"
```

---

### Task 3: Tag repo and directory profile service

**Files:**

- Create: `src/server/repos/tags.server.ts`, `src/server/services/tags.server.ts`, `src/features/tags/tags.functions.ts`, `src/features/tags/tags.queries.ts`
- Modify: `src/server/__tests__/seed.ts` (add `seedTag`, `tagPerson`)
- Test: `src/server/services/__tests__/tags.db.test.ts`

**Interfaces:**

- Consumes: Task 1 tables, Task 2 `directoryProfileInput`, `tagSearchInput`, `TagKind`, `Tag`.
- Produces:
  - repo: `searchTags(ex, kind: TagKind, q: string, limit: number): Promise<Tag[]>`, `liveTagsByIds(ex, kind, ids: string[]): Promise<Tag[]>`, `personTagList(ex, userId): Promise<Array<Tag & { kind: TagKind; retired: boolean }>>`, `replacePersonTags(ex, userId, tagIds: string[]): Promise<void>`, `hasBothKinds(ex, userId): Promise<boolean>`, `setListed(ex, userId, listed: boolean)`, `tagNamesSql(userIdColumn: AnyColumn, kind: TagKind): SQL<string[]>`
  - service: `searchTagCatalogue(deps, input: { kind; q }): Promise<Tag[]>`, `myDirectoryProfile(deps, viewer): Promise<{ interests: Tag[]; skills: Tag[]; listed: boolean }>`, `saveDirectoryProfile(deps, viewer, input: DirectoryProfileInput): Promise<void>`, `needsTags(deps, viewer): Promise<boolean>`
  - functions: `searchTagsFn` (public GET), `myDirectoryProfileFn` (authed GET), `saveDirectoryProfileFn` (authed POST)
  - queries: `tagKeys`, `tagSearchQuery(kind, q)`, `myDirectoryProfileQuery`
  - seed helpers: `seedTag(db, id, name, kind, { retired? })`, `tagPerson(db, userId, tagIds)`

- [ ] **Step 1: Add seed helpers**

Append to `src/server/__tests__/seed.ts` (and add `personTags`, `tags` to its schema import):

```ts
export async function seedTag(
  db: Executor,
  id: string,
  name: string,
  kind: "interest" | "skill",
  { retired = false }: { retired?: boolean } = {}
) {
  const at = new Date()
  await db.insert(tags).values({
    id,
    kind,
    name,
    source: "kmu",
    createdAt: at,
    updatedAt: at,
    retiredAt: retired ? at : null,
  })
}

export async function tagPerson(
  db: Executor,
  userId: string,
  tagIds: Array<string>
) {
  const at = new Date()
  await db
    .insert(personTags)
    .values(tagIds.map((tagId) => ({ userId, tagId, createdAt: at })))
}
```

- [ ] **Step 2: Write the failing DB test**

```ts
// src/server/services/__tests__/tags.db.test.ts
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import {
  myDirectoryProfile,
  needsTags,
  saveDirectoryProfile,
  searchTagCatalogue,
} from "@/server/services/tags.server"
import { testDeps } from "@/server/__tests__/helpers"
import {
  seedInstitute,
  seedInstituteAdmin,
  seedStudent,
  seedSupervisor,
  seedTag,
  tagPerson,
  viewerFor,
} from "@/server/__tests__/seed"

const student = viewerFor("u_amna", [
  { role: "student", instituteId: "ins_ipmr" },
])
const supervisor = viewerFor("u_sara", [
  { role: "supervisor", instituteId: "ins_ipmr" },
])
const admin = viewerFor("u_adm", [
  { role: "institute_admin", instituteId: "ins_ipmr" },
])

afterAll(closeTestDb)
beforeEach(async () => {
  await resetTestDb([
    "person_tags",
    "tags",
    "supervisors",
    "students",
    "memberships",
    "profiles",
    "programs",
    "institutes",
    "audit_log",
  ])
  const db = testDb()
  await seedInstitute(db)
  await seedStudent(db, "u_amna")
  await seedSupervisor(db, "u_sara")
  await seedInstituteAdmin(db, "u_adm")
  await seedTag(db, "tag_stroke", "Stroke", "interest")
  await seedTag(db, "tag_stroke_rehab", "Stroke Rehabilitation", "interest")
  await seedTag(db, "tag_old", "Old Topic", "interest", { retired: true })
  await seedTag(db, "tag_spss", "SPSS", "skill")
})

describe("tag catalogue search", () => {
  it("finds live tags of one kind by part of the name", async () => {
    const { deps } = testDeps()
    const found = await searchTagCatalogue(deps, {
      kind: "interest",
      q: "strok",
    })
    expect(found.map((t) => t.id)).toEqual(["tag_stroke", "tag_stroke_rehab"])
    expect(
      await searchTagCatalogue(deps, { kind: "interest", q: "old" })
    ).toEqual([])
    expect(
      await searchTagCatalogue(deps, { kind: "skill", q: "strok" })
    ).toEqual([])
  })
})

describe("directory profile", () => {
  it("saves interests, skills and the switch, then reads them back", async () => {
    const { deps } = testDeps()
    await saveDirectoryProfile(deps, student, {
      interestIds: ["tag_stroke"],
      skillIds: ["tag_spss"],
      listed: false,
    })
    expect(await myDirectoryProfile(deps, student)).toEqual({
      interests: [{ id: "tag_stroke", name: "Stroke", retired: false }],
      skills: [{ id: "tag_spss", name: "SPSS", retired: false }],
      listed: false,
    })
  })
  it("replaces earlier picks", async () => {
    const { deps } = testDeps()
    const save = (interestIds: Array<string>) =>
      saveDirectoryProfile(deps, student, {
        interestIds,
        skillIds: ["tag_spss"],
        listed: true,
      })
    await save(["tag_stroke"])
    await save(["tag_stroke_rehab"])
    const p = await myDirectoryProfile(deps, student)
    expect(p.interests.map((t) => t.id)).toEqual(["tag_stroke_rehab"])
  })
  it("refuses a retired tag, a tag of the wrong kind or an unknown id", async () => {
    const { deps } = testDeps()
    for (const interestIds of [["tag_old"], ["tag_spss"], ["tag_nope"]])
      await expect(
        saveDirectoryProfile(deps, student, {
          interestIds,
          skillIds: ["tag_spss"],
          listed: true,
        })
      ).rejects.toMatchObject({ code: "VALIDATION" })
  })
  it("keeps a retired tag the person already has and shows it as retired", async () => {
    const { deps } = testDeps()
    await tagPerson(testDb(), "u_amna", ["tag_old", "tag_spss"])
    const p = await myDirectoryProfile(deps, student)
    expect(p.interests).toEqual([
      { id: "tag_old", name: "Old Topic", retired: true },
    ])
    // Saving again with the retired tag still on is allowed: it was already theirs.
    await saveDirectoryProfile(deps, student, {
      interestIds: ["tag_old"],
      skillIds: ["tag_spss"],
      listed: true,
    })
  })
  it("is only for students and supervisors", async () => {
    const { deps } = testDeps()
    await expect(myDirectoryProfile(deps, admin)).rejects.toMatchObject({
      code: "FORBIDDEN",
    })
  })
})

describe("needsTags", () => {
  it("is true for a finished student or supervisor without both kinds", async () => {
    const { deps } = testDeps()
    expect(await needsTags(deps, student)).toBe(true)
    expect(await needsTags(deps, supervisor)).toBe(true)
    await tagPerson(testDb(), "u_amna", ["tag_stroke", "tag_spss"])
    expect(await needsTags(deps, student)).toBe(false)
  })
  it("is false for a student still registering and for admins", async () => {
    const { deps } = testDeps()
    await seedStudent(testDb(), "u_new", { detailsDone: false })
    const fresh = viewerFor("u_new", [
      { role: "student", instituteId: "ins_ipmr" },
    ])
    expect(await needsTags(deps, fresh)).toBe(false)
    expect(await needsTags(deps, admin)).toBe(false)
  })
})
```

- [ ] **Step 3: Run and watch it fail**

Run: `bunx vitest run --config vitest.db.config.ts src/server/services/__tests__/tags.db.test.ts`
Expected: FAIL, `@/server/services/tags.server` not found.

- [ ] **Step 4: Write the repo**

```ts
// src/server/repos/tags.server.ts
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm"
import { personTags, profiles, tags } from "../db/schema.server"
import type { AnyColumn, SQL } from "drizzle-orm"
import type { Executor } from "../db/client.server"
import type { Tag, TagKind } from "@/domain/tags"

const escapeLike = (q: string) => q.replace(/[\\%_]/g, (c) => `\\${c}`)

/** Live tags whose name contains `q`; names starting with it come first, then the closest trigram match. */
export function searchTags(
  ex: Executor,
  kind: TagKind,
  q: string,
  limit: number
): Promise<Array<Tag>> {
  const like = `%${escapeLike(q)}%`
  return ex
    .select({ id: tags.id, name: tags.name })
    .from(tags)
    .where(
      and(
        eq(tags.kind, kind),
        isNull(tags.retiredAt),
        sql`${tags.name} ilike ${like}`
      )
    )
    .orderBy(
      sql`(${tags.name} ilike ${`${escapeLike(q)}%`}) desc`,
      sql`similarity(${tags.name}, ${q}) desc`,
      asc(tags.name)
    )
    .limit(limit)
}

export function liveTagsByIds(
  ex: Executor,
  kind: TagKind,
  ids: Array<string>
): Promise<Array<Tag>> {
  if (!ids.length) return Promise.resolve([])
  return ex
    .select({ id: tags.id, name: tags.name })
    .from(tags)
    .where(
      and(eq(tags.kind, kind), isNull(tags.retiredAt), inArray(tags.id, ids))
    )
}

export function personTagList(ex: Executor, userId: string) {
  return ex
    .select({
      id: tags.id,
      name: tags.name,
      kind: tags.kind,
      retired: sql<boolean>`${tags.retiredAt} is not null`,
    })
    .from(personTags)
    .innerJoin(tags, eq(tags.id, personTags.tagId))
    .where(eq(personTags.userId, userId))
    .orderBy(asc(tags.name))
}

export async function replacePersonTags(
  ex: Executor,
  userId: string,
  tagIds: Array<string>
) {
  await ex.delete(personTags).where(eq(personTags.userId, userId))
  if (!tagIds.length) return
  const at = new Date()
  await ex
    .insert(personTags)
    .values(tagIds.map((tagId) => ({ userId, tagId, createdAt: at })))
}

export async function hasBothKinds(
  ex: Executor,
  userId: string
): Promise<boolean> {
  const [r] = await ex
    .select({ kinds: sql<number>`count(distinct ${tags.kind})::int` })
    .from(personTags)
    .innerJoin(tags, eq(tags.id, personTags.tagId))
    .where(eq(personTags.userId, userId))
  return (r?.kinds ?? 0) === 2
}

export async function setListed(ex: Executor, userId: string, listed: boolean) {
  await ex
    .update(profiles)
    .set({ listed, updatedAt: new Date() })
    .where(eq(profiles.id, userId))
}

/** A person's tag names of one kind, A to Z, for use inside another select. */
export function tagNamesSql(
  userId: AnyColumn,
  kind: TagKind
): SQL<Array<string>> {
  return sql<Array<string>>`coalesce((
    select array_agg(t.name order by t.name)
    from ${personTags} pt join ${tags} t on t.id = pt.tag_id
    where pt.user_id = ${userId} and t.kind = ${kind}
  ), '{}')`
}
```

- [ ] **Step 5: Write the service**

```ts
// src/server/services/tags.server.ts
import { hasRole, requireRole } from "@/domain/authz"
import { AppError } from "@/lib/app-error"
import { writeAudit } from "../repos/audit.server"
import { getStudent } from "../repos/students.server"
import { getSupervisor } from "../repos/staff.server"
import {
  hasBothKinds,
  liveTagsByIds,
  personTagList,
  replacePersonTags,
  searchTags,
  setListed,
} from "../repos/tags.server"
import { getProfile } from "../repos/people.server"
import type { Deps } from "../deps.server"
import type { Viewer } from "@/domain/authz"
import type { DirectoryProfileInput, Tag, TagKind } from "@/domain/tags"

const PICKER_LIMIT = 20

/** Public: the picker's suggestions. */
export function searchTagCatalogue(
  deps: Deps,
  input: { kind: TagKind; q: string }
): Promise<Array<Tag>> {
  if (!input.q) return Promise.resolve([])
  return searchTags(deps.db, input.kind, input.q, PICKER_LIMIT)
}

export async function myDirectoryProfile(deps: Deps, viewer: Viewer) {
  requireRole(viewer, ["student", "supervisor"])
  const [list, profile] = await Promise.all([
    personTagList(deps.db, viewer.userId),
    getProfile(deps.db, viewer.userId),
  ])
  const pick = (kind: TagKind) =>
    list
      .filter((t) => t.kind === kind)
      .map(({ id, name, retired }) => ({ id, name, retired }))
  return {
    interests: pick("interest"),
    skills: pick("skill"),
    listed: profile?.listed ?? true,
  }
}

/** Every id must be a live tag of the right kind, or one the person already holds (a retired tag stays until removed). */
async function checkIds(
  deps: Deps,
  userId: string,
  kind: TagKind,
  ids: Array<string>
) {
  const held = new Set(
    (await personTagList(deps.db, userId))
      .filter((t) => t.kind === kind)
      .map((t) => t.id)
  )
  const live = new Set(
    (await liveTagsByIds(deps.db, kind, ids)).map((t) => t.id)
  )
  if (ids.some((id) => !live.has(id) && !held.has(id))) {
    const field = kind === "interest" ? "interestIds" : "skillIds"
    const message = "Pick from the list."
    throw new AppError("VALIDATION", message, { [field]: message })
  }
}

export async function saveDirectoryProfile(
  deps: Deps,
  viewer: Viewer,
  input: DirectoryProfileInput
) {
  requireRole(viewer, ["student", "supervisor"])
  await checkIds(deps, viewer.userId, "interest", input.interestIds)
  await checkIds(deps, viewer.userId, "skill", input.skillIds)
  await deps.db.transaction(async (tx) => {
    await replacePersonTags(tx, viewer.userId, [
      ...input.interestIds,
      ...input.skillIds,
    ])
    await setListed(tx, viewer.userId, input.listed)
    await writeAudit(tx, {
      actorId: viewer.userId,
      action: "profile.directory_saved",
      subjectType: "profile",
      subjectId: viewer.userId,
      data: {
        interests: input.interestIds.length,
        skills: input.skillIds.length,
        listed: input.listed,
      },
    })
  })
}

/** A student with academic details, or a supervisor with a profile, who still lacks an interest or a skill. */
export async function needsTags(deps: Deps, viewer: Viewer): Promise<boolean> {
  const isStudent = hasRole(viewer, "student")
  const isSupervisor = hasRole(viewer, "supervisor")
  if (!isStudent && !isSupervisor) return false
  const [s, sup] = await Promise.all([
    isStudent ? getStudent(deps.db, viewer.userId) : undefined,
    isSupervisor ? getSupervisor(deps.db, viewer.userId) : undefined,
  ])
  const ready =
    Boolean(s?.detailsCompletedAt) || Boolean(sup?.profileCompletedAt)
  return ready && !(await hasBothKinds(deps.db, viewer.userId))
}
```

Check `getProfile` in `src/server/repos/people.server.ts` returns the row including `listed` (it selects the whole profile row; if it picks columns, add `listed`).

- [ ] **Step 6: Run the DB test**

Run: `bunx vitest run --config vitest.db.config.ts src/server/services/__tests__/tags.db.test.ts`
Expected: PASS.

- [ ] **Step 7: Server functions and queries**

```ts
// src/features/tags/tags.functions.ts
import { createServerFn } from "@tanstack/react-start"
import { directoryProfileInput, tagSearchInput } from "@/domain/tags"
import { authedMiddleware, errorMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"

export const searchTagsFn = createServerFn({ method: "GET" })
  .middleware([errorMiddleware])
  .validator(validate(tagSearchInput))
  .handler(async ({ data }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { searchTagCatalogue } = await import("@/server/services/tags.server")
    return searchTagCatalogue(currentDeps(), data)
  })

export const myDirectoryProfileFn = createServerFn({ method: "GET" })
  .middleware([authedMiddleware])
  .handler(async ({ context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { myDirectoryProfile } = await import("@/server/services/tags.server")
    return myDirectoryProfile(currentDeps(), context.viewer)
  })

export const saveDirectoryProfileFn = createServerFn({ method: "POST" })
  .middleware([authedMiddleware])
  .validator(validate(directoryProfileInput))
  .handler(async ({ data, context }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { saveDirectoryProfile } =
      await import("@/server/services/tags.server")
    return saveDirectoryProfile(currentDeps(), context.viewer, data)
  })
```

```ts
// src/features/tags/tags.queries.ts
import { queryOptions } from "@tanstack/react-query"
import { myDirectoryProfileFn, searchTagsFn } from "./tags.functions"
import type { TagKind } from "@/domain/tags"

export const tagKeys = {
  all: ["tags"] as const,
  search: (kind: TagKind, q: string) => ["tags", "search", kind, q] as const,
  mine: ["tags", "mine"] as const,
}

export const tagSearchQuery = (kind: TagKind, q: string) =>
  queryOptions({
    queryKey: tagKeys.search(kind, q),
    queryFn: () => searchTagsFn({ data: { kind, q } }),
    enabled: q.trim().length >= 2,
    staleTime: 5 * 60_000,
  })

export const myDirectoryProfileQuery = queryOptions({
  queryKey: tagKeys.mine,
  queryFn: () => myDirectoryProfileFn(),
})

export type MyDirectoryProfile = Awaited<
  ReturnType<typeof myDirectoryProfileFn>
>
```

- [ ] **Step 8: Checks and commit**

Run: `bun run typecheck && bun run lint && bun run test && bun run test:db`

```bash
git add src/server/repos/tags.server.ts src/server/services/tags.server.ts src/server/services/__tests__/tags.db.test.ts src/server/__tests__/seed.ts src/features/tags
git commit -m "feat(tags): catalogue search and the directory profile service"
```

---

### Task 4: Catalogue seed from MeSH and ESCO

**Files:**

- Create: `src/domain/tag-sources.ts`, `scripts/seed-tags.ts`
- Modify: `src/server/repos/tags.server.ts` (add `upsertSourceTags`)
- Test: `src/domain/__tests__/tag-sources.test.ts`, `src/server/repos/__tests__/tags-upsert.db.test.ts`
- Docs: `docs/runbook.md` (new section "Interest and skill catalogue")

**Interfaces:**

- Produces:
  - `parseMesh(text: string): Array<SourceTag>`; keeps descriptors with a tree number in C, E, F, G or N at depth 3 or less (tree number with at most 2 dots, such as `C10.228.140`).
  - `escoHealthSkills(input: { skills: Array<Record<string,string>>; relations: Array<Record<string,string>>; occupations: Array<Record<string,string>>; research: Array<Record<string,string>> }): Array<SourceTag>`; keeps skills linked (essential or optional) to occupations whose `iscoGroup` starts with `22` or `32`, plus every skill in the research skills collection.
  - `type SourceTag = { kind: TagKind; name: string; source: "mesh" | "esco"; sourceRef: string }`
  - repo: `upsertSourceTags(ex, rows: SourceTag[]): Promise<number>` (insert on conflict `source_ref` update `name`, `updated_at`; returns rows written).

- [ ] **Step 1: Write the failing parser test**

```ts
// src/domain/__tests__/tag-sources.test.ts
import { describe, expect, it } from "vitest"
import { escoHealthSkills, parseMesh } from "@/domain/tag-sources"

const MESH = `*NEWRECORD
RECTYPE = D
MH = Stroke
MN = C10.228.140.300.775
MN = C14.907.253.855
UI = D020521

*NEWRECORD
RECTYPE = D
MH = Cerebrovascular Disorders
MN = C10.228.140.300
UI = D002561

*NEWRECORD
RECTYPE = D
MH = Nervous System Diseases
MN = C10
UI = D009422

*NEWRECORD
RECTYPE = D
MH = Chemicals
MN = D01
UI = D000001
`

describe("parseMesh", () => {
  // Stroke (depth 4 and 5) and Cerebrovascular Disorders (depth 4) are too deep; Chemicals is outside the branches.
  it("keeps descriptors in C, E, F, G and N at depth 3 or less", () => {
    expect(parseMesh(MESH)).toEqual([
      {
        kind: "interest",
        name: "Nervous System Diseases",
        source: "mesh",
        sourceRef: "D009422",
      },
    ])
  })
  it("includes depth 3", () => {
    const text =
      "*NEWRECORD\nMH = Brain Diseases\nMN = C10.228.140\nUI = D001927\n"
    expect(parseMesh(text).map((t) => t.name)).toEqual(["Brain Diseases"])
  })
})
```

```ts
describe("escoHealthSkills", () => {
  const skills = [
    {
      conceptUri: "esco:s1",
      preferredLabel: "perform physiotherapy assessment",
      skillType: "skill/competence",
    },
    {
      conceptUri: "esco:s2",
      preferredLabel: "drive a forklift",
      skillType: "skill/competence",
    },
    {
      conceptUri: "esco:s3",
      preferredLabel: "conduct literature research",
      skillType: "skill/competence",
    },
  ]
  const occupations = [
    { conceptUri: "esco:o1", iscoGroup: "2264" },
    { conceptUri: "esco:o2", iscoGroup: "8344" },
  ]
  const relations = [
    {
      occupationUri: "esco:o1",
      skillUri: "esco:s1",
      relationType: "essential",
    },
    {
      occupationUri: "esco:o2",
      skillUri: "esco:s2",
      relationType: "essential",
    },
  ]
  const research = [{ conceptUri: "esco:s3" }]
  it("keeps health occupation skills and research skills, capitalised", () => {
    expect(
      escoHealthSkills({ skills, relations, occupations, research })
    ).toEqual([
      {
        kind: "skill",
        name: "Conduct literature research",
        source: "esco",
        sourceRef: "esco:s3",
      },
      {
        kind: "skill",
        name: "Perform physiotherapy assessment",
        source: "esco",
        sourceRef: "esco:s1",
      },
    ])
  })
})
```

- [ ] **Step 2: Run and watch it fail**

Run: `bunx vitest run src/domain/__tests__/tag-sources.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Write the parsers**

```ts
// src/domain/tag-sources.ts
import type { TagKind } from "./tags"

export type SourceTag = {
  kind: TagKind
  name: string
  source: "mesh" | "esco"
  sourceRef: string
}

const MESH_BRANCHES = /^[CEFGN]\d/
const MAX_MESH_DEPTH = 3

/** MeSH descriptors from the NLM ASCII file (d20XX.bin), kept when any tree number is shallow enough in a health branch. */
export function parseMesh(text: string): Array<SourceTag> {
  const out: Array<SourceTag> = []
  for (const record of text.split("*NEWRECORD")) {
    const field = (key: string) =>
      [...record.matchAll(new RegExp(`^${key} = (.+)$`, "gm"))].map((m) =>
        m[1]!.trim()
      )
    const [name] = field("MH")
    const [ui] = field("UI")
    if (!name || !ui) continue
    const keep = field("MN").some(
      (tree) =>
        MESH_BRANCHES.test(tree) && tree.split(".").length <= MAX_MESH_DEPTH
    )
    if (keep)
      out.push({ kind: "interest", name, source: "mesh", sourceRef: ui })
  }
  return out
}

const HEALTH_ISCO = /^(22|32)/
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** ESCO skills used by health occupations (ISCO 22 and 32), plus the research skills collection. */
export function escoHealthSkills(input: {
  skills: Array<Record<string, string>>
  relations: Array<Record<string, string>>
  occupations: Array<Record<string, string>>
  research: Array<Record<string, string>>
}): Array<SourceTag> {
  const health = new Set(
    input.occupations
      .filter((o) => HEALTH_ISCO.test(o.iscoGroup ?? ""))
      .map((o) => o.conceptUri)
  )
  const wanted = new Set([
    ...input.relations
      .filter((r) => health.has(r.occupationUri))
      .map((r) => r.skillUri),
    ...input.research.map((r) => r.conceptUri),
  ])
  return input.skills
    .filter((s) => wanted.has(s.conceptUri) && s.preferredLabel)
    .map((s) => ({
      kind: "skill" as const,
      name: capitalise(s.preferredLabel!.trim()),
      source: "esco" as const,
      sourceRef: s.conceptUri!,
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
}
```

- [ ] **Step 4: Run the parser test**

Run: `bunx vitest run src/domain/__tests__/tag-sources.test.ts`
Expected: PASS.

- [ ] **Step 5: Upsert repo with a failing DB test**

```ts
// src/server/repos/__tests__/tags-upsert.db.test.ts
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { tags } from "@/server/db/schema.server"
import { upsertSourceTags } from "@/server/repos/tags.server"

afterAll(closeTestDb)
beforeEach(() => resetTestDb(["person_tags", "tags"]))

describe("upsertSourceTags", () => {
  it("inserts once, then renames by source ref without duplicates", async () => {
    const row = {
      kind: "interest" as const,
      name: "Stroke",
      source: "mesh" as const,
      sourceRef: "D020521",
    }
    expect(await upsertSourceTags(testDb(), [row])).toBe(1)
    await upsertSourceTags(testDb(), [{ ...row, name: "Stroke (disease)" }])
    const all = await testDb().select().from(tags)
    expect(all).toHaveLength(1)
    expect(all[0]!.name).toBe("Stroke (disease)")
    expect(all[0]!.id).toMatch(/^tag_/)
  })
  it("skips a row whose name another tag of the kind already uses", async () => {
    const a = {
      kind: "skill" as const,
      name: "SPSS",
      source: "esco" as const,
      sourceRef: "esco:1",
    }
    await upsertSourceTags(testDb(), [
      a,
      { ...a, sourceRef: "esco:2", name: "spss" },
    ])
    expect(await testDb().select().from(tags)).toHaveLength(1)
  })
})
```

Add to `src/server/repos/tags.server.ts` (import `newId` from `@/domain/ids`, `ne`, `or` from `drizzle-orm`, and the `SourceTag` type):

```ts
/**
 * Loads catalogue rows from MeSH or ESCO. Re-running renames by source ref.
 * A row whose name (any case) is already used in its kind by another tag is skipped,
 * as is a repeat inside `rows`, so the (kind, lower(name)) index never fires.
 */
export async function upsertSourceTags(
  ex: Executor,
  rows: Array<SourceTag>
): Promise<number> {
  const key = (kind: string, name: string) => `${kind}:${name.toLowerCase()}`
  const existing = await ex
    .select({ kind: tags.kind, name: tags.name, sourceRef: tags.sourceRef })
    .from(tags)
  const owner = new Map(existing.map((t) => [key(t.kind, t.name), t.sourceRef]))
  const fresh: Array<SourceTag> = []
  for (const r of rows) {
    const k = key(r.kind, r.name)
    if (owner.has(k) && owner.get(k) !== r.sourceRef) continue
    owner.set(k, r.sourceRef)
    fresh.push(r)
  }
  const at = new Date()
  for (let i = 0; i < fresh.length; i += 500) {
    await ex
      .insert(tags)
      .values(
        fresh
          .slice(i, i + 500)
          .map((r) => ({
            id: newId("tag"),
            ...r,
            createdAt: at,
            updatedAt: at,
          }))
      )
      .onConflictDoUpdate({
        target: tags.sourceRef,
        set: { name: sql`excluded.name`, updatedAt: at },
      })
  }
  return fresh.length
}
```

A source rename that collides with another tag's name is skipped by the same filter (the old name stays), which is the safe choice for a re-run.

Run: `bunx vitest run --config vitest.db.config.ts src/server/repos/__tests__/tags-upsert.db.test.ts`
Expected: PASS.

- [ ] **Step 6: The script**

```ts
// scripts/seed-tags.ts
/**
 * Loads the interest and skill catalogue. Run against one database at a time:
 *   DATABASE_URL=... bun scripts/seed-tags.ts --mesh d2026.bin --esco <folder with ESCO CSV files>
 * MeSH: https://nlmpubs.nlm.nih.gov/projects/mesh/MESH_FILES/asciimesh/ (public domain).
 * ESCO: download "ESCO dataset, CSV, English" from https://esco.ec.europa.eu/en/use-esco/download (CC BY 4.0).
 * Needed ESCO files: skills_en.csv, occupations_en.csv, occupationSkillRelations_en.csv, researchSkillsCollection_en.csv.
 */
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { parseArgs } from "node:util"
import { parse } from "csv-parse/sync"
import { escoHealthSkills, parseMesh } from "../src/domain/tag-sources"
import { getDb } from "../src/server/db/client.server"
import { upsertSourceTags } from "../src/server/repos/tags.server"

const { values } = parseArgs({
  options: { mesh: { type: "string" }, esco: { type: "string" } },
})
if (!values.mesh || !values.esco)
  throw new Error("Pass --mesh <file> and --esco <folder>.")

const csv = (file: string): Array<Record<string, string>> =>
  parse(readFileSync(join(values.esco!, file), "utf8"), {
    columns: true,
    skip_empty_lines: true,
  })

const interests = parseMesh(readFileSync(values.mesh, "utf8"))
const skills = escoHealthSkills({
  skills: csv("skills_en.csv"),
  occupations: csv("occupations_en.csv"),
  relations: csv("occupationSkillRelations_en.csv"),
  research: csv("researchSkillsCollection_en.csv"),
})
const db = getDb()
console.log(
  `interests: ${interests.length}, written ${await upsertSourceTags(db, interests)}`
)
console.log(
  `skills: ${skills.length}, written ${await upsertSourceTags(db, skills)}`
)
process.exit(0)
```

Before writing the import of `csv-parse`, check `package.json`: the faculty import already reads spreadsheets (`src/components/app/spreadsheet-reader.ts`). If a CSV parser is already a dependency, use it; otherwise `bun add -d csv-parse`. Check how other `scripts/*.ts` get a DB connection (`scripts/seed-e2e.ts`) and copy that exactly instead of `getDb()` if it differs. Open the downloaded ESCO files and confirm the column names used in the parser (`conceptUri`, `preferredLabel`, `iscoGroup`, `occupationUri`, `skillUri`); if ESCO's headers differ, fix the parser and its test together.

- [ ] **Step 7: Run the seed locally**

Download the two sources into the scratchpad (never into the repo), then:
Run: `DATABASE_URL=postgres://...:5452/... bun scripts/seed-tags.ts --mesh <path>/d2026.bin --esco <path>/esco`
Expected: two lines with counts in the low thousands. If either count is above 15,000 or below 1,000, report it to the user before going on.

- [ ] **Step 8: Runbook, checks, commit**

Add to `docs/runbook.md` a section "Interest and skill catalogue": the command above, where to download, that it is safe to re-run, that it runs once per environment (local, Neon dev, production) after the migration, and that ESCO needs the attribution line on `/people`.

Run: `bun run typecheck && bun run lint && bun run test && bun run test:db`

```bash
git add src/domain/tag-sources.ts src/domain/__tests__/tag-sources.test.ts src/server/repos/tags.server.ts src/server/repos/__tests__/tags-upsert.db.test.ts scripts/seed-tags.ts docs/runbook.md package.json bun.lock
git commit -m "feat(tags): seed interests from MeSH and skills from ESCO"
```

---

### Task 5: Tag picker, registration, student profile and the sign-in gate

**Files:**

- Create: `src/components/rh/TagPicker.tsx`, `src/features/tags/directory-fields.tsx`, `src/routes/onboarding/interests.tsx`
- Modify: `src/components/rh/index.ts`, `src/styles/` (picker list styles next to `.rh-kw`), `src/routes/register/academic.tsx`, `src/features/registration/academic-summary.tsx`, `src/routes/_app/_student/profile.tsx`, `src/features/auth/auth.functions.ts`, `src/lib/guards.ts`
- Test: `src/components/rh/__tests__/TagPicker.test.tsx`, `src/features/tags/__tests__/directory-fields.test.ts`

**Interfaces:**

- Consumes: Task 3 `searchTagsFn`, `tagSearchQuery`, `myDirectoryProfileQuery`, `saveDirectoryProfileFn`, `needsTags`; Task 2 `directoryProfileInput`.
- Produces:
  - `TagPicker({ id, value: Tag[], onChange(next: Tag[]), search(q: string): Promise<Tag[]>, placeholder?, invalid? })` (design system component; no data fetching inside, `search` is passed in).
  - `type DirectoryDraft = { interests: Tag[]; skills: Tag[]; listed: boolean }`, `emptyDirectoryDraft`, `checkDirectoryDraft(d): { ok: true; input: DirectoryProfileInput } | { ok: false; issues: Record<string,string> }` in `directory-fields.tsx`'s sibling `directory-draft.ts`.
  - `DirectoryFields({ value, onChange, errors, showListed? })`: the two pickers plus the switch.
  - `SessionView = Viewer & { needsTags: boolean }`.

- [ ] **Step 1: Draft helper test**

```ts
// src/features/tags/__tests__/directory-fields.test.ts
import { describe, expect, it } from "vitest"
import {
  checkDirectoryDraft,
  emptyDirectoryDraft,
} from "@/features/tags/directory-draft"

describe("checkDirectoryDraft", () => {
  it("names the empty picker", () => {
    const r = checkDirectoryDraft(emptyDirectoryDraft)
    expect(r).toEqual({
      ok: false,
      issues: {
        interestIds: "Pick at least one research interest.",
        skillIds: "Pick at least one skill.",
      },
    })
  })
  it("sends ids only", () => {
    const r = checkDirectoryDraft({
      interests: [{ id: "tag_a", name: "Stroke" }],
      skills: [{ id: "tag_b", name: "SPSS" }],
      listed: true,
    })
    expect(r).toEqual({
      ok: true,
      input: { interestIds: ["tag_a"], skillIds: ["tag_b"], listed: true },
    })
  })
})
```

```ts
// src/features/tags/directory-draft.ts
import { directoryProfileInput } from "@/domain/tags"
import type { DirectoryProfileInput, Tag } from "@/domain/tags"

export type DirectoryDraft = {
  interests: Array<Tag>
  skills: Array<Tag>
  listed: boolean
}
export const emptyDirectoryDraft: DirectoryDraft = {
  interests: [],
  skills: [],
  listed: true,
}

export function checkDirectoryDraft(
  d: DirectoryDraft
):
  | { ok: true; input: DirectoryProfileInput }
  | { ok: false; issues: Record<string, string> } {
  const r = directoryProfileInput.safeParse({
    interestIds: d.interests.map((t) => t.id),
    skillIds: d.skills.map((t) => t.id),
    listed: d.listed,
  })
  if (r.success) return { ok: true, input: r.data }
  const issues: Record<string, string> = {}
  for (const i of r.error.issues) issues[String(i.path[0])] ??= i.message
  return { ok: false, issues }
}
```

Run: `bunx vitest run src/features/tags/__tests__/directory-fields.test.ts` (fail first, then pass after writing the file).

- [ ] **Step 2: TagPicker test**

Look at an existing component test in `src/components/rh/__tests__/` and copy its render setup. Test:

```tsx
// src/components/rh/__tests__/TagPicker.test.tsx
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { TagPicker } from "../TagPicker"

describe("TagPicker", () => {
  it("adds a suggestion as a chip and removes it again", async () => {
    const onChange = vi.fn()
    const search = vi.fn(async () => [{ id: "tag_a", name: "Stroke" }])
    const { rerender } = render(
      <TagPicker id="i" value={[]} onChange={onChange} search={search} />
    )
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "str" } })
    fireEvent.click(await screen.findByRole("option", { name: "Stroke" }))
    expect(onChange).toHaveBeenLastCalledWith([{ id: "tag_a", name: "Stroke" }])
    rerender(
      <TagPicker
        id="i"
        value={[{ id: "tag_a", name: "Stroke" }]}
        onChange={onChange}
        search={search}
      />
    )
    fireEvent.click(screen.getByRole("button", { name: "Remove Stroke" }))
    expect(onChange).toHaveBeenLastCalledWith([])
  })
  it("does not offer a tag already picked", async () => {
    const search = vi.fn(async () => [{ id: "tag_a", name: "Stroke" }])
    render(
      <TagPicker
        id="i"
        value={[{ id: "tag_a", name: "Stroke" }]}
        onChange={() => {}}
        search={search}
      />
    )
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "str" } })
    await waitFor(() => expect(search).toHaveBeenCalled())
    expect(screen.queryByRole("option")).toBeNull()
  })
})
```

If the unit test setup has no DOM environment, add `// @vitest-environment jsdom` as the first line, as other component tests do.

- [ ] **Step 3: Write TagPicker**

```tsx
// src/components/rh/TagPicker.tsx
import { useEffect, useId, useState } from "react"
import { Icon } from "./Icon"
import type { Tag } from "@/domain/tags"

export type TagPickerProps = {
  id?: string
  value: Array<Tag & { retired?: boolean }>
  onChange: (next: Array<Tag>) => void
  /** Suggestions for what was typed; called after 2 characters, with a short pause. */
  search: (q: string) => Promise<Array<Tag>>
  placeholder?: string
  invalid?: boolean
}

/** Pick from a stored list: chips like KeywordInput, but no free text. */
export function TagPicker({
  id,
  value,
  onChange,
  search,
  placeholder,
  invalid,
}: TagPickerProps) {
  const listId = useId()
  const [q, setQ] = useState("")
  const [found, setFound] = useState<Array<Tag>>([])
  const [active, setActive] = useState(0)

  useEffect(() => {
    if (q.trim().length < 2) return setFound([])
    let stale = false
    const t = setTimeout(() => {
      void search(q.trim()).then((r) => {
        if (!stale) {
          setFound(r)
          setActive(0)
        }
      })
    }, 200)
    return () => {
      stale = true
      clearTimeout(t)
    }
  }, [q, search])

  const picked = new Set(value.map((t) => t.id))
  const options = found.filter((t) => !picked.has(t.id))
  const add = (t: Tag) => {
    onChange([...value, t])
    setQ("")
    setFound([])
  }

  return (
    <div className="rh-kw rh-tagpick" data-invalid={invalid || undefined}>
      {value.map((t) => (
        <span
          className="rh-tag"
          key={t.id}
          data-retired={t.retired || undefined}
        >
          {t.name}
          <button
            type="button"
            aria-label={`Remove ${t.name}`}
            onClick={() => onChange(value.filter((x) => x.id !== t.id))}
          >
            <Icon name="x" />
          </button>
        </span>
      ))}
      <input
        id={id}
        role="combobox"
        aria-expanded={options.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        value={q}
        placeholder={
          value.length
            ? "Add another"
            : (placeholder ?? "Type to search the list")
        }
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (!options.length) return
          if (e.key === "ArrowDown")
            setActive((a) => Math.min(a + 1, options.length - 1))
          else if (e.key === "ArrowUp") setActive((a) => Math.max(a - 1, 0))
          else if (e.key === "Enter") add(options[active]!)
          else if (e.key === "Escape") setFound([])
          else return
          e.preventDefault()
        }}
      />
      {options.length ? (
        <ul className="rh-tagpick__list" role="listbox" id={listId}>
          {options.map((t, i) => (
            <li
              key={t.id}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => add(t)}
            >
              {t.name}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
```

Export it from `src/components/rh/index.ts`. Add CSS in the stylesheet that holds `.rh-kw` (find with `grep -rn "rh-kw" src/styles`): `.rh-tagpick { position: relative }`, `.rh-tagpick__list` absolutely positioned under the box, using the same surface, border, radius, shadow and spacing tokens as the existing select/menu popover (copy from `row-menu` or the library search suggestions), `max-height: 16rem; overflow: auto`, `[aria-selected="true"]` uses the hover token, `.rh-tag[data-retired]` uses the muted text token with a "(retired)" suffix via `::after`. Match `design/research-hub-ds/` tokens; no new colours.

Run: `bunx vitest run src/components/rh/__tests__/TagPicker.test.tsx` and expect PASS.

- [ ] **Step 4: DirectoryFields**

```tsx
// src/features/tags/directory-fields.tsx
import { useQueryClient } from "@tanstack/react-query"
import { useCallback } from "react"
import { Checkbox, Field, TagPicker } from "@/components/rh"
import { tagSearchQuery } from "./tags.queries"
import type { DirectoryDraft } from "./directory-draft"
import type { TagKind } from "@/domain/tags"

/** Research interests, skills and, on profile pages, the directory switch. */
export function DirectoryFields({
  value,
  onChange,
  errors,
  showListed = true,
}: {
  value: DirectoryDraft
  onChange: (next: DirectoryDraft) => void
  errors: Record<string, string>
  showListed?: boolean
}) {
  const qc = useQueryClient()
  const searchFor = useCallback(
    (kind: TagKind) => (q: string) => qc.fetchQuery(tagSearchQuery(kind, q)),
    [qc]
  )
  return (
    <>
      <Field
        label="Research interests"
        htmlFor="interests"
        hint="Topics you want to work on. Type and pick from the list."
        error={errors.interestIds}
      >
        <TagPicker
          id="interests"
          value={value.interests}
          onChange={(interests) => onChange({ ...value, interests })}
          search={searchFor("interest")}
          invalid={!!errors.interestIds}
        />
      </Field>
      <Field
        label="Skills"
        htmlFor="skills"
        hint="Methods and abilities you bring, such as a lab technique or a statistics tool."
        error={errors.skillIds}
      >
        <TagPicker
          id="skills"
          value={value.skills}
          onChange={(skills) => onChange({ ...value, skills })}
          search={searchFor("skill")}
          invalid={!!errors.skillIds}
        />
      </Field>
      {showListed ? (
        <Checkbox
          checked={value.listed}
          onChange={(listed) => onChange({ ...value, listed })}
          label="Show me in the public directory"
          hint="When off, nobody can find or message you here."
        />
      ) : null}
    </>
  )
}
```

`searchFor("interest")` returns a new function each render; wrap each in `useMemo` keyed on `qc` so `TagPicker`'s effect does not re-run on every render. Check the real `Checkbox` props in `src/components/rh/Checkbox.tsx` and adapt the call (prop names may differ, for example `description` instead of `hint`).

- [ ] **Step 5: Registration step**

In `src/routes/register/academic.tsx`:

- Add `const [directory, setDirectory] = useState<DirectoryDraft>(emptyDirectoryDraft)`.
- Render `<DirectoryFields value={directory} onChange={setDirectory} errors={errors} showListed={false} />` after `<AcademicForm …/>` inside the form, under a short heading `<h2 className="auth-h2">What you work on</h2>` (use the heading class the page already uses for sub-sections; if none, a plain `Field` group is enough).
- In `onContinue`: run both `checkDraft(draft)` and `checkDirectoryDraft(directory)`, merge issues, go to "confirm" only when both pass.
- In `onCreate`: after `saveAcademicFn`, call `await saveDirectoryProfileFn({ data: d.input })`. Field issues from either call go back to the form step.
- Show interests and skills on the confirm step: pass them to `AcademicSummary` (add an optional `directory?: DirectoryDraft` prop that renders two more rows, "Research interests" and "Skills", as comma-separated names).
- Add the empty `DirectoryFields` to `RegisterAcademicPending` so the skeleton matches.

- [ ] **Step 6: Student profile page**

In `src/routes/_app/_student/profile.tsx` add a second panel under the academic form: "Research interests and skills". Load `myDirectoryProfileQuery` in the loader alongside the other two. It has its own form, its own "Save" button and its own notice, calls `saveDirectoryProfileFn`, invalidates `tagKeys.mine` and `["session"]`, and shows "Saved." on success. It is never disabled by the academic lock. Initial draft: `{ interests, skills, listed }` from the query.

- [ ] **Step 7: Session flag and the gate**

In `src/features/auth/auth.functions.ts`:

```ts
export type SessionView = Viewer & { needsTags: boolean }

export const sessionFn = createServerFn({ method: "GET" })
  .middleware([publicMiddleware])
  .handler(async ({ context }): Promise<SessionView | null> => {
    if (!context.viewer) return null
    const { currentDeps } = await import("@/server/deps.server")
    const { needsTags } = await import("@/server/services/tags.server")
    return {
      ...context.viewer,
      needsTags: await needsTags(currentDeps(), context.viewer),
    }
  })
```

In `src/lib/guards.ts`, inside `requireSignedIn` after the password check:

```ts
if (s.needsTags && !GATE_FREE.includes(location.pathname))
  throw redirect({ href: "/onboarding/interests" })
```

with `const GATE_FREE = ["/first-sign-in", "/onboarding/interests", "/onboarding/profile"]` at the top. Every save of the directory profile must invalidate `["session"]` so the gate lifts.

- [ ] **Step 8: Onboarding route**

```tsx
// src/routes/onboarding/interests.tsx
```

Model it on `src/routes/onboarding/profile.tsx`: `beforeLoad: requireRoleRoute(context, location, ["student", "supervisor"])`; loader `ensureQueryData(myDirectoryProfileQuery)`; `AuthLayout` with heading "What do you work on?" and sub-text "Pick your research interests and skills so students and supervisors can find you. This takes a minute."; body is `DirectoryFields` (switch shown) and a primary button "Continue". On success: invalidate `["session"]` and `tagKeys.mine`, then navigate to `homePathFor(session)`. Pending component renders the same layout with empty fields.

- [ ] **Step 9: Checks, walkthrough, commit**

Run: `bun run typecheck && bun run lint && bun run test && bun run test:db`

Walkthrough (seed the local catalogue first, Task 4 Step 7): `bun run dev`, then with `agent-browser --session people --args "--no-sandbox"`: register a new student through both steps picking 2 interests and 1 skill; sign in as a seeded student without tags and confirm the redirect to `/onboarding/interests`, fill it, land on home; open My details, change skills, save. Each at 375 px and 1280 px, light and dark. Compare with `design/research-hub-ds/screens/ScreenRegisterWeb.html` and `ScreenRegisterPhone.html`.

```bash
git add src/components/rh src/styles src/features/tags src/features/registration src/routes/register src/routes/onboarding src/routes/_app/_student/profile.tsx src/features/auth/auth.functions.ts src/lib/guards.ts
git commit -m "feat(registration): students pick research interests and skills"
```

---

### Task 6: Supervisors move from expertise to interests and skills

**Files:**

- Modify: `src/domain/staff.ts`, `src/server/services/onboarding.server.ts`, `src/features/onboarding/supervisor-profile-form.tsx`, `src/routes/onboarding/profile.tsx`, `src/server/repos/staff.server.ts`, `src/server/services/staff.server.ts`, `src/features/supervisors/faculty-columns.ts`, `src/features/supervisors/import-faculty-dialog.tsx`, `src/features/supervisors/__tests__/faculty-columns.test.ts`, `src/server/repos/cosupervisors.server.ts`, `src/server/services/cosupervisor.server.ts`, `src/features/cosupervisor/add-cosupervisor-dialog.tsx`, `src/server/repos/research.server.ts`, `src/server/services/research.server.ts`, `src/features/research/supervisor-picker.tsx`, `src/server/db/schema.server.ts`
- Create: generated migration dropping `supervisors.expertise`
- Test: update `src/domain/__tests__/staff.test.ts`, `src/server/services/__tests__/onboarding.db.test.ts`, `staff.db.test.ts`, `cosupervisor.db.test.ts`

**Interfaces:**

- Consumes: Task 3 `tagNamesSql`, `saveDirectoryProfileFn`, `myDirectoryProfileQuery`; Task 5 `DirectoryFields`, `checkDirectoryDraft`.
- Produces: `supervisorProfileInput` without `expertise`; `facultyRow` and `importInput` rows without `expertise`; `searchSupervisors` rows and the supervisor picker rows carry `interests: string[]` instead of `expertise`.

- [ ] **Step 1: Update tests first**

- `src/domain/__tests__/staff.test.ts`: remove expertise cases; assert `supervisorProfileInput.parse({ designation: "Professor", placesPerSession: 8 })` succeeds.
- `faculty-columns.test.ts`: remove the expertise column cases.
- `cosupervisor.db.test.ts`: where a test searched by expertise, seed tags with `seedTag` and `tagPerson` and search by a tag name; assert the result has `interests: ["Stroke"]`.
- `onboarding.db.test.ts` and `staff.db.test.ts`: remove `expertise` from inputs and expectations.
- Add to `cosupervisor.db.test.ts`: "matches a skill name" (tag a supervisor with skill `SPSS`, search `"spss"`, expect them found).

Run: `bun run test && bun run test:db` and expect type or assertion failures in exactly these files.

- [ ] **Step 2: Domain and services**

- `src/domain/staff.ts`: delete `expertiseItem`, `splitExpertise`, the `expertise` keys in `facultyRow`, `importInput` rows and `supervisorProfileInput`.
- `src/server/services/onboarding.server.ts`: `supervisorProfile` drops `expertise`; `saveSupervisorProfile` drops `expertise` from `updateSupervisor`.
- `src/server/repos/staff.server.ts` and `src/server/services/staff.server.ts`: remove the `expertise` field from insert types and values.
- `src/features/supervisors/faculty-columns.ts`: remove the expertise column definition and its use; `import-faculty-dialog.tsx`: change the help text to "name, personal email, designation, and optionally mobile."

- [ ] **Step 3: Searches read tags**

In `src/server/repos/cosupervisors.server.ts` `searchSupervisors`:

```ts
      interests: tagNamesSql(supervisors.userId, "interest"),
```

replacing `expertise: supervisors.expertise`, and replace the `or(...)` with:

```ts
or(
  ilike(profiles.fullName, like),
  sql`exists (
            select 1 from ${personTags} pt join ${tags} t on t.id = pt.tag_id
            where pt.user_id = ${supervisors.userId} and t.name ilike ${like}
          )`
)
```

Do the same field swap in `src/server/repos/research.server.ts:196` and `src/server/services/research.server.ts:218` (rename the field to `interests`). Update `supervisor-picker.tsx` (`s.interests.slice(0, 3).join(", ")`) and `add-cosupervisor-dialog.tsx` (`m.interests`, placeholder "Search by name, interest or skill"). Update the service comment at `cosupervisor.server.ts:112` to say "by name, interest or skill".

- [ ] **Step 4: Supervisor profile form**

In `supervisor-profile-form.tsx`:

- Remove the `KeywordInput` field and `expertise` state.
- Add `const [directory, setDirectory] = useState<DirectoryDraft>(…)` initialised from a new prop `savedDirectory: MyDirectoryProfile`.
- Render `<DirectoryFields value={directory} onChange={setDirectory} errors={errors} />` where the expertise field was.
- `onSubmit`: validate both (`supervisorProfileInput` and `checkDirectoryDraft`), then `await saveSupervisorProfileFn(...)`, then `await saveDirectoryProfileFn(...)`, then invalidate `onboardingKeys.supervisorProfile`, `tagKeys.mine` and `["session"]`.
- The "How students see you" card shows `directory.interests` names as `rh-tag` chips instead of expertise.
- Skeleton: replace the expertise field with an empty `DirectoryFields`.

Both routes that render the form (`/onboarding/profile` and `/supervisor/profile`) load `myDirectoryProfileQuery` and pass `savedDirectory`.

- [ ] **Step 5: Drop the column**

Remove `expertise` from `supervisors` in `schema.server.ts`. Run `bun run db:generate`, check the SQL is only `ALTER TABLE "supervisors" DROP COLUMN "expertise";`, then `bun run db:migrate && bun run db:migrate:test`. Search for leftovers: `grep -rn "expertise" src e2e scripts` must show only UI copy that is intentionally kept (for example "brings expertise you do not have"), nothing that reads data.

- [ ] **Step 6: Checks, walkthrough, commit**

Run: `bun run typecheck && bun run lint && bun run test && bun run test:db`

Walkthrough: supervisor onboarding (`/onboarding/profile`) and `/supervisor/profile`, the student's supervisor picker and the co-supervisor dialog search by a skill. 375 px and 1280 px, light and dark, against `ScreenSupervisorInvite.html` and `ScreenCoSupervisor.html`.

```bash
git add -A src e2e
git commit -m "feat(supervisor): research interests and skills replace areas of expertise"
```

---

### Task 7: Public people directory

**Files:**

- Create: `src/server/repos/directory.server.ts`, `src/server/services/directory.server.ts`, `src/features/people/people.functions.ts`, `src/features/people/people.queries.ts`, `src/features/people/people-search.tsx`, `src/features/people/person-card.tsx`, `src/routes/people.tsx`
- Modify: `src/features/library/library-header.tsx` (add the "People" link)
- Test: `src/server/services/__tests__/directory.db.test.ts`

**Interfaces:**

- Consumes: Task 2 `peopleQuery`, `PersonRow`, `toPersonCard`, `PEOPLE_PAGE_SIZE`; Task 3 `tagNamesSql`.
- Produces:
  - repo `searchPeople(ex, q: PeopleQuery): Promise<{ rows: PersonRow[]; total: number }>`, `peopleFacets(ex, q): Promise<{ interest: Facet[]; skill: Facet[]; institute: Facet[] }>` with `type Facet = { value: string; label: string; count: number }`, and `listedPerson(ex, userId): Promise<{ email: string; name: string } | undefined>` (used by Task 8)
  - service `searchDirectory(deps, q: PeopleQuery): Promise<{ people: PersonCard[]; total: number; page: number; facets: … }>`
  - `searchPeopleFn` (public GET), `peopleSearchQuery(q)`

- [ ] **Step 1: Failing DB test**

```ts
// src/server/services/__tests__/directory.db.test.ts
import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { profiles, supervisors } from "@/server/db/schema.server"
import { searchDirectory } from "@/server/services/directory.server"
import { testDeps } from "@/server/__tests__/helpers"
import {
  seedInstitute,
  seedStudent,
  seedSupervisor,
  seedTag,
  tagPerson,
} from "@/server/__tests__/seed"

afterAll(closeTestDb)
beforeEach(async () => {
  await resetTestDb([
    "person_tags",
    "tags",
    "supervisors",
    "students",
    "memberships",
    "profiles",
    "programs",
    "institutes",
  ])
  const db = testDb()
  await seedInstitute(db)
  await seedInstitute(db, { id: "ins_new", code: "NEW", stage: "setting_up" })
  await seedTag(db, "tag_stroke", "Stroke", "interest")
  await seedTag(db, "tag_asthma", "Asthma", "interest")
  await seedTag(db, "tag_spss", "SPSS", "skill")
  await seedTag(db, "tag_pcr", "PCR", "skill")
  for (const [id, tagIds] of [
    ["u_amna", ["tag_stroke", "tag_spss"]],
    ["u_bilal", ["tag_stroke", "tag_pcr"]],
    ["u_cara", ["tag_asthma", "tag_spss"]],
  ] as const) {
    await seedStudent(db, id)
    await tagPerson(db, id, [...tagIds])
  }
  await seedSupervisor(db, "u_sara")
  await tagPerson(db, "u_sara", ["tag_stroke", "tag_spss"])
})

const ids = (r: Awaited<ReturnType<typeof searchDirectory>>) =>
  r.people.map((p) => p.id)

describe("searchDirectory", () => {
  it("lists students on the students tab and supervisors on the other", async () => {
    const { deps } = testDeps()
    expect(ids(await searchDirectory(deps, { tab: "students" }))).toEqual([
      "u_amna",
      "u_bilal",
      "u_cara",
    ])
    expect(ids(await searchDirectory(deps, { tab: "supervisors" }))).toEqual([
      "u_sara",
    ])
  })
  it("needs every chosen tag", async () => {
    const { deps } = testDeps()
    const r = await searchDirectory(deps, {
      tab: "students",
      interest: ["tag_stroke"],
      skill: ["tag_spss"],
    })
    expect(ids(r)).toEqual(["u_amna"])
    expect(r.total).toBe(1)
  })
  it("searches names", async () => {
    const { deps } = testDeps()
    expect(
      ids(await searchDirectory(deps, { tab: "students", q: "BIL" }))
    ).toEqual(["u_bilal"])
  })
  it("leaves out unlisted, untagged, unfinished, deactivated and not-live people", async () => {
    const { deps } = testDeps()
    const db = testDb()
    await db
      .update(profiles)
      .set({ listed: false })
      .where(eq(profiles.id, "u_amna"))
    await seedStudent(db, "u_notags")
    await seedStudent(db, "u_draft", { detailsDone: false })
    await tagPerson(db, "u_draft", ["tag_stroke", "tag_spss"])
    await seedStudent(db, "u_new", { instituteId: "ins_new" })
    await tagPerson(db, "u_new", ["tag_stroke", "tag_spss"])
    await db
      .update(supervisors)
      .set({ deactivatedAt: new Date() })
      .where(eq(supervisors.userId, "u_sara"))
    expect(ids(await searchDirectory(deps, { tab: "students" }))).toEqual([
      "u_bilal",
      "u_cara",
    ])
    expect(ids(await searchDirectory(deps, { tab: "supervisors" }))).toEqual([])
  })
  it("never sends an email address, mobile or student numbers", async () => {
    const { deps } = testDeps()
    const text = JSON.stringify(
      await searchDirectory(deps, { tab: "students" })
    )
    expect(text).not.toContain("@example.com")
    expect(text).not.toContain("ENR-")
    expect(text).not.toContain("KMU/")
  })
  it("counts facets over the matching people", async () => {
    const { deps } = testDeps()
    const r = await searchDirectory(deps, {
      tab: "students",
      interest: ["tag_stroke"],
    })
    expect(r.facets.skill).toEqual([
      { value: "tag_pcr", label: "PCR", count: 1 },
      { value: "tag_spss", label: "SPSS", count: 1 },
    ])
  })
})
```

`seedStudent` uses the id as `fullName`, so names are `u_amna` and so on; the name search `"BIL"` matches `u_bilal`. Order is by name.

Run: `bunx vitest run --config vitest.db.config.ts src/server/services/__tests__/directory.db.test.ts` and expect FAIL (module missing).

- [ ] **Step 2: Repo**

```ts
// src/server/repos/directory.server.ts
import {
  and,
  asc,
  count,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  sql,
} from "drizzle-orm"
import {
  institutes,
  personTags,
  profiles,
  programs,
  students,
  supervisors,
  tags,
} from "../db/schema.server"
import { tagNamesSql } from "./tags.server"
import type { SQL } from "drizzle-orm"
import type { Executor } from "../db/client.server"
import type { PeopleQuery, PersonRow } from "@/domain/directory"
import { PEOPLE_PAGE_SIZE } from "@/domain/directory"

const escapeLike = (q: string) => q.replace(/[\\%_]/g, (c) => `\\${c}`)

const holds = (userId: SQL | typeof profiles.id, tagId: string) =>
  sql`exists (select 1 from ${personTags} where ${personTags.userId} = ${userId} and ${personTags.tagId} = ${tagId})`

const hasKind = (kind: "interest" | "skill") =>
  sql`exists (select 1 from ${personTags} pt join ${tags} t on t.id = pt.tag_id where pt.user_id = ${profiles.id} and t.kind = ${kind})`
```

Drizzle needs the select list up front, so there is one concrete query per tab, sharing `sharedFilters`:

```ts
export async function searchPeople(
  ex: Executor,
  q: PeopleQuery
): Promise<{ rows: Array<PersonRow>; total: number }> {
  const filters = sharedFilters(q)
  const page = q.page ?? 1
  const select = {
    userId: profiles.id,
    name: profiles.fullName,
    email: profiles.email,
    mobile: profiles.mobile,
    institute: institutes.name,
    interests: tagNamesSql(profiles.id, "interest"),
    skills: tagNamesSql(profiles.id, "skill"),
  }
  if (q.tab === "students") {
    const where = and(...filters, isNotNull(students.detailsCompletedAt))
    const query = ex
      .select({
        ...select,
        cnic: students.cnic,
        enrollmentNo: students.enrollmentNo,
        registrationNo: students.registrationNo,
        program: sql<
          string | null
        >`coalesce(${programs.name}, ${students.otherProgramName})`,
        semester: students.semester,
        designation: sql<null>`null`,
        total: sql<number>`count(*) over ()::int`,
      })
      .from(students)
      .innerJoin(profiles, eq(profiles.id, students.userId))
      .innerJoin(institutes, eq(institutes.id, students.instituteId))
      .leftJoin(programs, eq(programs.id, students.programId))
      .where(where)
      .orderBy(asc(profiles.fullName))
      .limit(PEOPLE_PAGE_SIZE)
      .offset((page - 1) * PEOPLE_PAGE_SIZE)
    const rows = await query
    return { rows, total: rows[0]?.total ?? 0 }
  }
  const where = and(
    ...filters,
    isNotNull(supervisors.profileCompletedAt),
    isNull(supervisors.deactivatedAt)
  )
  const rows = await ex
    .select({
      ...select,
      cnic: sql<null>`null`,
      enrollmentNo: sql<null>`null`,
      registrationNo: sql<null>`null`,
      program: sql<null>`null`,
      semester: sql<null>`null`,
      designation: supervisors.designation,
      total: sql<number>`count(*) over ()::int`,
    })
    .from(supervisors)
    .innerJoin(profiles, eq(profiles.id, supervisors.userId))
    .innerJoin(institutes, eq(institutes.id, supervisors.instituteId))
    .where(where)
    .orderBy(asc(profiles.fullName))
    .limit(PEOPLE_PAGE_SIZE)
    .offset((page - 1) * PEOPLE_PAGE_SIZE)
  return { rows, total: rows[0]?.total ?? 0 }
}

function sharedFilters(q: PeopleQuery): Array<SQL | undefined> {
  return [
    eq(profiles.listed, true),
    eq(institutes.stage, "live"),
    hasKind("interest"),
    hasKind("skill"),
    q.q ? ilike(profiles.fullName, `%${escapeLike(q.q)}%`) : undefined,
    q.institute?.length ? inArray(institutes.code, q.institute) : undefined,
    ...[...(q.interest ?? []), ...(q.skill ?? [])].map((id) =>
      holds(profiles.id, id)
    ),
  ]
}
```

The private fields are selected on purpose so `toPersonCard`'s test stays meaningful and the service is the single place that strips them. If a page past the end returns no rows, `total` is 0; the service then re-runs page 1 count only when `page > 1` (simplest: run a separate `count()` query with the same joins and `where`; prefer that over the window function if the window version complicates typing).

Facets: one query per kind over the same filtered people:

```ts
export async function peopleFacets(ex: Executor, q: PeopleQuery) {
  const people = await matchingIds(ex, q) // select profiles.id with the same joins and where, no limit
  if (!people.length) return { interest: [], skill: [], institute: [] }
  const byKind = (kind: "interest" | "skill") =>
    ex
      .select({ value: tags.id, label: tags.name, count: count() })
      .from(personTags)
      .innerJoin(tags, eq(tags.id, personTags.tagId))
      .where(and(eq(tags.kind, kind), inArray(personTags.userId, people)))
      .groupBy(tags.id, tags.name)
      .orderBy(sql`count(*) desc`, asc(tags.name))
      .limit(30)
  const inst = ex
    .select({ value: institutes.code, label: institutes.name, count: count() })
    .from(institutes)
    .innerJoin(
      q.tab === "students" ? students : supervisors,
      eq(
        q.tab === "students" ? students.instituteId : supervisors.instituteId,
        institutes.id
      )
    )
    .where(
      inArray(
        q.tab === "students" ? students.userId : supervisors.userId,
        people
      )
    )
    .groupBy(institutes.code, institutes.name)
    .orderBy(asc(institutes.name))
  const [interest, skill, institute] = await Promise.all([
    byKind("interest"),
    byKind("skill"),
    inst,
  ])
  return { interest, skill, institute }
}
```

`matchingIds` is the same select as `searchPeople` with only `{ id: profiles.id }` and no limit. For thousands of people this is fine; if the facet test order is ambiguous, keep `count desc, name asc` as written and adjust the test to that order.

Also add, for Task 8:

```ts
/** A person who can be messaged: the same rules as the directory, in either role. Server-only: returns the email. */
export async function listedPerson(
  ex: Executor,
  userId: string
): Promise<{ name: string; email: string } | undefined> {
  const live = (
    instituteId: typeof students.instituteId | typeof supervisors.instituteId
  ) =>
    sql`exists (select 1 from ${institutes} where ${institutes.id} = ${instituteId} and ${institutes.stage} = 'live')`
  const [p] = await ex
    .select({ name: profiles.fullName, email: profiles.email })
    .from(profiles)
    .where(
      and(
        eq(profiles.id, userId),
        eq(profiles.listed, true),
        hasKind("interest"),
        hasKind("skill"),
        or(
          sql`exists (select 1 from ${students} where ${students.userId} = ${profiles.id}
            and ${students.detailsCompletedAt} is not null and ${live(students.instituteId)})`,
          sql`exists (select 1 from ${supervisors} where ${supervisors.userId} = ${profiles.id}
            and ${supervisors.profileCompletedAt} is not null and ${supervisors.deactivatedAt} is null
            and ${live(supervisors.instituteId)})`
        )
      )
    )
  return p
}
```

Add `or` to the `drizzle-orm` import.

- [ ] **Step 3: Service, function, query**

```ts
// src/server/services/directory.server.ts
import { toPersonCard } from "@/domain/directory"
import { peopleFacets, searchPeople } from "../repos/directory.server"
import type { Deps } from "../deps.server"
import type { PeopleQuery } from "@/domain/directory"

/** Public. Cards only: private fields stop here. */
export async function searchDirectory(deps: Deps, q: PeopleQuery) {
  const [{ rows, total }, facets] = await Promise.all([
    searchPeople(deps.db, q),
    peopleFacets(deps.db, q),
  ])
  return { people: rows.map(toPersonCard), total, page: q.page ?? 1, facets }
}
```

```ts
// src/features/people/people.functions.ts
import { createServerFn } from "@tanstack/react-start"
import { peopleQuery } from "@/domain/directory"
import { errorMiddleware } from "@/features/shared/middleware"
import { validate } from "@/lib/validate"

export const searchPeopleFn = createServerFn({ method: "GET" })
  .middleware([errorMiddleware])
  .validator(validate(peopleQuery))
  .handler(async ({ data }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { searchDirectory } =
      await import("@/server/services/directory.server")
    return searchDirectory(currentDeps(), data)
  })
```

```ts
// src/features/people/people.queries.ts
import { queryOptions } from "@tanstack/react-query"
import { searchPeopleFn } from "./people.functions"
import type { PeopleQuery } from "@/domain/directory"

export const peopleKeys = { search: (q: PeopleQuery) => ["people", q] as const }
export const peopleSearchQuery = (q: PeopleQuery) =>
  queryOptions({
    queryKey: peopleKeys.search(q),
    queryFn: () => searchPeopleFn({ data: q }),
  })
export type PeopleResult = Awaited<ReturnType<typeof searchPeopleFn>>
```

Run the DB test: expect PASS.

- [ ] **Step 4: Page**

`src/routes/people.tsx`: copy the structure of `src/routes/library.tsx` exactly (validateSearch with `peopleQuery.safeParse`, `loaderDeps`, SSR `ensureQueryData` vs client prefetch, `keepPreviousData`). `head` meta: title "People · Research Hub", description "Find students and supervisors of Khyber Medical University institutes by research interest and skill.", and `{ name: "robots", content: "noindex" }`.

`src/features/people/people-search.tsx`: modelled on `LibrarySearch`:

- Hero heading "People", intro "Students and supervisors of KMU institutes. Filter by research interest or skill, then send a message. Email addresses stay private."
- `Tabs` (from `@/components/rh`) Students / Supervisors, switching `tab` and clearing `page`.
- Name search box (reuse `SearchBar` from `@/components/rh`).
- Left column facets with `FacetGroup`: "Research interests", "Skills", "Institute" from `result.facets`; checked state from `search.interest`, `search.skill`, `search.institute`; chips to remove filters and "Clear filters", same as the library. On phones, the same "Filters" dialog the library uses.
- Result list of `PersonCard`s, `Pagination` with `PEOPLE_PAGE_SIZE`, `EmptyState` "No one matches these filters." with a "Clear filters" button.
- Footer line under the list: "Skills from ESCO, the European Skills, Competences, Qualifications and Occupations classification (European Commission, CC BY 4.0). Interests from MeSH (U.S. National Library of Medicine)." with links to both.
- A skeleton (`PeopleSkeleton`) and error state (`LoadError`) like the library's.

`src/features/people/person-card.tsx`:

```tsx
import { Button, Person } from "@/components/rh"
import type { PersonCard as Card } from "@/domain/directory"

/** One person in the directory: who they are, what they work on, and a way to write to them. */
export function PersonCard({
  person,
  onMessage,
}: {
  person: Card
  onMessage: () => void
}) {
  return (
    <article className="person-card">
      <Person name={person.name} sub={`${person.line} · ${person.institute}`} />
      <dl className="person-card__tags">
        <dt>Research interests</dt>
        <dd>
          {person.interests.map((t) => (
            <span className="rh-tag" key={t}>
              {t}
            </span>
          ))}
        </dd>
        <dt>Skills</dt>
        <dd>
          {person.skills.map((t) => (
            <span className="rh-tag" key={t}>
              {t}
            </span>
          ))}
        </dd>
      </dl>
      <Button variant="quiet" icon="mail" onClick={onMessage}>
        Send a message
      </Button>
    </article>
  )
}
```

Card styles go in the feature's stylesheet next to the library result card styles, using existing tokens; show at most 6 tags per row with "+N more" (a `<details>` toggle) so long lists do not blow up the card.

Add `{ label: "People", link: { to: "/people" } }` to the `LibraryHeader` links and use `LibraryHeader` on `/people` too.

- [ ] **Step 5: Checks, walkthrough, commit**

Run: `bun run typecheck && bun run lint && bun run test && bun run test:db`

Walkthrough signed out: `/people`, both tabs, add and remove an interest filter, a skill filter, an institute filter, name search, paging, Back button restores filters. 375 px and 1280 px, light and dark, compared with `ScreenLibrary.html`.

```bash
git add src/server/repos/directory.server.ts src/server/services/directory.server.ts src/server/services/__tests__/directory.db.test.ts src/features/people src/routes/people.tsx src/features/library/library-header.tsx src/styles
git commit -m "feat(people): public directory of students and supervisors by interest and skill"
```

---

### Task 8: Send a message without showing the address

**Files:**

- Create: `src/server/repos/contact-messages.server.ts`, `src/server/services/contact.server.ts`, `src/features/people/message-dialog.tsx`
- Modify: `src/server/ports.server.ts`, `src/server/mail/resend.server.ts`, `src/server/mail/templates.server.ts`, `src/features/people/people.functions.ts`, `src/features/people/people-search.tsx`, `src/server/jobs/hourly.server.ts`
- Test: `src/server/services/__tests__/contact.db.test.ts`, `src/server/mail/__tests__/` (Resend body includes `reply_to`)

**Interfaces:**

- Consumes: Task 2 `contactInput`, `CONTACT_LIMITS`; Task 7 `listedPerson`.
- Produces:
  - `MailerPort.send` gains optional `replyTo?: string`.
  - `contactMessage(v: { recipientName; senderName; senderEmail; subject; message; reference }): Mail` template.
  - repo: `logContactMessage(ex, row)`, `countFromIpSince(ex, ipHash, since: Date): Promise<number>`, `countToRecipientSince(ex, recipientId, since): Promise<number>`, `purgeContactMessages(ex, before: Date): Promise<void>`
  - service: `sendContactMessage(deps, input: ContactInput, ip: string | null): Promise<void>`
  - `sendMessageFn` (public POST)

- [ ] **Step 1: Failing DB test**

```ts
// src/server/services/__tests__/contact.db.test.ts
import { eq } from "drizzle-orm"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { closeTestDb, resetTestDb, testDb } from "@/server/db/test-db.server"
import { contactMessages, profiles } from "@/server/db/schema.server"
import { sendContactMessage } from "@/server/services/contact.server"
import { testDeps } from "@/server/__tests__/helpers"
import {
  seedInstitute,
  seedStudent,
  seedTag,
  tagPerson,
} from "@/server/__tests__/seed"

afterAll(closeTestDb)
beforeEach(async () => {
  await resetTestDb([
    "contact_messages",
    "person_tags",
    "tags",
    "students",
    "memberships",
    "profiles",
    "programs",
    "institutes",
  ])
  const db = testDb()
  await seedInstitute(db)
  await seedTag(db, "tag_stroke", "Stroke", "interest")
  await seedTag(db, "tag_spss", "SPSS", "skill")
  await seedStudent(db, "u_amna")
  await tagPerson(db, "u_amna", ["tag_stroke", "tag_spss"])
})

const input = {
  recipientId: "u_amna",
  senderName: "Dr Bilal",
  senderEmail: "bilal@example.org",
  subject: "Your stroke project",
  message: "I would like to talk about your interest in stroke rehab.",
  turnstileToken: "t",
}

describe("sendContactMessage", () => {
  it("mails the person with Reply-To set to the sender and logs no body", async () => {
    const { deps, mailer } = testDeps()
    await sendContactMessage(deps, input, "1.2.3.4")
    expect(mailer.outbox).toHaveLength(1)
    const m = mailer.outbox[0]!
    expect(m.to).toBe("u_amna@example.com")
    expect(m.replyTo).toBe("bilal@example.org")
    expect(m.subject).toBe("Your stroke project")
    expect(m.text).toContain("I would like to talk")
    expect(m.text).toContain("Dr Bilal")
    const [row] = await testDb().select().from(contactMessages)
    expect(row!.senderEmail).toBe("bilal@example.org")
    expect(row!.ipHash).not.toContain("1.2.3.4")
    expect(m.text).toContain(row!.id)
  })
  it("refuses a failed human check", async () => {
    const { deps } = testDeps({ turnstile: { verify: async () => false } })
    await expect(
      sendContactMessage(deps, input, "1.2.3.4")
    ).rejects.toMatchObject({ code: "VALIDATION" })
  })
  it("refuses an unlisted or unknown person with the same message", async () => {
    const { deps, mailer } = testDeps()
    await testDb()
      .update(profiles)
      .set({ listed: false })
      .where(eq(profiles.id, "u_amna"))
    await expect(
      sendContactMessage(deps, input, "1.2.3.4")
    ).rejects.toMatchObject({ code: "NOT_FOUND" })
    await expect(
      sendContactMessage(deps, { ...input, recipientId: "u_nope" }, "1.2.3.4")
    ).rejects.toMatchObject({ code: "NOT_FOUND" })
    expect(mailer.outbox).toHaveLength(0)
  })
  it("allows 5 messages an hour from one address", async () => {
    const { deps } = testDeps()
    for (let i = 0; i < 5; i++) await sendContactMessage(deps, input, "1.2.3.4")
    await expect(
      sendContactMessage(deps, input, "1.2.3.4")
    ).rejects.toMatchObject({
      code: "RATE_LIMITED",
      message: "Too many messages. Please try again later.",
    })
  })
  it("allows 10 messages a day to one person", async () => {
    const { deps } = testDeps()
    for (let i = 0; i < 10; i++)
      await sendContactMessage(deps, input, `10.0.0.${i}`)
    await expect(
      sendContactMessage(deps, input, "10.0.0.99")
    ).rejects.toMatchObject({ code: "RATE_LIMITED" })
  })
})
```

Check `src/lib/app-error.ts` for the code name used for rate limits (it may be `RATE_LIMITED` or `TOO_MANY`); use the existing one in both test and service. Check the test env sets `TOKEN_PEPPER` (other DB tests hash tokens, so it does).

Run: expect FAIL (module missing).

- [ ] **Step 2: Mailer port and Resend**

In `ports.server.ts` add `replyTo?: string` to `MailerPort.send`'s argument. In `resend.server.ts` destructure `replyTo` and add `...(replyTo && { reply_to: [replyTo] })` to the JSON body. Add a unit test in `src/server/mail/__tests__/resend.test.ts` (create if missing; stub `fetch` with `vi.stubGlobal`) asserting the body has `reply_to: ["bilal@example.org"]`. `pausedMailer` and `memoryMailer` need no change (memory keeps the whole object).

- [ ] **Step 3: Template**

In `templates.server.ts`:

```ts
/** A message from the people directory. The receiver's address is never shown to the sender. */
export function contactMessage(v: {
  recipientName: string
  senderName: string
  senderEmail: string
  subject: string
  message: string
  reference: string
}): Mail {
  return mail({
    subject: v.subject,
    paragraphs: [
      `Dear ${v.recipientName},`,
      `${v.senderName} (${v.senderEmail}) sent you this message through the KMU Research Hub people directory:`,
      v.message,
      `Reply to this email to answer ${v.senderName} directly.`,
    ],
    after: [
      "Your email address was not shown to them. To stop messages, turn off 'Show me in the public directory' in your profile.",
      `To report misuse, forward this mail to the KMU admin. Reference: ${v.reference}.`,
    ],
  })
}
```

- [ ] **Step 4: Repo**

```ts
// src/server/repos/contact-messages.server.ts
import { and, count, eq, gte, lt } from "drizzle-orm"
import { contactMessages } from "../db/schema.server"
import type { Executor } from "../db/client.server"

export async function logContactMessage(
  ex: Executor,
  row: typeof contactMessages.$inferInsert
) {
  await ex.insert(contactMessages).values(row)
}

export async function countFromIpSince(
  ex: Executor,
  ipHash: string,
  since: Date
) {
  const [r] = await ex
    .select({ n: count() })
    .from(contactMessages)
    .where(
      and(
        eq(contactMessages.ipHash, ipHash),
        gte(contactMessages.createdAt, since)
      )
    )
  return r?.n ?? 0
}

export async function countToRecipientSince(
  ex: Executor,
  recipientId: string,
  since: Date
) {
  const [r] = await ex
    .select({ n: count() })
    .from(contactMessages)
    .where(
      and(
        eq(contactMessages.recipientId, recipientId),
        gte(contactMessages.createdAt, since)
      )
    )
  return r?.n ?? 0
}

export async function purgeContactMessages(ex: Executor, before: Date) {
  await ex.delete(contactMessages).where(lt(contactMessages.createdAt, before))
}
```

- [ ] **Step 5: Service**

```ts
// src/server/services/contact.server.ts
import { CONTACT_LIMITS } from "@/domain/directory"
import { newId } from "@/domain/ids"
import { AppError } from "@/lib/app-error"
import { hashToken } from "../crypto/tokens.server"
import { appEnv } from "../env.server"
import { contactMessage } from "../mail/templates.server"
import {
  countFromIpSince,
  countToRecipientSince,
  logContactMessage,
} from "../repos/contact-messages.server"
import { listedPerson } from "../repos/directory.server"
import { verifyHuman } from "../turnstile.server"
import type { Deps } from "../deps.server"
import type { ContactInput } from "@/domain/directory"

const HOUR = 3_600_000
const GONE = "This person is not taking messages."
const TOO_MANY = "Too many messages. Please try again later."

/** Public. The address is read and used here only; the browser never sees it. */
export async function sendContactMessage(
  deps: Deps,
  input: ContactInput,
  ip: string | null
): Promise<void> {
  await verifyHuman(deps, input.turnstileToken, ip)
  const person = await listedPerson(deps.db, input.recipientId)
  if (!person) throw new AppError("NOT_FOUND", GONE)
  const now = deps.ports.now()
  const ipHash = await hashToken(
    `contact:${ip ?? "unknown"}`,
    appEnv().TOKEN_PEPPER
  )
  const [fromIp, toPerson] = await Promise.all([
    countFromIpSince(deps.db, ipHash, new Date(now.getTime() - HOUR)),
    countToRecipientSince(
      deps.db,
      input.recipientId,
      new Date(now.getTime() - 24 * HOUR)
    ),
  ])
  if (
    fromIp >= CONTACT_LIMITS.perIpPerHour ||
    toPerson >= CONTACT_LIMITS.perRecipientPerDay
  )
    throw new AppError("RATE_LIMITED", TOO_MANY)
  const id = newId("msg")
  const m = contactMessage({
    recipientName: person.name,
    senderName: input.senderName,
    senderEmail: input.senderEmail,
    subject: input.subject,
    message: input.message,
    reference: id,
  })
  await deps.ports.mailer.send({
    to: person.email,
    replyTo: input.senderEmail,
    ...m,
  })
  await logContactMessage(deps.db, {
    id,
    recipientId: input.recipientId,
    senderName: input.senderName,
    senderEmail: input.senderEmail,
    ipHash,
    createdAt: new Date(),
  })
}
```

Run the DB test: expect PASS.

- [ ] **Step 6: Server function and purge**

```ts
// add to src/features/people/people.functions.ts
import { contactInput } from "@/domain/directory"

export const sendMessageFn = createServerFn({ method: "POST" })
  .middleware([errorMiddleware])
  .validator(validate(contactInput))
  .handler(async ({ data }) => {
    const { currentDeps } = await import("@/server/deps.server")
    const { clientIp } = await import("@/server/request-ip.server")
    const { enforceRateLimit, ipKey } =
      await import("@/server/rate-limit.server")
    const { sendContactMessage } =
      await import("@/server/services/contact.server")
    await enforceRateLimit("form", ipKey())
    await sendContactMessage(currentDeps(), data, clientIp())
  })
```

In `src/server/jobs/hourly.server.ts` add:

```ts
await purgeContactMessages(
  db,
  new Date(ports.now().getTime() - CONTACT_LIMITS.keepDays * 86_400_000)
)
```

with a DB test in the existing hourly test file (or a new `hourly.db.test.ts`): a row 91 days old is deleted, a row 89 days old stays.

- [ ] **Step 7: Message dialog**

`src/features/people/message-dialog.tsx`: `Dialog` (`size="md"`, title `Message ${person.name}`) with fields "Your name", "Your email" (hint "They reply to this address."), "Subject", "Message" (`TextArea`, counter `n of 2,000`), the `Turnstile` widget (site key from `turnstileSiteKeyQuery` in `@/features/auth/auth.queries`), and actions "Cancel" / "Send message". Validate with `contactInput.safeParse`, show field errors with `Field`, send with `sendMessageFn`, use `formError` for server errors, reset Turnstile after every attempt. On success replace the form with a `Notice tone="ok"`: "Message sent. They will reply to your email if they wish." and a "Close" button. A signed-in viewer gets name and email pre-filled from `sessionQuery`.

Wire it in `people-search.tsx`: `const [writingTo, setWritingTo] = useState<PersonCard | null>(null)`, each card's `onMessage={() => setWritingTo(p)}`, one dialog rendered when `writingTo` is set.

- [ ] **Step 8: Checks, walkthrough, commit**

Run: `bun run typecheck && bun run lint && bun run test && bun run test:db`

Walkthrough signed out on `/people`: open the dialog, submit empty (errors show), fill and send (local dev uses the paused or test mailer; check the dev server log line `[mail] paused, not sent: "<subject>" to <address>` appears on the server only), confirm in the browser's network panel (`agent-browser` network log) that no response contains an `@` address of the recipient. 375 px and 1280 px, light and dark.

```bash
git add src/server src/features/people
git commit -m "feat(people): message a listed person without showing their address"
```

---

### Task 9: KMU admin catalogue page

**Files:**

- Modify: `src/server/repos/tags.server.ts`, `src/server/services/tags.server.ts`, `src/features/tags/tags.functions.ts`, `src/features/tags/tags.queries.ts`, `src/routes/_app/kmu.tsx`
- Create: `src/features/tags/tags-admin.tsx`, `src/routes/_app/kmu/tags.tsx`
- Test: extend `src/server/services/__tests__/tags.db.test.ts`

**Interfaces:**

- Consumes: Task 2 `tagAddInput`, `tagRenameInput`, `tagRetireInput`, `tagListInput`.
- Produces:
  - repo: `listTags(ex, { kind, q, page }): Promise<{ rows: Array<{ id; name; source; retired: boolean; people: number }>; total: number }>`, `insertTag(ex, { kind, name })`, `renameTag(ex, id, name)`, `setTagRetired(ex, id, retired: boolean)`, `getTag(ex, id)`
  - service: `adminListTags`, `addTag`, `renameTagAsAdmin`, `retireTag` (all `requireRole(viewer, "kmu_admin")`, each change writes `audit_log` with action `tag.added`, `tag.renamed`, `tag.retired`, `tag.restored`)
  - functions: `listTagsFn`, `addTagFn`, `renameTagFn`, `retireTagFn`; query `adminTagsQuery(input)`

- [ ] **Step 1: Failing tests (append to tags.db.test.ts)**

```ts
import {
  addTag,
  adminListTags,
  renameTagAsAdmin,
  retireTag,
} from "@/server/services/tags.server"
import { seedKmuAdmin } from "@/server/__tests__/seed" // add if missing, like seedInstituteAdmin with role kmu_admin and instituteId null

const kmu = viewerFor("u_kmu", [{ role: "kmu_admin", instituteId: null }])

describe("KMU admin catalogue", () => {
  it("adds a tag and refuses a duplicate name in any case", async () => {
    const { deps } = testDeps()
    await addTag(deps, kmu, { kind: "skill", name: "Kinesio taping" })
    await expect(
      addTag(deps, kmu, { kind: "skill", name: "kinesio TAPING" })
    ).rejects.toMatchObject({
      code: "CONFLICT",
      issues: { name: "This skill is already in the list." },
    })
  })
  it("renames and retires, and lists with how many people use each tag", async () => {
    const { deps } = testDeps()
    await tagPerson(testDb(), "u_amna", ["tag_stroke"])
    await renameTagAsAdmin(deps, kmu, {
      id: "tag_stroke",
      name: "Stroke (cerebrovascular)",
    })
    await retireTag(deps, kmu, { id: "tag_stroke", retired: true })
    const r = await adminListTags(deps, kmu, {
      kind: "interest",
      q: "stroke",
      page: 1,
    })
    expect(r.rows[0]).toMatchObject({
      id: "tag_stroke",
      name: "Stroke (cerebrovascular)",
      retired: true,
      people: 1,
    })
  })
  it("refuses an institute admin", async () => {
    const { deps } = testDeps()
    await expect(
      addTag(deps, admin, { kind: "skill", name: "Anything" })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
    await expect(
      adminListTags(deps, admin, { kind: "skill", q: "", page: 1 })
    ).rejects.toMatchObject({ code: "FORBIDDEN" })
  })
})
```

Run: expect FAIL.

- [ ] **Step 2: Repo and service**

Repo additions:

```ts
export async function listTags(
  ex: Executor,
  f: { kind: TagKind; q: string; page: number }
) {
  const where = and(
    eq(tags.kind, f.kind),
    f.q ? sql`${tags.name} ilike ${`%${escapeLike(f.q)}%`}` : undefined
  )
  const [rows, [t]] = await Promise.all([
    ex
      .select({
        id: tags.id,
        name: tags.name,
        source: tags.source,
        retired: sql<boolean>`${tags.retiredAt} is not null`,
        people: sql<number>`(select count(*)::int from ${personTags} where ${personTags.tagId} = ${tags.id})`,
      })
      .from(tags)
      .where(where)
      .orderBy(asc(tags.name))
      .limit(50)
      .offset((f.page - 1) * 50),
    ex
      .select({ n: sql<number>`count(*)::int` })
      .from(tags)
      .where(where),
  ])
  return { rows, total: t?.n ?? 0 }
}

export async function insertTag(
  ex: Executor,
  t: { kind: TagKind; name: string }
) {
  const at = new Date()
  const id = newId("tag")
  await ex
    .insert(tags)
    .values({ id, ...t, source: "kmu", createdAt: at, updatedAt: at })
  return id
}

export async function renameTag(ex: Executor, id: string, name: string) {
  await ex
    .update(tags)
    .set({ name, updatedAt: new Date() })
    .where(eq(tags.id, id))
}

export async function setTagRetired(
  ex: Executor,
  id: string,
  retired: boolean
) {
  const at = new Date()
  await ex
    .update(tags)
    .set({ retiredAt: retired ? at : null, updatedAt: at })
    .where(eq(tags.id, id))
}

export async function getTag(ex: Executor, id: string) {
  const [t] = await ex.select().from(tags).where(eq(tags.id, id))
  return t
}
```

Service additions (import `pgCode` from `@/lib/app-error`):

```ts
const taken = (kind: TagKind) =>
  `This ${kind === "interest" ? "interest" : "skill"} is already in the list.`

async function uniqueName<T>(kind: TagKind, run: () => Promise<T>): Promise<T> {
  try {
    return await run()
  } catch (error) {
    if (pgCode(error) === "23505")
      throw new AppError("CONFLICT", taken(kind), { name: taken(kind) })
    throw error
  }
}

export async function adminListTags(
  deps: Deps,
  viewer: Viewer,
  f: { kind: TagKind; q: string; page: number }
) {
  requireRole(viewer, "kmu_admin")
  return listTags(deps.db, f)
}

export async function addTag(
  deps: Deps,
  viewer: Viewer,
  input: { kind: TagKind; name: string }
) {
  requireRole(viewer, "kmu_admin")
  await uniqueName(input.kind, () =>
    deps.db.transaction(async (tx) => {
      const id = await insertTag(tx, input)
      await writeAudit(tx, {
        actorId: viewer.userId,
        action: "tag.added",
        subjectType: "tag",
        subjectId: id,
        data: input,
      })
    })
  )
}

export async function renameTagAsAdmin(
  deps: Deps,
  viewer: Viewer,
  input: { id: string; name: string }
) {
  requireRole(viewer, "kmu_admin")
  const t = await getTag(deps.db, input.id)
  if (!t) throw new AppError("NOT_FOUND", "This tag no longer exists.")
  await uniqueName(t.kind, () =>
    deps.db.transaction(async (tx) => {
      await renameTag(tx, t.id, input.name)
      await writeAudit(tx, {
        actorId: viewer.userId,
        action: "tag.renamed",
        subjectType: "tag",
        subjectId: t.id,
        data: { from: t.name, to: input.name },
      })
    })
  )
}

export async function retireTag(
  deps: Deps,
  viewer: Viewer,
  input: { id: string; retired: boolean }
) {
  requireRole(viewer, "kmu_admin")
  const t = await getTag(deps.db, input.id)
  if (!t) throw new AppError("NOT_FOUND", "This tag no longer exists.")
  await deps.db.transaction(async (tx) => {
    await setTagRetired(tx, t.id, input.retired)
    await writeAudit(tx, {
      actorId: viewer.userId,
      action: input.retired ? "tag.retired" : "tag.restored",
      subjectType: "tag",
      subjectId: t.id,
    })
  })
}
```

Run the tests: expect PASS.

- [ ] **Step 3: Functions, queries, page, nav**

- Four thin functions in `tags.functions.ts` with `authedMiddleware` and the matching validators; `adminTagsQuery(input)` in `tags.queries.ts` with key `["tags", "admin", input]`.
- `src/routes/_app/kmu/tags.tsx`: `staticData: { crumbs: ["Interests and skills"] }`, search params `{ kind, q, page }` via `tagListInput`, loader ensures `adminTagsQuery`.
- `tags-admin.tsx`: page head "Interests and skills" with intro "Students and supervisors pick from this list. Retired entries stay on profiles that have them but are no longer offered."; `Tabs` Interests / Skills; search box; `DataTable` (from `@/components/rh`, as the supervisors table uses it) with columns Name, Source (MeSH, ESCO, KMU), People, Status (Retired badge), and a row menu (`row-menu.tsx`) with Rename (opens `text-dialog.tsx`), Retire / Restore; an "Add" button opening `text-dialog.tsx` for a new name; `Pagination` of 50.
- Add `{ label: "Interests and skills", icon: "tag", link: { to: "/kmu/tags" } }` to the first nav group in `src/routes/_app/kmu.tsx` (use an icon that exists in `icon-paths.ts`; if there is no `tag`, use `layers`).

- [ ] **Step 4: Checks, walkthrough, commit**

Run: `bun run typecheck && bun run lint && bun run test && bun run test:db`

Walkthrough as the KMU admin: add a skill, try the same name in other case (error shows on the field), rename, retire, see it gone from the student picker, restore. 375 px and 1280 px, light and dark, against `ScreenKmuInstitutes.html`.

```bash
git add src/server src/features/tags src/routes/_app/kmu.tsx src/routes/_app/kmu/tags.tsx
git commit -m "feat(kmu): manage the interest and skill catalogue"
```

---

### Task 10: Spec, end-to-end test and final checks

**Files:**

- Modify: `docs/superpowers/specs/2026-11-28-kmu-research-hub-mvp-spec.md`, `scripts/seed-e2e.ts`, `e2e/` (new spec file)
- Test: `e2e/people.spec.ts`

- [ ] **Step 1: MVP spec**

Move the decisions in: add rows D13 to D16 to section 2 (text from the design spec section 2, "User, 13 Dec"); add the D12 clarification sentence; section 6.2 (supervisor profile: interests and skills from the catalogue instead of 1 to 6 areas of expertise; faculty list without expertise); section 6.3 (academic step: research interests and skills, at least one each); a new section 6.8 "People directory and messages" summarising design spec sections 4 and 5; section 10 (new tables and `profiles.listed`); section 11 (directory privacy: public fields only, `noindex`, message limits, 90-day log). Mark the design spec "Status: built" at its top.

- [ ] **Step 2: E2E seed and spec**

In `scripts/seed-e2e.ts`: insert two tags (`Stroke` interest, `SPSS` skill) with `upsertSourceTags` or `insertTag`, and tag the seeded student and supervisor with both. Then:

```ts
// e2e/people.spec.ts
import { expect, test } from "@playwright/test"

test.describe("people directory", () => {
  test.use({ storageState: { cookies: [], origins: [] } }) // signed out

  test("finds a student by interest and opens the message form without showing an address", async ({
    page,
  }) => {
    await page.goto("/people")
    await page.getByRole("checkbox", { name: /Stroke/ }).check()
    const card = page.locator("article.person-card").first()
    await expect(card).toContainText("Stroke")
    await expect(page.locator("body")).not.toContainText("@")
    await card.getByRole("button", { name: "Send a message" }).click()
    await expect(page.getByRole("dialog")).toContainText("Your email")
  })
})
```

Copy the signed-out setup from an existing public E2E spec (the library one) if this project names projects or storage states differently. Sending is not done in E2E because Turnstile blocks automated submits; the DB test covers it.

Run: `E2E_PASSWORD=... bun scripts/seed-e2e.ts` with the local dev `DATABASE_URL`, then `E2E_BASE_URL=http://localhost:3000 bun run test:e2e -- e2e/people.spec.ts --no-deps` (after one full run, per `AGENTS.md`).

- [ ] **Step 3: Bundle check and full suite**

Run: `bun run check:bundle && bun run check && bun run typecheck && bun run lint && bun run test && bun run test:db`
Expected: all pass; `check:bundle` confirms no server code reached the client and initial JS stays under 200 KiB gzip.

- [ ] **Step 4: Commit**

```bash
git add docs e2e scripts/seed-e2e.ts
git commit -m "docs(spec): people directory decisions D13 to D16; e2e for the directory"
```

- [ ] **Step 5: Hand-off notes for the user**

Report: the catalogue must be seeded on Neon dev and production with `scripts/seed-tags.ts` after the migration (runbook section), the ESCO file must be downloaded by hand, and messages are not delivered where `RESEND_API_KEY` is unset.
