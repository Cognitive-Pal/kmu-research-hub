import { useState } from "react"
import { Button, Dialog, Notice } from "@/components/rh"
import { isAppError } from "@/lib/app-error"
import { StudentDetails } from "./student-details"
import { useConfirmStudent } from "./supervision.mutations"
import type { CaseFile } from "./supervision.queries"

/** Spec D12: the supervisor confirms, with the details in front of them, that this is their student. */
export function ConfirmStudentDialog({
  open,
  onOpenChange,
  requestId,
  student,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  requestId: string
  student: CaseFile["student"]
}) {
  const confirm = useConfirmStudent()
  const [error, setError] = useState<string | null>(null)
  async function go() {
    setError(null)
    try {
      await confirm.mutateAsync({ requestId, studentId: student.id })
      onOpenChange(false)
    } catch (err) {
      setError(
        isAppError(err) ? err.message : "Something went wrong. Try again."
      )
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`I confirm ${student.name} is my student`}
      size="md"
      actions={
        <>
          <Button onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            variant="primary"
            icon="check"
            loading={confirm.isPending}
            onClick={go}
          >
            Confirm student
          </Button>
        </>
      }
    >
      <div className="dialog-form">
        <p>
          Check these details against the student you know. Once you confirm,
          the student can no longer change them.
        </p>
        <StudentDetails student={student} />
        {error ? <Notice tone="blocked">{error}</Notice> : null}
      </div>
    </Dialog>
  )
}
