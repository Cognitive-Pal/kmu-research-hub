import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lte,
  ne,
  or,
  sql,
} from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"
import { newId } from "@/domain/ids"
import {
  institutes,
  profiles,
  programs,
  research,
  researchMembers,
  similarityChecks,
  students,
} from "../db/schema.server"
import type { AnyColumn } from "drizzle-orm"
import type { Executor } from "../db/client.server"

export type MemberRow = typeof researchMembers.$inferSelect
export type MemberStatus = MemberRow["status"]

/** Rows that hold a place in the team. */
export const LIVE_STATUSES: Array<MemberStatus> = [
  "invited",
  "awaiting_admins",
  "joined",
]

export async function insertMember(
  ex: Executor,
  m: Omit<typeof researchMembers.$inferInsert, "id" | "createdAt">
): Promise<string> {
  const id = newId("rmb")
  await ex.insert(researchMembers).values({ ...m, id, createdAt: new Date() })
  return id
}

/** The viewer's live row in a research (invited, awaiting admins or joined), if any. */
export async function liveMembership(
  ex: Executor,
  researchId: string,
  userId: string
): Promise<MemberRow | undefined> {
  const [m] = await ex
    .select()
    .from(researchMembers)
    .where(
      and(
        eq(researchMembers.researchId, researchId),
        eq(researchMembers.userId, userId),
        inArray(researchMembers.status, LIVE_STATUSES)
      )
    )
  return m
}

/** When the research leaves the active stages, its members are free to start or join another. */
export async function deactivateMembers(
  ex: Executor,
  researchId: string
): Promise<void> {
  await ex
    .update(researchMembers)
    .set({ active: false })
    .where(eq(researchMembers.researchId, researchId))
}

export async function lockMember(
  ex: Executor,
  id: string
): Promise<MemberRow | undefined> {
  const [m] = await ex
    .select()
    .from(researchMembers)
    .where(eq(researchMembers.id, id))
    .for("update")
  return m
}

export async function updateMember(
  ex: Executor,
  id: string,
  patch: Partial<Omit<MemberRow, "id" | "researchId" | "userId" | "createdAt">>
): Promise<void> {
  await ex.update(researchMembers).set(patch).where(eq(researchMembers.id, id))
}

/** How many rows of a research are in these statuses. */
export async function countMembers(
  ex: Executor,
  researchId: string,
  statuses: Array<MemberStatus>
): Promise<number> {
  const [r] = await ex
    .select({ n: sql<number>`count(*)::int` })
    .from(researchMembers)
    .where(
      and(
        eq(researchMembers.researchId, researchId),
        inArray(researchMembers.status, statuses)
      )
    )
  return r?.n ?? 0
}

/** Joined members of these research, lead first, then in the order they joined. */
export function joinedMembers(ex: Executor, researchIds: Array<string>) {
  return ex
    .select({
      researchId: researchMembers.researchId,
      userId: researchMembers.userId,
      role: researchMembers.role,
      name: profiles.fullName,
      email: profiles.email,
      programCode: programs.code,
      programName: programs.name,
      batch: students.batch,
    })
    .from(researchMembers)
    .innerJoin(profiles, eq(profiles.id, researchMembers.userId))
    .leftJoin(students, eq(students.userId, researchMembers.userId))
    .leftJoin(programs, eq(programs.id, students.programId))
    .where(
      and(
        inArray(researchMembers.researchId, researchIds),
        eq(researchMembers.status, "joined")
      )
    )
    .orderBy(
      asc(sql`${researchMembers.role} <> 'lead'`),
      asc(researchMembers.respondedAt)
    )
}

/** Students with academic details, and whether they are in an active research or in this team. */
const candidates = (ex: Executor, researchId: string | null) =>
  ex
    .select({
      userId: students.userId,
      enrollmentNo: students.enrollmentNo,
      registrationNo: students.registrationNo,
      name: profiles.fullName,
      email: profiles.email,
      instituteId: sql<string>`${students.instituteId}`,
      instituteName: institutes.name,
      programName: sql<string>`coalesce(${programs.name}, ${students.otherProgramName}, '')`,
      inActiveResearch: sql<boolean>`exists (
        select 1 from research_members o where o.user_id = ${students.userId}
        and o.status = 'joined' and o.active)`,
      alreadyInThisTeam: sql<boolean>`exists (
        select 1 from research_members o where o.user_id = ${students.userId}
        and o.research_id = ${researchId}
        and o.status in ('invited', 'awaiting_admins', 'joined'))`,
    })
    .from(students)
    .innerJoin(profiles, eq(profiles.id, students.userId))
    .innerJoin(institutes, eq(institutes.id, students.instituteId))
    .leftJoin(programs, eq(programs.id, students.programId))

export const candidatesByIds = (
  ex: Executor,
  researchId: string | null,
  userIds: Array<string>
) =>
  candidates(ex, researchId).where(
    and(
      inArray(students.userId, userIds),
      isNotNull(students.detailsCompletedAt)
    )
  )

/**
 * Students whose registration or enrollment number looks like `key` (from `searchKey`), the closest
 * first: the same number, then one starting with it, one holding it, then near misses.
 * A CNIC matches only when all 13 digits are right, so nobody can work one out digit by digit.
 */
