import './number-field.css'

interface NumberFieldProps {
  readonly label: string
  readonly value: number
  readonly onChange: (value: number) => void
}

const shortestDays = 1
const longestDays = 365

// The number in the field, or the number that the field had when it doesn't hold one yet. An empty
// field is what Nick has while he types the next number, so the count of the page keeps its value.
function daysInField(text: string, current: number): number {
  const days = Number(text)
  if (text.trim() === '' || !Number.isInteger(days)) {
    return current
  }
  return Math.min(Math.max(days, shortestDays), longestDays)
}

// A small field for a count that Nick types, like the number of days of a filter.
export function NumberField({ label, value, onChange }: NumberFieldProps) {
  return (
    <label className="number-field">
      <span className="number-field__label">{label}</span>
      <input
        className="number-field__input"
        aria-label={label}
        type="number"
        inputMode="numeric"
        min={shortestDays}
        max={longestDays}
        defaultValue={value}
        onChange={(event) => onChange(daysInField(event.target.value, value))}
      />
      <span className="number-field__unit">days</span>
    </label>
  )
}
