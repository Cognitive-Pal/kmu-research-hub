import { Icon } from "./Icon"

/** A chip in an input box: its name opens it for correction, the cross removes it. */
export function EditableTag({
  name,
  retired,
  onEdit,
  onRemove,
}: {
  name: string
  retired?: boolean
  onEdit: () => void
  onRemove: () => void
}) {
  return (
    // Pressing a chip keeps the focus in the input, so nothing moves before the click lands.
    <span
      className="rh-tag"
      data-retired={retired || undefined}
      onMouseDown={(e) => e.preventDefault()}
    >
      <button
        type="button"
        className="rh-tag__edit"
        aria-label={`Edit ${name}`}
        onClick={onEdit}
      >
        <span>{name}</span>
        <Icon name="edit" />
      </button>
      <button type="button" aria-label={`Remove ${name}`} onClick={onRemove}>
        <Icon name="x" />
      </button>
    </span>
  )
}
