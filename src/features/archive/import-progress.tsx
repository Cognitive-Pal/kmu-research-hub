import { Panel } from "@/components/rh"

const n = (x: number) => x.toLocaleString("en-US")

/** Rows sent so far. Leaving the page pauses the import; it carries on from the import's page. */
export function ImportProgress({
  sent,
  total,
}: {
  sent: number
  total: number
}) {
  return (
    <Panel title="Importing">
      <div className="im-panel">
        <progress className="im-progress" value={sent} max={total} />
        <p aria-live="polite">
          {n(sent)} of {n(total)} theses added. Keep this page open until it
          finishes.
        </p>
      </div>
    </Panel>
  )
}
