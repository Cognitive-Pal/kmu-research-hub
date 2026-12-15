import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm"
import { personTags, profiles, tags } from "../db/schema.server"
import type { AnyColumn, SQL } from "drizzle-orm"
import type { Executor } from "../db/client.server"
import type { Tag, TagKind } from "@/domain/tags"

const escapeLike = (q: string) => q.replace(/[\\%_]/g, (c) => `\\${c}`)

/** Live tags whose name contains `q`; names starting with it come first, then the closest trigram match. */
export function searchTags(
  ex: Executor,
  kind: TagKind,
  q: string,
  limit: number
): Promise<Array<Tag>> {
  const like = `%${escapeLike(q)}%`
  return ex
    .select({ id: tags.id, name: tags.name })
    .from(tags)
    .where(
      and(
        eq(tags.kind, kind),
        isNull(tags.retiredAt),
        sql`${tags.name} ilike ${like}`
      )
    )
    .orderBy(
      sql`(${tags.name} ilike ${`${escapeLike(q)}%`}) desc`,
      sql`similarity(${tags.name}, ${q}) desc`,
      asc(tags.name)
    )
    .limit(limit)
}

export function liveTagsByIds(
  ex: Executor,
  kind: TagKind,
  ids: Array<string>
): Promise<Array<Tag>> {
  if (!ids.length) return Promise.resolve([])
  return ex
    .select({ id: tags.id, name: tags.name })
    .from(tags)
    .where(
      and(eq(tags.kind, kind), isNull(tags.retiredAt), inArray(tags.id, ids))
    )
}

export function personTagList(ex: Executor, userId: string) {
  return ex
    .select({
      id: tags.id,
      name: tags.name,
      kind: tags.kind,
      retired: sql<boolean>`${tags.retiredAt} is not null`,
    })
    .from(personTags)
    .innerJoin(tags, eq(tags.id, personTags.tagId))
    .where(eq(personTags.userId, userId))
    .orderBy(asc(tags.name))
}

export async function replacePersonTags(
  ex: Executor,
  userId: string,
  tagIds: Array<string>
) {
  await ex.delete(personTags).where(eq(personTags.userId, userId))
  if (!tagIds.length) return
  const at = new Date()
  await ex
    .insert(personTags)
    .values(tagIds.map((tagId) => ({ userId, tagId, createdAt: at })))
}

export async function hasBothKinds(
  ex: Executor,
  userId: string
): Promise<boolean> {
  const [r] = await ex
    .select({ kinds: sql<number>`count(distinct ${tags.kind})::int` })
    .from(personTags)
    .innerJoin(tags, eq(tags.id, personTags.tagId))
    .where(eq(personTags.userId, userId))
  return (r?.kinds ?? 0) === 2
}

export async function setListed(ex: Executor, userId: string, listed: boolean) {
  await ex
    .update(profiles)
    .set({ listed, updatedAt: new Date() })
    .where(eq(profiles.id, userId))
}

/** A person's tag names of one kind, A to Z, for use inside another select. */
export function tagNamesSql(
  userId: AnyColumn,
  kind: TagKind
): SQL<Array<string>> {
  // Nested, because Drizzle drops the table name from top-level columns in a single-table select,
  // and a bare "id" or "user_id" would then mean this subquery's own column.
  const owner = sql`${userId}`
  return sql<Array<string>>`coalesce((
    select array_agg(t.name order by t.name)
    from ${personTags} pt join ${tags} t on t.id = pt.tag_id
    where pt.user_id = ${owner} and t.kind = ${kind}
  ), '{}')`
}
