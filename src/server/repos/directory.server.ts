import {
  and,
  asc,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  sql,
} from "drizzle-orm"
import { PEOPLE_PAGE_SIZE, PEOPLE_TABS } from "@/domain/directory"
import { OPEN_STAGES } from "@/domain/institute-choice"
import {
  institutes,
  personTags,
  profiles,
  programs,
  students,
  supervisors,
  tags,
} from "../db/schema.server"
import { escapeLike, tagNamesSql } from "./tags.server"
import type { SQL } from "drizzle-orm"
import type { PgSelect } from "drizzle-orm/pg-core"
import type { PeopleQuery, PeopleTab, PersonRow } from "@/domain/directory"
import type { TagKind } from "@/domain/tags"
import type { Executor } from "../db/client.server"

const FACET_LIMIT = 30

/** The joins every directory query shares: the person in the tab's role, at that role's institute. */
function withRole<T extends PgSelect>(query: T, tab: PeopleTab) {
  const person = tab === "students" ? students : supervisors
  return query
    .leftJoin(students, eq(students.userId, profiles.id))
    .leftJoin(supervisors, eq(supervisors.userId, profiles.id))
    .innerJoin(institutes, eq(institutes.id, person.instituteId))
}

const holdsKind = (kind: TagKind) =>
  sql`exists (select 1 from ${personTags} pt join ${tags} t on t.id = pt.tag_id
    where pt.user_id = ${profiles.id} and t.kind = ${kind})`

const holdsTag = (tagId: string) =>
  sql`exists (select 1 from ${personTags} pt
    where pt.user_id = ${profiles.id} and pt.tag_id = ${tagId})`

/** Who counts as listed (people directory spec, section 4). Browsing and messaging both use it. */
const isListed = (tab: PeopleTab) =>
  and(
    eq(profiles.listed, true),
    eq(institutes.stage, "live"),
    holdsKind("interest"),
    holdsKind("skill"),
    ...(tab === "students"
      ? [isNotNull(students.detailsCompletedAt)]
      : [
          isNotNull(supervisors.profileCompletedAt),
          isNull(supervisors.deactivatedAt),
        ])
  )

/** Listed people who match every filter. The institute counts leave out their own filter. */
const matching = (q: PeopleQuery, skip?: "institute"): SQL =>
  and(
    isListed(q.tab),
    q.q ? ilike(profiles.fullName, `%${escapeLike(q.q)}%`) : undefined,
    q.institute?.length && skip !== "institute"
      ? inArray(institutes.code, q.institute)
      : undefined,
    ...[...(q.interest ?? []), ...(q.skill ?? [])].map(holdsTag)
  )!

/** One page of people, A to Z. Rows carry private fields: pass them through `toPersonCard`. */
export function peoplePage(
  ex: Executor,
  q: PeopleQuery
): Promise<Array<PersonRow>> {
  const isStudent = q.tab === "students"
  return withRole(
    ex
      .select({
        userId: profiles.id,
        name: profiles.fullName,
        email: profiles.email,
        mobile: profiles.mobile,
        cnic: profiles.cnic,
        enrollmentNo: students.enrollmentNo,
        registrationNo: students.registrationNo,
        institute: institutes.name,
        program: sql<
          string | null
        >`coalesce(${programs.name}, ${students.otherProgramName})`,
        semester: students.semester,
        // Null on the students tab, so someone who is both shows the role being browsed.
        designation: isStudent
          ? sql<string | null>`null`
          : sql<string | null>`${supervisors.designation}`,
        interests: tagNamesSql(profiles.id, "interest"),
        skills: tagNamesSql(profiles.id, "skill"),
      })
      .from(profiles)
      .$dynamic(),
    q.tab
  )
    .leftJoin(programs, eq(programs.id, students.programId))
    .where(matching(q))
    .orderBy(asc(profiles.fullName), asc(profiles.id))
    .limit(PEOPLE_PAGE_SIZE)
    .offset(((q.page ?? 1) - 1) * PEOPLE_PAGE_SIZE)
}

export async function peopleCount(ex: Executor, q: PeopleQuery) {
  const [r] = await withRole(
    ex
      .select({ n: sql<number>`count(*)::int` })
      .from(profiles)
      .$dynamic(),
    q.tab
  ).where(matching(q))
  return r?.n ?? 0
}

/** The most common tags of one kind among the matching people. Retired tags are not offered. */
export function tagFacet(ex: Executor, q: PeopleQuery, kind: TagKind) {
  const people = withRole(
    ex.select({ id: profiles.id }).from(profiles).$dynamic(),
    q.tab
  ).where(matching(q))
  return ex
    .select({
      value: tags.id,
      label: tags.name,
      count: sql<number>`count(*)::int`,
    })
    .from(personTags)
    .innerJoin(tags, eq(tags.id, personTags.tagId))
    .where(
      and(
        eq(tags.kind, kind),
        isNull(tags.retiredAt),
        inArray(personTags.userId, people)
      )
    )
    .groupBy(tags.id, tags.name)
    .orderBy(sql`count(*) desc`, asc(tags.name))
    .limit(FACET_LIMIT)
}

/** Every institute people can belong to, for the institute filter whatever the results. */
export function instituteOptions(ex: Executor) {
  return ex
    .select({ value: institutes.code, label: institutes.name })
    .from(institutes)
    .where(inArray(institutes.stage, [...OPEN_STAGES]))
    .orderBy(asc(institutes.name))
}

export function instituteFacet(ex: Executor, q: PeopleQuery) {
  return withRole(
    ex
      .select({
        value: institutes.code,
        label: institutes.name,
        count: sql<number>`count(*)::int`,
      })
      .from(profiles)
      .$dynamic(),
    q.tab
  )
    .where(matching(q, "institute"))
    .groupBy(institutes.code, institutes.name)
    .orderBy(asc(institutes.name))
}

/** Someone who can be messaged: listed in either role. Returns the address, so it stays on the server. */
export async function listedPerson(
  ex: Executor,
  userId: string
): Promise<{ name: string; email: string } | undefined> {
  for (const tab of PEOPLE_TABS) {
    const [person] = await withRole(
      ex
        .select({ name: profiles.fullName, email: profiles.email })
        .from(profiles)
        .$dynamic(),
      tab
    ).where(and(eq(profiles.id, userId), isListed(tab)))
    if (person) return person
  }
}
