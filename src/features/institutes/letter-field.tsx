import { useRef, useState } from "react"
import { Button, Field, Icon } from "@/components/rh"
import { isAppError } from "@/lib/app-error"
import { uploadFile } from "@/lib/upload"

const MAX_BYTES = 10 * 1024 * 1024

/** The authorisation letter: a PDF uploaded on choose. The upload spends a Turnstile token. */
export function LetterField({
  fileId,
  fileName,
  token,
  onUploaded,
  onTokenUsed,
  error,
}: {
  fileId: string
  fileName: string | null
  token: string | null
  onUploaded: (fileId: string, fileName: string) => void
  onTokenUsed: () => void
  error?: string
}) {
  const input = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onPick(file: File | undefined) {
    if (!file) return
    setProblem(null)
    if (file.size > MAX_BYTES)
      return setProblem("This file is too big. The limit is 10 MB.")
    if (!token)
      return setProblem("Wait for the check below to finish, then try again.")
    setBusy(true)
    try {
      const id = await uploadFile("authorisation-letter", file, {
        "x-turnstile-token": token,
      })
      onUploaded(id, file.name)
    } catch (err) {
      setProblem(
        isAppError(err) ? err.message : "The upload did not go through."
      )
    } finally {
      onTokenUsed()
      setBusy(false)
      if (input.current) input.current.value = ""
    }
  }

  const choose = (
    <Button size="sm" loading={busy} onClick={() => input.current?.click()}>
      {fileId ? "Replace" : "Choose file"}
    </Button>
  )
  return (
    <Field
      label="Authorisation letter"
      htmlFor="letter"
      error={problem ?? error}
    >
      <input
        ref={input}
        id="letter"
        type="file"
        accept="application/pdf"
        hidden
        onChange={(e) => void onPick(e.target.files?.[0])}
      />
      {fileId ? (
        <div className="file">
          <span className="file__ic">PDF</span>
          <div>
            <b>{fileName ?? "Authorisation letter"}</b>
            <span>Attached</span>
          </div>
          {choose}
        </div>
      ) : (
        <div className="drop">
          <span className="drop__ic">
            <Icon name="upload" />
          </span>
          <div>
            <b>Add the letter</b>
            <span>PDF, up to 10 MB.</span>
          </div>
          {choose}
        </div>
      )}
    </Field>
  )
}
