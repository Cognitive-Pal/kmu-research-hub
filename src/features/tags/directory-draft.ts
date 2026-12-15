import { directoryProfileInput } from "@/domain/tags"
import type { DirectoryProfileInput, Tag } from "@/domain/tags"

/** Interests, skills and the directory switch while they are being picked. */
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

/** Checks the draft with the same rules the server uses; issues are keyed by field. */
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

/** Drops the error of a picker whose picks changed and keeps every other error. */
export function clearDirectoryErrors(
  errors: Record<string, string>,
  prev: DirectoryDraft,
  next: DirectoryDraft
): Record<string, string> {
  const left = { ...errors }
  if (prev.interests !== next.interests) delete left.interestIds
  if (prev.skills !== next.skills) delete left.skillIds
  return left
}
