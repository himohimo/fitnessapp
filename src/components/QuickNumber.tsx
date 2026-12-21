import { useState } from 'react'
import { clamp, formatWeight } from '../lib/util'

interface Props {
  label: string
  value: number
  onChange: (v: number) => void
  step: number
  /** How many quick-pick chips on each side of the starting value. */
  spread: number
  decimals?: boolean
  suffix?: string
  max?: number
}

/**
 * Big, thumb-friendly number entry: a large editable value with −/+ and a row of
 * one-tap chips. The chips are centred on the value the pad *opened* with, so they
 * don't shift under your finger while you tap. Remount (via key) for a new set.
 */
export function QuickNumber({ label, value, onChange, step, spread, decimals, suffix, max = 9999 }: Props) {
  const [center] = useState(value)
  const [draft, setDraft] = useState<string | null>(null)

  const commit = (v: number) => {
    if (!Number.isFinite(v)) return
    onChange(clamp(Math.round(v * 100) / 100, 0, max))
  }

  const chips: number[] = []
  for (let i = -spread; i <= spread; i++) {
    const v = Math.round((center + i * step) * 100) / 100
    if (v >= 0) chips.push(v)
  }

  const show = (v: number) => (decimals ? formatWeight(v) : String(v))

  return (
    <div className="quick">
      <div className="quick-label">{label}</div>
      <div className="quick-main">
        <button type="button" className="btn-big-round" aria-label={`Less ${label}`} onClick={() => commit(value - step)}>
          −
        </button>
        <label className="quick-value">
          <input
            type="text"
            inputMode={decimals ? 'decimal' : 'numeric'}
            aria-label={label}
            value={draft ?? show(value)}
            onFocus={(e) => {
              setDraft(show(value))
              requestAnimationFrame(() => e.target.select())
            }}
            onChange={(e) => {
              const text = e.target.value.replace(',', '.')
              setDraft(text)
              const n = Number(text)
              if (text.trim() !== '' && Number.isFinite(n)) commit(n)
            }}
            onBlur={() => setDraft(null)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
            }}
          />
          {suffix && <span className="quick-suffix">{suffix}</span>}
        </label>
        <button type="button" className="btn-big-round" aria-label={`More ${label}`} onClick={() => commit(value + step)}>
          +
        </button>
      </div>
      <div className="chips quick-chips">
        {chips.map((c) => (
          <button type="button" key={c} className={'chip' + (c === value ? ' chip-on' : '')} onClick={() => commit(c)}>
            {show(c)}
          </button>
        ))}
      </div>
    </div>
  )
}
