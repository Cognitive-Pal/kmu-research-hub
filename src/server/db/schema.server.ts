import { sql } from "drizzle-orm"
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core"
import { PROGRAM_LEVELS } from "@/domain/students"

const ts = (name: string) =>
  timestamp(name, { withTimezone: true, mode: "date" })

export const instituteStatus = pgEnum("institute_status", [
  "constituent",
  "affiliated",
])
export const instituteStage = pgEnum("institute_stage", [
  "requested",
  "setting_up",
  "live",
  "suspended",
  "declined",
])
export const programLevel = pgEnum("program_level", PROGRAM_LEVELS)
export const role = pgEnum("role", [
  "kmu_admin",
  "institute_admin",
  "supervisor",
  "student",
  "external_cosupervisor",
])
export const membershipStatus = pgEnum("membership_status", [
  "active",
  "deactivated",
])
export const addedVia = pgEnum("added_via", [
  "self",
  "slip",
  "invitation",
  "bootstrap",
])
export const invitationPurpose = pgEnum("invitation_purpose", [
  "supervisor",
  "institute_admin",
  "kmu_admin",
  "external_cosupervisor",
])

export const institutes = pgTable(
  "institutes",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    code: text("code").notNull(),
    status: instituteStatus("status").notNull(),
    city: text("city").notNull(),
    stage: instituteStage("stage").notNull(),
    /** Request form fields (affiliation number, head, focal person, programs, letter file id, notes). */
    request: jsonb("request").$type<Record<string, unknown>>(),
    requestRef: text("request_ref"),
    codeLockedAt: ts("code_locked_at"),
    liveAt: ts("live_at"),
    createdAt: ts("created_at").notNull(),
    updatedAt: ts("updated_at").notNull(),
  },
  (t) => [
    uniqueIndex("institutes_code_uq").on(t.code),
    uniqueIndex("institutes_request_ref_uq").on(t.requestRef),
  ]
)

export const programs = pgTable(
  "programs",
  {
    id: text("id").primaryKey(),
    instituteId: text("institute_id")
      .notNull()
      .references(() => institutes.id),
    code: text("code").notNull(),
    name: text("name").notNull(),
    level: programLevel("level").notNull(),
    active: boolean("active").notNull().default(true),
    codeLockedAt: ts("code_locked_at"),
    createdAt: ts("created_at").notNull(),
    updatedAt: ts("updated_at").notNull(),
  },
  (t) => [uniqueIndex("programs_inst_code_uq").on(t.instituteId, t.code)]
)

/** One per Neon Auth user. `id` is the auth user id; no foreign key into the neon_auth schema. */
export const profiles = pgTable(
  "profiles",
  {
    id: text("id").primaryKey(),
    fullName: text("full_name").notNull(),
    email: text("email").notNull(),
    mobile: text("mobile"),
    /** Set while the person signs in with a one-time password from a slip. */
    mustChangePassword: boolean("must_change_password")
      .notNull()
      .default(false),
    oneTimeExpiresAt: ts("one_time_expires_at"),
    firstSignInAt: ts("first_sign_in_at"),
    lastSignInAt: ts("last_sign_in_at"),
    addedVia: addedVia("added_via").notNull(),
    createdAt: ts("created_at").notNull(),
    updatedAt: ts("updated_at").notNull(),
  },
  (t) => [uniqueIndex("profiles_email_uq").on(sql`lower(${t.email})`)]
)

export const memberships = pgTable(
  "memberships",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => profiles.id),
    role: role("role").notNull(),
    instituteId: text("institute_id").references(() => institutes.id),
    status: membershipStatus("status").notNull(),
    createdAt: ts("created_at").notNull(),
  },
  (t) => [
    uniqueIndex("memberships_uq").on(
      t.userId,
      t.role,
      sql`coalesce(${t.instituteId}, '')`
    ),
    index("memberships_inst_role_idx").on(t.instituteId, t.role),
  ]
)

export type UniversityRules = {
  warnAt: number
  blockAt: number
  maxStudents: number
  maxCoSupervisors: number
  groupPlaces: number
  coAuthorInviteDays: number
  supervisorInviteDays: number
  slipDays: number
  requestReminderDays: number
  pdfAccess: "kmu_users" | "public"
  keywordsMin: number
  keywordsMax: number
  meaningFloor: number
  meaningCeil: number
}

export const DEFAULT_RULES: UniversityRules = {
  warnAt: 50,
  blockAt: 80,
  maxStudents: 20,
  maxCoSupervisors: 1,
  groupPlaces: 1,
  coAuthorInviteDays: 7,
  supervisorInviteDays: 7,
  slipDays: 14,
  requestReminderDays: 7,
  pdfAccess: "kmu_users",
  keywordsMin: 3,
  keywordsMax: 6,
  meaningFloor: 0.55,
  meaningCeil: 0.92,
}

