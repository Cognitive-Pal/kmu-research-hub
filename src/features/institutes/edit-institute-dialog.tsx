import { useState } from "react"
import { Button, Dialog, Notice } from "@/components/rh"
import { editInstituteInput } from "@/domain/institutes"
import { formError } from "@/lib/form-error"
import { issuesByPath } from "@/lib/zod-issues"
import { useFormErrors } from "@/lib/form-errors"
import { InstituteFields, emptyFocal, filledFocal } from "./institute-fields"
import { useEditInstitute } from "./institutes.mutations"
import type { InstituteForm } from "./institute-fields"
import type { RequestDetails } from "./institutes.queries"

type Admin = RequestDetails["admins"][number]

/**
 * KMU corrects an institute and its focal person's sign-in details. A new password takes
 * effect at once and is handed over in person; leaving it blank keeps the current one.
 * An institute without an admin gets its first one here, or stays without.
 */
export function EditInstituteDialog({
  institute,
  admin,
  open,
  onOpenChange,
}: {
  institute: RequestDetails["institute"]
  admin: Admin | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const saved: InstituteForm = {
    name: institute.name,
    code: institute.code,
    status: institute.status,
    city: institute.city,
    focal: admin
      ? { name: admin.name, email: admin.email, password: "" }
      : emptyFocal,
  }
  const [form, setForm] = useState(saved)
  const [errors, setErrors, failWith] = useFormErrors()
  const [notice, setNotice] = useState<string | null>(null)
  const edit = useEditInstitute()

  function close() {
    onOpenChange(false)
    setForm(saved)
    setErrors({})
    setNotice(null)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setNotice(null)
    const { focal, ...rest } = form
    const r = editInstituteInput.safeParse({
      ...rest,
      instituteId: institute.id,
      focal: admin ? { ...focal, userId: admin.userId } : undefined,
      newFocal: admin ? undefined : filledFocal(focal),
    })
    if (!r.success) return failWith(issuesByPath(r.error))
    setErrors({})
    try {
      await edit.mutateAsync(r.data)
      close()
    } catch (err) {
      const failed = formError(err)
      failWith(failed.issues)
      setNotice(failed.notice)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && close()}
      title={`Edit ${institute.code}`}
      size="md"
      actions={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button
            variant="primary"
            type="submit"
            form="edit-institute"
            loading={edit.isPending}
          >
            Save changes
          </Button>
        </>
      }
    >
      <form
        id="edit-institute"
        className="dialog-form"
        onSubmit={submit}
        noValidate
      >
        {notice && <Notice tone="blocked">{notice}</Notice>}
        <InstituteFields
          form={form}
          onChange={setForm}
          errors={errors}
          focalPath={admin ? "focal" : "newFocal"}
          focalOptional={!admin}
          passwordOptional={Boolean(admin)}
          passwordLabel={admin ? "New password" : "Password"}
          passwordHint={
            admin
              ? "Leave blank to keep their password. A new one works at once and signs them out."
              : "At least 8 characters. This stays their password."
          }
        />
      </form>
    </Dialog>
  )
}
