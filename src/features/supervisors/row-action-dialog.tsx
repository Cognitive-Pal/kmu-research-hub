import { useState } from "react"
import { Button, Dialog, Field, Notice, TextArea } from "@/components/rh"
import { SignInSlip } from "@/components/app/sign-in-slip"
import { isAppError } from "@/lib/app-error"
import { submitOnCtrlEnter } from "@/lib/on-enter"
import { SlipActions } from "./slip-actions"
import {
  useDeactivateStaff,
  useNewSlip,
  useReactivateStaff,
  useResendInvitation,
} from "./supervisors.mutations"
import type { RowAction } from "./supervisors-table"
import type { Slip, SupervisorRow } from "./supervisors.queries"
import type { FormEvent } from "react"

const COPY: Record<
  RowAction,
  { title: (n: string) => string; body: string; go: string }
> = {
  new_slip: {
    title: (n) => `New sign-in slip for ${n}`,
    body: "The old one-time password and any invitation link stop working at once. They choose their own password the first time they sign in.",
    go: "Make new slip",
  },
  invite: {
    title: (n) => `Send an invitation email to ${n}`,
    body: "They get a link to set their own password. Any sign-in slip or earlier link stops working at once.",
    go: "Send invitation",
  },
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

/** Confirms one action on a supervisor's row, runs it, and shows the new slip when there is one. */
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
  const [slip, setSlip] = useState<Slip | null>(null)
  const [sent, setSent] = useState(false)
  const mutations = {
    new_slip: useNewSlip(),
    invite: useResendInvitation(),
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
      if (action === "new_slip")
        return setSlip(await mutations.new_slip.mutateAsync({ userId }))
      if (action === "deactivate")
        await mutations.deactivate.mutateAsync({ userId, reason })
      else await mutations[action].mutateAsync({ userId })
      if (action === "invite") setSent(true)
      else onClose()
    } catch (err) {
      if (isAppError(err) && err.issues.reason)
        return setReasonError(err.issues.reason)
      setError(
        isAppError(err) ? err.message : "Something went wrong. Try again."
      )
    }
  }

  const props = { open: true, onOpenChange: (o: boolean) => !o && onClose() }
  if (slip)
    return (
      <Dialog
        {...props}
        size="md"
        title={`New slip for ${row.name}`}
        actions={<SlipActions slips={[slip]} onDone={onClose} />}
      >
        <SignInSlip slip={slip} />
        <Notice tone="info" title="This password is shown only now">
          The old password has stopped working.
        </Notice>
      </Dialog>
    )
  if (sent)
    return (
      <Dialog
        {...props}
        title="Invitation sent"
        actions={
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        }
      >
        <Notice tone="success" title={`Invitation sent to ${row.email}`}>
          If the link expires, send a new one from their row.
        </Notice>
      </Dialog>
    )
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
