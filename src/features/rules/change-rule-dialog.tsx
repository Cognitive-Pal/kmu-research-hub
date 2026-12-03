import { useState } from "react"
import {
  Button,
  Dialog,
  Field,
  Notice,
  Select,
  TextArea,
  TextInput,
} from "@/components/rh"
import { isAppError } from "@/lib/app-error"
import { FIELD_LABELS } from "./rule-catalog"
import { useUpdateRules } from "./rules.mutations"
import type { RuleRow } from "./rule-catalog"
import type { UniversityRules } from "@/domain/rules"

/** Changes one rule row. The note is required and kept with the change. */
export function ChangeRuleDialog({
  row,
  rules,
  version,
  onClose,
}: {
  row: RuleRow
  rules: UniversityRules
  version: number
  onClose: () => void
}) {
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(row.keys.map((k) => [k, String(rules[k])]))
  )
  const [note, setNote] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>(null)
  const update = useUpdateRules()

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setNotice(null)
    const patch = Object.fromEntries(
      row.keys.map((k) => [
        k,
        k === "pdfAccess" ? values[k] : Number(values[k]),
      ])
    )
    if (note.trim().length < 5)
      return setErrors({ note: "Say why, in a few words." })
    setErrors({})
    try {
      await update.mutateAsync({ patch, note, expectedVersion: version })
      onClose()
    } catch (err) {
      // Field issues come back as "patch.blockAt" from the validator, "blockAt" from the rules check.
      if (isAppError(err))
        setErrors(
          Object.fromEntries(
            Object.entries(err.issues).map(([k, v]) => [
              k.replace(/^patch\./, ""),
              v,
            ])
          )
        )
      setNotice(
        isAppError(err) ? err.message : "Something went wrong. Try again."
      )
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Change ${row.label.toLowerCase()}`}
      size="md"
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            type="submit"
            form="rule"
            loading={update.isPending}
          >
            Save change
          </Button>
        </>
      }
    >
      <form id="rule" className="dialog-form" onSubmit={submit} noValidate>
        {notice && <Notice tone="blocked">{notice}</Notice>}
        <div className={row.keys.length > 1 ? "g2" : undefined}>
          {row.keys.map((k) => (
            <Field
              key={k}
              label={FIELD_LABELS[k] ?? k}
              htmlFor={k}
              error={errors[k]}
            >
              {k === "pdfAccess" ? (
                <Select
                  id={k}
                  value={values[k]}
                  onChange={(e) =>
                    setValues({ ...values, [k]: e.target.value })
                  }
                  options={[
                    { value: "kmu_users", label: "Signed-in KMU users" },
                    { value: "public", label: "Everyone" },
                  ]}
                />
              ) : (
                <TextInput
                  id={k}
                  type="number"
                  inputMode="numeric"
                  value={values[k]}
                  invalid={!!errors[k]}
                  onChange={(e) =>
                    setValues({ ...values, [k]: e.target.value })
                  }
                />
              )}
            </Field>
          ))}
        </div>
        <Field
          label="Why the change"
          htmlFor="note"
          error={errors.note}
          hint="Kept with the change. Applies to new research only."
        >
          <TextArea
            id="note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
      </form>
    </Dialog>
  )
}
