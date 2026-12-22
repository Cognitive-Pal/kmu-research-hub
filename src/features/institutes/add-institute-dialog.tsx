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
import { SignInSlip } from "@/components/app/sign-in-slip"
import { addInstituteInput } from "@/domain/institutes"
import { formError } from "@/lib/form-error"
import { issuesByPath } from "@/lib/zod-issues"
import { SlipActions } from "@/features/supervisors/slip-actions"
import { useAddInstitute } from "./institutes.mutations"
import type { SlipData } from "@/components/app/sign-in-slip"
import type { AddInstituteInput } from "@/domain/institutes"

const empty: AddInstituteInput = {
  name: "",
  code: "",
  status: "constituent",
  city: "",
  focal: { name: "", email: "", password: "" },
}

/**
 * KMU adds one of its own institutes: no request. The focal person becomes its admin with a
 * one-time password KMU chooses here and hands over, as on a supervisor's sign-in slip.
 */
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
  const [done, setDone] = useState<{
    name: string
    code: string
    slip: SlipData
  } | null>(null)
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
      const { slip } = await add.mutateAsync(r.data)
      setDone({ name: r.data.name, code: r.data.code, slip })
    } catch (err) {
      const { issues, notice } = formError(err)
      setErrors(issues)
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
        actions={<SlipActions slips={[done.slip]} onDone={close} />}
      >
        <div className="done-h">
          <Icon name="check-circle" />
          <b>{done.name} is setting up.</b>
        </div>
        <SignInSlip slip={done.slip} />
        <Notice tone="info" title="Hand this slip to the focal person">
          {done.slip.name} signs in, chooses their own password, then sets up
          programs and faculty. The institute goes live when that is done.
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
              onValueChange={(v) =>
                setForm({
                  ...form,
                  status: v as AddInstituteInput["status"],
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
        <Field
          label="One-time password"
          htmlFor="focal.password"
          error={errors["focal.password"]}
          hint="At least 8 characters. They choose their own the first time they sign in."
        >
          <TextInput
            mono
            autoComplete="off"
            spellCheck={false}
            {...input("focal.password", form.focal.password, (password) => ({
              ...form,
              focal: { ...form.focal, password },
            }))}
          />
        </Field>
        <p className="muted-s">
          {form.focal.name || "The focal person"} becomes the institute admin
          and sets up programs and faculty. No email is sent: you get a sign-in
          slip to hand over.
        </p>
      </form>
    </Dialog>
  )
}
