import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { LoadError, PendingPage } from "@/components/app/route-states"
import {
  Button,
  EmptyState,
  Notice,
  Pagination,
  SearchBar,
  SkelText,
  Tabs,
} from "@/components/rh"
import { pageList } from "@/domain/library"
import { TAG_PAGE_SIZE } from "@/domain/tags"
import { formError } from "@/lib/form-error"
import { TagNameDialog } from "./tag-name-dialog"
import { useRetireTag } from "./tags.mutations"
import { adminTagsQuery } from "./tags.queries"
import { TagsTable, TagsTableSkeleton } from "./tags-table"
import type { ReactNode } from "react"
import type { TagKind } from "@/domain/tags"
import type { TagListState, TagRow } from "./tags.queries"

const TABS: Array<{ id: TagKind; label: string }> = [
  { id: "interest", label: "Interests" },
  { id: "skill", label: "Skills" },
]
const NOUNS: Record<TagKind, [one: string, many: string]> = {
  interest: ["interest", "interests"],
  skill: ["skill", "skills"],
}
const counted = (n: number, kind: TagKind) =>
  `${n.toLocaleString("en-GB")} ${NOUNS[kind][n === 1 ? 0 : 1]}`

function Head({ kind, onAdd }: { kind: TagKind; onAdd?: () => void }) {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>Interests and skills</h1>
        <p>
          Students and supervisors pick from this list. Retired entries stay on
          profiles that have them but are no longer offered.
        </p>
      </div>
      <Button variant="primary" icon="plus" onClick={onAdd}>
        Add {kind === "interest" ? "an interest" : "a skill"}
      </Button>
    </div>
  )
}

function Tools({
  count,
  q,
  onSearch,
}: {
  count: ReactNode
  q?: string
  onSearch?: (q: string) => void
}) {
  return (
    <div className="acc-tools">
      <span className="acc-count" aria-live="polite">
        {count}
      </span>
      <SearchBar
        key={q ?? ""}
        size="md"
        label="Search by name"
        placeholder="Search by name"
        value={q}
        onSearch={onSearch}
      />
    </div>
  )
}

export function TagsAdminPending({ state = {} }: { state?: TagListState }) {
  const kind = state.kind ?? "interest"
  return (
    <PendingPage>
      <Head kind={kind} />
      <Tabs items={TABS} active={kind} />
      <Tools count={<SkelText>12,700 interests</SkelText>} q={state.q} />
      <TagsTableSkeleton />
    </PendingPage>
  )
}

/** The KMU admin's catalogue. Tab, search and page live in the URL through `onChange`. */
export function TagsAdmin({
  state,
  onChange,
}: {
  state: TagListState
  onChange: (next: TagListState) => void
}) {
  const { kind = "interest", q, page = 1 } = state
  /** The entry being renamed, "new" while adding one. */
  const [editing, setEditing] = useState<TagRow | "new" | null>(null)
  const retire = useRetireTag()
  const { data, isPlaceholderData, isError, refetch } = useQuery({
    ...adminTagsQuery(state),
    placeholderData: keepPreviousData,
  })
  if (!data)
    return isError ? (
      <>
        <Head kind={kind} onAdd={() => setEditing("new")} />
        <LoadError what="The list" onRetry={() => void refetch()} />
      </>
    ) : (
      <TagsAdminPending state={state} />
    )

  const { rows, total } = data
  const last = Math.max(1, Math.ceil(total / TAG_PAGE_SIZE))
  const from = (page - 1) * TAG_PAGE_SIZE + 1
  const to = Math.min(page * TAG_PAGE_SIZE, total)

  return (
    <>
      <Head kind={kind} onAdd={() => setEditing("new")} />
      <Tabs
        items={TABS}
        active={kind}
        onChange={(id) => onChange({ kind: id as TagKind, q })}
      />
      <Tools
        count={counted(total, kind)}
        q={q}
        onSearch={(next) => onChange({ kind, q: next })}
      />
      {retire.error ? (
        <Notice tone="blocked">{formError(retire.error).notice}</Notice>
      ) : null}
      {rows.length ? (
        <div className="rh-busy" aria-busy={isPlaceholderData}>
          <TagsTable
            rows={rows}
            onRename={setEditing}
            onRetire={(t, retired) => retire.mutate({ id: t.id, retired })}
          />
        </div>
      ) : (
        <EmptyState
          icon="layers"
          title={q ? `No ${NOUNS[kind][0]} matches` : "Nothing here yet"}
          body={
            q
              ? "Try part of the name, or add it to the list."
              : "Add the first entry, or load the catalogue files."
          }
        />
      )}
      {last > 1 && rows.length ? (
        <Pagination
          summary={`Showing ${from.toLocaleString("en-GB")} to ${to.toLocaleString("en-GB")} of ${counted(total, kind)}`}
          pages={pageList(page, last)}
          current={page}
          onPage={(p) => onChange({ kind, q, page: p })}
        />
      ) : null}
      {editing ? (
        <TagNameDialog
          kind={kind}
          tag={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </>
  )
}
