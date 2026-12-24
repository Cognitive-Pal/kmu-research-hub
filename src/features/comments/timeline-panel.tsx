import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import {
  Avatar,
  Button,
  Icon,
  Notice,
  Panel,
  SkelFill,
  SkelText,
  SkeletonScope,
  TextArea,
  useInSkeleton,
} from "@/components/rh"
import { formatListDate } from "@/domain/dates"
import { isAppError } from "@/lib/app-error"
import { submitOnCtrlEnter } from "@/lib/on-enter"
import { useAddComment } from "./comments.mutations"
import { timelineQuery } from "./comments.queries"
import type { TimelineEntry } from "./comments.queries"
import type { FormEvent } from "react"

const FIELD_LABEL: Record<string, string> = {
  title: "Title",
  abstract: "Abstract",
  keywords: "Keywords",
}

/** A short history of usual length, for a skeleton (oldest first, as the server sends it). */
const SAMPLE_TIMELINE: Array<TimelineEntry> = [
  "Idea saved as a draft",
  "Sent to the supervisor",
].map((text) => ({
  at: new Date(2026, 11, 5),
  who: "Research Hub",
  kind: "sample",
  text,
}))

/** History and comments in one list, newest first, with a comment box for those who may comment. */
export function TimelinePanel({
  researchId,
  canComment,
  notifyNote,
}: {
  researchId: string
  canComment: boolean
  /** Who a new comment reaches, shown next to the button. */
  notifyNote?: string
}) {
  // A page skeleton draws a sample history instead of fetching one.
  const skeleton = useInSkeleton()
  const { data: items } = useQuery({
    ...timelineQuery(researchId),
    enabled: !skeleton,
  })
  return (
    <Panel title="Activity">
      {items ? (
        <Thread items={items} />
      ) : (
        <SkeletonScope>
          <Thread items={SAMPLE_TIMELINE} />
        </SkeletonScope>
      )}
      {canComment ? (
        <CommentBox researchId={researchId} notifyNote={notifyNote} />
      ) : null}
    </Panel>
  )
}

function Thread({ items }: { items: Array<TimelineEntry> }) {
  if (!items.length) return <p className="muted-s">Nothing here yet.</p>
  return (
    <ul className="thread">
      {[...items].reverse().map((e, i) => (
        <Entry key={`${e.kind}-${i}`} entry={e} />
      ))}
    </ul>
  )
}

function Entry({ entry: e }: { entry: TimelineEntry }) {
  const comment = e.kind === "comment"
  return (
    <li>
      <SkelFill>
        <Avatar name={e.who ?? "Research Hub"} />
      </SkelFill>
      <div>
        <p className="who">
          <SkelText>{comment ? (e.who ?? "Someone") : e.text}</SkelText>
          <time>
            <SkelText>
              {e.role ? `${e.role} · ` : ""}
              {formatListDate(e.at)}
            </SkelText>
          </time>
        </p>
        {comment ? (
          <p>
            <SkelText>{e.text}</SkelText>
          </p>
        ) : null}
        {e.fields?.length ? (
          <div className="diff">
            {e.fields.map((f) => (
              <div key={f.field}>
                <b>{FIELD_LABEL[f.field] ?? f.field}:</b> <del>{f.before}</del>{" "}
                <ins>{f.after}</ins>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </li>
  )
}

function CommentBox({
  researchId,
  notifyNote,
}: {
  researchId: string
  notifyNote?: string
}) {
  const add = useAddComment()
  const [body, setBody] = useState("")
  const [error, setError] = useState<string | null>(null)
  async function post(e: FormEvent) {
    e.preventDefault()
    if (!body.trim()) return setError("Write a comment first.")
    setError(null)
    try {
      await add.mutateAsync({ researchId, body })
      setBody("")
    } catch (err) {
      setError(
        isAppError(err)
          ? (err.issues.body ?? err.message)
          : "Something went wrong. Try again."
      )
    }
  }
  return (
    <form className="reply" onSubmit={post} noValidate>
      <TextArea
        aria-label="Your comment"
        value={body}
        maxLength={2000}
        invalid={Boolean(error)}
        aria-describedby={error ? "comment-err" : undefined}
        onKeyDown={submitOnCtrlEnter}
        onChange={(e) => {
          setBody(e.target.value)
          setError(null)
        }}
        placeholder="Write a comment. Comments cannot be edited, so check before posting. Ctrl+Enter posts."
      />
      {error ? (
        <p className="rh-field__error" id="comment-err">
          <Icon name="alert" />
          {error}
        </p>
      ) : null}
      <div className="reply__foot">
        <span className="muted-s">
          {notifyNote ? <SkelText>{notifyNote}</SkelText> : null}
        </span>
        <Button
          type="submit"
          variant="primary"
          size="sm"
          loading={add.isPending}
        >
          Post comment
        </Button>
      </div>
    </form>
  )
}
