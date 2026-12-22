import { hasRole, requireRole } from "@/domain/authz"
import { AppError, pgCode } from "@/lib/app-error"
import { writeAudit } from "../repos/audit.server"
import { getStudent } from "../repos/students.server"
import { getSupervisor } from "../repos/staff.server"
import {
  getTag,
  hasBothKinds,
  insertTag,
  listTags,
  personTagList,
  renameTag,
  replacePersonTags,
  searchTags,
  setListed,
  setTagRetired,
  tagIdsForNames,
} from "../repos/tags.server"
import { getProfile } from "../repos/people.server"
import type { Deps } from "../deps.server"
import type { Viewer } from "@/domain/authz"
import type {
  DirectoryProfileInput,
  Tag,
  TagKind,
  TagListInput,
} from "@/domain/tags"

const PICKER_LIMIT = 20

/** Public: the picker's suggestions. */
export function searchTagCatalogue(
  deps: Deps,
  input: { kind: TagKind; q: string }
): Promise<Array<Tag>> {
  if (!input.q) return Promise.resolve([])
  return searchTags(deps.db, input.kind, input.q, PICKER_LIMIT)
}

export async function myDirectoryProfile(deps: Deps, viewer: Viewer) {
  requireRole(viewer, ["student", "supervisor"])
  const [list, profile] = await Promise.all([
    personTagList(deps.db, viewer.userId),
    getProfile(deps.db, viewer.userId),
  ])
  const pick = (kind: TagKind) =>
    list
      .filter((t) => t.kind === kind)
      .map(({ id, name, retired }) => ({ id, name, retired }))
  return {
    interests: pick("interest"),
    skills: pick("skill"),
    listed: profile?.listed ?? true,
  }
}

export async function saveDirectoryProfile(
  deps: Deps,
  viewer: Viewer,
  input: DirectoryProfileInput
) {
  requireRole(viewer, ["student", "supervisor"])
  await deps.db.transaction(async (tx) => {
    await replacePersonTags(tx, viewer.userId, [
      ...(await tagIdsForNames(tx, "interest", input.interests)),
      ...(await tagIdsForNames(tx, "skill", input.skills)),
    ])
    await setListed(tx, viewer.userId, input.listed)
    await writeAudit(tx, {
      actorId: viewer.userId,
      action: "profile.directory_saved",
      subjectType: "profile",
      subjectId: viewer.userId,
      data: {
        interests: input.interests.length,
        skills: input.skills.length,
        listed: input.listed,
      },
    })
  })
}

/** A student with academic details, or a supervisor with a profile, who still lacks an interest or a skill. */
export async function needsTags(deps: Deps, viewer: Viewer): Promise<boolean> {
  const isStudent = hasRole(viewer, "student")
  const isSupervisor = hasRole(viewer, "supervisor")
  if (!isStudent && !isSupervisor) return false
  const [s, sup] = await Promise.all([
    isStudent ? getStudent(deps.db, viewer.userId) : undefined,
    isSupervisor ? getSupervisor(deps.db, viewer.userId) : undefined,
  ])
  const ready =
    Boolean(s?.detailsCompletedAt) || Boolean(sup?.profileCompletedAt)
  return ready && !(await hasBothKinds(deps.db, viewer.userId))
}

export async function adminListTags(
  deps: Deps,
  viewer: Viewer,
  input: TagListInput
) {
  requireRole(viewer, "kmu_admin")
  return listTags(deps.db, input)
}

/** Turns the unique index on (kind, name in any case) into an error on the name field. */
async function withUniqueName(kind: TagKind, run: () => Promise<void>) {
  try {
    await run()
  } catch (error) {
    if (pgCode(error) !== "23505") throw error
    const message = `This ${kind} is already in the list.`
    throw new AppError("CONFLICT", message, { name: message })
  }
}

async function existingTag(deps: Deps, id: string) {
  const tag = await getTag(deps.db, id)
  if (!tag) throw new AppError("NOT_FOUND", "This entry no longer exists.")
  return tag
}

export async function addTag(
  deps: Deps,
  viewer: Viewer,
  input: { kind: TagKind; name: string }
) {
  requireRole(viewer, "kmu_admin")
  await withUniqueName(input.kind, () =>
    deps.db.transaction(async (tx) => {
      const id = await insertTag(tx, input)
      await writeAudit(tx, {
        actorId: viewer.userId,
        action: "tag.added",
        subjectType: "tag",
        subjectId: id,
        data: input,
      })
    })
  )
}

export async function renameTagAsAdmin(
  deps: Deps,
  viewer: Viewer,
  input: { id: string; name: string }
) {
  requireRole(viewer, "kmu_admin")
  const tag = await existingTag(deps, input.id)
  await withUniqueName(tag.kind, () =>
    deps.db.transaction(async (tx) => {
      await renameTag(tx, tag.id, input.name)
      await writeAudit(tx, {
        actorId: viewer.userId,
        action: "tag.renamed",
        subjectType: "tag",
        subjectId: tag.id,
        data: { from: tag.name, to: input.name },
      })
    })
  )
}

/** Retires a tag, or restores it. People who hold a retired tag keep it. */
export async function retireTag(
  deps: Deps,
  viewer: Viewer,
  input: { id: string; retired: boolean }
) {
  requireRole(viewer, "kmu_admin")
  const tag = await existingTag(deps, input.id)
  await deps.db.transaction(async (tx) => {
    await setTagRetired(tx, tag.id, input.retired)
    await writeAudit(tx, {
      actorId: viewer.userId,
      action: input.retired ? "tag.retired" : "tag.restored",
      subjectType: "tag",
      subjectId: tag.id,
    })
  })
}
