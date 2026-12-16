import { RowMenu } from "@/components/app/row-menu"
import {
  Button,
  DataTable,
  SkelFill,
  SkelText,
  StatusBadge,
} from "@/components/rh"
import type { TagRow } from "./tags.queries"

const COLUMNS = [
  { key: "name", label: "Name" },
  { key: "source", label: "Source", width: 100 },
  { key: "people", label: "People", numeric: true, width: 90 },
  { key: "status", label: "Status", width: 140 },
  { key: "act", label: "", width: 60 },
]

const SOURCES: Record<TagRow["source"], string> = {
  mesh: "MeSH",
  esco: "ESCO",
  kmu: "KMU",
}

const status = (retired: boolean) => (
  <StatusBadge status={retired ? "declined" : "accepted"}>
    {retired ? "Retired" : "Offered"}
  </StatusBadge>
)

export function TagsTable({
  rows,
  onRename,
  onRetire,
}: {
  rows: Array<TagRow>
  onRename: (tag: TagRow) => void
  onRetire: (tag: TagRow, retired: boolean) => void
}) {
  return (
    <DataTable
      className="acc-t"
      columns={COLUMNS}
      rows={rows.map((t) => ({
        key: t.id,
        name: t.name,
        source: SOURCES[t.source],
        people: t.people ? t.people.toLocaleString("en-GB") : "–",
        status: status(t.retired),
        act: (
          <div className="act">
            <RowMenu
              label={`More for ${t.name}`}
              items={[
                { label: "Rename", onSelect: () => onRename(t) },
                {
                  label: t.retired ? "Restore" : "Retire",
                  onSelect: () => onRetire(t, !t.retired),
                },
              ]}
            />
          </div>
        ),
      }))}
    />
  )
}

/** The table while it loads: the same columns, with rows of typical size. */
export function TagsTableSkeleton() {
  return (
    <DataTable
      className="acc-t"
      columns={COLUMNS}
      rows={["a", "b", "c", "d", "e", "f"].map((key) => ({
        key,
        name: <SkelText>Musculoskeletal Pain</SkelText>,
        source: <SkelText>MeSH</SkelText>,
        people: <SkelText>12</SkelText>,
        status: <SkelFill>{status(false)}</SkelFill>,
        act: (
          <div className="act">
            <Button size="sm" variant="quiet" icon="more" iconOnly>
              More
            </Button>
          </div>
        ),
      }))}
    />
  )
}
