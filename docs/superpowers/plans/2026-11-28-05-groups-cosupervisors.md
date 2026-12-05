# Plan 05: Group Research and Co-supervisors Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One research can belong to up to 20 students (a lead and co-authors who accept an invitation), including the cross-institute exception approved by both institute admins; a research can have one co-supervisor from KMU or, after admin approval, from outside; members and supervisors comment, and every change is recorded.

**Architecture:** A `research_members` table replaces "the lead student" as the source of truth for who is in a research. A partial unique index on joined, active memberships enforces "one active research per student" in the database. Invitations are member rows with a status and an expiry; a job expires them. Access to a research is one function, `researchAccess`, used by every read and write.

**Tech Stack:** as before.

**Spec:** sections 4, 5 (R3–R6), 6.5, 6.6.

## Global Constraints

- Everything in plans 01 to 04.
- Places in a team: joined + invited + awaiting admins ≤ `rules.maxStudents`. Declined, expired and removed rows free their place.
- A student is in at most one active research (database index on joined members of active research).
- Any registered student with academic details can be invited as a co-author. Before accepting a group, the supervisor confirms every joined member, not only the lead (spec D12). Same institute: invited directly. Another institute: `awaiting_admins` until both institute admins approve, then `invited`.
- Programs and batches may mix; the supervisor sees which.
- A group request is sent only when no invitation is open (`invited` or `awaiting_admins`).
- One co-supervisor (`rules.maxCoSupervisors`). Co-supervisors read and comment only. Outside co-supervisors need the research institute's admin approval.
- Citations: first 6 authors, then "et al.".
- Comments are append-only (no edit, no delete); a typo is fixed with a new comment.

## File Structure

```
src/domain/team.ts                     invite checks (pure), listNames, formatCitation
src/server/repos/members.server.ts
src/server/services/team.server.ts     check numbers, invite, respond, remove, admin approvals, expiry
src/server/services/cosupervisor.server.ts
src/server/services/comments.server.ts
src/server/services/access.server.ts   researchAccess(db, researchId, viewer)
src/routes/_app/research/$id.team.tsx, _app/invitations.tsx, _app/admin/approvals.tsx, _app/co-supervised.tsx
```

---

### Task 1: Members table and access

**Files:**

- Modify: `src/server/db/schema.server.ts`; custom migration `…_members.sql`
- Create: `src/server/repos/members.server.ts`, `src/server/services/access.server.ts`
- Modify: `src/server/repos/research.server.ts` (`isResearchMember` delegates to members), `src/server/services/research.server.ts` (`saveDraft` inserts the lead as a joined member; stage changes to rejected, withdrawn or completed set `active = false` on all members)
- Test: `src/server/services/__tests__/access.db.test.ts`

**Interfaces:**

- Produces:
  - Table `researchMembers`: `id`, `researchId`, `userId`, `role` (`"lead" | "co_author"`), `status` (`"invited" | "awaiting_admins" | "joined" | "declined" | "expired" | "removed"`), `active` (boolean, true while the research is active), `crossInstitute` (boolean), `homeAdminApprovedBy`, `homeAdminApprovedAt`, `otherAdminApprovedBy`, `otherAdminApprovedAt`, `invitedBy`, `invitedAt`, `expiresAt`, `respondedAt`, `createdAt`.
  - `type Access = { canRead: boolean; canEdit: boolean; canComment: boolean; canDecide: boolean; role: "lead" | "co_author" | "supervisor" | "co_supervisor" | "institute_admin" | "kmu_admin" | null }`
  - `researchAccess(ex, researchId, viewer): Promise<Access>` — lead: read, edit, comment; joined co-author: read, comment; supervisor: read, comment, decide; co-supervisor: read, comment; institute admin of the research's institute and KMU admin: read only.
- Migration SQL (after the Drizzle table):

