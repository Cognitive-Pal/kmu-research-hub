import { cx } from "./cx"

export type AvatarProps = {
  name: string
  size?: "sm" | "lg"
  className?: string
}

const initials = (name: string) => {
  const [first = "", second = ""] = name
    .replace(/^(Dr|Prof)\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
  return (first.charAt(0) + second.charAt(0)).toUpperCase()
}

/** One of four tints, stable for a given name. */
const tone = (name: string) =>
  [...name].reduce((n, ch) => (n + ch.charCodeAt(0)) % 4, 0)

export function Avatar({ name, size, className }: AvatarProps) {
  return (
    <span
      className={cx(
        "rh-avatar",
        `rh-avatar--t${tone(name)}`,
        size && `rh-avatar--${size}`,
        className
      )}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  )
}
