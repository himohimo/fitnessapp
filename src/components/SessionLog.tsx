import type { SetLog, Unit } from '../types'
import { formatWeight } from '../lib/util'
import { groupLogs, setLabel } from '../workout/logs'

interface Props {
  logs: SetLog[]
  unit: Unit
  selected?: number
  onSelect?: (index: number) => void
}

/** Sets done so far, grouped by exercise. Tap a set to edit it when `onSelect` is given. */
export function SessionLog({ logs, unit, selected, onSelect }: Props) {
  if (!logs.length) return null
  return (
    <div className="session-log">
      {groupLogs(logs).map((g) => {
        const reps = g.entries.reduce((n, e) => n + e.log.reps, 0)
        const volume = g.entries.reduce((n, e) => n + e.log.reps * (e.log.weight ?? 0), 0)
        return (
          <div key={g.itemId} className="log-group">
            <div className="log-group-head">
              <span>{g.name}</span>
              <span className="muted">
                {reps} reps{g.weighted && volume > 0 ? ` · ${formatWeight(volume)} ${unit}` : ''}
              </span>
            </div>
            <div className="chips chips-small">
              {g.entries.map(({ log, index }) =>
                onSelect ? (
                  <button
                    type="button"
                    key={index}
                    className={'chip' + (selected === index ? ' chip-on' : '')}
                    onClick={() => onSelect(index)}
                  >
                    {setLabel(log)}
                  </button>
                ) : (
                  <span key={index} className="chip chip-static">
                    {setLabel(log)}
                  </span>
                ),
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
