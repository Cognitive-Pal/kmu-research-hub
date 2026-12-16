import { useState } from "react"
import { Button, Dialog, Field, Notice, TextInput } from "@/components/rh"
import { tagAddInput } from "@/domain/tags"
import { formError } from "@/lib/form-error"
import { issuesByPath } from "@/lib/zod-issues"
import { useAddTag, useRenameTag } from "./tags.mutations"
import type { TagKind } from "@/domain/tags"
import type { FormEvent } from "react"
import type { TagRow } from "./tags.queries"

/** Adds a catalogue entry, or renames one. */
export function TagNameDialog({
  kind,
  tag,
  onClose,
}: {
  kind: TagKind
  /** Null to add a new entry. */
  tag: TagRow | null
  onClose: () => void
}) {
  const [name, setName] = useState(tag?.name ?? "")
  const [error, setError] = useState<string | undefined>()
  const [notice, setNotice] = useState<string | null>(null)
  const add = useAddTag()
  const rename = useRenameTag()

  async function submit(e: FormEvent) {
    e.preventDefault()
    setNotice(null)
    const r = tagAddInput.safeParse({ kind, name })
    if (!r.success) return setError(issuesByPath(r.error).name)
    setError(undefined)
    try {
      if (tag) await rename.mutateAsync({ id: tag.id, name: r.data.name })
      else await add.mutateAsync(r.data)
      onClose()
    } catch (err) {
      const failed = formError(err)
      setError(failed.issues.name)
      setNotice(failed.notice)
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={tag ? `Rename ${tag.name}` : `Add ${ADD[kind]}`}
      size="md"
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            type="submit"
            form="tag-name"
            loading={add.isPending || rename.isPending}
          >
            {tag ? "Rename" : "Add"}
          </Button>
        </>
      }
    >
      <form id="tag-name" className="dialog-form" onSubmit={submit} noValidate>
        {notice ? <Notice tone="blocked">{notice}</Notice> : null}
        <Field
          label="Name"
          htmlFor="tag-name-input"
          error={error}
          hint={
            tag
              ? "Everyone who picked this sees the new name."
              : "Students and supervisors can pick it at once."
          }
        >
          <TextInput
            id="tag-name-input"
            value={name}
            invalid={Boolean(error)}
            aria-describedby={
              error ? "tag-name-input-err" : "tag-name-input-hint"
            }
            onChange={(e) => {
              setName(e.target.value)
              setError(undefined)
            }}
          />
        </Field>
      </form>
    </Dialog>
  )
}

const ADD: Record<TagKind, string> = {
  interest: "an interest",
  skill: "a skill",
}
