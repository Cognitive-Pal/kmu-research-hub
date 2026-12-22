/** Plain words for each audit action, in the order the filter lists them. */
export const AUDIT_ACTIONS: Record<string, string> = {
  "account.first_sign_in": "First sign-in",
  "profile.directory_saved": "Directory profile saved",
  "student.details_saved": "Student details saved",
  "student.confirmed": "Student confirmed",
  "supervisor.registered": "Faculty member registered",
  "supervisor.added_slip": "Supervisor added with a sign-in slip",
  "supervisor.added_invitation": "Supervisor added by email invitation",
  "supervisor.invitation_sent": "Supervisor invitation sent again",
  "supervisor.slip_renewed": "Sign-in slip renewed",
  "supervisor.deactivated": "Supervisor deactivated",
  "supervisor.reactivated": "Supervisor reactivated",
  "invitation.accepted": "Invitation accepted",
  "external_cosupervisor.invited": "External co-supervisor invited",
  "cosupervisor.approved": "Co-supervisor approved",
  "cosupervisor.refused": "Co-supervisor refused",
  "member.cross_institute_approved": "Member from another institute approved",
  "member.cross_institute_refused": "Member from another institute refused",
  "institute_admin.invited": "Institute admin invited",
  "institute_admin.updated": "Institute admin details changed",
  "institute_admin.added": "Institute admin added",
  "kmu_admin.invited": "KMU admin invited",
  "institute.requested": "Institute requested",
  "institute.resubmitted": "Institute request resubmitted",
  "institute.approved": "Institute request approved",
  "institute.changes_requested": "Changes asked for",
  "institute.declined": "Institute request declined",
  "institute.added": "Institute added",
  "institute.live": "Institute went live",
  "institute.suspended": "Institute suspended",
  "institute.reactivated": "Institute reactivated",
  "institute.profile_updated": "Institute profile updated",
  "institute.programs_saved": "Programs saved",
  "archive.import_started": "Archive import started",
  "archive.import_finished": "Archive import finished",
  "archive.import_undone": "Archive import undone",
  "pdf.attached": "Thesis PDF attached",
  "pdf.downloaded": "Thesis PDF downloaded",
  "rules.updated": "University rules changed",
  "tag.added": "Interest or skill added",
  "tag.renamed": "Interest or skill renamed",
  "tag.retired": "Interest or skill retired",
  "tag.restored": "Interest or skill restored",
  "kmu_admin.bootstrapped": "KMU admin created",
  "job.retried": "Failed task retried",
  "job.dead_lettered": "Automatic task failed",
  "ops.dead_letter_alert": "Technical team alerted about failed tasks",
}

export const auditActionLabel = (action: string) =>
  AUDIT_ACTIONS[action] ?? action

/** Plain words for each background job kind. */
const JOB_KINDS: Record<string, string> = {
  email: "Send an email",
  embed_research: "Prepare a title for the similarity check",
  archive_embed_batch: "Prepare archive titles for the similarity check",
  expire_invitations: "Expire invitations",
}

export const jobKindLabel = (kind: string) => JOB_KINDS[kind] ?? kind
