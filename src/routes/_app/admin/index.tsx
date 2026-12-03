import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { Button, Notice } from "@/components/rh"
import { formatListDate } from "@/domain/dates"
import { SetupChecklist } from "@/features/institutes/setup-checklist"
import { StageChip } from "@/features/institutes/stage-chip"
import { setupQuery } from "@/features/institutes/setup.queries"

/** The setup checklist until the institute is live, then the institute overview. */
export const Route = createFileRoute("/_app/admin/")({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(setupQuery(context.instituteId)),
  head: () => ({ meta: [{ title: "Setup · Research Hub" }] }),
  component: AdminHome,
})

function AdminHome() {
  const { instituteId } = Route.useRouteContext()
  const { data: setup } = useSuspenseQuery(setupQuery(instituteId))
  const inst = setup.institute
  const facts = `Code ${inst.code}, ${inst.status}, ${inst.city}.`
  const settingUp = inst.stage === "setting_up"
  const required = setup.checklist.items.filter((i) => i.required)
  const done = required.filter((i) => i.done).length

  return (
    <>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>{settingUp ? `Set up ${inst.name}` : inst.name}</h1>
          <p>
            {inst.liveAt
              ? `Live since ${formatListDate(inst.liveAt)}. ${facts}`
              : facts}
          </p>
        </div>
        {settingUp ? (
          <span className="stage stage--setting_up">
            Setting up · {done} of {required.length} required
          </span>
        ) : (
          <StageChip stage={inst.stage} />
        )}
      </div>
      {settingUp ? (
        <SetupChecklist setup={setup} />
      ) : inst.stage === "live" ? (
        <>
          <div className="kpis kpis--two">
            <div className="kpi">
              <b>{setup.counts.supervisors}</b>
              <span>Supervisors</span>
            </div>
            <div className="kpi">
              <b>{setup.counts.activePrograms}</b>
              <span>Programs</span>
            </div>
          </div>
          <Notice
            tone="success"
            title={`${inst.code} is live`}
            action={
              <Button size="sm" link={{ to: "/admin/supervisors" }}>
                Supervisors
              </Button>
            }
          >
            Students can register for {inst.code} and choose its supervisors.
          </Notice>
        </>
      ) : (
        <Notice tone="review" title={`${inst.code} is suspended`}>
          KMU has suspended this institute. Students cannot send research until
          KMU reactivates it.
        </Notice>
      )}
    </>
  )
}
