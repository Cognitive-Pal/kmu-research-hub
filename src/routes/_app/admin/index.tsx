import { createFileRoute } from "@tanstack/react-router"
import { useQuery, useSuspenseQuery } from "@tanstack/react-query"
import { Notice, SkelFill, SkelText } from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { formatListDate } from "@/domain/dates"
import {
  InstituteOverview,
  InstituteOverviewSkeleton,
} from "@/features/institutes/institute-overview"
import { SetupChecklist } from "@/features/institutes/setup-checklist"
import { StageChip } from "@/features/institutes/stage-chip"
import { overviewQuery, setupQuery } from "@/features/institutes/setup.queries"
import { adminInstituteQuery } from "@/features/supervisors/supervisors.queries"

/** The setup checklist until the institute is live, then the institute overview. */
export const Route = createFileRoute("/_app/admin/")({
  staticData: { crumbs: ["Setup"] },
  loader: async ({ context: { queryClient, instituteId } }) => {
    const setup = await queryClient.ensureQueryData(setupQuery(instituteId))
    if (setup.institute.stage === "live")
      await queryClient.ensureQueryData(overviewQuery(instituteId))
  },
  head: () => ({ meta: [{ title: "Institute · Research Hub" }] }),
  component: AdminHome,
  pendingComponent: AdminHomePending,
})

/** Shaped like a live institute, the usual case. */
function AdminHomePending() {
  const { instituteId } = Route.useRouteContext()
  const { data: inst } = useQuery(adminInstituteQuery(instituteId))
  return (
    <PendingPage>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>
            {inst?.name ?? <SkelText>Institute of Nursing Sciences</SkelText>}
          </h1>
          <p>
            <SkelText>
              Live since 5 Dec 2026. Code IPMR, constituent, Peshawar.
            </SkelText>
          </p>
        </div>
        <SkelFill>
          <StageChip stage="live" />
        </SkelFill>
      </div>
      <InstituteOverviewSkeleton />
    </PendingPage>
  )
}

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
