import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm"
import { newId } from "@/domain/ids"
import { TAG_PAGE_SIZE } from "@/domain/tags"
import { personTags, profiles, tags } from "../db/schema.server"
import type { AnyColumn, SQL } from "drizzle-orm"
import type { Executor } from "../db/client.server"
import type { SourceTag } from "@/domain/tag-sources"
import type { Tag, TagKind, TagListInput } from "@/domain/tags"

/** Makes typed text safe inside a LIKE pattern: %, _ and backslash match themselves. */
export const escapeLike = (q: string) => q.replace(/[\\%_]/g, (c) => `\\${c}`)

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

/**
 * Ids for typed names of one kind, matched in any case, retired tags included.
 * A name not in the catalogue yet becomes a KMU tag.
 */
export async function tagIdsForNames(
  ex: Executor,
  kind: TagKind,
  names: Array<string>
): Promise<Array<string>> {
  if (!names.length) return []
  const at = new Date()
  await ex
    .insert(tags)
    .values(
      names.map((name) => ({
        id: newId("tag"),
        kind,
        name,
        source: "kmu" as const,
        createdAt: at,
        updatedAt: at,
      }))
    )
    .onConflictDoNothing()
  const lower = names.map((n) => n.toLowerCase())
  const rows = await ex
    .select({ id: tags.id })
    .from(tags)
    .where(and(eq(tags.kind, kind), inArray(sql`lower(${tags.name})`, lower)))
  return rows.map((r) => r.id)
}

/** Names for tag ids of any kind, retired ones included, to label chosen filters. */
export function tagsByIds(
  ex: Executor,
  ids: Array<string>
): Promise<Array<Tag>> {
  if (!ids.length) return Promise.resolve([])
  return ex
    .select({ id: tags.id, name: tags.name })
    .from(tags)
    .where(inArray(tags.id, ids))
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

/** The whole catalogue, retired tags included, with how many people hold each one. */
export async function listTags(ex: Executor, f: TagListInput) {
  const where = and(
    eq(tags.kind, f.kind),
    f.q ? sql`${tags.name} ilike ${`%${escapeLike(f.q)}%`}` : undefined
  )
  // Nested for the same reason as `owner` in tagNamesSql.
  const tagId = sql`${tags.id}`
  const [rows, total] = await Promise.all([
    ex
      .select({
        id: tags.id,
        name: tags.name,
        source: tags.source,
        retired: sql<boolean>`${tags.retiredAt} is not null`,
        people: sql<number>`(select count(*)::int from ${personTags} pt where pt.tag_id = ${tagId})`,
      })
      .from(tags)
      .where(where)
      .orderBy(asc(tags.name), asc(tags.id))
      .limit(TAG_PAGE_SIZE)
      .offset((f.page - 1) * TAG_PAGE_SIZE),
    ex.$count(tags, where),
  ])
  return { rows, total }
}

export async function getTag(ex: Executor, id: string) {
  const [tag] = await ex.select().from(tags).where(eq(tags.id, id))
  return tag
}

/** Adds a KMU tag and returns its id. */
export async function insertTag(
  ex: Executor,
  tag: { kind: TagKind; name: string }
): Promise<string> {
  const id = newId("tag")
  const at = new Date()
  await ex
    .insert(tags)
    .values({ id, ...tag, source: "kmu", createdAt: at, updatedAt: at })
  return id
}

export async function renameTag(ex: Executor, id: string, name: string) {
  await ex
    .update(tags)
    .set({ name, updatedAt: new Date() })
    .where(eq(tags.id, id))
}

export async function setTagRetired(
  ex: Executor,
  id: string,
  retired: boolean
) {
  const at = new Date()
  await ex
    .update(tags)
    .set({ retiredAt: retired ? at : null, updatedAt: at })
    .where(eq(tags.id, id))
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

/**
 * Loads catalogue rows from MeSH or ESCO. Re-running renames by source ref.
 * A row whose name (any case) is already used in its kind by another tag is skipped,
 * as is a repeat inside `rows`, so the (kind, lower(name)) index never fires.
 */
export async function upsertSourceTags(
  ex: Executor,
  rows: Array<SourceTag>
): Promise<number> {
  const key = (kind: string, name: string) => `${kind}:${name.toLowerCase()}`
  const existing = await ex
    .select({ kind: tags.kind, name: tags.name, sourceRef: tags.sourceRef })
    .from(tags)
  const owner = new Map(existing.map((t) => [key(t.kind, t.name), t.sourceRef]))
  const fresh: Array<SourceTag> = []
  for (const r of rows) {
    const k = key(r.kind, r.name)
    if (owner.has(k) && owner.get(k) !== r.sourceRef) continue
    owner.set(k, r.sourceRef)
    fresh.push(r)
  }
  const at = new Date()
  for (let i = 0; i < fresh.length; i += 500) {
    await ex
      .insert(tags)
      .values(
        fresh.slice(i, i + 500).map((r) => ({
          id: newId("tag"),
          ...r,
          createdAt: at,
          updatedAt: at,
        }))
      )
      .onConflictDoUpdate({
        target: tags.sourceRef,
        set: { name: sql`excluded.name`, updatedAt: at },
      })
  }
  return fresh.length
}
