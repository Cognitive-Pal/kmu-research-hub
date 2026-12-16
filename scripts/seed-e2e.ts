/**
 * Prepares the E2E institute for the Playwright suite. Safe to run again before every run.
 *   E2E_PASSWORD=... bun scripts/seed-e2e.ts
 * DATABASE_URL picks the database (the Neon dev branch for preview runs, local Postgres for
 * local runs). It refuses to run when that host is PROD_DB_HOST. Accounts are made or reset
 * through the auth service account, with E2E_PASSWORD and no password change needed.
 *
 * Earlier runs' research cannot be deleted (similarity checks are append-only), so it is set
 * to withdrawn: the students can start again and the supervisor's places are free.
 */
import { and, eq, inArray, ne, notInArray } from "drizzle-orm"
import { normaliseTitle } from "@/domain/text"
import { neonAuth } from "@/server/auth/neon-auth.server"
import { createDb } from "@/server/db/client.server"
import {
  files,
  institutes,
  memberships,
  personTags,
  profiles,
  programs,
  research,
  researchMembers,
  students,
  supervisionRequests,
  supervisors,
  tags,
} from "@/server/db/schema.server"
import { authEnv, dbEnv } from "@/server/env.server"
import { insertJob } from "@/server/repos/jobs.server"
import { E2E } from "../e2e/accounts"
import type { Role } from "@/domain/authz"
import type { Executor } from "@/server/db/client.server"

const ARCHIVE_TITLES = [
  "Effect of Kinesio Taping on Knee Pain in Female Athletes With Patellofemoral Pain Syndrome",
  "Prevalence of Low Back Pain Among Nurses Working in Tertiary Care Hospitals of Peshawar",
  "Comparison of Mulligan Mobilisation and Maitland Mobilisation in Frozen Shoulder",
  "Effects of Core Stability Exercises on Balance in Children With Spastic Diplegia",
  "Role of Mirror Therapy in Upper Limb Recovery After Ischaemic Stroke",
  "Neck Pain and Smartphone Use Among Undergraduate Students of Khyber Pakhtunkhwa",
  "Effect of Aerobic Training on Fatigue in Patients With Multiple Sclerosis",
  "Comparison of Dry Needling and Ischaemic Compression for Upper Trapezius Trigger Points",
  "Effects of Proprioceptive Training on Ankle Instability in Football Players",
  "Pulmonary Rehabilitation and Quality of Life in Chronic Obstructive Pulmonary Disease",
  "Effect of Pelvic Floor Muscle Training on Urinary Incontinence After Childbirth",
  "Knowledge of Ergonomics Among Dentists in Private Clinics of Peshawar",
  "Effects of Virtual Reality Training on Gait in Parkinson's Disease",
  "Comparison of Static and Dynamic Stretching on Hamstring Flexibility in Sprinters",
  "Prevalence of Plantar Fasciitis Among Traffic Police Officers",
  "Effect of Early Mobilisation on Length of Stay After Coronary Artery Bypass Grafting",
  "Constraint Induced Movement Therapy in Children With Hemiplegic Cerebral Palsy",
  "Effects of Instrument Assisted Soft Tissue Mobilisation on Lateral Epicondylitis",
  "Postural Deviations Among School Children Carrying Heavy Backpacks",
  "Effect of Inspiratory Muscle Training on Exercise Capacity in Heart Failure",
]

const PDF_FILE_ID = "fil_e2e_thesis"

const password = process.env.E2E_PASSWORD ?? ""
if (password.length < 12)
  throw new Error("Set E2E_PASSWORD (at least 12 characters).")
const url = dbEnv().DATABASE_URL
const prodHost = process.env.PROD_DB_HOST
if (prodHost && new URL(url).hostname === prodHost)
  throw new Error("Refusing to seed the production database.")

const env = authEnv()
const auth = neonAuth({
  baseUrl: env.NEON_AUTH_BASE_URL,
  cookieSecret: env.NEON_AUTH_COOKIE_SECRET,
  origin: env.APP_ORIGIN,
  serviceEmail: env.AUTH_SERVICE_EMAIL,
  servicePassword: env.AUTH_SERVICE_PASSWORD,
})
const now = new Date()
const year = now.getUTCFullYear()

/** The auth user for this email with E2E_PASSWORD, made if missing. */
async function authUser(name: string, email: string): Promise<string> {
  const existing = await auth.admin.findUserId(email)
  if (!existing)
    return (await auth.admin.createUser({ name, email, password })).userId
  await auth.admin.setUserPassword(existing, password)
  return existing
}

async function person(
  ex: Executor,
  p: { name: string; email: string },
  role: Role,
  instituteId: string | null
): Promise<string> {
  const id = await authUser(p.name, p.email)
  await ex
    .insert(profiles)
    .values({
      id,
      fullName: p.name,
      email: p.email,
      addedVia: "slip",
      firstSignInAt: now,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: profiles.id,
      set: {
        mustChangePassword: false,
        oneTimeExpiresAt: null,
        updatedAt: now,
      },
    })
  await ex
    .insert(memberships)
    .values({
      id: `mem_e2e_${role}_${id.slice(0, 12)}`,
      userId: id,
      role,
      instituteId,
      status: "active",
      createdAt: now,
    })
    .onConflictDoNothing()
  return id
}

