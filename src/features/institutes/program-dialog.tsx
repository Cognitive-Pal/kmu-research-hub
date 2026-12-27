import { useState } from "react"
import {
  Button,
  Checkbox,
  Dialog,
  Field,
  Notice,
  Select,
  TextInput,
} from "@/components/rh"
import { programsInput } from "@/domain/institutes"
import { PROGRAM_LEVELS, PROGRAM_LEVEL_LABELS } from "@/domain/students"
import { formError } from "@/lib/form-error"
import { issuesByPath } from "@/lib/zod-issues"
import { useFormErrors } from "@/lib/form-errors"
import { useSavePrograms } from "./setup.mutations"
import type { ProgramLevel } from "@/domain/students"
import type { ProgramRow } from "./setup.queries"

type Form = { name: string; code: string; level: ProgramLevel; active: boolean }
const LEVELS = PROGRAM_LEVELS.map((l) => ({
  value: l,
  label: PROGRAM_LEVEL_LABELS[l],
}))

/** Adds a program, or edits one. A locked code is shown but cannot change. */
export function ProgramDialog({
  instituteId,
  program,
  onClose,
}: {
  instituteId: string
  /** Null to add a new program. */
  program: ProgramRow | null
  onClose: () => void
}) {
  const [form, setForm] = useState<Form>(
    program ?? { name: "", code: "", level: "undergraduate", active: true }
  )
  const [errors, setErrors, failWith] = useFormErrors()
  const [notice, setNotice] = useState<string | null>(null)
  const save = useSavePrograms()

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setNotice(null)
    const r = programsInput.safeParse({
      instituteId,
      programs: [{ ...form, id: program?.id }],
    })
    if (!r.success) {
      const issues: Record<string, string> = {}
      for (const [k, v] of Object.entries(issuesByPath(r.error)))
        issues[k.replace(/^programs\.0\./, "")] = v
      return failWith(issues)
    }
    setErrors({})
    try {
      await save.mutateAsync(r.data)
      onClose()
    } catch (err) {
      const { issues, notice } = formError(err)
      failWith(issues)
      setNotice(notice)
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={program ? `Edit ${program.name}` : "Add a program"}
      size="md"
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            type="submit"
            form="program"
            loading={save.isPending}
          >
            {program ? "Save" : "Add program"}
          </Button>
        </>
      }
    >
      <form id="program" className="dialog-form" onSubmit={submit} noValidate>
        {notice && <Notice tone="blocked">{notice}</Notice>}
        <Field label="Program name" htmlFor="name" error={errors.name}>
          <TextInput
            id="name"
            value={form.name}
            invalid={!!errors.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </Field>
        <div className="g2">
          <Field
            label="Code"
            htmlFor="code"
            readOnly={program?.codeLocked}
            error={errors.code}
            hint={
              program?.codeLocked
                ? "Used in Research IDs, so it cannot change."
                : "2 to 8 capital letters or digits. Goes in every Research ID."
            }
          >
            <TextInput
              id="code"
              mono
              value={form.code}
              disabled={program?.codeLocked}
              invalid={!!errors.code}
              onChange={(e) =>
                setForm({ ...form, code: e.target.value.toUpperCase() })
              }
            />
          </Field>
          <Field label="Level" htmlFor="level">
            <Select
              id="level"
              value={form.level}
              options={LEVELS}
              onValueChange={(v) =>
                setForm({ ...form, level: v as ProgramLevel })
              }
            />
          </Field>
        </div>
        {program && (
          <Checkbox
            label="Active: students can choose this program"
            checked={form.active}
            onChange={(active) => setForm({ ...form, active })}
          />
        )}
      </form>
    </Dialog>
  )
}
