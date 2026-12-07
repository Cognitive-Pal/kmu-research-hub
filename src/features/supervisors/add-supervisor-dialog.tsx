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
import { AccessChoice } from "@/components/app/access-choice"
import { SignInSlip } from "@/components/app/sign-in-slip"
import { DESIGNATIONS, supervisorInput } from "@/domain/staff"
import { isAppError } from "@/lib/app-error"
import { SlipActions } from "./slip-actions"
import { useAddSupervisor } from "./supervisors.mutations"
import type { Access } from "@/domain/staff"
import type { Slip } from "./supervisors.queries"

type Form = {
  fullName: string
  designation: string
  email: string
  mobile: string
  access: Access
}
const empty: Form = {
  fullName: "",
  designation: "Lecturer",
  email: "",
  mobile: "",
  access: "slip",
}
type Done = { name: string; slip?: Slip; email: string }

export function AddSupervisorDialog({
  open,
  onOpenChange,
  institute,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  institute: { id: string; code: string }
}) {
  const [form, setForm] = useState<Form>(empty)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>(null)
  const [done, setDone] = useState<Done | null>(null)
  const add = useAddSupervisor()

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
    const r = supervisorInput.safeParse({ ...form, instituteId: institute.id })
    if (!r.success) {
      const issues: Record<string, string> = {}
      for (const i of r.error.issues) issues[String(i.path[0])] ??= i.message
      return setErrors(issues)
    }
    setErrors({})
    try {
      const res = await add.mutateAsync(r.data)
      setDone({ name: r.data.fullName, slip: res.slip, email: r.data.email })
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
        title={`${done.name} is added`}
        size="md"
        actions={
          done.slip ? (
            <SlipActions slips={[done.slip]} onDone={close} />
          ) : (
            <Button variant="primary" onClick={close}>
              Done
            </Button>
          )
        }
      >
        <div className="done-h">
          <Icon name="check-circle" />
          <b>
            Students at {institute.code} can choose this supervisor from now on.
          </b>
        </div>
        {done.slip ? (
          <>
            <SignInSlip slip={done.slip} />
            <Notice tone="info" title="This password is shown only now">
              If the slip is lost, make a new one from their row. The old
              password stops working at once.
            </Notice>
          </>
        ) : (
          <Notice
            tone="info"
            icon="mail"
            title={`Invitation sent to ${done.email}`}
          >
            If the link expires, send a new one from their row.
          </Notice>
        )}
      </Dialog>
    )

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value })
  const err = (k: keyof Form) => ({
    invalid: !!errors[k],
    "aria-describedby": errors[k] ? `${k}-err` : undefined,
  })
  const designations = DESIGNATIONS.includes(form.designation)
    ? DESIGNATIONS
    : [...DESIGNATIONS, form.designation]

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && close()}
      title="Add a supervisor"
      size="md"
      actions={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button
            variant="primary"
            type="submit"
            form="add-supervisor"
            loading={add.isPending}
          >
            Add supervisor
          </Button>
        </>
      }
    >
      <form
        id="add-supervisor"
        className="dialog-form"
        onSubmit={submit}
        noValidate
      >
        {notice && <Notice tone="blocked">{notice}</Notice>}
        <div className="g2">
          <Field label="Full name" htmlFor="fullName" error={errors.fullName}>
            <TextInput
              id="fullName"
              value={form.fullName}
              onChange={set("fullName")}
              autoComplete="off"
              {...err("fullName")}
            />
          </Field>
          <Field
            label="Designation"
            htmlFor="designation"
            error={errors.designation}
          >
            <Select
              id="designation"
              value={form.designation}
              onValueChange={(designation) => setForm({ ...form, designation })}
              options={designations}
            />
          </Field>
        </div>
        <Field
          label="Official email"
          htmlFor="email"
          error={errors.email}
          hint="Their sign-in name. Nothing is sent to it unless you choose an invitation."
        >
          <TextInput
            id="email"
            type="email"
            value={form.email}
            onChange={set("email")}
            autoComplete="off"
            {...err("email")}
          />
        </Field>
        <Field
          label="Mobile number"
          htmlFor="mobile"
          optional
          error={errors.mobile}
        >
          <TextInput
            id="mobile"
            type="tel"
            mono
            value={form.mobile}
            onChange={set("mobile")}
            placeholder="0333-9182736"
            {...err("mobile")}
          />
        </Field>
        <AccessChoice
          legend="How will they get access?"
          value={form.access}
          onChange={(access) => setForm({ ...form, access })}
        />
      </form>
    </Dialog>
  )
}
