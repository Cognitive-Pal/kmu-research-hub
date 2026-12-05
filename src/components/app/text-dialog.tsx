import { useState } from "react"
import { Button, Dialog, Field, Notice, TextArea } from "@/components/rh"
import { isAppError } from "@/lib/app-error"
import type { ReactNode } from "react"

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
  /** The issue key the server uses for this text. */
  field: string
  onSubmit: (text: string) => Promise<unknown>
}) {
  const [text, setText] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit() {
    setBusy(true)
    setError(null)
    try {
      await onSubmit(text)
      setText("")
      onOpenChange(false)
    } catch (err) {
      setError(
        isAppError(err)
          ? (err.issues[field] ?? err.message)
          : "Something went wrong. Try again."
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
            variant={danger ? "danger" : "primary"}
            loading={busy}
            onClick={submit}
          >
            {go}
          </Button>
        </>
      }
    >
      <div className="dialog-form">
        <p>{intro}</p>
        <Field label={label} htmlFor="dialog-text" error={error}>
          <TextArea
            id="dialog-text"
            rows={4}
            value={text}
            invalid={Boolean(error)}
            onChange={(e) => setText(e.target.value)}
          />
        </Field>
        {suggestion && !text ? (
          <Button variant="link" size="sm" onClick={() => setText(suggestion)}>
            Use “{suggestion}”
          </Button>
        ) : null}
        {error && !error.includes("character") ? (
          <Notice tone="blocked">{error}</Notice>
        ) : null}
      </div>
    </Dialog>
  )
}
