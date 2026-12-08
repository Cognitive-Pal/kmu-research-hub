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
  TextArea,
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
  const { data: items } = useQuery(timelineQuery(researchId))
  return (
    <Panel title="Activity">
      {!items ? (
        <ThreadSkeleton />
      ) : items.length ? (
        <ul className="thread">
          {[...items].reverse().map((e, i) => (
            <Entry key={`${e.kind}-${i}`} entry={e} />
          ))}
        </ul>
      ) : (
        <p className="muted-s">Nothing here yet.</p>
      )}
      {canComment ? (
        <CommentBox researchId={researchId} notifyNote={notifyNote} />
      ) : null}
    </Panel>
  )
}

/** The activity while it loads: entries of usual size. */
function ThreadSkeleton() {
  return (
    <ul className="thread">
      {["Sent to the supervisor", "Idea saved as a draft"].map((text) => (
        <li key={text}>
          <SkelFill>
            <Avatar name="Research Hub" />
          </SkelFill>
          <div>
            <p className="who">
              <SkelText>{text}</SkelText>
              <time>
                <SkelText>5 Dec 2026</SkelText>
              </time>
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}

/** The whole panel while the page loads. */
export function TimelinePanelSkeleton({
  canComment,
  notifyNote,
}: {
  canComment: boolean
  notifyNote?: string
}) {
  return (
    <Panel title="Activity">
      <ThreadSkeleton />
      {canComment ? <CommentBox researchId="" notifyNote={notifyNote} /> : null}
    </Panel>
  )
}

function Entry({ entry: e }: { entry: TimelineEntry }) {
  const comment = e.kind === "comment"
  return (
    <li>
      <Avatar name={e.who ?? "Research Hub"} />
      <div>
        <p className="who">
          {comment ? (e.who ?? "Someone") : e.text}
          <time>
            {e.role ? `${e.role} · ` : ""}
            {formatListDate(e.at)}
          </time>
        </p>
        {comment ? <p>{e.text}</p> : null}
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
        <span className="muted-s">{notifyNote ?? ""}</span>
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
