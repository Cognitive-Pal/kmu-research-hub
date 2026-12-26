import { Button, Icon, Notice, Panel } from "@/components/rh"
import { PendingPage } from "./route-states"
import { SimilarityReport, sampleCheck } from "./similarity-report"
import type { ReactNode } from "react"
import type { BandRules } from "@/components/rh"
import type { ReportCheck } from "./similarity-report"

type CheckView<T extends ReportCheck> = {
  pending: boolean
  result: T | null
  error: string | null
  stale: boolean
}

/**
 * The "Similarity check" panel beside a title form: an empty prompt, the report skeleton
 * while the first check runs, the report (dimmed while a newer check runs), and errors
 * in the panel where the check happens.
 */
export function CheckPanel<T extends ReportCheck>({
  check,
  rules,
  empty,
  onRetry,
  footer,
}: {
  check: CheckView<T>
  rules: BandRules
  empty: string
  /** Runs the check again from the error notice. */
  onRetry: () => void
  /** The next step, under the report. */
  footer?: ReactNode
}) {
  const { pending, result, error, stale } = check
  return (
    <Panel
      className="sub-check"
      flush
      title="Similarity check"
      action={
        <span className="sub-check__meta" aria-live="polite">
          {pending ? (
            "Checking…"
          ) : result && !stale && !error ? (
            <>
              <Icon name="check" />
              Checked
            </>
          ) : null}
        </span>
      }
    >
      {error && !pending ? (
        <Notice
          tone="blocked"
          title="The check did not run"
          className="sub-check__notice"
          action={
            <Button size="sm" onClick={onRetry} loading={pending}>
              Try again
            </Button>
          }
        >
          {error}
        </Notice>
      ) : null}
      {stale && !pending && !error ? (
        <Notice tone="info" className="sub-check__notice">
          You changed the title or keywords. Check again to update the result.
        </Notice>
      ) : null}
      {result ? (
        <div className="sub-check__body" aria-busy={pending || undefined}>
          <SimilarityReport check={result} rules={rules} />
          {footer ? <div className="sub-check__foot">{footer}</div> : null}
        </div>
      ) : pending ? (
        <PendingPage label="Checking">
          <SimilarityReport check={sampleCheck()} rules={rules} />
        </PendingPage>
      ) : error ? null : (
        <p className="sub-check__empty">{empty}</p>
      )}
    </Panel>
  )
}
