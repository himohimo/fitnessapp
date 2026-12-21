import { formatClock } from '../lib/util'

interface Props {
  remainingMs: number
  totalMs: number
}

export function RestRing({ remainingMs, totalMs }: Props) {
  const r = 88
  const c = 2 * Math.PI * r
  const frac = totalMs > 0 ? Math.min(1, Math.max(0, remainingMs / totalMs)) : 0
  const urgent = remainingMs <= 3500
  return (
    <div className={'ring' + (urgent ? ' ring-urgent' : '')} role="timer" aria-live="off">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <circle className="ring-track" cx="100" cy="100" r={r} />
        <circle
          className="ring-bar"
          cx="100"
          cy="100"
          r={r}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          transform="rotate(-90 100 100)"
        />
      </svg>
      <div className="ring-center">
        <div className="ring-label">Rest</div>
        <div className="ring-time">{formatClock(Math.ceil(remainingMs / 1000))}</div>
      </div>
    </div>
  )
}
