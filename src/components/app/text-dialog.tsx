import { useState } from "react"
import { Button, Dialog, Field, Notice, TextArea } from "@/components/rh"
import { isAppError } from "@/lib/app-error"
import { submitOnCtrlEnter } from "@/lib/on-enter"
import type { FormEvent, ReactNode } from "react"

/** A dialog that asks for a short text (a reason or a note) before an action runs. */
export function TextDialog({
  open,
  onOpenChange,
  title,
  intro,
  label,
  go,
  danger,
  suggestion,
  optional,
  field,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  intro: ReactNode
  label: string
  go: string
  danger?: boolean
  suggestion?: string
  /** The text may be left empty. */
  optional?: boolean
  /** The issue key the server uses for this text. */
  field: string
  onSubmit: (text: string) => Promise<unknown>
}) {
  const [text, setText] = useState("")
  // A problem with the text shows under the field; anything else above the buttons.
  const [error, setError] = useState<{ field?: string; form?: string }>({})
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError({})
    try {
      await onSubmit(text)
      setText("")
      onOpenChange(false)
    } catch (err) {
      const issue = isAppError(err) ? err.issues[field] : undefined
      setError(
        issue
          ? { field: issue }
          : {
              form: isAppError(err)
                ? err.message
                : "Something went wrong. Try again.",
            }
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      size="md"
      actions={
        <>
          <Button onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            type="submit"
            form="text-dialog"
            variant={danger ? "danger" : "primary"}
            loading={busy}
          >
            {go}
          </Button>
        </>
      }
    >
      <form
        id="text-dialog"
        className="dialog-form"
        onSubmit={submit}
        noValidate
      >
        <p>{intro}</p>
        <Field
          label={label}
          optional={optional}
          htmlFor="dialog-text"
          error={error.field}
          hint="Press Ctrl+Enter to send."
        >
          <TextArea
            id="dialog-text"
            rows={4}
            value={text}
            invalid={Boolean(error.field)}
            aria-describedby={
              error.field ? "dialog-text-err" : "dialog-text-hint"
            }
            onKeyDown={submitOnCtrlEnter}
            onChange={(e) => {
              setText(e.target.value)
              setError({})
            }}
          />
        </Field>
        {suggestion && !text ? (
          <Button variant="link" size="sm" onClick={() => setText(suggestion)}>
            Use “{suggestion}”
          </Button>
        ) : null}
        {error.form ? <Notice tone="blocked">{error.form}</Notice> : null}
      </form>
    </Dialog>
  )
}
