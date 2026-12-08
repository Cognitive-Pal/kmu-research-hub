import { useState } from "react"
import { Button, Dialog, Field, Notice, TextArea } from "@/components/rh"
import { isAppError } from "@/lib/app-error"
import { submitOnCtrlEnter } from "@/lib/on-enter"
import {
  useReactivateInstitute,
  useSuspendInstitute,
} from "./institutes.mutations"
import type { FormEvent } from "react"
import type { Stage } from "@/domain/institutes"

/** Suspend an institute in setup or live, or bring a suspended one back. */
export function SuspendActions({
  id,
  code,
  stage,
}: {
  id: string
  code: string
  stage: Stage
}) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [error, setError] = useState<{ reason?: string; form?: string }>({})
  const suspend = useSuspendInstitute()
  const reactivate = useReactivateInstitute()

  if (stage === "suspended")
    return (
      <Button
        loading={reactivate.isPending}
        onClick={() => reactivate.mutate({ id })}
      >
        Reactivate {code}
      </Button>
    )
  if (stage !== "live" && stage !== "setting_up") return null

  async function confirm(e: FormEvent) {
    e.preventDefault()
    setError({})
    try {
      await suspend.mutateAsync({ id, reason })
      setOpen(false)
    } catch (err) {
      if (isAppError(err) && err.issues.reason)
        return setError({ reason: err.issues.reason })
      setError({
        form: isAppError(err)
          ? err.message
          : "Something went wrong. Try again.",
      })
    }
  }
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>
        Suspend
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={`Suspend ${code}?`}
        actions={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              type="submit"
              form="suspend-institute"
              variant="danger"
              loading={suspend.isPending}
            >
              Suspend
            </Button>
          </>
        }
      >
        <form
          id="suspend-institute"
          className="dialog-form"
          onSubmit={confirm}
          noValidate
        >
          <Notice tone="review">
            Students can no longer pick {code} or send research. Its records
            stay in the library. You can reactivate it later.
          </Notice>
          <Field label="Reason" htmlFor="reason" error={error.reason}>
            <TextArea
              id="reason"
              rows={3}
              value={reason}
              invalid={Boolean(error.reason)}
              aria-describedby={error.reason ? "reason-err" : undefined}
              onKeyDown={submitOnCtrlEnter}
              onChange={(e) => {
                setReason(e.target.value)
                setError({})
              }}
            />
          </Field>
          {error.form ? <Notice tone="blocked">{error.form}</Notice> : null}
        </form>
      </Dialog>
    </>
  )
}
