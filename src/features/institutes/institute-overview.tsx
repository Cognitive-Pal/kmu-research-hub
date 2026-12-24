import { useSuspenseQuery } from "@tanstack/react-query"
import { Button, Notice, Panel, SkelText, useInSkeleton } from "@/components/rh"
import { DEFAULT_RULES } from "@/domain/rules"
import { overviewQuery } from "./setup.queries"
import type { instituteOverviewFn } from "./setup.functions"
import type { Setup } from "./setup.queries"

type Overview = Awaited<ReturnType<typeof instituteOverviewFn>>

/** A usual live institute, for a skeleton. */
const SAMPLE_OVERVIEW: Overview = {
  reminderDays: DEFAULT_RULES.requestReminderDays,
  staleRequests: [],
  newFaculty: 0,
  byStage: { awaiting_supervisor: 12, accepted: 8, title_approved: 40 },
}

/** A live institute at a glance: research this year, requests left waiting, new faculty to check. */
export function InstituteOverview({ setup }: { setup: Setup }) {
  return useInSkeleton() ? (
    <OverviewView setup={setup} o={SAMPLE_OVERVIEW} />
  ) : (
    <LoadedOverview setup={setup} />
  )
}

function LoadedOverview({ setup }: { setup: Setup }) {
  const { data: o } = useSuspenseQuery(overviewQuery(setup.institute.id))
  return <OverviewView setup={setup} o={o} />
}

function OverviewView({ setup, o }: { setup: Setup; o: Overview }) {
  const n = (k: keyof typeof o.byStage) => o.byStage[k] ?? 0
  return (
    <>
      <div className="kpis">
        <div className="kpi">
          <b>
            <SkelText>{n("awaiting_supervisor")}</SkelText>
          </b>
          <span>Waiting for a supervisor</span>
        </div>
        <div className="kpi">
          <b>
            <SkelText>{n("accepted") + n("revision")}</SkelText>
          </b>
          <span>Title in review</span>
        </div>
        <div className="kpi">
          <b>
            <SkelText>{n("title_approved") + n("completed")}</SkelText>
          </b>
          <span>Titles approved this year</span>
        </div>
        <div className="kpi">
          <b>
            <SkelText>{setup.counts.supervisors}</SkelText>
          </b>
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
            <SkelText>
              None. Every student has had an answer within {o.reminderDays}{" "}
              days.
            </SkelText>
          </p>
        )}
      </Panel>
    </>
  )
}