/** One interest and one skill, or the sign-in gate would stop the person at /onboarding/interests. */
async function giveTags(ex: Executor, userId: string) {
  await ex
    .insert(personTags)
    .values(
      [E2E.interest.id, E2E.skill.id].map((tagId) => ({
        userId,
        tagId,
        createdAt: now,
      }))
    )
    .onConflictDoNothing()
}

const { db, pool } = createDb(url, { max: 1 })
try {
  await db
    .insert(institutes)
    .values({
      id: E2E.instituteId,
      name: "E2E Test Institute",
      code: E2E.instituteCode,
      status: "constituent",
      city: "Peshawar",
      stage: "live",
      codeLockedAt: now,
      liveAt: now,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing()
  await db
    .insert(programs)
    .values({
      id: E2E.programId,
      instituteId: E2E.instituteId,
      code: E2E.programCode,
      name: "Test Program in Physical Therapy",
      level: "ms_mphil",
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing()

  await db
    .insert(tags)
    .values([
      {
        ...E2E.interest,
        kind: "interest",
        source: "kmu",
        createdAt: now,
        updatedAt: now,
      },
      {
        ...E2E.skill,
        kind: "skill",
        source: "kmu",
        createdAt: now,
        updatedAt: now,
      },
    ])
    .onConflictDoNothing()

  // Free the students and the supervisor from earlier runs.
  const old = db
    .select({ id: research.id })
    .from(research)
    .where(
      and(
        eq(research.instituteId, E2E.instituteId),
        ne(research.source, "archive"),
        notInArray(research.stage, ["withdrawn", "rejected"])
      )
    )
  const oldIds = (await old).map((r) => r.id)
  if (oldIds.length) {
    await db
      .update(supervisionRequests)
      .set({ status: "withdrawn" })
      .where(
        and(
          inArray(supervisionRequests.researchId, oldIds),
          eq(supervisionRequests.status, "pending")
        )
      )
    await db
      .update(researchMembers)
      .set({ active: false })
      .where(inArray(researchMembers.researchId, oldIds))
    await db
      .update(research)
      .set({ stage: "withdrawn", updatedAt: now })
      .where(inArray(research.id, oldIds))
  }

  await person(db, E2E.kmu, "kmu_admin", null)
  await person(db, E2E.admin, "institute_admin", E2E.instituteId)

  const supervisorId = await person(
    db,
    E2E.supervisor,
    "supervisor",
    E2E.instituteId
  )
  // Supervisors added by earlier slip-flow runs would crowd the picker.
  await db
    .update(supervisors)
    .set({ deactivatedAt: now })
    .where(
      and(
        eq(supervisors.instituteId, E2E.instituteId),
        ne(supervisors.userId, supervisorId)
      )
    )
  await db
    .insert(supervisors)
    .values({
      userId: supervisorId,
      instituteId: E2E.instituteId,
      designation: "Assistant Professor",
      placesPerSession: 8,
      profileCompletedAt: now,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: supervisors.userId,
      set: { deactivatedAt: null, placesPerSession: 8, updatedAt: now },
    })
  await giveTags(db, supervisorId)

  for (const [i, s] of E2E.students.entries()) {
    const id = await person(db, s, "student", E2E.instituteId)
    await db
      .insert(students)
      .values({
        userId: id,
        instituteId: E2E.instituteId,
        programId: E2E.programId,
        programLevel: "ms_mphil",
        semester: 3,
        enrollmentNo: `E2E-${year}-00${i + 1}`,
        detailsCompletedAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing()
    await giveTags(db, id)
  }

  // Only the row: signed-out visitors never reach the object itself.
  await db
    .insert(files)
    .values({
      id: PDF_FILE_ID,
      kind: "thesis_pdf",
      objectKey: `e2e/${PDF_FILE_ID}.pdf`,
      fileName: "e2e-thesis.pdf",
      contentType: "application/pdf",
      sizeBytes: 250_000,
      sha256: "0".repeat(64),
      instituteId: E2E.instituteId,
      createdAt: now,
    })
    .onConflictDoNothing()
  const archiveIds = ARCHIVE_TITLES.map(
    (_, i) => `res_e2e_arc_${String(i + 1).padStart(2, "0")}`
  )
  await db
    .insert(research)
    .values(
      ARCHIVE_TITLES.map((title, i) => ({
        id: archiveIds[i]!,
        source: "archive" as const,
        instituteId: E2E.instituteId,
        programId: E2E.programId,
        title,
        titleNorm: normaliseTitle(title),
        keywords: [],
        stage: "completed" as const,
        supervisorName: "Dr. E2E Archive",
        studentNames: `Archive Student ${i + 1}`,
        year: year - 1 - (i % 6),
        // The first record has a thesis PDF, so the library shows the download prompt.
        pdfFileId: i === 0 ? PDF_FILE_ID : null,
        version: 1,
        createdAt: now,
        updatedAt: now,
      }))
    )
    .onConflictDoNothing()
  // The cron drain embeds them within a few minutes, so the meaning layer sees them too.
  await insertJob(db, "archive_embed_batch", { ids: archiveIds })

  console.info(
    `[seed-e2e] E2E institute ready on ${new URL(url).host}: 1 admin, 1 supervisor, ${E2E.students.length} students, ${ARCHIVE_TITLES.length} archive records.`
  )
} finally {
  await pool.end()
}
