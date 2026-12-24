import { Tabs as BaseTabs } from "@base-ui/react/tabs"
import { SkelText } from "./Skeleton"
import { cx } from "./cx"
import type { ReactNode } from "react"

export type TabsProps = {
  items: Array<{ id: string; label: string; count?: ReactNode }>
  /** With `onChange` the parent owns the selection; without it this is the starting tab. */
  active?: string
  onChange?: (id: string) => void
  className?: string
  /** Names the tab strip for screen readers when no heading does. */
  label?: string
}

/** A tab strip with arrow-key navigation. Panels are up to the screen. */
export function Tabs({ items, active, onChange, className, label }: TabsProps) {
  return (
    <BaseTabs.Root
      value={onChange ? active : undefined}
      defaultValue={active ?? items[0]?.id}
      onValueChange={(id: string) => onChange?.(id)}
    >
      <BaseTabs.List className={cx("rh-tabs", className)} aria-label={label}>
        {items.map((t) => (
          <BaseTabs.Tab key={t.id} value={t.id} className="rh-tab">
            {t.label}
            {t.count !== undefined ? (
              <span className="rh-count">
                <SkelText>{t.count}</SkelText>
              </span>
            ) : null}
          </BaseTabs.Tab>
        ))}
      </BaseTabs.List>
    </BaseTabs.Root>
  )
}
