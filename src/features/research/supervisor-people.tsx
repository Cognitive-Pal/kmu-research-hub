import { Person, PersonSkeleton, SAMPLE, StatusBadge } from "@/components/rh"
import type { ResearchView } from "./research.queries"

/** Both supervisors, main first; an outside co-supervisor shows as waiting until the admin approves. */
export function SupervisorPeople({ view }: { view: ResearchView }) {
  if (!view.supervisorName) return null
  const waiting = view.pendingCoSupervisor
  return (
    <div className="people">
      <Person name={view.supervisorName} sub="Main supervisor" />
      {view.coSupervisorName ? (
        <Person name={view.coSupervisorName} sub="Co-supervisor" />
      ) : waiting ? (
        <>
          <Person
            name={waiting.name}
            sub={`Co-supervisor · ${waiting.organisation}`}
          />
          <StatusBadge status="pending">Waiting for admin approval</StatusBadge>
        </>
      ) : null}
    </div>
  )
}

export function SupervisorPeopleSkeleton() {
  return (
    <div className="people">
      <PersonSkeleton name={SAMPLE.supervisor} sub="Main supervisor" />
    </div>
  )
}
