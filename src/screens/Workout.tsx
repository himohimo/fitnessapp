import { useEffect, useState } from 'react'
import { QuickNumber } from '../components/QuickNumber'
import { RestRing } from '../components/RestRing'
import { SessionLog } from '../components/SessionLog'
import { cancelAlerts, isAudioReady, playTap, scheduleRestAlerts, unlockAudio, vibrate } from '../lib/alerts'
import { useNow, useWakeLock } from '../lib/hooks'
import { formatClock, formatRest, formatWeight } from '../lib/util'
import {
  completedSets,
  currentPosition,
  defaultsFor,
  totalPlannedSets,
  type Action,
  type WorkoutState,
} from '../workout/engine'
import type { Settings, SetLog, Unit } from '../types'

interface Props {
  state: WorkoutState
  dispatch: (a: Action) => void
  settings: Settings
  onSave: () => void
  onDiscard: () => void
}

export function Workout({ state, dispatch, settings, onSave, onDiscard }: Props) {
  const { plan, logs, phase } = state
  const now = useNow(phase !== 'done', 200)
  useWakeLock(phase !== 'done')

  // Which logged set the number pad is editing. Defaults to the newest set; a pick of an
  // older set only holds until another set is logged.
  const [pick, setPick] = useState<{ index: number; len: number } | null>(null)
  const selected = pick && pick.len === logs.length ? pick.index : logs.length - 1
  const setSelected = (index: number) => setPick({ index, len: logs.length })

  // Rest elapsed → straight into the next set.
  useEffect(() => {
    if (phase === 'rest' && now >= state.restEndsAt) {
      dispatch({ type: 'endRest', now: state.restEndsAt })
      if (settings.vibrate) vibrate([250, 120, 250, 120, 400])
    }
  }, [phase, now, state.restEndsAt, dispatch, settings.vibrate])

  // Beeps are pre-scheduled on the audio clock whenever the rest end time changes.
  useEffect(() => {
    if (phase === 'rest' && settings.sound) scheduleRestAlerts(state.restEndsAt)
    if (!settings.sound) cancelAlerts()
  }, [phase, state.restEndsAt, settings.sound])

  // Audio can only start from a tap (e.g. after reloading mid-rest).
  useEffect(() => {
    const onDown = () => {
      const wasReady = isAudioReady()
      unlockAudio()
      if (!wasReady && settings.sound && state.phase === 'rest') scheduleRestAlerts(state.restEndsAt)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [settings.sound, state.phase, state.restEndsAt])

  useEffect(() => () => cancelAlerts(), [])

  const pos = currentPosition(plan, logs)
  const total = totalPlannedSets(plan)
  const progress = total ? logs.length / total : 1

  const endEarly = () => {
    if (confirm('End the workout now? You can still save the sets you have done.')) {
      cancelAlerts()
      dispatch({ type: 'finish' })
    }
  }

  return (
    <div className={`workout phase-${phase}`}>
      <header className="workout-top">
        <div className="progress" aria-label={`${logs.length} of ${total} sets done`}>
          <div className="progress-bar" style={{ width: `${progress * 100}%` }} />
        </div>
        <div className="workout-top-row">
          <span className="muted">
            {logs.length}/{total} sets · {formatClock((Math.max(now, state.startedAt) - state.startedAt) / 1000)}
          </span>
          {phase !== 'done' && (
            <button type="button" className="btn-link" onClick={endEarly}>
              End workout
            </button>
          )}
        </div>
      </header>

      {phase === 'work' && pos && <WorkPhase state={state} itemIdx={pos.itemIdx} setIdx={pos.setIdx} now={now} dispatch={dispatch} unit={settings.unit} />}

      {phase === 'rest' && (
        <div className="workout-grid">
          <section className="rest-side">
            <RestRing remainingMs={Math.min(state.restDurationMs, state.restEndsAt - now)} totalMs={state.restDurationMs} />
            <div className="rest-controls">
              <button type="button" className="btn" onClick={() => dispatch({ type: 'adjustRest', deltaMs: -15_000, now: Date.now() })}>
                −15s
              </button>
              <button type="button" className="btn" onClick={() => dispatch({ type: 'adjustRest', deltaMs: 15_000, now: Date.now() })}>
                +15s
              </button>
              <button
                type="button"
                className="btn btn-accent"
                onClick={() => {
                  cancelAlerts()
                  dispatch({ type: 'endRest', now: Date.now() })
                }}
              >
                Skip rest
              </button>
            </div>
            {pos && <UpNext state={state} itemIdx={pos.itemIdx} setIdx={pos.setIdx} unit={settings.unit} />}
          </section>
          <section className="log-side">
            {logs[selected] && (
              <LogEditor key={selected} log={logs[selected]} index={selected} dispatch={dispatch} settings={settings} isLatest={selected === logs.length - 1} />
            )}
            <button
              type="button"
              className="btn-link undo"
              onClick={() => {
                cancelAlerts()
                dispatch({ type: 'undoComplete', now: Date.now() })
              }}
            >
              ↩ Oops — I wasn't done with that set
            </button>
            <SessionLog logs={logs} unit={settings.unit} selected={selected} onSelect={setSelected} />
          </section>
        </div>
      )}

      {phase === 'done' && (
        <div className="workout-grid">
          <section className="rest-side done-side">
            <h1 className="done-title">{pos ? 'Workout ended' : 'Workout complete'}</h1>
            <p className="muted">
              {logs.length} set{logs.length === 1 ? '' : 's'} · {logs.reduce((n, l) => n + l.reps, 0)} reps
            </p>
            <div className="done-actions">
              <button type="button" className="btn-primary" onClick={onSave}>
                Save workout
              </button>
              <button type="button" className="btn-link danger" onClick={() => confirm('Discard this workout?') && onDiscard()}>
                Discard
              </button>
            </div>
          </section>
          <section className="log-side">
            {logs[selected] && (
              <LogEditor key={selected} log={logs[selected]} index={selected} dispatch={dispatch} settings={settings} isLatest={selected === logs.length - 1} />
            )}
            <SessionLog logs={logs} unit={settings.unit} selected={selected} onSelect={setSelected} />
          </section>
        </div>
      )}
    </div>
  )
}

function WorkPhase({
  state,
  itemIdx,
  setIdx,
  now,
  dispatch,
  unit,
}: {
  state: WorkoutState
  itemIdx: number
  setIdx: number
  now: number
  dispatch: (a: Action) => void
  unit: Unit
}) {
  const { plan, logs } = state
  const item = plan.items[itemIdx]
  const d = defaultsFor(state, itemIdx)
  const isLastOfItem = setIdx + 1 >= item.sets
  const hasNextItem = plan.items.some((it, i) => i > itemIdx && completedSets(logs, it.id) < it.sets)
  const restAfter = !isLastOfItem ? item.restSec : hasNextItem ? plan.restBetweenExercisesSec : -1
  // Skipped exercises (sets reduced to 0) don't count towards the numbering.
  const exerciseCount = plan.items.filter((it) => it.sets > 0).length
  const exerciseNumber = plan.items.slice(0, itemIdx + 1).filter((it) => it.sets > 0).length

  return (
    <div className="workout-grid">
      <section className="work-main">
        <div className="eyebrow">
          Exercise {exerciseNumber} of {exerciseCount}
        </div>
        <h1 className="ex-name">{item.name}</h1>
        <div className="set-dots" aria-label={`Set ${setIdx + 1} of ${item.sets}`}>
          {Array.from({ length: item.sets }, (_, i) => (
            <span key={i} className={'dot' + (i < setIdx ? ' dot-done' : i === setIdx ? ' dot-current' : '')} />
          ))}
        </div>
        <div className="set-of">
          Set {setIdx + 1} <span className="muted">of {item.sets}</span>
        </div>
        <div className="target">
          {d.reps} reps{item.weighted && <> @ {formatWeight(d.weight ?? 0)} {unit}</>}
        </div>
        <div className="stopwatch" aria-label="Time on this set">
          {formatClock((now - state.setStartedAt) / 1000)}
        </div>
        <button
          type="button"
          className="btn-primary btn-done"
          onClick={() => {
            unlockAudio()
            playTap()
            dispatch({ type: 'completeSet', now: Date.now() })
          }}
        >
          Set done
          <small>{restAfter > 0 ? `rest ${formatRest(restAfter)}` : restAfter === 0 ? 'no rest' : 'finish workout'}</small>
        </button>
      </section>
      <section className="work-side">
        <div className="stepper">
          <span className="stepper-label">Sets of {item.name}</span>
          <div className="stepper-controls">
            <button
              type="button"
              className="btn-round"
              aria-label="Fewer sets"
              disabled={item.sets <= Math.max(1, setIdx + 1)}
              onClick={() => dispatch({ type: 'setSets', itemIdx, sets: item.sets - 1, now: Date.now() })}
            >
              −
            </button>
            <span className="stepper-value">{item.sets}</span>
            <button
              type="button"
              className="btn-round"
              aria-label="More sets"
              onClick={() => dispatch({ type: 'setSets', itemIdx, sets: item.sets + 1, now: Date.now() })}
            >
              +
            </button>
          </div>
        </div>
        <button
          type="button"
          className="btn-link"
          onClick={() => confirm(`Skip the rest of ${item.name}?`) && dispatch({ type: 'skipExercise', now: Date.now() })}
        >
          Skip {item.name} →
        </button>
        <SessionLog logs={logs} unit={unit} />
      </section>
    </div>
  )
}

function UpNext({ state, itemIdx, setIdx, unit }: { state: WorkoutState; itemIdx: number; setIdx: number; unit: Unit }) {
  const item = state.plan.items[itemIdx]
  const d = defaultsFor(state, itemIdx)
  return (
    <div className="up-next">
      <div className="eyebrow">Up next</div>
      <div className="up-next-name">{item.name}</div>
      <div className="muted">
        Set {setIdx + 1} of {item.sets} · {d.reps} reps{item.weighted && ` @ ${formatWeight(d.weight ?? 0)} ${unit}`}
      </div>
    </div>
  )
}

function LogEditor({
  log,
  index,
  dispatch,
  settings,
  isLatest,
}: {
  log: SetLog
  index: number
  dispatch: (a: Action) => void
  settings: Settings
  isLatest: boolean
}) {
  return (
    <div className="log-editor">
      <div className="log-editor-title">
        {isLatest ? 'How many did you do?' : 'Edit set'}
        <span className="muted">
          {' '}
          {log.name} · set {log.setNumber}
        </span>
      </div>
      <QuickNumber label="Reps" value={log.reps} step={1} spread={3} max={999} onChange={(reps) => dispatch({ type: 'updateLog', index, reps })} />
      {log.weighted && (
        <QuickNumber
          label="Weight"
          value={log.weight ?? 0}
          step={settings.unit === 'kg' ? 2.5 : 5}
          spread={2}
          decimals
          suffix={settings.unit}
          max={2000}
          onChange={(weight) => dispatch({ type: 'updateLog', index, weight })}
        />
      )}
    </div>
  )
}
