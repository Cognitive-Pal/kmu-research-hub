import { sql } from "drizzle-orm"
import {
  bigint,
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  vector,
} from "drizzle-orm/pg-core"
import { RESEARCH_STAGES } from "@/domain/research"
import { PROGRAM_LEVELS } from "@/domain/students"
import type { InstituteRequestDetails } from "@/domain/institutes"
import type { UniversityRules } from "@/domain/rules"
import type { MatchView } from "@/domain/scoring"

const ts = (name: string) =>
  timestamp(name, { withTimezone: true, mode: "date" })

const tsvector = customType<{ data: string }>({
  dataType: () => "tsvector",
})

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
export const tagKind = pgEnum("tag_kind", ["interest", "skill"])
export const tagSource = pgEnum("tag_source", ["mesh", "esco", "kmu"])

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
    request: jsonb("request").$type<InstituteRequestDetails>(),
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

/**
 * Better Auth's tables. Only src/server/auth/ reads or writes them, and the column keys are
 * Better Auth's own field names, so do not rename them.
 */
export const authUsers = pgTable("auth_users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /** Always lower case. */
  email: text("email").notNull().unique("auth_users_email_uq"),
  emailVerified: boolean("email_verified").notNull(),
  image: text("image"),
  /** A banned user holds no session and cannot sign in. The reason is in audit_log. */
  banned: boolean("banned").notNull().default(false),
  createdAt: ts("created_at").notNull(),
  updatedAt: ts("updated_at").notNull(),
})

export const authSessions = pgTable(
  "auth_sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique("auth_sessions_token_uq"),
    expiresAt: ts("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: ts("created_at").notNull(),
    updatedAt: ts("updated_at").notNull(),
  },
  (t) => [index("auth_sessions_user_idx").on(t.userId)]
)

/** How a user signs in. We only use the `credential` provider: `password` is a scrypt hash. */
export const authAccounts = pgTable(
  "auth_accounts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    providerId: text("provider_id").notNull(),
    accountId: text("account_id").notNull(),
    password: text("password"),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: ts("access_token_expires_at"),
    refreshTokenExpiresAt: ts("refresh_token_expires_at"),
    scope: text("scope"),
    createdAt: ts("created_at").notNull(),
    updatedAt: ts("updated_at").notNull(),
  },
  (t) => [
    index("auth_accounts_user_idx").on(t.userId),
    uniqueIndex("auth_accounts_provider_uq").on(t.providerId, t.accountId),
  ]
)

/** Password reset tokens, stored only as hashes in `identifier`. */
export const authVerifications = pgTable(
  "auth_verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: ts("expires_at").notNull(),
    createdAt: ts("created_at").notNull(),
    updatedAt: ts("updated_at").notNull(),
  },
  (t) => [index("auth_verifications_identifier_idx").on(t.identifier)]
)

