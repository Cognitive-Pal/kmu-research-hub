import {
  instituteChoiceInput,
  instituteSearchInput,
} from "@/domain/institute-choice"
import { parseInput } from "@/lib/validate"
import {
  countOpenInstitutes,
  openInstitute,
  searchOpenInstitutes,
} from "../repos/institute-search.server"
import { activePrograms } from "../repos/institutes.server"
import type { Deps } from "../deps.server"

const SHOWN = 20

/**
 * Open institutes (setting up or live) matching what was typed, for the registration pickers.
 * Only a page of them travels to the browser; `total` says how many match. Public.
 */
export async function findInstitutes(
  deps: Deps,
  raw: { q: string; limit?: number }
) {
  const { q, limit = SHOWN } = parseInput(instituteSearchInput, raw)
  const [list, total] = await Promise.all([
    searchOpenInstitutes(deps.db, q, limit),
    countOpenInstitutes(deps.db, q),
  ])
  return { institutes: list, total }
}

/** The chosen institute and its active programs, or null when it is not open. Public. */
export async function instituteChoice(deps: Deps, raw: { id: string }) {
  const { id } = parseInput(instituteChoiceInput, raw)
  const institute = await openInstitute(deps.db, id)
  if (!institute) return null
  return { institute, programs: await activePrograms(deps.db, [id]) }
}
export type InstituteChoice = NonNullable<
  Awaited<ReturnType<typeof instituteChoice>>
>
