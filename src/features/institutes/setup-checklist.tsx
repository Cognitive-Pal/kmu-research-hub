import { Button, Icon, Notice, Panel } from "@/components/rh"
import { isAppError } from "@/lib/app-error"
import { useGoLive } from "./setup.mutations"
import type { ChecklistKey } from "@/domain/institutes"
import type { LinkOptions } from "@tanstack/react-router"
import type { Setup } from "./setup.queries"

const STEPS: Record<
  ChecklistKey,
  { title: string; todo: string; link?: LinkOptions; action: string }
> = {
  profile: {
    title: "Institute profile",
    todo: "Check the name, code, status and city.",
    link: { to: "/admin/profile" },
    action: "Check profile",
  },
  programs: {
    title: "Programs",
    todo: "Add the programs whose students write a thesis.",
    link: { to: "/admin/programs" },
    action: "Add programs",
  },
  faculty: {
    title: "Faculty",
    todo: "At least one faculty member registers on Research Hub and chooses your institute.",
    link: { to: "/admin/supervisors" },
    action: "See supervisors",
  },
  archive: {
    title: "Past theses",
    todo: "The more you import, the more duplicates the check catches. You can do this after going live.",
    action: "Coming soon",
  },
}

function doneNote(key: ChecklistKey, c: Setup["counts"]) {
  if (key === "programs")
    return `${c.activePrograms} ${c.activePrograms === 1 ? "program" : "programs"}`
  if (key === "faculty")
    return `${c.supervisors} ${c.supervisors === 1 ? "supervisor" : "supervisors"}`
  if (key === "archive") return `${c.archiveRecords} records`
  return "Confirmed"
}

/** What is left before go-live, with a link to each step and the Go live button. */
export function SetupChecklist({ setup }: { setup: Setup }) {
  const goLive = useGoLive()
  const { items, canGoLive } = setup.checklist
  const required = items.filter((i) => i.required)
  const firstOpen = required.find((i) => !i.done)?.key
  const missing = required
    .filter((i) => !i.done)
    .map((i) => STEPS[i.key].title.toLowerCase())

  return (
    <>
      <div className="bar2" aria-hidden="true">
        <i
          style={{
            width: `${(100 * required.filter((i) => i.done).length) / required.length}%`,
          }}
        />
      </div>
      <Panel flush>
        <div className="setup">
          {items.map((it, n) => {
            const step = STEPS[it.key]
            const state = it.done
              ? "done"
              : it.key === firstOpen
                ? "current"
                : "upcoming"
            return (
              <div className="step" data-state={state} key={it.key}>
                <span className="step__n">
                  {it.done ? (
                    <Icon name="check" />
                  ) : it.required ? (
                    n + 1
                  ) : (
                    <Icon name="library" />
                  )}
                </span>
                <div>
                  <b>
                    {step.title}{" "}
                    {!it.required && <span className="opt">(recommended)</span>}
                  </b>
                  <span>
                    {it.done ? doneNote(it.key, setup.counts) : step.todo}
                  </span>
                </div>
                {step.link ? (
                  <Button
                    size="sm"
                    variant={
                      state === "current"
                        ? "primary"
                        : it.done
                          ? "quiet"
                          : "secondary"
                    }
                    link={step.link}
                  >
                    {it.done ? "Edit" : step.action}
                  </Button>
                ) : (
                  <span className="lockline">{step.action}</span>
                )}
              </div>
            )
          })}
        </div>
        <div className="golive">
          <p>
            {canGoLive
              ? "Go live adds the institute to student registration and the library filters."
              : `Go live opens once these are done: ${missing.join(", ")}.`}
          </p>
          <Button
            variant="primary"
            disabled={!canGoLive}
            loading={goLive.isPending}
            onClick={() => goLive.mutate({ instituteId: setup.institute.id })}
          >
            Go live
          </Button>
        </div>
      </Panel>
      {goLive.error && (
        <Notice tone="blocked">
          {isAppError(goLive.error)
            ? goLive.error.message
            : "Something went wrong. Try again."}
        </Notice>
      )}
    </>
  )
}
