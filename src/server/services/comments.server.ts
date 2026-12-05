import { commentInput } from "@/domain/comments"
import { eventLine, fieldChanges } from "@/domain/research-events"
import { AppError } from "@/lib/app-error"
import { parseInput } from "@/lib/validate"
import { enqueueJob } from "../jobs/jobs.server"
import { commentAdded } from "../mail/templates.server"
import {
  claimCommentNotifications,
  commentsOf,
  insertComment,
} from "../repos/comments.server"
import { joinedMembers } from "../repos/members.server"
import { getProfile } from "../repos/people.server"
import { getResearch, researchEventsOf } from "../repos/research.server"
import { researchAccess } from "./access.server"
import { researchLink } from "./research.server"
import type { Deps } from "../deps.server"
import type { FieldChange } from "@/domain/research-events"
import type { Viewer } from "@/domain/authz"
import type { CommentInput } from "@/domain/comments"

const HOUR_MS = 3_600_000
const NO_ACCESS = "You do not have access to this research."

/** Adds a comment and emails everyone else on the research, each at most once an hour. */
export async function addComment(
  deps: Deps,
  viewer: Viewer,
  input: CommentInput
): Promise<{ commentId: string }> {
  const { researchId, body } = parseInput(commentInput, input)
  if (!(await researchAccess(deps.db, researchId, viewer)).canComment)
    throw new AppError("FORBIDDEN", NO_ACCESS)
  return deps.db.transaction(async (tx) => {
    const r = await getResearch(tx, researchId)
    if (!r) throw new AppError("NOT_FOUND", "Research not found.")
    const commentId = await insertComment(tx, {
      researchId,
      authorId: viewer.userId,
      body,
    })
    const recipients = new Set(
      [
        ...(await joinedMembers(tx, [researchId])).map((m) => m.userId),
        r.supervisorId,
        r.coSupervisorId,
      ].filter((id): id is string => Boolean(id) && id !== viewer.userId)
    )
    const now = new Date()
    const toEmail = await claimCommentNotifications(
      tx,
      researchId,
      [...recipients],
      now,
      new Date(now.getTime() - HOUR_MS)
    )
    for (const userId of toEmail) {
      const p = await getProfile(tx, userId)
      if (p)
        await enqueueJob(tx, "email", {
          to: p.email,
          ...commentAdded({
            name: p.fullName,
            authorName: viewer.name,
            title: r.title,
            body,
            link: researchLink(researchId),
          }),
        })
    }
    return { commentId }
  })
}

export type TimelineItem = {
  at: Date
  who: string | null
  kind: string
  text?: string
  /** For a comment: the author's part in the research, such as "Main supervisor". */
  role?: string
  fields?: Array<FieldChange>
}

/** The research's history and comments, oldest first. */
export async function researchTimeline(
  deps: Deps,
  viewer: Viewer,
  researchId: string
): Promise<Array<TimelineItem>> {
  if (!(await researchAccess(deps.db, researchId, viewer)).canRead)
    throw new AppError("FORBIDDEN", NO_ACCESS)
  const [events, comments, r, members] = await Promise.all([
    researchEventsOf(deps.db, researchId),
    commentsOf(deps.db, researchId),
    getResearch(deps.db, researchId),
    joinedMembers(deps.db, [researchId]),
  ])
  const roles = new Map<string, string>(
    members.map((m) => [
      m.userId,
      m.role === "lead" ? "Lead author" : "Co-author",
    ])
  )
  if (r?.supervisorId) roles.set(r.supervisorId, "Main supervisor")
  if (r?.coSupervisorId) roles.set(r.coSupervisorId, "Co-supervisor")
  const items: Array<TimelineItem> = [
    ...events.map((e) => ({
      at: e.at,
      who: e.actorName,
      kind: e.kind,
      text: eventLine(e),
      ...(e.kind === "edited" && { fields: fieldChanges(e.data) }),
    })),
    ...comments.map((c) => ({
      at: c.at,
      who: c.authorName,
      kind: "comment",
      text: c.body,
      role: roles.get(c.authorId),
    })),
  ]
  // Stable: an event and a comment in the same millisecond keep events first.
  return items.sort((a, b) => a.at.getTime() - b.at.getTime())
}