/** One per auth user, with the same `id`. No foreign key: an old Worker version must still run after a rollback. */
export const profiles = pgTable(
  "profiles",
  {
    id: text("id").primaryKey(),
    fullName: text("full_name").notNull(),
    email: text("email").notNull(),
    mobile: text("mobile"),
    /** CNIC or B-Form, 13 digits. One account per person across KMU, students and faculty alike. */
    cnic: text("cnic"),
    /** Shown in the public people directory and open to messages. */
    listed: boolean("listed").notNull().default(true),
    /** Unused with `one_time_expires_at` since 26 Dec 2026: drop both in the release after. */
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
  (t) => [
    uniqueIndex("profiles_email_uq").on(sql`lower(${t.email})`),
    // NULLs are distinct in Postgres, so accounts without a CNIC never collide.
    uniqueIndex("profiles_cnic_uq").on(t.cnic),
  ]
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

/** Single row (id = 'current'). History in rule_versions. */
export const counters = pgTable("counters", {
  key: text("key").primaryKey(),
  lastNumber: integer("last_number").notNull(),
})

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
  /** What the file was attached to, for single-use uploads such as a request's authorisation letter. */
  usedBy: text("used_by"),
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
    bio: text("bio"),
    placesPerSession: integer("places_per_session").notNull().default(8),
    profileCompletedAt: ts("profile_completed_at"),
    /** When their institute admin first looked at the self-registered account; null shows it as new. */
    adminSeenAt: ts("admin_seen_at"),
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

export const researchSource = pgEnum("research_source", [
  "submitted",
  "archive",
])
export const researchStage = pgEnum("research_stage", RESEARCH_STAGES)
export const similarityBand = pgEnum("similarity_band", [
  "original",
  "review",
  "blocked",
])
export const supervisionStatus = pgEnum("supervision_status", [
  "pending",
  "accepted",
  "declined",
  "withdrawn",
])

/** Permission a supervisor gives to approve a title the check blocked. */
export type ApprovalPermission = {
  by: string
  reason: string
  score: number
  at: string
}

/**
 * Submitted research and archive records in one table, so the check compares against both.
 * Trigram, vector and Research ID indexes live in the hand-written research_indexes migration.
 * Who is in the research lives in research_members; `leadStudentId` is kept for display and joins.
 */
export const research = pgTable(
  "research",
  {
    id: text("id").primaryKey(),
    source: researchSource("source").notNull(),
    instituteId: text("institute_id")
      .notNull()
      .references(() => institutes.id),
    /** Null for archive rows whose program did not match one of the institute's programs. */
    programId: text("program_id").references(() => programs.id),
    /** The program as written in an archive import. */
    programLabel: text("program_label"),
    leadStudentId: text("lead_student_id").references(() => profiles.id),
    title: text("title").notNull(),
    titleNorm: text("title_norm").notNull(),
    keywords: text("keywords")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    abstract: text("abstract"),
    stage: researchStage("stage").notNull(),
    supervisorId: text("supervisor_id").references(() => profiles.id),
    /** Supervisor and student names as written in an archive import. */
    supervisorName: text("supervisor_name"),
    studentNames: text("student_names"),
    /**
     * CNICs (13 digits) an archive import gave for its people. A person who signs in with the same
     * CNIC sees the thesis on their dashboard. Private: never send these to the browser.
     */
    studentCnics: text("student_cnics")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    /** The students' registration numbers from an import, as `regNoKey` writes them. Also private. */
    studentRegNos: text("student_reg_nos")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    supervisorCnics: text("supervisor_cnics")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    coSupervisorId: text("co_supervisor_id").references(() => profiles.id),
    researchCode: text("research_code"),
    year: integer("year"),
    latestCheckId: text("latest_check_id"),
    permission: jsonb("permission").$type<ApprovalPermission>(),
    revisionNote: text("revision_note"),
    rejectNote: text("reject_note"),
    embedding: vector("embedding", { dimensions: 1024 }),
    embeddingModel: text("embedding_model"),
    acceptedAt: ts("accepted_at"),
    approvedAt: ts("approved_at"),
    pdfFileId: text("pdf_file_id"),
    importId: text("import_id"),
    /** The thesis PDF file name an archive import row named, so uploads can be matched by name. */
    archivePdfName: text("archive_pdf_name"),
    /** Hidden from the library by an institute admin (archive records only). */
    hidden: boolean("hidden").notNull().default(false),
    /** Weighted full-text search over title (A), keywords (B) and abstract (C); read-only. */
    searchTsv: tsvector("search_tsv").generatedAlwaysAs(
      sql`setweight(to_tsvector('english', f_unaccent(coalesce(title, ''))), 'A') || setweight(to_tsvector('english', f_unaccent(f_kw(keywords))), 'B') || setweight(to_tsvector('english', f_unaccent(coalesce(abstract, ''))), 'C')`
    ),
    version: integer("version").notNull(),
    createdAt: ts("created_at").notNull(),
    updatedAt: ts("updated_at").notNull(),
  },
  (t) => [
    index("research_inst_stage_idx").on(t.instituteId, t.stage),
    index("research_supervisor_idx").on(t.supervisorId),
    index("research_import_idx")
      .on(t.importId)
      .where(sql`${t.importId} is not null`),
    index("research_student_cnics_gin").using("gin", t.studentCnics),
    index("research_student_reg_nos_gin").using("gin", t.studentRegNos),
    index("research_supervisor_cnics_gin").using("gin", t.supervisorCnics),
    index("research_search_gin").using("gin", t.searchTsv),
    index("research_library_idx")
      .on(t.year.desc(), t.id)
      .where(
        sql`(${t.stage} in ('awaiting_supervisor', 'accepted', 'revision', 'title_approved', 'completed') or ${t.source} = 'archive') and not ${t.hidden}`
      ),
  ]
)

export const archiveImportStatus = pgEnum("archive_import_status", [
  "importing",
  "done",
  "undone",
])

export type SkippedRow = { row: number; reason: string }

export const archiveImports = pgTable(
  "archive_imports",
  {
    id: text("id").primaryKey(),
    instituteId: text("institute_id")
      .notNull()
      .references(() => institutes.id),
    fileName: text("file_name").notNull(),
    status: archiveImportStatus("status").notNull(),
    rowCount: integer("row_count").notNull(),
    importedCount: integer("imported_count").notNull(),
    skipped: jsonb("skipped").$type<Array<SkippedRow>>().notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: ts("created_at").notNull(),
    finishedAt: ts("finished_at"),
    undoUntil: ts("undo_until"),
    undoneAt: ts("undone_at"),
    undoneBy: text("undone_by"),
  },
  (t) => [index("archive_imports_inst_idx").on(t.instituteId, t.createdAt)]
)

/** Append-only (trigger). `researchId` is null for "test a title". */
export const similarityChecks = pgTable(
  "similarity_checks",
  {
    id: text("id").primaryKey(),
    researchId: text("research_id").references(() => research.id),
    userId: text("user_id").notNull(),
    titleChecked: text("title_checked").notNull(),
    keywordsChecked: text("keywords_checked").array().notNull(),
    overall: integer("overall").notNull(),
    band: similarityBand("band").notNull(),
    matches: jsonb("matches").$type<Array<MatchView>>().notNull(),
    rulesVersion: integer("rules_version").notNull(),
    /** The embedding call failed, so only the exact and wording layers ran. */
    meaningSkipped: boolean("meaning_skipped").notNull().default(false),
    createdAt: ts("created_at").notNull(),
  },
  (t) => [index("similarity_checks_research_idx").on(t.researchId)]
)

/** One pending request per research (partial unique index in research_indexes). */
export const supervisionRequests = pgTable(
  "supervision_requests",
  {
    id: text("id").primaryKey(),
    researchId: text("research_id")
      .notNull()
      .references(() => research.id),
    supervisorId: text("supervisor_id")
      .notNull()
      .references(() => profiles.id),
    status: supervisionStatus("status").notNull(),
    declineReason: text("decline_reason"),
    createdAt: ts("created_at").notNull(),
    decidedAt: ts("decided_at"),
    remindedAt: ts("reminded_at"),
  },
  (t) => [
    index("supervision_requests_supervisor_idx").on(t.supervisorId, t.status),
  ]
)

/** The supervisor confirmed this student is theirs. A new request after a decline starts with none. */
export const supervisionConfirmations = pgTable(
  "supervision_confirmations",
  {
    requestId: text("request_id")
      .notNull()
      .references(() => supervisionRequests.id),
    studentId: text("student_id")
      .notNull()
      .references(() => profiles.id),
    confirmedBy: text("confirmed_by").notNull(),
    confirmedAt: ts("confirmed_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.requestId, t.studentId] })]
)

/** Append-only (trigger). kind: created, edited, sent, student_confirmed, accepted, declined, revision_requested, approved, rejected, withdrawn, permission_granted. */
export const researchEvents = pgTable(
  "research_events",
  {
    id: text("id").primaryKey(),
    researchId: text("research_id")
      .notNull()
      .references(() => research.id),
    actorId: text("actor_id"),
    kind: text("kind").notNull(),
    data: jsonb("data").$type<Record<string, unknown>>(),
    createdAt: ts("created_at").notNull(),
  },
  (t) => [index("research_events_research_idx").on(t.researchId, t.createdAt)]
)

export const memberRole = pgEnum("member_role", ["lead", "co_author"])
export const memberStatus = pgEnum("member_status", [
  "invited",
  "awaiting_admins",
  "joined",
  "declined",
  "expired",
  "removed",
])

/**
 * Who is in a research: the lead and co-authors, including open invitations.
 * `active` mirrors whether the research is in an active stage. One-active-research-per-student
 * and one-live-row-per-student-and-research indexes live in the hand-written members migration.
 */
export const researchMembers = pgTable(
  "research_members",
  {
    id: text("id").primaryKey(),
    researchId: text("research_id")
      .notNull()
      .references(() => research.id),
    userId: text("user_id")
      .notNull()
      .references(() => profiles.id),
    role: memberRole("role").notNull(),
    status: memberStatus("status").notNull(),
    active: boolean("active").notNull(),
    crossInstitute: boolean("cross_institute").notNull(),
    homeAdminApprovedBy: text("home_admin_approved_by"),
    homeAdminApprovedAt: ts("home_admin_approved_at"),
    otherAdminApprovedBy: text("other_admin_approved_by"),
    otherAdminApprovedAt: ts("other_admin_approved_at"),
    invitedBy: text("invited_by").notNull(),
    invitedAt: ts("invited_at").notNull(),
    expiresAt: ts("expires_at"),
    respondedAt: ts("responded_at"),
    createdAt: ts("created_at").notNull(),
  },
  (t) => [
    index("research_members_research_idx").on(t.researchId),
    index("research_members_user_idx").on(t.userId, t.status),
  ]
)

export const cosupervisorRequestStatus = pgEnum("cosupervisor_request_status", [
  "pending",
  "approved",
  "refused",
  "withdrawn",
])

/** A main supervisor's request for a co-supervisor from outside KMU, decided by the research's institute admin. */
export const cosupervisorRequests = pgTable(
  "cosupervisor_requests",
  {
    id: text("id").primaryKey(),
    researchId: text("research_id")
      .notNull()
      .references(() => research.id),
    name: text("name").notNull(),
    email: text("email").notNull(),
    organisation: text("organisation").notNull(),
    designation: text("designation").notNull(),
    reason: text("reason").notNull(),
    status: cosupervisorRequestStatus("status").notNull(),
    requestedBy: text("requested_by").notNull(),
    decidedBy: text("decided_by"),
    decidedAt: ts("decided_at"),
    note: text("note"),
    createdAt: ts("created_at").notNull(),
  },
  (t) => [
    index("cosupervisor_requests_research_idx").on(t.researchId),
    uniqueIndex("cosupervisor_requests_one_pending")
      .on(t.researchId)
      .where(sql`${t.status} = 'pending'`),
  ]
)

/** Append-only (trigger): a typo is fixed with a new comment. */
export const researchComments = pgTable(
  "research_comments",
  {
    id: text("id").primaryKey(),
    researchId: text("research_id")
      .notNull()
      .references(() => research.id),
    authorId: text("author_id")
      .notNull()
      .references(() => profiles.id),
    body: text("body").notNull(),
    createdAt: ts("created_at").notNull(),
  },
  (t) => [index("research_comments_research_idx").on(t.researchId, t.createdAt)]
)

/** When each person was last emailed about comments on a research, so they get at most one email an hour. */
export const commentNotifications = pgTable(
  "comment_notifications",
  {
    researchId: text("research_id")
      .notNull()
      .references(() => research.id),
    userId: text("user_id")
      .notNull()
      .references(() => profiles.id),
    lastNotifiedAt: ts("last_notified_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.researchId, t.userId] })]
)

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
