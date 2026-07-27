import type { ReactNode } from 'react'
import { clsx } from 'clsx'

export function SelectField({
  label,
  value,
  onChange,
  children,
  compact = false,
}: {
  label: string
  value: string | number
  onChange: (value: string) => void
  children: ReactNode
  compact?: boolean
}) {
  return (
    <label className={clsx('field', compact && 'field--compact')}>
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
    </label>
  )
}

export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: Array<{ value: T; label: string }>
  onChange: (value: T) => void
}) {
  return (
    <fieldset className="segmented-control">
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <button
          type="button"
          aria-pressed={option.value === value}
          className={option.value === value ? 'is-active' : undefined}
          onClick={() => onChange(option.value)}
          key={option.value}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  )
}

export function RangeField({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format = String,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
  format?: (value: number) => string
}) {
  return (
    <label className="range-field">
      <span>
        {label}
        <strong>{format(value)}</strong>
      </span>
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}
