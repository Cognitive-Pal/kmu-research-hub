import { Menu } from "@base-ui/react/menu"
import { Button } from "@/components/rh"

export type RowMenuItem = { label: string; onSelect: () => void }

/** The "More" button at the end of a table row, with a short list of actions. */
export function RowMenu({
  label,
  items,
}: {
  label: string
  items: Array<RowMenuItem>
}) {
  return (
    <Menu.Root>
      <Menu.Trigger
        render={<Button size="sm" variant="quiet" icon="more" iconOnly />}
      >
        {label}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="row-menu-pos" align="end" sideOffset={4}>
          <Menu.Popup className="row-menu">
            {items.map((i) => (
              <Menu.Item
                key={i.label}
                className="row-menu__item"
                onClick={i.onSelect}
              >
                {i.label}
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
