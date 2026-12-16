import { Select as BaseSelect } from "@base-ui/react/select"
import { Icon } from "./Icon"
import { cx } from "./cx"

export type SelectOption = string | { value: string; label: string }

export type SelectProps = {
  options: Array<SelectOption>
  placeholder?: string
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** Goes on the trigger button, so a `<Field htmlFor>` label names it. */
  id?: string
  /** Submits the value with a native form through a hidden input. */
  name?: string
  disabled?: boolean
  className?: string
  "aria-label"?: string
  "aria-invalid"?: boolean | "true" | "false"
  "aria-describedby"?: string
}

/** Base UI's empty value is null: an option such as "All actions" needs it to show and tick when chosen. */
const toItem = (o: SelectOption) => {
  const { value, label } = typeof o === "string" ? { value: o, label: o } : o
  return { value: value || null, label }
}

/** A styled listbox (Base UI). An empty value shows the option for it, or the placeholder. */
export function Select({
  options,
  placeholder,
  value,
  defaultValue,
  onValueChange,
  id,
  name,
  disabled,
  className,
  ...aria
}: SelectProps) {
  const items = options.map(toItem)
  const controlled = value !== undefined
  return (
    <BaseSelect.Root
      items={items}
      name={name}
      disabled={disabled}
      {...(controlled
        ? { value: value || null }
        : { defaultValue: defaultValue || null })}
      onValueChange={(v) => onValueChange?.(v ?? "")}
    >
      <BaseSelect.Trigger
        id={id}
        className={cx("rh-select", className)}
        {...aria}
      >
        <BaseSelect.Value
          className="rh-select__value"
          placeholder={placeholder ?? "Choose"}
        />
        <BaseSelect.Icon className="rh-select__icon">
          <Icon name="chevron-down" />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner
          className="rh-select-pos"
          sideOffset={6}
          alignItemWithTrigger={false}
        >
          <BaseSelect.Popup className="rh-select-pop">
            <BaseSelect.List className="rh-select-list">
              {items.map((o) => (
                <BaseSelect.Item
                  key={o.value ?? ""}
                  value={o.value}
                  className="rh-select-item"
                >
                  <BaseSelect.ItemText>{o.label}</BaseSelect.ItemText>
                  <BaseSelect.ItemIndicator className="rh-select-item__check">
                    <Icon name="check" />
                  </BaseSelect.ItemIndicator>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  )
}
