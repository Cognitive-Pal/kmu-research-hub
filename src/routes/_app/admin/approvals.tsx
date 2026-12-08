import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { useState } from "react"
import { z } from "zod"
import {
  Button,
  EmptyState,
  Notice,
  Panel,
  SkelText,
  Tabs,
} from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { TextDialog } from "@/components/app/text-dialog"
import { formatListDate } from "@/domain/dates"
import { useDecideOutsideCoSupervisor } from "@/features/cosupervisor/cosupervisor.mutations"
import { outsideApprovalsQuery } from "@/features/cosupervisor/cosupervisor.queries"
import { useApproveCrossInstitute } from "@/features/team/team.mutations"
import { crossInstituteApprovalsQuery } from "@/features/team/team.queries"
import { isAppError } from "@/lib/app-error"
import type { OutsideRequest } from "@/features/cosupervisor/cosupervisor.queries"
import type { CrossInstituteItem } from "@/features/team/team.queries"

type Tab = "students" | "outside"

export const Route = createFileRoute("/_app/admin/approvals")({
  staticData: { crumbs: ["Approvals"] },
  validateSearch: z.object({
    tab: z.enum(["students", "outside"]).optional().catch(undefined),
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(
        crossInstituteApprovalsQuery(context.instituteId)
      ),
      context.queryClient.ensureQueryData(
        outsideApprovalsQuery(context.instituteId)
      ),
    ]),
  head: () => ({ meta: [{ title: "Approvals · Research Hub" }] }),
  component: Approvals,
  pendingComponent: ApprovalsPending,
})

function Head() {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>Approvals</h1>
        <p>
          Exceptions that need your agreement: students joining a research at
          another institute, and co-supervisors from outside KMU.
        </p>
      </div>
    </div>
  )
}

/** Shaped like an empty list, the usual case. */
function ApprovalsPending() {
  return (
    <PendingPage>
      <Head />
      <Tabs
        items={[
          { id: "students", label: "Students from other institutes" },
          { id: "outside", label: "Outside co-supervisors" },
        ]}
        active={Route.useSearch().tab ?? "students"}
      />
      <EmptyState
        icon="users"
        title={<SkelText>No students waiting</SkelText>}
        body={
          <SkelText>
            When a lead student invites a classmate from another institute, both
            institute admins agree here before the invitation goes out.
          </SkelText>
        }
      />
    </PendingPage>
  )
}

function Approvals() {
  const { instituteId } = Route.useRouteContext()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const { data: students } = useSuspenseQuery(
    crossInstituteApprovalsQuery(instituteId)
  )
  const { data: outside } = useSuspenseQuery(outsideApprovalsQuery(instituteId))
  const tab: Tab =
    search.tab ?? (students.length || !outside.length ? "students" : "outside")
  return (
    <>
      <Head />
      <Tabs
        items={[
          {
            id: "students",
            label: "Students from other institutes",
            count: students.length || undefined,
          },
          {
            id: "outside",
            label: "Outside co-supervisors",
            count: outside.length || undefined,
          },
        ]}
        active={tab}
        onChange={(id) => navigate({ search: { tab: id as Tab } })}
      />
      {tab === "students" ? (
        students.length ? (
          <div className="approvals">
            {students.map((s) => (
              <StudentApproval key={s.memberId} item={s} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon="users"
            title="No students waiting"
            body="When a lead student invites a classmate from another institute, both institute admins agree here before the invitation goes out."
          />
        )
      ) : outside.length ? (
        <div className="approvals">
          {outside.map((o) => (
            <OutsideApproval key={o.requestId} item={o} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon="users"
          title="No co-supervisors waiting"
          body="When a supervisor asks for a co-supervisor from outside KMU, the request waits here. They get an account only after you approve."
        />
      )}
    </>
  )
}

/** Approve and refuse, with an optional note on refusal. */
function Decision({
  what,
  onDecide,
}: {
  what: string
  onDecide: (decision: "approve" | "refuse", note?: string) => Promise<unknown>
}) {
  const [refusing, setRefusing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function approve() {
    setBusy(true)
    setError(null)
    try {
      await onDecide("approve")
    } catch (err) {
      setError(isAppError(err) ? err.message : "Something went wrong.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      {error ? <Notice tone="blocked">{error}</Notice> : null}
      <div className="approval__actions">
        <Button onClick={() => setRefusing(true)}>Refuse</Button>
        <Button variant="primary" icon="check" loading={busy} onClick={approve}>
          Approve
        </Button>
      </div>
      <TextDialog
        open={refusing}
        onOpenChange={setRefusing}
        title={`Refuse ${what}`}
        intro="They see your note. Leave it empty to refuse without a reason."
        label="Note"
        go="Refuse"
        danger
        field="note"
        onSubmit={(note) => onDecide("refuse", note)}
      />
    </>
  )
}

function StudentApproval({ item: s }: { item: CrossInstituteItem }) {
  const decide = useApproveCrossInstitute()
  return (
    <Panel title={`${s.studentName} (${s.studentInstitute ?? ""})`}>
      <div className="approval">
        <p>
          {s.leadName} ({s.researchInstitute}) wants {s.studentName} as a
          co-author of “{s.title}”.
        </p>
        <p className="muted-s">
          {[s.programName, s.semester ? `Semester ${s.semester}` : null]
            .filter(Boolean)
            .join(" · ")}{" "}
          · Invited {formatListDate(s.invitedAt)} ·{" "}
          {s.otherSideAgreed
            ? "The other institute's admin has agreed."
            : "The other institute's admin has not decided yet."}
        </p>
        <Decision
          what={`${s.studentName} joining`}
          onDecide={(decision, note) =>
            decide.mutateAsync({ memberId: s.memberId, decision, note })
          }
        />
      </div>
    </Panel>
  )
}

function OutsideApproval({ item: o }: { item: OutsideRequest }) {
  const decide = useDecideOutsideCoSupervisor()
  return (
    <Panel title={`${o.name}, ${o.designation}`}>
      <div className="approval">
        <p>
          {o.supervisorName} wants {o.name} ({o.organisation}) as co-supervisor
          of “{o.title}”.
        </p>
        <p>{o.reason}</p>
        <p className="muted-s">
          {o.email} · Asked {formatListDate(o.createdAt)}
        </p>
        <Decision
          what={o.name}
          onDecide={(decision, note) =>
            decide.mutateAsync({ requestId: o.requestId, decision, note })
          }
        />
      </div>
    </Panel>
  )
}
