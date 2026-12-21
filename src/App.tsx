import { useCallback, useEffect, useMemo, useReducer, useState } from 'react'
import { PRESET_EXERCISES } from './data/exercises'
import { load, save, useStored } from './lib/storage'
import { unlockAudio } from './lib/alerts'
import { uid } from './lib/util'
import { Builder } from './screens/Builder'
import { History } from './screens/History'
import { Workout } from './screens/Workout'
import { createWorkout, workoutReducer, type Action, type WorkoutState } from './workout/engine'
import type { CompletedSession, Exercise, Plan, Routine, Settings } from './types'

type Tab = 'build' | 'history'

type ActiveAction = Action | { type: 'start'; plan: Plan; now: number } | { type: 'clear' }

function activeReducer(s: WorkoutState | null, a: ActiveAction): WorkoutState | null {
  if (a.type === 'start') return createWorkout(uid(), a.plan, a.now)
  if (a.type === 'clear') return null
  return s ? workoutReducer(s, a) : s
}

const EMPTY_PLAN: Plan = { items: [], restBetweenExercisesSec: 120 }

export default function App() {
  const [tab, setTab] = useState<Tab>('build')
  const [settings, setSettings] = useStored<Settings>('settings', { unit: 'kg', sound: true, vibrate: true })
  const [plan, setPlan] = useStored<Plan>('plan', EMPTY_PLAN)
  const [customExercises, setCustomExercises] = useStored<Exercise[]>('customExercises', [])
  const [routines, setRoutines] = useStored<Routine[]>('routines', [])
  const [history, setHistory] = useStored<CompletedSession[]>('history', [])

  // The running workout survives reloads / the phone killing the tab: timers are absolute timestamps.
  const [active, dispatchActive] = useReducer(activeReducer, null, () => load<WorkoutState | null>('active', null))
  useEffect(() => save('active', active), [active])
  const dispatch = useCallback((a: Action) => dispatchActive(a), [])

  const library = useMemo(() => [...PRESET_EXERCISES, ...customExercises], [customExercises])

  const start = () => {
    unlockAudio()
    dispatchActive({ type: 'start', plan, now: Date.now() })
  }

  const saveWorkout = () => {
    if (!active) return
    if (active.logs.length) {
      setHistory((h) => [
        ...h,
        { id: active.id, startedAt: active.startedAt, endedAt: active.logs.at(-1)!.at, unit: settings.unit, logs: active.logs },
      ])
    }
    dispatchActive({ type: 'clear' })
    setTab('history')
  }

  if (active) {
    return (
      <div className="app">
        <Workout
          state={active}
          dispatch={dispatch}
          settings={settings}
          onSave={saveWorkout}
          onDiscard={() => dispatchActive({ type: 'clear' })}
        />
      </div>
    )
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">Setwise</div>
        <nav className="tabs">
          <button type="button" className={tab === 'build' ? 'on' : ''} onClick={() => setTab('build')}>
            Workout
          </button>
          <button type="button" className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>
            History
          </button>
        </nav>
        <div className="settings">
          <button
            type="button"
            className="btn-toggle"
            aria-label="Weight unit"
            onClick={() => setSettings((s) => ({ ...s, unit: s.unit === 'kg' ? 'lb' : 'kg' }))}
          >
            {settings.unit}
          </button>
          <button
            type="button"
            className={'btn-toggle' + (settings.sound ? ' on' : '')}
            aria-pressed={settings.sound}
            aria-label="Sound"
            onClick={() => {
              unlockAudio()
              setSettings((s) => ({ ...s, sound: !s.sound }))
            }}
          >
            {settings.sound ? '🔊' : '🔇'}
          </button>
        </div>
      </header>

      {tab === 'build' ? (
        <Builder
          plan={plan}
          setPlan={setPlan}
          library={library}
          onAddCustom={(e) => setCustomExercises((c) => [...c, e])}
          routines={routines}
          setRoutines={setRoutines}
          settings={settings}
          onStart={start}
        />
      ) : (
        <History history={history} onDelete={(id) => setHistory((h) => h.filter((s) => s.id !== id))} />
      )}
    </div>
  )
}