```sql
INSERT INTO research_members (id, research_id, user_id, role, status, active, cross_institute, invited_by, invited_at, responded_at, created_at)
  SELECT 'rmb_' || substr(md5(id), 1, 26), id, lead_student_id, 'lead', 'joined',
         stage IN ('draft','awaiting_supervisor','accepted','revision','title_approved'), false, lead_student_id, created_at, created_at, created_at
  FROM research WHERE lead_student_id IS NOT NULL;
--> statement-breakpoint
DROP INDEX IF EXISTS research_one_active_per_lead;
--> statement-breakpoint
CREATE UNIQUE INDEX members_one_active_research ON research_members (user_id) WHERE status = 'joined' AND active;
--> statement-breakpoint
CREATE UNIQUE INDEX members_once_per_research ON research_members (research_id, user_id) WHERE status IN ('invited','awaiting_admins','joined');
```

- [x] **Step 1: Write the failing test**

Cover with `seed.ts` helpers: the lead can edit; a joined co-author can read and comment but not edit; an invited (not yet joined) student cannot read; the supervisor can decide; another institute's admin cannot read a draft but can read nothing private (`canRead` false); a second joined active membership for the same student is rejected by the database.

- [x] **Step 2: Run, implement, pass, commit**

```bash
git add -A && git commit -m "feat(team): research members as the source of truth, one active research per student, access rules"
```

---

### Task 2: Team rules in the domain

**Files:**

- Create: `src/domain/team.ts`
- Test: `src/domain/__tests__/team.test.ts`

**Interfaces:**

- Produces:
  - `type CandidateStudent = { userId: string; enrollmentNo: string; name: string; instituteId: string; inActiveResearch: boolean; alreadyInThisTeam: boolean; programName: string; batch: string | null }`
  - `type InviteCheck = { enrollmentNo: string; result: "ready" | "cross_institute" | "not_found" | "in_other_research" | "already_in_team" | "is_you" | "team_full"; name?: string; note: string }`
  - `checkInvites(input: { leadUserId: string; leadInstituteId: string; placesLeft: number; numbers: string[]; found: CandidateStudent[] }): InviteCheck[]` — keeps the order of the pasted numbers, de-duplicates them, and spends `placesLeft` on `ready` and `cross_institute` results in order; later ones become `team_full`.
  - `listNames(names: string[]): string` — "Ayesha Khan", "Ayesha Khan and Usman Ali", "A, B and C", "Ayesha Khan and 17 others".
  - `formatCitation(r: { authors: string[]; year: number; title: string; researchCode: string | null; instituteName: string }): string`
  - `mixNote(members: { programName: string; batch: string | null }[]): string | null` — null when all share one program and batch, else "Programs: DPT, MSPT · Batches: 2021 to 2026, 2022 to 2027".

- [x] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from "vitest"
import { checkInvites, formatCitation, listNames, mixNote } from "@/domain/team"

const s = (
  over: Partial<Parameters<typeof checkInvites>[0]["found"][number]>
) => ({
  userId: "u",
  enrollmentNo: "N",
  name: "Name",
  instituteId: "ins_ipmr",
  inActiveResearch: false,
  alreadyInThisTeam: false,
  programName: "DPT",
  batch: "2021 to 2026",
  ...over,
})

describe("checkInvites", () => {
  it("explains each number and stops at the team limit", () => {
    const found = [
      s({ userId: "u1", enrollmentNo: "21-IPMR-0150", name: "Usman Ali" }),
      s({ userId: "u3", enrollmentNo: "21-IPMR-0152", inActiveResearch: true }),
      s({ userId: "u4", enrollmentNo: "22-PIC-0042", instituteId: "ins_pic" }),
      s({ userId: "u5", enrollmentNo: "21-IPMR-0153" }),
      s({ userId: "lead", enrollmentNo: "21-IPMR-0147" }),
    ]
    const r = checkInvites({
      leadUserId: "lead",
      leadInstituteId: "ins_ipmr",
      placesLeft: 2,
      numbers: [
        "21-IPMR-0150",
        "21-ipmr-0150",
        "21-IPMR-0152",
        "22-PIC-0042",
        "21-IPMR-0153",
        "99-X-1",
        "21-IPMR-0147",
      ],
      found,
    })
    expect(r.map((x) => x.result)).toEqual([
      "ready",
      "in_other_research",
      "cross_institute",
      "team_full",
      "not_found",
      "is_you",
    ])
  })
})