/** Single row (id = 'current'). History in rule_versions. */
export const universityRules = pgTable("university_rules", {
  id: text("id").primaryKey(),
  rules: jsonb("rules").$type<UniversityRules>().notNull(),
  version: integer("version").notNull(),
  updatedAt: ts("updated_at").notNull(),
  updatedBy: text("updated_by"),
})

export const ruleVersions = pgTable("rule_versions", {
  id: text("id").primaryKey(),
  version: integer("version").notNull(),
  rules: jsonb("rules").$type<UniversityRules>().notNull(),
  note: text("note").notNull(),
  createdAt: ts("created_at").notNull(),
  createdBy: text("created_by").notNull(),
})

export const auditLog = pgTable(
  "audit_log",
  {
    id: text("id").primaryKey(),
    actorId: text("actor_id"),
    action: text("action").notNull(),
    subjectType: text("subject_type").notNull(),
    subjectId: text("subject_id").notNull(),
    instituteId: text("institute_id"),
    data: jsonb("data").$type<Record<string, unknown>>(),
    createdAt: ts("created_at").notNull(),
  },
  (t) => [
    index("audit_subject_idx").on(t.subjectType, t.subjectId),
    index("audit_inst_idx").on(t.instituteId, t.createdAt),
  ]
)

export const jobsOutbox = pgTable(
  "jobs_outbox",
  {
    id: text("id").primaryKey(),
    kind: text("kind").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    createdAt: ts("created_at").notNull(),
    sentAt: ts("sent_at"),
    doneAt: ts("done_at"),
  },
  (t) => [
    index("jobs_pending_idx")
      .on(t.createdAt)
      .where(sql`${t.doneAt} is null`),
  ]
)

export const fileKind = pgEnum("file_kind", [
  "thesis_pdf",
  "authorisation_letter",
  "student_card",
])

export const files = pgTable("files", {
  id: text("id").primaryKey(),
  kind: fileKind("kind").notNull(),
  objectKey: text("object_key").notNull(),
  fileName: text("file_name").notNull(),
  contentType: text("content_type").notNull(),
  sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
  sha256: text("sha256").notNull(),
  instituteId: text("institute_id"),
  uploadedBy: text("uploaded_by"),
  createdAt: ts("created_at").notNull(),
})

export const supervisors = pgTable(
  "supervisors",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => profiles.id),
    instituteId: text("institute_id")
      .notNull()
      .references(() => institutes.id),
    designation: text("designation").notNull(),
    expertise: text("expertise")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    bio: text("bio"),
    placesPerSession: integer("places_per_session").notNull().default(8),
    profileCompletedAt: ts("profile_completed_at"),
    deactivatedAt: ts("deactivated_at"),
    createdAt: ts("created_at").notNull(),
    updatedAt: ts("updated_at").notNull(),
  },
  (t) => [index("supervisors_inst_idx").on(t.instituteId)]
)

export const students = pgTable(
  "students",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => profiles.id),
    instituteId: text("institute_id").references(() => institutes.id),
    otherInstituteName: text("other_institute_name"),
    otherInstituteCity: text("other_institute_city"),
    programId: text("program_id").references(() => programs.id),
    otherProgramName: text("other_program_name"),
    programLevel: programLevel("program_level"),
    semester: integer("semester"),
    enrollmentNo: text("enrollment_no"),
    registrationNo: text("registration_no"),
    batch: text("batch"),
    cardPhotoFileId: text("card_photo_file_id"),
    detailsCompletedAt: ts("details_completed_at"),
    /** Set the first time any supervisor confirms this student; from then on the student cannot edit their details. */
    firstConfirmedAt: ts("first_confirmed_at"),
    firstConfirmedBy: text("first_confirmed_by"),
    createdAt: ts("created_at").notNull(),
    updatedAt: ts("updated_at").notNull(),
  },
  (t) => [
    // NULLs are distinct in Postgres, so students without details never collide.
    uniqueIndex("students_inst_enrollment_uq").on(
      t.instituteId,
      t.enrollmentNo
    ),
    index("students_other_inst_idx")
      .on(sql`lower(${t.otherInstituteName})`)
      .where(sql`${t.instituteId} is null`),
  ]
)

export const invitations = pgTable(
  "invitations",
  {
    id: text("id").primaryKey(),
    /** HMAC-SHA-256 of the emailed token; the token itself is never stored. */
    tokenHash: text("token_hash").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => profiles.id),
    purpose: invitationPurpose("purpose").notNull(),
    instituteId: text("institute_id"),
    expiresAt: ts("expires_at").notNull(),
    usedAt: ts("used_at"),
    revokedAt: ts("revoked_at"),
    createdBy: text("created_by").notNull(),
    createdAt: ts("created_at").notNull(),
  },
  (t) => [
    uniqueIndex("invitations_token_uq").on(t.tokenHash),
    index("invitations_user_idx").on(t.userId),
  ]
)
