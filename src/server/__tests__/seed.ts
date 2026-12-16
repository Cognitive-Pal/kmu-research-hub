import {
  institutes,
  memberships,
  personTags,
  profiles,
  programs,
  students,
  supervisors,
  tags,
} from "@/server/db/schema.server"
import type { Executor } from "@/server/db/client.server"
import type { Membership, Viewer } from "@/domain/authz"

type InstituteStage = (typeof institutes.$inferInsert)["stage"]

/** An institute with one program, `prg_dpt` (code DPT), for the default institute. */
export async function seedInstitute(
  db: Executor,
  {
    id = "ins_ipmr",
    code = "IPMR",
    stage = "live",
  }: { id?: string; code?: string; stage?: InstituteStage } = {}
) {
  const at = new Date()
  await db.insert(institutes).values({
    id,
    name: `${code} institute`,
    code,
    status: "constituent",
    city: "Peshawar",
    stage,
    createdAt: at,
    updatedAt: at,
  })
  await db.insert(programs).values({
    id: id === "ins_ipmr" ? "prg_dpt" : `prg_dpt_${code.toLowerCase()}`,
    instituteId: id,
    code: "DPT",
    name: "Doctor of Physical Therapy",
    level: "undergraduate",
    createdAt: at,
    updatedAt: at,
  })
}

async function seedProfile(
  db: Executor,
  userId: string,
  role: Membership["role"],
  instituteId: string | null
) {
  const at = new Date()
  await db.insert(profiles).values({
    id: userId,
    fullName: userId,
    email: `${userId}@example.com`,
    addedVia: "self",
    createdAt: at,
    updatedAt: at,
  })
  await db.insert(memberships).values({
    id: `mem_${userId}_${role}`,
    userId,
    role,
    instituteId,
    status: "active",
    createdAt: at,
  })
}

/** A student profile, membership and student row; with academic details unless `detailsDone` is false. */
export async function seedStudent(
  db: Executor,
  userId: string,
  {
    detailsDone = true,
    instituteId = "ins_ipmr",
  }: { detailsDone?: boolean; instituteId?: string } = {}
) {
  const at = new Date()
  await seedProfile(db, userId, "student", instituteId)
  await db.insert(students).values({
    userId,
    instituteId,
    ...(detailsDone && {
      programId: instituteId === "ins_ipmr" ? "prg_dpt" : undefined,
      programLevel: "undergraduate",
      semester: 9,
      // Stored normalised, as the academic details form saves it.
      enrollmentNo: `ENR-${userId.toUpperCase()}`,
      registrationNo: `KMU/${userId}`,
      batch: "2021 to 2026",
      detailsCompletedAt: at,
    }),
    createdAt: at,
    updatedAt: at,
  })
}

export async function seedSupervisor(
  db: Executor,
  userId: string,
  {
    instituteId = "ins_ipmr",
    places = 8,
  }: { instituteId?: string; places?: number } = {}
) {
  const at = new Date()
  await seedProfile(db, userId, "supervisor", instituteId)
  await db.insert(supervisors).values({
    userId,
    instituteId,
    designation: "Assistant Professor",
    placesPerSession: places,
    profileCompletedAt: at,
    createdAt: at,
    updatedAt: at,
  })
}

export async function seedInstituteAdmin(
  db: Executor,
  userId: string,
  { instituteId = "ins_ipmr" }: { instituteId?: string } = {}
) {
  await seedProfile(db, userId, "institute_admin", instituteId)
}

export async function seedKmuAdmin(db: Executor, userId: string) {
  await seedProfile(db, userId, "kmu_admin", null)
}

export const viewerFor = (userId: string, ms: Array<Membership>): Viewer => ({
  userId,
  name: userId,
  email: `${userId}@example.com`,
  memberships: ms,
  mustChangePassword: false,
  slipExpired: false,
})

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
