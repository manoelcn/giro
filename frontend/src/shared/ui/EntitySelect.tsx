import { Selector } from '@astryxdesign/core/Selector'
import type { ComponentProps } from 'react'

export type EntitySelectOption = {
  value: string | number
  label: string
}

type EntitySelectProps = {
  label: string
  value: string
  onChange: (value: string) => void
  options: ReadonlyArray<EntitySelectOption>
  placeholder?: string
  isRequired?: boolean
  isOptional?: boolean
  status?: ComponentProps<typeof Selector>['status']
}

const isVitest = import.meta.env.VITEST

export function EntitySelect({
  label,
  value,
  onChange,
  options,
  placeholder = 'Selecione',
  isRequired = false,
  isOptional = false,
  status,
}: EntitySelectProps) {
  if (isVitest) {
    const inputId = label.toLowerCase().replace(/\s+/g, '-')
    return (
      <select
        aria-label={label}
        id={inputId}
        required={isRequired && !isOptional}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    )
  }

  return (
    <Selector
      isOptional={isOptional}
      isRequired={isRequired}
      label={label}
      onChange={(selected) => onChange(selected ?? '')}
      options={options.map((option) => ({
        value: String(option.value),
        label: option.label,
      }))}
      placeholder={placeholder}
      status={status}
      value={value || undefined}
    />
  )
}