export function searchCandidates(
  ex: Executor,
  researchId: string | null,
  q: { key: string; not: string; limit: number }
) {
  const plain = (col: AnyColumn) =>
    sql`regexp_replace(upper(coalesce(${col}, '')), '[^A-Z0-9]', '', 'g')`
  const numbers = [plain(students.registrationNo), plain(students.enrollmentNo)]
  const scores = numbers.map(
    (n) => sql`case
      when ${n} = ${q.key} then 4
      when starts_with(${n}, ${q.key}) then 3
      when strpos(${n}, ${q.key}) > 0 then 2
      else similarity(${n}, ${q.key}) end`
  )
  if (/^\d{13}$/.test(q.key))
    scores.push(sql`case when ${profiles.cnic} = ${q.key} then 4 else 0 end`)
  const score = sql`greatest(${sql.join(scores, sql`, `)})`
  return candidates(ex, researchId)
    .where(
      and(
        isNotNull(students.detailsCompletedAt),
        ne(students.userId, q.not),
        sql`${score} >= 0.35`
      )
    )
    .orderBy(desc(score), asc(profiles.fullName), asc(students.userId))
    .limit(q.limit)
}

/** The student's invitations still open to answer, with the research, its lead and its team size. */
export function openInvitationsOf(ex: Executor, userId: string, now: Date) {
  const lead = alias(profiles, "lead")
  return ex
    .select({
      memberId: researchMembers.id,
      researchId: research.id,
      title: research.title,
      leadName: lead.fullName,
      expiresAt: researchMembers.expiresAt,
      score: similarityChecks.overall,
      teamSize: sql<number>`(
        select count(*)::int from research_members m
        where m.research_id = ${research.id} and m.status = 'joined')`,
    })
    .from(researchMembers)
    .innerJoin(research, eq(research.id, researchMembers.researchId))
    .innerJoin(lead, eq(lead.id, research.leadStudentId))
    .leftJoin(similarityChecks, eq(similarityChecks.id, research.latestCheckId))
    .where(
      and(
        eq(researchMembers.userId, userId),
        eq(researchMembers.status, "invited"),
        gt(researchMembers.expiresAt, now)
      )
    )
    .orderBy(asc(researchMembers.expiresAt))
}

/** Invitations past their expiry, locked so two overlapping runs never expire one twice. */
export function lockExpiredInvitations(ex: Executor, now: Date) {
  return ex
    .select({
      id: researchMembers.id,
      researchId: researchMembers.researchId,
      userId: researchMembers.userId,
    })
    .from(researchMembers)
    .where(
      and(
        eq(researchMembers.status, "invited"),
        lte(researchMembers.expiresAt, now)
      )
    )
    .for("update", { skipLocked: true })
}

/** Everyone on a team except removed rows: lead first, then in the order invited. */
export function teamRows(ex: Executor, researchId: string) {
  return ex
    .select({
      memberId: researchMembers.id,
      userId: researchMembers.userId,
      role: researchMembers.role,
      status: researchMembers.status,
      crossInstitute: researchMembers.crossInstitute,
      expiresAt: researchMembers.expiresAt,
      name: profiles.fullName,
      programCode: programs.code,
      semester: students.semester,
      institute: institutes.code,
    })
    .from(researchMembers)
    .innerJoin(profiles, eq(profiles.id, researchMembers.userId))
    .leftJoin(students, eq(students.userId, researchMembers.userId))
    .leftJoin(programs, eq(programs.id, students.programId))
    .leftJoin(institutes, eq(institutes.id, students.instituteId))
    .where(
      and(
        eq(researchMembers.researchId, researchId),
        ne(researchMembers.status, "removed")
      )
    )
    .orderBy(
      asc(sql`${researchMembers.role} <> 'lead'`),
      asc(researchMembers.invitedAt)
    )
}

/**
 * Students from another institute waiting for this institute's admin: as the research's
 * institute (home side) or as the student's own institute (other side).
 */
export function crossInstituteWaiting(ex: Executor, instituteId: string) {
  const lead = alias(profiles, "lead")
  const homeInst = alias(institutes, "home_inst")
  return ex
    .select({
      memberId: researchMembers.id,
      researchId: research.id,
      title: research.title,
      leadName: lead.fullName,
      researchInstitute: homeInst.name,
      studentName: profiles.fullName,
      studentInstitute: institutes.name,
      programName: programs.name,
      semester: students.semester,
      invitedAt: researchMembers.invitedAt,
      home: sql<boolean>`${research.instituteId} = ${instituteId}`,
      otherSideAgreed: sql<boolean>`case when ${research.instituteId} = ${instituteId}
        then ${researchMembers.otherAdminApprovedAt} is not null
        else ${researchMembers.homeAdminApprovedAt} is not null end`,
    })
    .from(researchMembers)
    .innerJoin(research, eq(research.id, researchMembers.researchId))
    .innerJoin(homeInst, eq(homeInst.id, research.instituteId))
    .innerJoin(lead, eq(lead.id, research.leadStudentId))
    .innerJoin(profiles, eq(profiles.id, researchMembers.userId))
    .innerJoin(students, eq(students.userId, researchMembers.userId))
    .leftJoin(institutes, eq(institutes.id, students.instituteId))
    .leftJoin(programs, eq(programs.id, students.programId))
    .where(
      and(
        eq(researchMembers.status, "awaiting_admins"),
        or(
          and(
            eq(research.instituteId, instituteId),
            isNull(researchMembers.homeAdminApprovedAt)
          ),
          and(
            eq(students.instituteId, instituteId),
            isNull(researchMembers.otherAdminApprovedAt)
          )
        )
      )
    )
    .orderBy(asc(researchMembers.invitedAt))
}
