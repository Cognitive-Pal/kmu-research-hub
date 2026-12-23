import { ScrollArea } from "@/components/ui/scroll-area"
import type { ReactNode } from "react"

/**
 * The filter column of the library and the people directory: it stays in view while the
 * results scroll, its heading stays put and the filters scroll inside it when they are long.
 */
export function FilterPane({
  label,
  heading,
  children,
}: {
  label?: string
  heading: ReactNode
  children: ReactNode
}) {
  return (
    <aside className="lib-side" aria-label={label}>
      <div className="lib-side__title">{heading}</div>
      <ScrollArea
        className="lib-side__scroll"
        viewport={{ className: "lib-side__viewport" }}
      >
        <div className="lib-side__facets">{children}</div>
      </ScrollArea>
    </aside>
  )
}