describe("names and citations", () => {
  it("shortens long name lists", () => {
    expect(listNames(["A"])).toBe("A")
    expect(listNames(["A", "B"])).toBe("A and B")
    expect(listNames(["A", "B", "C"])).toBe("A, B and C")
    expect(
      listNames([
        "Ayesha Khan",
        ...Array.from({ length: 17 }, (_, i) => `S${i}`),
      ])
    ).toBe("Ayesha Khan and 17 others")
  })
  it("cites the first six authors, then et al.", () => {
    const authors = Array.from({ length: 9 }, (_, i) => `Student ${i + 1}`)
    expect(
      formatCitation({
        authors,
        year: 2026,
        title: "Core stability in nurses",
        researchCode: "IPMR-DPT-2026-045",
        instituteName: "IPMR",
      })
    ).toBe(
      "Student 1, Student 2, Student 3, Student 4, Student 5, Student 6, et al. (2026). Core stability in nurses. Research Hub, Khyber Medical University (IPMR). IPMR-DPT-2026-045."
    )
  })
  it("notes mixed programs and batches only when they differ", () => {
    expect(
      mixNote([
        { programName: "DPT", batch: "2021 to 2026" },
        { programName: "DPT", batch: "2021 to 2026" },
      ])
    ).toBeNull()
    expect(
      mixNote([
        { programName: "DPT", batch: "2021 to 2026" },
        { programName: "MSPT", batch: "2024 to 2026" },
      ])
    ).toBe("Programs: DPT, MSPT · Batches: 2021 to 2026, 2024 to 2026")
  })
})
```

- [x] **Step 2: Run, implement, pass, commit**

Implementation notes: normalise numbers with `normaliseEnrollment`, de-duplicate keeping the first; the lead's own number is `is_you`; `note` strings: ready "Ready to invite.", cross_institute "From {institute}. Both institute admins must agree.", not_found "No student with this number.", in_other_research "Already in another active research.", already_in_team "Already in this team.", is_you "This is your own number.", team_full "The team is full ({max} students).".

```bash
git add -A && git commit -m "feat(domain): invite checks, name lists, citations, mix note"
```

---

### Task 3: Inviting, joining and admin approvals

**Files:**

- Create: `src/server/services/team.server.ts`, `src/server/jobs/team.jobs.server.ts`
- Modify: `src/server/services/research.server.ts` (`sendToSupervisor` refuses while invitations are open), `src/server/services/supervision.server.ts` (`requestsInbox` adds `group: { size, names, mixNote }`), `src/server/services/check.server.ts` (`runCheck` accepts joined co-authors via `researchAccess`)
- Test: `src/server/services/__tests__/team.db.test.ts`

**Interfaces:**

- Produces:
  - `checkCoAuthors(deps, viewer, { researchId, numbers: string[] }): Promise<{ checks: InviteCheck[]; placesLeft: number }>` — lead only, research in `draft`.
  - `inviteCoAuthors(deps, viewer, { researchId, numbers: string[] }): Promise<{ invited: number; awaitingAdmins: number; checks: InviteCheck[] }>` — re-runs the checks inside a transaction (locks the research row), inserts `invited` rows (expiry `rules.coAuthorInviteDays`) or `awaiting_admins` rows, emails each invited student, emails both admins for cross-institute rows.
  - `respondToInvitation(deps, viewer, { memberId, answer: "join" | "decline" })` — joining re-checks "no other active research" (the unique index is the final guard; map `23505` to `CONFLICT` "You are already in another active research."), sets `joined`, `active = true`; emails the lead.
  - `removeMember(deps, viewer, { memberId })` — lead only, while `draft`; or the member themself ("Leave team") while `draft`.
  - `approveCrossInstitute(deps, viewer, { memberId, decision: "approve" | "refuse", note? })` — the admin of the lead's institute sets `home…`, the admin of the student's institute sets `other…`; when both are set the row becomes `invited` with a fresh expiry and the student is emailed; a refusal sets `declined` with the note emailed to the lead.
  - `studentsToConfirm` (plan 04) now returns the lead plus every `joined` co-author, so `acceptRequest` waits until the supervisor has confirmed each of them with `confirmStudent`.
  - `myInvitations(deps, viewer)`: open invitations with the research title, lead name, team size, expiry.
  - Job `expire_invitations`: rows `invited` past `expiresAt` → `expired`; emails the lead "{name}'s invitation expired. The place is free again."

- [x] **Step 1: Write the failing tests**

Cover: lead invites three IPMR students → three `invited` rows and three emails; after the group is sent, `acceptRequest` refuses until the lead and every joined co-author are confirmed, and each confirmation sets that student's `firstConfirmedAt`; one joins and appears as joined; one declines and frees a place (`placesLeft` back up); sending while one invitation is open → `VALIDATION` "Wait until every invitation is answered, or withdraw the open ones."; a student who is joined elsewhere cannot join (`CONFLICT`); cross-institute row needs both admins (one approval keeps it `awaiting_admins`, the second makes it `invited`); with `maxStudents = 3` the fourth number is `team_full`; the expiry job expires an 8-day-old invitation; the supervisor inbox shows `group.size` and `group.mixNote` when programs differ.

- [x] **Step 2: Run, implement, pass, commit**

```bash
git add -A && git commit -m "feat(team): invite co-authors, join or decline, cross-institute approval, expiry"
```

---

### Task 4: Co-supervisors

**Files:**

- Modify: schema (`research.coSupervisorId` already exists; add table `cosupervisorRequests`)
- Create: `src/server/services/cosupervisor.server.ts`
- Test: `src/server/services/__tests__/cosupervisor.db.test.ts`

**Interfaces:**

- Produces:
  - Table `cosupervisorRequests`: `id`, `researchId`, `name`, `email`, `organisation`, `designation`, `reason`, `status` (`"pending" | "approved" | "refused" | "withdrawn"`), `requestedBy`, `decidedBy`, `decidedAt`, `note`, `createdAt`.
  - `searchCoSupervisors(deps, viewer, { researchId, query })`: active supervisors in any live institute except the main supervisor, matched on name or expertise (`ilike` on `array_to_string(expertise, ' ')`), with places info, top 20.
  - `addKmuCoSupervisor(deps, viewer, { researchId, userId })`: main supervisor only; research `accepted`, `revision` or `title_approved`; refuses when one is set (`rules.maxCoSupervisors`); sets `coSupervisorId`; event; emails the co-supervisor and the lead.
  - `requestOutsideCoSupervisor(deps, viewer, { researchId, name, email, organisation, designation, reason (20–500) })`: main supervisor only; creates a pending request; emails the institute admin.
  - `decideOutsideCoSupervisor(deps, viewer, { requestId, decision, note? })`: admin of the research's institute; on approve calls `inviteAccount(purpose "external_cosupervisor")`, creates the `external_cosupervisor` membership (institute null), sets `coSupervisorId`; on refuse emails the supervisor with the note.
  - `removeCoSupervisor(deps, viewer, researchId)`: main supervisor.
  - `coSupervisedList(deps, viewer)`: research where the viewer is co-supervisor.

- [x] **Step 1: Write the failing tests**

Cover: main supervisor adds a KMU co-supervisor from PIC → set and emailed; a second one → `VALIDATION` "This research already has a co-supervisor."; a co-supervisor cannot approve titles (`FORBIDDEN` from `approveTitle`); outside request → pending until the IPMR admin approves → the external person gets an invitation and, after accepting it, `researchAccess` gives read and comment; the PIC admin cannot approve an IPMR research's outside co-supervisor.

- [x] **Step 2: Run, implement, pass, commit**

```bash
git add -A && git commit -m "feat(cosupervisor): KMU and outside co-supervisors with admin approval"
```

---

### Task 5: Comments and change history

**Files:**

- Modify: schema (`researchComments` append-only: `id`, `researchId`, `authorId`, `body` 1–2,000, `createdAt`; trigger `forbid_change`)
- Create: `src/server/services/comments.server.ts`
- Modify: `src/server/services/research.server.ts` (`saveDraft` records field-level diffs in `research_events.data`: `{ fields: ["title", "keywords"], before: {...}, after: {...} }`)
- Test: `src/server/services/__tests__/comments.db.test.ts`

**Interfaces:**

- Produces: `addComment(deps, viewer, { researchId, body })` (requires `canComment`; emails the other members, supervisor and co-supervisor at most once per hour per research per recipient, tracked with a `last_notified_at` map in a small `comment_notifications` table keyed `(research_id, user_id)`), `researchTimeline(deps, viewer, researchId)`: comments and events merged by time, each `{ at, who, kind, text?, fields? }`.

- [x] **Step 1: Write the failing tests**: a joined co-author can comment, an invited one cannot; comments cannot be updated (trigger); the timeline merges events and comments in order; editing the title records before/after.

- [x] **Step 2: Run, implement, pass, commit**

```bash
git add -A && git commit -m "feat(research): comments and change history timeline"
```

---

### Task 6: Screens

**Files:**

- Create: `src/routes/_app/research/$id.team.tsx`, `src/routes/_app/invitations.tsx`, `src/routes/_app/admin/approvals.tsx`, `src/routes/_app/co-supervised.tsx`
- Modify: `src/routes/_app/research/$id.tsx` (team summary, timeline with comment box, co-supervisor panel for the main supervisor), `src/routes/_app/home.tsx` (group home and invitation card), supervisor request detail (group summary)

**Interfaces:** per `ScreenGroupResearch` and `ScreenCoSupervisor`:

- Team page (desktop): `Team` with status filter chips (All, Joined, Invited, Declined, Waiting for admin) and search once the team has more than 6 people; "17 of 20 places" counter (declined rows not counted); "Add co-authors" with a textarea for pasting numbers (one per line or comma separated) → per-number results list with icons and notes → "Invite N students".
- Invitation (phone): the research card, lead, team size, "Join research" / "Decline", expiry note.
- Group home (phone): `AvatarStack` with `listNames`, the shared Research ID, team status.
- Supervisor request: "Group of N", the mix note, and one row per member (name, program, batch, enrollment and registration numbers, card photo link) with "Confirm" or "Confirmed by you"; "Accept group" (uses one place) is enabled once every member is confirmed, with the counter "3 of 5 confirmed".
- Admin approvals: two tabs, "Students from other institutes" and "Outside co-supervisors", each item with the reason and Approve / Refuse (note).
- Co-supervisor screens: the main supervisor's "Add a co-supervisor" dialog (KMU faculty / Outside KMU choice, search by expertise, places shown), the co-supervisor's read-only research view with the comment box, and the student's view showing the co-supervisor.
- Record citation block uses `formatCitation`.

- [x] **Step 1: Build each screen against its design frame at 375 px and 1280 px, light and dark.**

- [x] **Step 2: Manual end-to-end on `dev`**: a lead invites three students (one from PIC), both admins approve the PIC student, all join, the group is sent, the supervisor confirms every member and accepts, the supervisor adds a PIC co-supervisor, everyone comments.

- [x] **Step 3: Commit**

```bash
git add -A && git commit -m "feat(ui): team management, invitations, admin approvals, co-supervisor screens"
```

---

## Self-review

- Spec 6.6: members and limits (Tasks 1–3), cross-institute exception (Task 3), mix note (Tasks 2, 3), invitations expire (Task 3), sending rule (Task 3), citations (Task 2, used in plan 06). Spec 6.5: Task 4. Comments and history: Task 5.
- Database guards: one active research per student, one live membership per research and student.
- Names reused later: `researchAccess`, `formatCitation`, `listNames`, `researchTimeline`.
