import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { Notice } from "@/components/rh"
import { formatListDate } from "@/domain/dates"
import { InstituteOverview } from "@/features/institutes/institute-overview"
import { SetupChecklist } from "@/features/institutes/setup-checklist"
import { StageChip } from "@/features/institutes/stage-chip"
import { overviewQuery, setupQuery } from "@/features/institutes/setup.queries"

/** The setup checklist until the institute is live, then the institute overview. */
export const Route = createFileRoute("/_app/admin/")({
  loader: async ({ context: { queryClient, instituteId } }) => {
    const setup = await queryClient.ensureQueryData(setupQuery(instituteId))
    if (setup.institute.stage === "live")
      await queryClient.ensureQueryData(overviewQuery(instituteId))
  },
  head: () => ({ meta: [{ title: "Institute · Research Hub" }] }),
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
        <InstituteOverview setup={setup} />
      ) : (
        <Notice tone="review" title={`${inst.code} is suspended`}>
          KMU has suspended this institute. Students cannot send research until
          KMU reactivates it.
        </Notice>
      )}
    </>
  )
}
