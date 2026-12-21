import { useMemo, useState } from 'react'
import { Stepper } from '../components/Stepper'
import { AREA_LABELS, PATTERN_AREAS, PATTERNS, groupLibrary } from '../data/exercises'
import { useStored } from '../lib/storage'
import { totalPlannedSets } from '../workout/engine'
import { formatRest, formatWeight, uid } from '../lib/util'
import type { Area, Exercise, Pattern, Plan, PlanItem, Routine, Settings } from '../types'

const REST_PRESETS = [30, 45, 60, 90, 120, 180]

interface Props {
  plan: Plan
  setPlan: (p: Plan | ((p: Plan) => Plan)) => void
  library: Exercise[]
  onAddCustom: (e: Exercise) => void
  routines: Routine[]
  setRoutines: (r: Routine[] | ((r: Routine[]) => Routine[])) => void
  settings: Settings
  onStart: () => void
}

export function Builder({ plan, setPlan, library, onAddCustom, routines, setRoutines, settings, onStart }: Props) {
  const [query, setQuery] = useState('')
  const [savingName, setSavingName] = useState<string | null>(null)
  const [patternFilter, setPatternFilter] = useStored<Pattern | 'all'>('libraryFilter', 'all')
  /** Group for a new custom exercise, as "pattern:area", or '' for "My exercises". */
  const [customGroup, setCustomGroup] = useState('')
  const weightStep = settings.unit === 'kg' ? 2.5 : 5

  // A search looks across every group; otherwise the Push/Pull/Core tab narrows the list.
  const sections = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = q
      ? library.filter((e) => e.name.toLowerCase().includes(q))
      : library.filter((e) => patternFilter === 'all' || e.pattern === patternFilter || !e.pattern)
    return groupLibrary(list)
  }, [library, query, patternFilter])
  const exact = library.some((e) => e.name.toLowerCase() === query.trim().toLowerCase())

  const countInPlan = (exId: string) => plan.items.filter((i) => i.exerciseId === exId).length

  const addExercise = (ex: Exercise) => {
    const last = plan.items.at(-1)
    const item: PlanItem = {
      id: uid(),
      exerciseId: ex.id,
      name: ex.name,
      weighted: ex.weighted,
      sets: last?.sets ?? 3,
      targetReps: ex.weighted ? 8 : 10,
      weight: ex.weighted ? (settings.unit === 'kg' ? 20 : 45) : 0,
      restSec: last?.restSec ?? 60,
    }
    setPlan((p) => ({ ...p, items: [...p.items, item] }))
  }

  const addCustom = (weighted: boolean) => {
    const name = query.trim()
    if (!name) return
    const [pattern, area] = customGroup ? (customGroup.split(':') as [Pattern, Area]) : []
    const ex: Exercise = { id: 'c-' + uid(), name, weighted, pattern, area, custom: true }
    onAddCustom(ex)
    addExercise(ex)
    setQuery('')
  }

  const updateItem = (id: string, patch: Partial<PlanItem>) =>
    setPlan((p) => ({ ...p, items: p.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }))

  const removeItem = (id: string) => setPlan((p) => ({ ...p, items: p.items.filter((i) => i.id !== id) }))

  const moveItem = (idx: number, dir: -1 | 1) =>
    setPlan((p) => {
      const items = p.items.slice()
      const j = idx + dir
      if (j < 0 || j >= items.length) return p
      ;[items[idx], items[j]] = [items[j], items[idx]]
      return { ...p, items }
    })

  const loadRoutine = (r: Routine) => {
    if (plan.items.length && !confirm(`Replace the current plan with "${r.name}"?`)) return
    setPlan({ ...structuredClone(r.plan), items: r.plan.items.map((i) => ({ ...i, id: uid() })) })
  }

  const saveRoutine = () => {
    const name = savingName?.trim()
    if (!name) return
    setRoutines((rs) => [...rs.filter((r) => r.name !== name), { id: uid(), name, plan: structuredClone(plan) }])
    setSavingName(null)
  }

  const totalSets = totalPlannedSets(plan)

  return (
    <div className="builder">
      <section className="panel library">
        {routines.length > 0 && (
          <>
            <h2>Routines</h2>
            <div className="chips">
              {routines.map((r) => (
                <span key={r.id} className="chip chip-routine">
                  <button type="button" onClick={() => loadRoutine(r)}>
                    {r.name}
                  </button>
                  <button
                    type="button"
                    className="chip-x"
                    aria-label={`Delete routine ${r.name}`}
                    onClick={() => confirm(`Delete routine "${r.name}"?`) && setRoutines((rs) => rs.filter((x) => x.id !== r.id))}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </>
        )}

        <h2>Add exercises</h2>
        <input
          className="search"
          type="search"
          placeholder="Find or create an exercise…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {!query.trim() && (
          <div className="segmented" role="tablist" aria-label="Exercise group">
            {[{ id: 'all' as const, label: 'All' }, ...PATTERNS].map((p) => (
              <button
                type="button"
                role="tab"
                key={p.id}
                aria-selected={patternFilter === p.id}
                className={patternFilter === p.id ? 'on' : ''}
                onClick={() => setPatternFilter(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}

        {sections.map((sec) => (
          <div key={sec.pattern ?? 'mine'} className="lib-section">
            {(patternFilter === 'all' || query.trim() || !sec.pattern) && (
              <h3 className="lib-pattern">{sec.pattern ? PATTERNS.find((p) => p.id === sec.pattern)?.label : 'My exercises'}</h3>
            )}
            {sec.areas.map(({ area, exercises }) => (
              <div key={area ?? 'none'} className="lib-area">
                {area && <div className="lib-area-label">{AREA_LABELS[area]}</div>}
                <div className="chips">
                  {exercises.map((ex) => {
                    const n = countInPlan(ex.id)
                    return (
                      <button type="button" key={ex.id} className={'chip' + (n ? ' chip-on' : '')} onClick={() => addExercise(ex)}>
                        + {ex.name}
                        {ex.weighted && <span className="chip-tag">wt</span>}
                        {n > 0 && <span className="chip-count">{n}</span>}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        ))}
        {query.trim() && sections.length === 0 && <p className="muted lib-none">No match — create it:</p>}

        {query.trim() && !exact && (
          <div className="custom-add">
            <select className="group-select" aria-label="Group for new exercise" value={customGroup} onChange={(e) => setCustomGroup(e.target.value)}>
              <option value="">My exercises</option>
              {PATTERNS.map((p) => (
                <optgroup key={p.id} label={p.label}>
                  {PATTERN_AREAS[p.id].map((a) => (
                    <option key={a} value={`${p.id}:${a}`}>
                      {p.label} · {AREA_LABELS[a]}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <button type="button" className="btn" onClick={() => addCustom(false)}>
              + “{query.trim()}” (reps)
            </button>
            <button type="button" className="btn" onClick={() => addCustom(true)}>
              + “{query.trim()}” (reps @ weight)
            </button>
          </div>
        )}
      </section>

      <section className="panel plan">
        <div className="plan-head">
          <h2>Workout</h2>
          {plan.items.length > 0 && (
            <div className="plan-actions">
              {savingName === null ? (
                <>
                  <button type="button" className="btn-link" onClick={() => setSavingName('')}>
                    Save as routine
                  </button>
                  <button
                    type="button"
                    className="btn-link danger"
                    onClick={() => confirm('Clear all exercises?') && setPlan((p) => ({ ...p, items: [] }))}
                  >
                    Clear
                  </button>
                </>
              ) : (
                <form
                  className="save-routine"
                  onSubmit={(e) => {
                    e.preventDefault()
                    saveRoutine()
                  }}
                >
                  <input autoFocus placeholder="Routine name" value={savingName} onChange={(e) => setSavingName(e.target.value)} />
                  <button type="submit" className="btn" disabled={!savingName.trim()}>
                    Save
                  </button>
                  <button type="button" className="btn-link" onClick={() => setSavingName(null)}>
                    Cancel
                  </button>
                </form>
              )}
            </div>
          )}
        </div>

        {plan.items.length === 0 && <p className="empty">Tap an exercise to add it. Add as many as you like — they run in order.</p>}

        <ol className="plan-list">
          {plan.items.map((item, idx) => (
            <li key={item.id} className="plan-item">
              <div className="plan-item-head">
                <span className="plan-item-num">{idx + 1}</span>
                <span className="plan-item-name">{item.name}</span>
                <button type="button" className="btn-icon" aria-label="Move up" disabled={idx === 0} onClick={() => moveItem(idx, -1)}>
                  ↑
                </button>
                <button
                  type="button"
                  className="btn-icon"
                  aria-label="Move down"
                  disabled={idx === plan.items.length - 1}
                  onClick={() => moveItem(idx, 1)}
                >
                  ↓
                </button>
                <button type="button" className="btn-icon danger" aria-label={`Remove ${item.name}`} onClick={() => removeItem(item.id)}>
                  ×
                </button>
              </div>
              <Stepper label="Sets" value={item.sets} min={1} max={50} onChange={(sets) => updateItem(item.id, { sets })} />
              <Stepper
                label="Target reps"
                value={item.targetReps}
                min={0}
                max={999}
                onChange={(targetReps) => updateItem(item.id, { targetReps })}
              />
              {item.weighted && (
                <Stepper
                  label="Weight"
                  value={item.weight}
                  step={weightStep}
                  max={2000}
                  format={formatWeight}
                  suffix={settings.unit}
                  onChange={(weight) => updateItem(item.id, { weight })}
                />
              )}
              <Stepper
                label="Rest between sets"
                value={item.restSec}
                step={15}
                max={1800}
                format={formatRest}
                onChange={(restSec) => updateItem(item.id, { restSec })}
              />
              <div className="chips chips-small">
                {REST_PRESETS.map((s) => (
                  <button
                    type="button"
                    key={s}
                    className={'chip' + (item.restSec === s ? ' chip-on' : '')}
                    onClick={() => updateItem(item.id, { restSec: s })}
                  >
                    {formatRest(s)}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ol>

        {plan.items.length > 1 && (
          <div className="between">
            <Stepper
              label="Rest between exercises"
              value={plan.restBetweenExercisesSec}
              step={15}
              max={1800}
              format={formatRest}
              onChange={(restBetweenExercisesSec) => setPlan((p) => ({ ...p, restBetweenExercisesSec }))}
            />
          </div>
        )}
      </section>

      <div className="start-bar">
        <button type="button" className="btn-primary btn-start" disabled={!plan.items.length} onClick={onStart}>
          Start workout
          {plan.items.length > 0 && (
            <small>
              {plan.items.length} exercise{plan.items.length === 1 ? '' : 's'} · {totalSets} set{totalSets === 1 ? '' : 's'}
            </small>
          )}
        </button>
      </div>
    </div>
  )
}
