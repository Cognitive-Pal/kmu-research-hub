import { Button, Person, SkelFill } from "@/components/rh"
import type { PersonCard as Card } from "@/domain/directory"

const SHOWN_TAGS = 6

/** One person in the directory: who they are, what they work on, and a way to write to them. */
export function PersonCard({
  person,
  onMessage,
}: {
  person: Card
  onMessage: () => void
}) {
  return (
    <article className="person-card" aria-label={person.name}>
      <Person
        name={person.name}
        sub={[person.line, person.institute].filter(Boolean).join(" · ")}
      />
      <dl className="person-card__tags">
        <TagRow label="Research interests" tags={person.interests} />
        <TagRow label="Skills" tags={person.skills} />
      </dl>
      <Button
        size="sm"
        icon="mail"
        aria-label={`Send a message to ${person.name}`}
        onClick={onMessage}
      >
        Send a message
      </Button>
    </article>
  )
}

/** The first tags, with the rest behind a "+N more" toggle. */
function TagRow({ label, tags }: { label: string; tags: Array<string> }) {
  const rest = tags.slice(SHOWN_TAGS)
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <TagList tags={tags.slice(0, SHOWN_TAGS)} />
        {rest.length ? (
          <details>
            <summary>+{rest.length} more</summary>
            <TagList tags={rest} />
          </details>
        ) : null}
      </dd>
    </div>
  )
}

function TagList({ tags }: { tags: Array<string> }) {
  return (
    <div className="person-card__list">
      {tags.map((t) => (
        <SkelFill key={t}>
          <span className="rh-tag rh-tag--static">{t}</span>
        </SkelFill>
      ))}
    </div>
  )
}
