import { useState } from "react"
import {
  Button,
  Field,
  Icon,
  Notice,
  Panel,
  SkelText,
  TextArea,
} from "@/components/rh"
import { splitNumbers } from "@/domain/team"
import { isAppError } from "@/lib/app-error"
import { submitOnCtrlEnter } from "@/lib/on-enter"
import { useCheckCoAuthors, useInviteCoAuthors } from "./team.mutations"
import type { FormEvent } from "react"
import type { InviteCheck } from "@/domain/team"
import type { TeamView } from "./team.queries"

const ICON: Record<
  InviteCheck["result"],
  ["check-circle" | "alert" | "block", string]
> = {
  ready: ["check-circle", "ok"],
  cross_institute: ["alert", "warn"],
  team_full: ["alert", "warn"],
  not_found: ["block", "bad"],
  in_other_research: ["block", "bad"],
  already_in_team: ["block", "bad"],
  is_you: ["block", "bad"],
}

const invitable = (c: InviteCheck) =>
  c.result === "ready" || c.result === "cross_institute"

/** Paste enrollment numbers, see what each one is, then invite the ones that can join. */
export function AddCoAuthors({ team }: { team: TeamView }) {
  const check = useCheckCoAuthors()
  const invite = useInviteCoAuthors()
  const [text, setText] = useState("")
  const [checks, setChecks] = useState<Array<InviteCheck> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const placesLeft = team.maxStudents - team.placesUsed
  const numbers = splitNumbers(text)
  const ready = checks?.filter(invitable) ?? []

  // A problem with the numbers shows under the box; anything else in a notice.
  const fail = (err: unknown) => {
    const issue = isAppError(err) ? Object.values(err.issues)[0] : undefined
    if (issue) return setFieldError(issue)
    setError(isAppError(err) ? err.message : "Something went wrong. Try again.")
  }

  async function onCheck(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setFieldError(null)
    if (!numbers.length)
      return setFieldError("Paste at least one enrollment number.")
    setDone(null)
    try {
      const r = await check.mutateAsync({
        researchId: team.researchId,
        numbers,
      })
      setChecks(r.checks)
    } catch (err) {
      fail(err)
    }
  }

  async function onInvite() {
    setError(null)
    try {
      const r = await invite.mutateAsync({
        researchId: team.researchId,
        numbers: ready.map((c) => c.enrollmentNo),
      })
      setDone(
        [
          r.invited ? `${r.invited} invited` : null,
          r.awaitingAdmins
            ? `${r.awaitingAdmins} waiting for both institute admins`
            : null,
        ]
          .filter(Boolean)
          .join(", ") + "."
      )
      setText("")
      setChecks(null)
    } catch (err) {
      fail(err)
    }
  }

  return (
    <Panel title="Add co-authors">
      <form className="invite-form" onSubmit={onCheck} noValidate>
        <Field
          label="Enrollment numbers"
          htmlFor="paste"
          hint={`One per line, or copy a column from Excel. ${placesLeft} ${placesLeft === 1 ? "place" : "places"} left. Ctrl+Enter checks.`}
          error={fieldError}
        >
          <TextArea
            id="paste"
            className="paste"
            value={text}
            spellCheck={false}
            invalid={Boolean(fieldError)}
            aria-describedby={fieldError ? "paste-err" : "paste-hint"}
            onKeyDown={submitOnCtrlEnter}
            onChange={(e) => {
              setText(e.target.value)
              setChecks(null)
              setFieldError(null)
            }}
          />
        </Field>
        <Button
          type="submit"
          icon="search"
          loading={check.isPending}
          disabled={placesLeft <= 0}
        >
          Check numbers
        </Button>
        {checks ? (
          <ul className="result" aria-live="polite">
            {checks.map((c) => (
              <li key={c.enrollmentNo}>
                <Icon name={ICON[c.result][0]} className={ICON[c.result][1]} />
                <span>
                  <b>{c.name ?? c.enrollmentNo}</b>
                  {c.name ? (
                    <span className="rh-mono"> · {c.enrollmentNo}</span>
                  ) : null}{" "}
                  · {c.note}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        {error ? <Notice tone="blocked">{error}</Notice> : null}
        {done ? <Notice tone="success">{done}</Notice> : null}
        {checks ? (
          <Button
            variant="primary"
            loading={invite.isPending}
            disabled={!ready.length}
            onClick={onInvite}
          >
            {ready.length === 1
              ? `Invite ${ready[0]!.name}`
              : `Invite ${ready.length} students`}
          </Button>
        ) : null}
      </form>
    </Panel>
  )
}

/** The form while it loads; it starts empty, so only the places left are unknown. */
export function AddCoAuthorsSkeleton() {
  return (
    <Panel title="Add co-authors">
      <div className="invite-form">
        <Field
          label="Enrollment numbers"
          hint={
            <>
              One per line, or copy a column from Excel.{" "}
              <SkelText>19 places left.</SkelText>
            </>
          }
        >
          <TextArea className="paste" />
        </Field>
        <Button icon="search" disabled>
          Check numbers
        </Button>
      </div>
    </Panel>
  )
}
