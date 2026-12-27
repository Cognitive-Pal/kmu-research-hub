import { useState } from "react"
import { Button, Dialog, Icon, Notice } from "@/components/rh"
import { addInstituteInput } from "@/domain/institutes"
import { formError } from "@/lib/form-error"
import { issuesByPath } from "@/lib/zod-issues"
import { useFormErrors } from "@/lib/form-errors"
import { InstituteFields, emptyFocal, filledFocal } from "./institute-fields"
import { useAddInstitute } from "./institutes.mutations"
import type { InstituteForm } from "./institute-fields"
import type { AddInstituteInput } from "@/domain/institutes"

const empty: InstituteForm = {
  name: "",
  code: "",
  status: "constituent",
  city: "",
  focal: emptyFocal,
}

/**
 * KMU adds one of its own institutes: no request. A focal person, when KMU has one, becomes its
 * admin with the email and password KMU types here and hands over. No email is sent.
 */
export function AddInstituteDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [form, setForm] = useState(empty)
  const [errors, setErrors, failWith] = useFormErrors()
  const [notice, setNotice] = useState<string | null>(null)
  const [done, setDone] = useState<AddInstituteInput | null>(null)
  const add = useAddInstitute()

  function close() {
    onOpenChange(false)
    setForm(empty)
    setErrors({})
    setNotice(null)
    setDone(null)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setNotice(null)
    const r = addInstituteInput.safeParse({
      ...form,
      focal: filledFocal(form.focal),
    })
    if (!r.success) return failWith(issuesByPath(r.error))
    setErrors({})
    try {
      await add.mutateAsync(r.data)
      setDone(r.data)
    } catch (err) {
      const { issues, notice } = formError(err)
      failWith(issues)
      setNotice(notice)
    }
  }

  if (done)
    return (
      <Dialog
        open={open}
        onOpenChange={(o) => !o && close()}
        title={`${done.code} is added`}
        size="md"
        actions={
          <Button variant="primary" onClick={close}>
            Done
          </Button>
        }
      >
        <div className="done-h">
          <Icon name="check-circle" />
          <b>{done.name} is setting up.</b>
        </div>
        {done.focal ? (
          <Notice
            tone="info"
            title={`Give ${done.focal.name} their sign-in details`}
          >
            They sign in with {done.focal.email} and the password you chose,
            then set up programs and take the institute live. Faculty register
            themselves.
          </Notice>
        ) : (
          <Notice tone="review" title="No institute admin yet">
            Add the focal person from the institute&rsquo;s page when you have
            one. Until then nobody can set up its programs.
          </Notice>
        )}
      </Dialog>
    )

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && close()}
      title="Add an institute"
      size="md"
      actions={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button
            variant="primary"
            type="submit"
            form="add-institute"
            loading={add.isPending}
          >
            Add institute
          </Button>
        </>
      }
    >
      <form
        id="add-institute"
        className="dialog-form"
        onSubmit={submit}
        noValidate
      >
        {notice && <Notice tone="blocked">{notice}</Notice>}
        <InstituteFields
          form={form}
          onChange={setForm}
          errors={errors}
          focalOptional
          passwordLabel="Password"
          passwordHint="At least 8 characters. This stays their password."
        />
        <p className="muted-s">
          {form.focal.name || "The focal person"} becomes the institute admin
          and sets up programs. No email is sent: give them the email and
          password yourself.
        </p>
      </form>
    </Dialog>
  )
}
