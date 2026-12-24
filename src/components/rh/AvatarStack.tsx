import { Avatar } from "./Avatar"
import { SkelFill } from "./Skeleton"
import { cx } from "./cx"

export type AvatarStackProps = {
  names: Array<string>
  max?: number
  size?: "sm" | "lg"
  className?: string
}

export function AvatarStack({
  names,
  max = 3,
  size,
  className,
}: AvatarStackProps) {
  const rest = names.length - max
  return (
    <SkelFill>
      <span
        className={cx("rh-astack", size && `rh-astack--${size}`, className)}
        aria-label={names.join(", ")}
      >
        {names.slice(0, max).map((n) => (
          <Avatar key={n} name={n} size={size} />
        ))}
        {rest > 0 ? (
          <span
            className={cx(
              "rh-avatar",
              "rh-avatar--t3",
              size && `rh-avatar--${size}`
            )}
          >
            +{rest}
          </span>
        ) : null}
      </span>
    </SkelFill>
  )
}
