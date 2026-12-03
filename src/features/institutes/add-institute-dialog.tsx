import { useState } from "react"
import {
  Button,
  Dialog,
  Field,
  Icon,
  Notice,
  Select,
  TextInput,
} from "@/components/rh"
import { addInstituteInput } from "@/domain/institutes"
import { isAppError } from "@/lib/app-error"
import { useAddInstitute } from "./institutes.mutations"
import { issuesByPath } from "./zod-issues"
import type { AddInstituteInput } from "@/domain/institutes"

const empty: AddInstituteInput = {
  name: "",
  code: "",
  status: "constituent",
  city: "",
  focal: { name: "", email: "" },
}

/** KMU adds one of its own institutes: no request, the focal person is invited to set it up. */
export function AddInstituteDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [form, setForm] = useState(empty)
  const [errors, setErrors] = useState<Record<string, string>>({})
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
    const r = addInstituteInput.safeParse(form)
    if (!r.success) return setErrors(issuesByPath(r.error))
    setErrors({})
    try {
      await add.mutateAsync(r.data)
      setDone(r.data)
    } catch (err) {
      if (isAppError(err)) setErrors(err.issues)
      setNotice(
        isAppError(err) ? err.message : "Something went wrong. Try again."
      )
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
        <Notice
          tone="info"
          icon="mail"
          title={`Invitation sent to ${done.focal.email}`}
        >
          {done.focal.name} becomes the institute admin and sets up programs and
          faculty. The institute goes live when that is done.
        </Notice>
      </Dialog>
    )

  const input = (
    path: string,
    value: string,
    put: (x: string) => AddInstituteInput
  ) => ({
    id: path,
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm(put(e.target.value)),
    invalid: !!errors[path],
    "aria-describedby": errors[path] ? `${path}-err` : undefined,
  })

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
            Add and send invitation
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
        <Field label="Institute name" htmlFor="name" error={errors.name}>
          <TextInput
            {...input("name", form.name, (name) => ({ ...form, name }))}
          />
        </Field>
        <div className="g2">
          <Field
            label="Short code"
            htmlFor="code"
            error={errors.code}
            hint="2 to 8 capital letters or digits."
          >
            <TextInput
              mono
              {...input("code", form.code, (code) => ({
                ...form,
                code: code.toUpperCase(),
              }))}
            />
          </Field>
          <Field label="Status" htmlFor="status">
            <Select
              id="status"
              value={form.status}
              onChange={(e) =>
                setForm({
                  ...form,
                  status: e.target.value as AddInstituteInput["status"],
                })
              }
              options={[
                { value: "constituent", label: "Constituent" },
                { value: "affiliated", label: "Affiliated" },
              ]}
            />
          </Field>
        </div>
        <Field label="City" htmlFor="city" error={errors.city}>
          <TextInput
            {...input("city", form.city, (city) => ({ ...form, city }))}
          />
        </Field>
        <div className="g2">
          <Field
            label="Focal person"
            htmlFor="focal.name"
            error={errors["focal.name"]}
          >
            <TextInput
              {...input("focal.name", form.focal.name, (name) => ({
                ...form,
                focal: { ...form.focal, name },
              }))}
            />
          </Field>
          <Field
            label="Email"
            htmlFor="focal.email"
            error={errors["focal.email"]}
          >
            <TextInput
              type="email"
              {...input("focal.email", form.focal.email, (email) => ({
                ...form,
                focal: { ...form.focal, email },
              }))}
            />
          </Field>
        </div>
        <p className="muted-s">
          {form.focal.name || "The focal person"} becomes the institute admin
          and gets an invitation to set up programs and faculty.
        </p>
      </form>
    </Dialog>
  )
}
