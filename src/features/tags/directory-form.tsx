import { useState } from "react"
import { Button, Notice } from "@/components/rh"
import { formError } from "@/lib/form-error"
import { useFormErrors } from "@/lib/form-errors"
import { checkDirectoryDraft, clearDirectoryErrors } from "./directory-draft"
import { DirectoryFields } from "./directory-fields"
import { useSaveDirectoryProfile } from "./tags.mutations"
import type { DirectoryDraft } from "./directory-draft"
import type { MyDirectoryProfile } from "./tags.queries"

/** Interests, skills and the directory switch with their own save button. */
export function DirectoryForm({
  saved,
  submitLabel,
  onSaved,
}: {
  saved: MyDirectoryProfile
  submitLabel: string
  /** Where to go next. Without it the form stays and says "Saved." */
  onSaved?: () => void | Promise<void>
}) {
  const save = useSaveDirectoryProfile()
  const [draft, setDraft] = useState<DirectoryDraft>(saved)
  const [errors, setErrors, failWith] = useFormErrors()
  const [notice, setNotice] = useState<{
    tone: "success" | "blocked"
    text: string
  } | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setNotice(null)
    const r = checkDirectoryDraft(draft)
    if (!r.ok) return failWith(r.issues)
    setErrors({})
    setBusy(true)
    try {
      await save(r.input)
      if (onSaved) await onSaved()
      else setNotice({ tone: "success", text: "Saved." })
    } catch (err) {
      const failed = formError(err)
      failWith(failed.issues)
      setNotice(failed.notice ? { tone: "blocked", text: failed.notice } : null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="auth-form" noValidate>
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
      <DirectoryFields
        value={draft}
        onChange={(next) => {
          setErrors(clearDirectoryErrors(errors, draft, next))
          setDraft(next)
        }}
        errors={errors}
      />
      <div className="auth-actions">
        <span />
        <Button variant="primary" type="submit" loading={busy}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
