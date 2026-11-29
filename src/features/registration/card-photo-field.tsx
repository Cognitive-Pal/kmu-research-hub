import { useRef, useState } from "react"
import { Button, Field, Icon } from "@/components/rh"
import { isAppError } from "@/lib/app-error"
import { uploadFile } from "@/lib/upload"

const MAX_BYTES = 5 * 1024 * 1024

export type CardPhotoFieldProps = {
  fileId: string
  onChange: (fileId: string) => void
  error?: string
}

/** Optional student card photo: uploads on choose and hands back the file id. */
export function CardPhotoField({
  fileId,
  onChange,
  error,
}: CardPhotoFieldProps) {
  const input = useRef<HTMLInputElement>(null)
  const [name, setName] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onPick(file: File | undefined) {
    if (!file) return
    setProblem(null)
    if (file.size > MAX_BYTES)
      return setProblem("This file is too big. The limit is 5 MB.")
    setBusy(true)
    try {
      onChange(await uploadFile("student-card", file))
      setName(file.name)
    } catch (err) {
      setProblem(
        isAppError(err) ? err.message : "The upload did not go through."
      )
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ""
    }
  }

  return (
    <Field
      label="Photo of your student card"
      htmlFor="cardPhoto"
      optional
      error={problem ?? error}
    >
      <div className="drop">
        <span className="drop__ic">
          <Icon name={fileId ? "check" : "upload"} />
        </span>
        <div>
          <b>{fileId ? (name ?? "Card photo added") : "Add a photo"}</b>
          <span>
            JPG, PNG or PDF, up to 5 MB. It helps your supervisor confirm you
            are their student.
          </span>
        </div>
        <input
          ref={input}
          id="cardPhoto"
          type="file"
          accept="image/jpeg,image/png,application/pdf"
          hidden
          onChange={(e) => void onPick(e.target.files?.[0])}
        />
        {fileId ? (
          <Button size="sm" variant="quiet" onClick={() => onChange("")}>
            Remove
          </Button>
        ) : (
          <Button
            size="sm"
            loading={busy}
            onClick={() => input.current?.click()}
          >
            Take photo or choose file
          </Button>
        )}
      </div>
    </Field>
  )
}
