import { useState } from "react"
import { Button, Dialog, Field, Notice, TextArea } from "@/components/rh"
import { isAppError } from "@/lib/app-error"
import {
  useReactivateInstitute,
  useSuspendInstitute,
} from "./institutes.mutations"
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
  const [error, setError] = useState<string | null>(null)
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

  async function confirm() {
    setError(null)
    try {
      await suspend.mutateAsync({ id, reason })
      setOpen(false)
    } catch (err) {
      setError(isAppError(err) ? err.message : "Something went wrong.")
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
              variant="danger"
              loading={suspend.isPending}
              onClick={() => void confirm()}
            >
              Suspend
            </Button>
          </>
        }
      >
        <div className="dialog-form">
          <Notice tone="review">
            Students can no longer pick {code} or send research. Its records
            stay in the library. You can reactivate it later.
          </Notice>
          <Field label="Reason" htmlFor="reason" error={error}>
            <TextArea
              id="reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
        </div>
      </Dialog>
    </>
  )
}
