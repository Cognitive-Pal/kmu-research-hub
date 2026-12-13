import { useState } from "react"
import { Button, Field, TextArea } from "@/components/rh"
import { splitNumbers } from "@/domain/team"
import { formError } from "@/lib/form-error"
import { NumberChecks, invitable } from "./number-checks"
import { useCheckCoAuthors } from "./team.mutations"
import type { InviteCheck } from "@/domain/team"

/**
 * Co-authors on a research not saved yet: paste enrollment numbers and check them.
 * The numbers that can join go up to the form, which invites them once it saves;
 * null means numbers are typed but not checked yet.
 */
export function CoAuthorsField({
  placesLeft,
  error: checkFirst,
  onReady,
}: {
  placesLeft: number
  error?: string
  onReady: (numbers: Array<string> | null) => void
}) {
  const check = useCheckCoAuthors()
  const [text, setText] = useState("")
  const [checks, setChecks] = useState<Array<InviteCheck> | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function onCheck() {
    const numbers = splitNumbers(text)
    if (!numbers.length)
      return setError("Paste at least one enrollment number.")
    setError(null)
    try {
      const r = await check.mutateAsync({ numbers })
      setChecks(r.checks)
      onReady(r.checks.filter(invitable).map((c) => c.enrollmentNo))
    } catch (err) {
      const { issues, notice } = formError(err)
      setError(Object.values(issues)[0] ?? notice)
    }
  }

  return (
    <div className="invite-form">
      <Field
        label="Co-authors"
        htmlFor="coauthors"
        optional
        hint={`Working in a group? Paste your co-authors' enrollment numbers, one per line. Up to ${placesLeft}. They get an invitation when you save.`}
        error={error ?? checkFirst}
      >
        <TextArea
          id="coauthors"
          className="paste"
          rows={3}
          value={text}
          spellCheck={false}
          invalid={Boolean(error ?? checkFirst)}
          aria-describedby={
            (error ?? checkFirst) ? "coauthors-err" : "coauthors-hint"
          }
          onChange={(e) => {
            setText(e.target.value)
            setChecks(null)
            setError(null)
            onReady(e.target.value.trim() ? null : [])
          }}
        />
      </Field>
      {text.trim() ? (
        <div>
          <Button icon="search" onClick={onCheck} loading={check.isPending}>
            Check numbers
          </Button>
        </div>
      ) : null}
      {checks ? <NumberChecks checks={checks} /> : null}
    </div>
  )
}
