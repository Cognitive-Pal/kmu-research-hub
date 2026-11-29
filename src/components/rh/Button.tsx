import { Link } from "@tanstack/react-router"
import { Icon } from "./Icon"
import { cx } from "./cx"
import type { ComponentProps } from "react"
import type { LinkOptions } from "@tanstack/react-router"
import type { IconName } from "./icon-paths"

export type ButtonProps = ComponentProps<"button"> & {
  variant?: "primary" | "secondary" | "quiet" | "link" | "danger"
  size?: "sm" | "md" | "lg"
  icon?: IconName
  iconRight?: IconName
  loading?: boolean
  block?: boolean
  iconOnly?: boolean
  /** Renders a router link styled as a button. */
  link?: LinkOptions
  /** Renders a plain anchor styled as a button (outside URLs, file downloads). */
  href?: string
}

export function Button({
  variant = "secondary",
  size = "md",
  icon,
  iconRight,
  loading,
  block,
  iconOnly,
  link,
  href,
  className,
  children,
  type = "button",
  disabled,
  ...rest
}: ButtonProps) {
  const cls = cx(
    "rh-btn",
    `rh-btn--${variant}`,
    size !== "md" && `rh-btn--${size}`,
    block && "rh-btn--block",
    iconOnly && "rh-iconbtn",
    className
  )
  const content = (
    <>
      {loading ? (
        <span className="rh-btn__spin" aria-hidden="true" />
      ) : icon ? (
        <Icon name={icon} />
      ) : null}
      {iconOnly ? <span className="rh-sr">{children}</span> : children}
      {iconRight && !loading ? <Icon name={iconRight} /> : null}
    </>
  )
  if (link)
    return (
      <Link {...link} className={cls}>
        {content}
      </Link>
    )
  if (href)
    return (
      <a href={href} className={cls}>
        {content}
      </a>
    )
  return (
    <button
      type={type}
      className={cls}
      disabled={disabled || loading}
      aria-busy={loading ? "true" : undefined}
      {...rest}
    >
      {content}
    </button>
  )
}
