import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Button, DataTable, Icon, SkelText } from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { DEFAULT_RULES } from "@/domain/rules"
import { formatListDate } from "@/domain/dates"
import { ChangeRuleDialog } from "@/features/rules/change-rule-dialog"
import {
  RULE_LABELS,
  RULE_ROWS,
  showValue,
} from "@/features/rules/rule-catalog"
import { rulesPageQuery } from "@/features/rules/rules.queries"
import type { RuleRow } from "@/features/rules/rule-catalog"
import type { RulesPage } from "@/features/rules/rules.queries"

export const Route = createFileRoute("/_app/kmu/rules")({
  staticData: { crumbs: ["University rules"] },
  loader: ({ context }) => context.queryClient.ensureQueryData(rulesPageQuery),
  head: () => ({ meta: [{ title: "University rules · Research Hub" }] }),
  component: Rules,
  pendingComponent: RulesPending,
})

const COLUMNS = [
  { key: "r", label: "Rule", width: 220 },
  { key: "v", label: "Value", width: 160 },
  { key: "n", label: "What it means" },
  { key: "e", label: "", width: 100 },
]

// Fragments mark fixed text: DataTable shimmers plain strings in a skeleton, as those are data.
const RESEARCH_ID_ROW = {
  key: "research-id",
  r: <>Research ID</>,
  v: <span className="code">CODE-PROG-YYYY-NNN</span>,
  n: <>Number restarts each year for each program.</>,
  e: (
    <span className="lockline">
      <Icon name="lock" />
      Fixed
    </span>
  ),
}

function Head() {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>University rules</h1>
        <p>Set once by KMU. Institutes cannot change these.</p>
      </div>
    </div>
  )
}

function lastChange(h: RulesPage["history"][number]) {
  const what = h.changes
    .map(
      (c) =>
        `${RULE_LABELS[c.key]} from ${showValue(c.key, c.from)} to ${showValue(c.key, c.to)}`
    )
    .join(", ")
  return `Last changed ${formatListDate(h.at)}${h.by ? ` by ${h.by}` : ""}: ${what}. “${h.note}”`
}

/** The default rules stand in for the real values, so each row has its usual size. */
function RulesPending() {
  return (
    <PendingPage>
      <RulesView
        data={{
          current: {
            rules: DEFAULT_RULES,
            version: 1,
            updatedAt: null,
            updatedBy: null,
          },
          history: [],
        }}
      />
    </PendingPage>
  )
}

function Rules() {
  const { data } = useSuspenseQuery(rulesPageQuery)
  return <RulesView data={data} />
}

function RulesView({ data }: { data: RulesPage }) {
  const [editing, setEditing] = useState<RuleRow | null>(null)
  const { rules, version } = data.current
  const latest = data.history[0]

  return (
    <>
      <Head />
      <DataTable
        className="rules-t"
        columns={COLUMNS}
        rows={[
          ...RULE_ROWS.map((row) => ({
            key: row.id,
            r: <>{row.label}</>,
            v: row.value(rules),
            n: row.meaning(rules),
            e: (
              <Button size="sm" variant="quiet" onClick={() => setEditing(row)}>
                Change
              </Button>
            ),
          })),
          RESEARCH_ID_ROW,
        ]}
      />
      <p className="muted-s">
        <SkelText>
          {latest
            ? lastChange(latest)
            : "Changes apply to new research only and are recorded with who made them."}
        </SkelText>
      </p>
      {editing && (
        <ChangeRuleDialog
          row={editing}
          rules={rules}
          version={version}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}
