import { clamp } from '../lib/util'

interface Props {
  label: string
  value: number
  onChange: (v: number) => void
  step?: number
  min?: number
  max?: number
  format?: (v: number) => string
  suffix?: string
}

/** Compact −/+ row used in the workout builder. */
export function Stepper({ label, value, onChange, step = 1, min = 0, max = 9999, format = String, suffix }: Props) {
  const set = (v: number) => onChange(clamp(Math.round(v * 100) / 100, min, max))
  return (
    <div className="stepper">
      <span className="stepper-label">{label}</span>
      <div className="stepper-controls">
        <button type="button" className="btn-round" aria-label={`Decrease ${label}`} disabled={value <= min} onClick={() => set(value - step)}>
          −
        </button>
        <span className="stepper-value">
          {format(value)}
          {suffix && <small> {suffix}</small>}
        </span>
        <button type="button" className="btn-round" aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => set(value + step)}>
          +
        </button>
      </div>
    </div>
  )
}
