import { Combobox as BaseCombobox } from "@base-ui/react/combobox"
import { Icon } from "./Icon"
import { cx } from "./cx"

export type ComboboxOption = {
  value: string
  label: string
  /** More words to match when searching, such as a city. */
  keywords?: string
  /** A second, quieter line under the label. */
  description?: string
}

const fold = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

/** Every word typed must appear somewhere in the label or keywords, in any order. */
function matches(o: ComboboxOption, query: string) {
  const haystack = fold(`${o.label} ${o.keywords ?? ""}`)
  return fold(query)
    .split(/[\s,]+/)
    .every((word) => haystack.includes(word))
}

export type ComboboxProps = {
  options: Array<ComboboxOption>
  placeholder?: string
  value?: string
  onValueChange?: (value: string) => void
  /** Shown in the list when nothing matches what was typed. */
  empty?: string
  /**
   * Searching happens elsewhere (on the server): each change of the typed text comes here and
   * `options` are shown as given, unfiltered.
   */
  onSearch?: (text: string) => void
  /** A line under the options, such as "Showing 20 of 279". */
  footer?: string
  /** Goes on the text input, so a `<Field htmlFor>` label names it. */
  id?: string
  /** Submits the value with a native form through a hidden input. */
  name?: string
  disabled?: boolean
  className?: string
  "aria-label"?: string
  "aria-invalid"?: boolean | "true" | "false"
  "aria-describedby"?: string
}

/**
 * A Select you can type into: the list narrows to the options that hold every word typed.
 * For long lists such as institutes. An empty value shows the placeholder.
 */
export function Combobox({
  options,
  placeholder,
  value,
  onValueChange,
  empty = "Nothing matches.",
  onSearch,
  footer,
  id,
  name,
  disabled,
  className,
  ...aria
}: ComboboxProps) {
  const selected = options.find((o) => o.value === value) ?? null
  return (
    <BaseCombobox.Root
      items={options}
      value={selected}
      onValueChange={(o: ComboboxOption | null) =>
        onValueChange?.(o?.value ?? "")
      }
      filter={onSearch ? null : matches}
      onInputValueChange={
        onSearch ? (text: string) => onSearch(text) : undefined
      }
      itemToStringLabel={(o: ComboboxOption) => o.label}
      itemToStringValue={(o: ComboboxOption) => o.value}
      isItemEqualToValue={(a: ComboboxOption, b: ComboboxOption) =>
        a.value === b.value
      }
      name={name}
      disabled={disabled}
    >
      <BaseCombobox.InputGroup className={cx("rh-select rh-combo", className)}>
        <BaseCombobox.Input
          id={id}
          className="rh-combo__input"
          placeholder={placeholder ?? "Type to search"}
          {...aria}
        />
        <BaseCombobox.Trigger
          className="rh-select__icon rh-combo__trigger"
          aria-label="Show all options"
        >
          <Icon name="chevron-down" />
        </BaseCombobox.Trigger>
      </BaseCombobox.InputGroup>
      <BaseCombobox.Portal>
        <BaseCombobox.Positioner className="rh-select-pos" sideOffset={6}>
          <BaseCombobox.Popup className="rh-select-pop">
            <BaseCombobox.Empty className="rh-combo__empty">
              {empty}
            </BaseCombobox.Empty>
            <BaseCombobox.List className="rh-select-list">
              {(o: ComboboxOption) => (
                <BaseCombobox.Item
                  key={o.value}
                  value={o}
                  className="rh-select-item"
                >
                  <span className="rh-combo__opt">
                    {o.label}
                    {o.description ? (
                      <span className="rh-combo__desc">{o.description}</span>
                    ) : null}
                  </span>
                  <BaseCombobox.ItemIndicator className="rh-select-item__check">
                    <Icon name="check" />
                  </BaseCombobox.ItemIndicator>
                </BaseCombobox.Item>
              )}
            </BaseCombobox.List>
            {footer ? <p className="rh-combo__foot">{footer}</p> : null}
          </BaseCombobox.Popup>
        </BaseCombobox.Positioner>
      </BaseCombobox.Portal>
    </BaseCombobox.Root>
  )
}
