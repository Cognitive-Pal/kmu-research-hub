import { useState } from "react"
import {
  AvatarStack,
  Button,
  Notice,
  SimilarityBadge,
  SkelText,
} from "@/components/rh"
import { formatListDate } from "@/domain/dates"
import { listNames } from "@/domain/team"
import { isAppError } from "@/lib/app-error"
import { useRespondToInvitation } from "./team.mutations"
import type { Invitation } from "./team.queries"

/** An invitation to co-author: the whole research first, then join or decline. */
export function InvitationCard({ invitation: i }: { invitation: Invitation }) {
  const respond = useRespondToInvitation()
  const [error, setError] = useState<string | null>(null)
  const [answer, setAnswer] = useState<"join" | "decline" | null>(null)

  async function go(a: "join" | "decline") {
    setError(null)
    setAnswer(a)
    try {
      await respond.mutateAsync({ memberId: i.memberId, answer: a })
    } catch (err) {
      setError(isAppError(err) ? err.message : "Something went wrong.")
    }
  }

  return (
    <article className="invite-card">
      <span className="rh-overline">
        <SkelText>{i.leadName} invited you to co-author</SkelText>
      </span>
      <p className="invite-card__title">
        <SkelText>{i.title}</SkelText>
      </p>
      {i.score !== null ? <SimilarityBadge score={i.score} /> : null}
      <div className="team-line">
        <AvatarStack names={i.team} max={4} />
        <span className="muted-s">
          <SkelText>
            {i.teamSize > 1
              ? `Team of ${i.teamSize}: ${listNames(i.team)}`
              : `Only ${listNames(i.team)} so far`}
          </SkelText>
        </span>
      </div>
      <Notice tone="info">
        You share the title, the Research ID and the thesis. You can be in only
        one active research at a time.
        {i.expiresAt
          ? ` The invitation expires ${formatListDate(i.expiresAt)}.`
          : ""}
      </Notice>
      {error ? <Notice tone="blocked">{error}</Notice> : null}
      <div className="invite-card__actions">
        <Button
          loading={respond.isPending && answer === "decline"}
          onClick={() => go("decline")}
        >
          Decline
        </Button>
        <Button
          variant="primary"
          loading={respond.isPending && answer === "join"}
          onClick={() => go("join")}
        >
          Join research
        </Button>
      </div>
    </article>
  )
}
