import { groupLogs, setLabel } from '../workout/logs'
import { formatClock, formatWeight } from '../lib/util'
import type { CompletedSession } from '../types'

interface Props {
  history: CompletedSession[]
  onDelete: (id: string) => void
}

const dateFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export function History({ history, onDelete }: Props) {
  if (!history.length) {
    return (
      <div className="history">
        <p className="empty">No workouts yet. Finished workouts show up here.</p>
      </div>
    )
  }
  return (
    <div className="history">
      {history
        .slice()
        .sort((a, b) => b.startedAt - a.startedAt)
        .map((s) => (
          <article key={s.id} className="panel history-item">
            <header className="history-head">
              <div>
                <div className="history-date">{dateFmt.format(s.startedAt)}</div>
                <div className="muted">
                  {formatClock((s.endedAt - s.startedAt) / 1000)} · {s.logs.length} sets
                </div>
              </div>
              <button type="button" className="btn-icon danger" aria-label="Delete workout" onClick={() => confirm('Delete this workout?') && onDelete(s.id)}>
                ×
              </button>
            </header>
            {groupLogs(s.logs).map((g) => {
              const reps = g.entries.reduce((n, e) => n + e.log.reps, 0)
              const volume = g.entries.reduce((n, e) => n + e.log.reps * (e.log.weight ?? 0), 0)
              return (
                <div key={g.itemId} className="history-row">
                  <span className="history-ex">{g.name}</span>
                  <span className="history-sets">{g.entries.map((e) => setLabel(e.log)).join(', ')}</span>
                  <span className="muted history-total">
                    {g.weighted && volume > 0 ? `${formatWeight(volume)} ${s.unit}` : `${reps} reps`}
                  </span>
                </div>
              )
            })}
          </article>
        ))}
    </div>
  )
}
