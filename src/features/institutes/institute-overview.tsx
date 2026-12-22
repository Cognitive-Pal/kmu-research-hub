import { useSuspenseQuery } from "@tanstack/react-query"
import { Button, Notice, Panel, SkelText } from "@/components/rh"
import { overviewQuery } from "./setup.queries"
import type { Setup } from "./setup.queries"

/** A live institute at a glance: research this year, requests left waiting, new faculty to check. */
export function InstituteOverview({ setup }: { setup: Setup }) {
  const inst = setup.institute
  const { data: o } = useSuspenseQuery(overviewQuery(inst.id))
  const n = (k: keyof typeof o.byStage) => o.byStage[k] ?? 0
  return (
    <>
      <div className="kpis">
        <div className="kpi">
          <b>{n("awaiting_supervisor")}</b>
          <span>Waiting for a supervisor</span>
        </div>
        <div className="kpi">
          <b>{n("accepted") + n("revision")}</b>
          <span>Title in review</span>
        </div>
        <div className="kpi">
          <b>{n("title_approved") + n("completed")}</b>
          <span>Titles approved this year</span>
        </div>
        <div className="kpi">
          <b>{setup.counts.supervisors}</b>
          <span>Supervisors</span>
        </div>
      </div>
      {o.newFaculty ? (
        <Notice
          tone="info"
          title={`${o.newFaculty} new ${o.newFaculty === 1 ? "faculty member" : "faculty members"} to check`}
          action={
            <Button size="sm" link={{ to: "/admin/supervisors" }}>
              Supervisors
            </Button>
          }
        >
          They registered themselves and students can already choose them.
          Deactivate anyone who is not on your faculty.
        </Notice>
      ) : null}
      <Panel title={`Requests waiting more than ${o.reminderDays} days`}>
        {o.staleRequests.length ? (
          <ul className="ov-list">
            {o.staleRequests.map((r, i) => (
              <li key={i}>
                <span>
                  {r.studentName} to {r.supervisorName}
                </span>
                <b>{r.days} days</b>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ov-none">
            None. Every student has had an answer within {o.reminderDays} days.
          </p>
        )}
      </Panel>
    </>
  )
}

/** The overview while it loads: the same numbers and panel, with sample values. */
export function InstituteOverviewSkeleton() {
  return (
    <>
      <div className="kpis">
        {[
          "Waiting for a supervisor",
          "Title in review",
          "Titles approved this year",
          "Supervisors",
        ].map((label) => (
          <div className="kpi" key={label}>
            <b>
              <SkelText>00</SkelText>
            </b>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <Panel title="Requests waiting more than 7 days">
        <p className="ov-none">
          <SkelText>
            None. Every student has had an answer within 7 days.
          </SkelText>
        </p>
      </Panel>
    </>
  )
}
