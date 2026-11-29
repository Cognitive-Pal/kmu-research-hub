import { Icon } from "./Icon"
import { cx } from "./cx"

export type ResearchIdProps = {
  value: string
  size?: "md" | "lg"
  label?: string
  copyable?: boolean
  plain?: boolean
  className?: string
}

export function ResearchId({
  value,
  size = "md",
  label,
  copyable,
  plain,
  className,
}: ResearchIdProps) {
  if (size === "lg")
    return (
      <div className={cx("rh-rid", "rh-rid--lg", className)}>
        <span className="rh-rid__label">{label ?? "Research ID"}</span>
        <span className="rh-rid__value">{value}</span>
      </div>
    )
  return (
    <span
      className={cx("rh-rid", plain && "rh-rid--plain", className)}
      title="Research ID"
    >
      {value}
      {copyable ? (
        <button
          className="rh-rid__copy"
          type="button"
          aria-label="Copy Research ID"
          onClick={() =>
            void navigator.clipboard.writeText(value).catch(() => undefined)
          }
        >
          <Icon name="copy" />
        </button>
      ) : null}
    </span>
  )
}
