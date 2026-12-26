import { z } from "zod"

export const TAG_KINDS = ["interest", "skill"] as const
export type TagKind = (typeof TAG_KINDS)[number]
export type Tag = { id: string; name: string }

const tagName = z
  .string()
  .trim()
  .min(2, "Use 2 to 120 characters.")
  .max(120, "Use 2 to 120 characters.")

/** Typed names: a name already in the catalogue (any case) counts once. */
const names = z
  .array(tagName)
  .max(500)
  .transform((list) => [
    ...new Map(list.map((n) => [n.toLowerCase(), n])).values(),
  ])

/** Interests, skills and the directory switch: saved together wherever they appear. */
export const directoryProfileInput = z.object({
  interests: names,
  skills: names,
  listed: z.boolean(),
})
export type DirectoryProfileInput = z.infer<typeof directoryProfileInput>

/** What a picker sends while someone types. */
export const tagSearchInput = z.object({
  kind: z.enum(TAG_KINDS),
  q: z.string().trim().max(80),
})

export const tagAddInput = z.object({ kind: z.enum(TAG_KINDS), name: tagName })
export const tagRenameInput = z.object({
  id: z.string().min(1).max(64),
  name: tagName,
})
export const tagRetireInput = z.object({
  id: z.string().min(1).max(64),
  retired: z.boolean(),
})
export const TAG_PAGE_SIZE = 50

/** The KMU admin's catalogue page: also its URL search params. */
export const tagListInput = z.object({
  kind: z.enum(TAG_KINDS).default("interest"),
  q: z.string().trim().max(80).default(""),
  page: z.number().int().min(1).max(1000).default(1),
})
export type TagListInput = z.infer<typeof tagListInput>
