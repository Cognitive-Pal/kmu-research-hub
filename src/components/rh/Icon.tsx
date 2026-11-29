import { createElement } from "react"
import { ICON_PATHS } from "./icon-paths"
import { cx } from "./cx"
import type { SVGProps } from "react"
import type { IconName } from "./icon-paths"

export type { IconName }
export type IconProps = Omit<SVGProps<SVGSVGElement>, "name"> & {
  name: IconName
  size?: number
  title?: string
}

export function Icon({
  name,
  size = 20,
  title,
  className,
  ...rest
}: IconProps) {
  return (
    <svg
      className={cx("rh-icon", className)}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden={title ? undefined : "true"}
      role={title ? "img" : undefined}
      focusable="false"
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {ICON_PATHS[name].map(([tag, attrs], i) =>
        createElement(tag, { key: i, ...attrs })
      )}
    </svg>
  )
}

Icon.names = Object.keys(ICON_PATHS) as Array<IconName>
