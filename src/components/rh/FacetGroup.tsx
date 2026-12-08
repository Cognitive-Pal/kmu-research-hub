import { useState } from "react"
import { Checkbox } from "./Checkbox"
import { Icon } from "./Icon"
import { SkelFill, SkelText } from "./Skeleton"

export type FacetGroupProps = {
  title: string
  options: Array<{ label: string; count: number; checked?: boolean }>
  open?: boolean
  limit?: number
  onChange?: (label: string, checked: boolean) => void
}

export function FacetGroup({
  title,
  options,
  open: startOpen = true,
  limit = 5,
  onChange,
}: FacetGroupProps) {
  const [open, setOpen] = useState(startOpen)
  const [all, setAll] = useState(false)
  const shown = all ? options : options.slice(0, limit)
  return (
    <div className="rh-facet" data-open={String(open)}>
      <button
        className="rh-facet__head"
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {title}
        <Icon name="chevron-down" />
      </button>
      {open ? (
        <div className="rh-facet__list">
          {shown.map((o) => (
            <div className="rh-facet__opt" key={o.label}>
              <Checkbox
                label={o.label}
                checked={o.checked}
                onChange={(c) => onChange?.(o.label, c)}
              />
              <span className="rh-facet__count">
                {o.count.toLocaleString("en-US")}
              </span>
            </div>
          ))}
          {options.length > limit ? (
            <button
              className="rh-facet__more"
              type="button"
              onClick={() => setAll(!all)}
            >
              {all ? "Show fewer" : `Show ${options.length - limit} more`}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

/** A facet while loading: its title and sample options of usual length. */
export function FacetGroupSkeleton({
  title,
  options,
}: {
  title: string
  options: Array<string>
}) {
  return (
    <div className="rh-facet" data-open="true">
      <span className="rh-facet__head">
        {title}
        <Icon name="chevron-down" />
      </span>
      <div className="rh-facet__list">
        {options.map((label) => (
          <div className="rh-facet__opt" key={label}>
            <SkelFill>
              <Checkbox label={label} checked={false} />
            </SkelFill>
            <span className="rh-facet__count">
              <SkelText>12</SkelText>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
