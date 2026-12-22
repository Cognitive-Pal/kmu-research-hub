import { useState } from "react"
import { Button, Dialog, Field, Notice, TextArea } from "@/components/rh"
import { isAppError } from "@/lib/app-error"
import { submitOnCtrlEnter } from "@/lib/on-enter"
import { useDeactivateStaff, useReactivateStaff } from "./supervisors.mutations"
import type { RowAction } from "./supervisors-table"
import type { SupervisorRow } from "./supervisors.queries"
import type { FormEvent } from "react"

const COPY: Record<
  RowAction,
  { title: (n: string) => string; body: string; go: string }
> = {
  deactivate: {
    title: (n) => `Deactivate ${n}`,
    body: "Students can no longer choose them, and they cannot sign in unless they hold another role. You can reactivate them later.",
    go: "Deactivate",
  },
  reactivate: {
    title: (n) => `Reactivate ${n}`,
    body: "Students can choose them again and they can sign in with their password.",
    go: "Reactivate",
  },
}

/** Confirms deactivating or reactivating a supervisor, then runs it. */
export function RowActionDialog({
  action,
  row,
  onClose,
}: {
  action: RowAction
  row: SupervisorRow
  onClose: () => void
}) {
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [reasonError, setReasonError] = useState<string | null>(null)
  const mutations = {
    deactivate: useDeactivateStaff(),
    reactivate: useReactivateStaff(),
  }
  const m = mutations[action]
  const copy = COPY[action]

  async function go(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setReasonError(null)
    try {
      const userId = row.userId
      if (action === "deactivate")
        await mutations.deactivate.mutateAsync({ userId, reason })
      else await mutations.reactivate.mutateAsync({ userId })
      onClose()
    } catch (err) {
      if (isAppError(err) && err.issues.reason)
        return setReasonError(err.issues.reason)
      setError(
        isAppError(err) ? err.message : "Something went wrong. Try again."
      )
    }
  }

  const props = { open: true, onOpenChange: (o: boolean) => !o && onClose() }
  return (
    <Dialog
      {...props}
      title={copy.title(row.name)}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            type="submit"
            form="row-action"
            variant={action === "deactivate" ? "danger" : "primary"}
            loading={m.isPending}
          >
            {copy.go}
          </Button>
        </>
      }
    >
      <form id="row-action" className="dialog-form" onSubmit={go} noValidate>
        <p>{copy.body}</p>
        {action === "deactivate" ? (
          <Field
            label="Why"
            htmlFor="reason"
            hint="Kept in the record of changes."
            error={reasonError}
          >
            <TextArea
              id="reason"
              rows={2}
              value={reason}
              invalid={Boolean(reasonError)}
              aria-describedby={reasonError ? "reason-err" : "reason-hint"}
              onKeyDown={submitOnCtrlEnter}
              onChange={(e) => {
                setReason(e.target.value)
                setReasonError(null)
              }}
            />
          </Field>
        ) : null}
        {error && <Notice tone="blocked">{error}</Notice>}
      </form>
    </Dialog>
  )
}
