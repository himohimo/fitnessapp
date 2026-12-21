import type { Plan, SetLog } from '../types'

/**
 * Workout flow:
 *   work  --completeSet-->  rest  --(timer elapses | skip)-->  work  ...  --> done
 *
 * The set just completed is logged the moment "Done" is tapped, pre-filled with the
 * previous set's reps/weight (or the target), and edited during the rest that follows.
 * The current position is always derived from the plan + logs, so changing the number
 * of sets mid-workout can never leave the cursor in an invalid place.
 */
export type Phase = 'work' | 'rest' | 'done'

export interface WorkoutState {
  id: string
  startedAt: number
  plan: Plan
  logs: SetLog[]
  phase: Phase
  /** When the current set started (phase 'work'). */
  setStartedAt: number
  /** Absolute end time of the rest timer (phase 'rest'). */
  restEndsAt: number
  /** Full length of the current rest, for the progress ring. */
  restDurationMs: number
}

export interface Position {
  itemIdx: number
  /** 0-based index of the set to perform next. */
  setIdx: number
}

export type Action =
  | { type: 'completeSet'; now: number }
  | { type: 'updateLog'; index: number; reps?: number; weight?: number }
  | { type: 'adjustRest'; deltaMs: number; now: number }
  | { type: 'endRest'; now: number }
  | { type: 'setSets'; itemIdx: number; sets: number; now: number }
  | { type: 'skipExercise'; now: number }
  | { type: 'undoComplete'; now: number }
  | { type: 'finish' }

export function createWorkout(id: string, plan: Plan, now: number): WorkoutState {
  return {
    id,
    startedAt: now,
    plan: structuredClone(plan),
    logs: [],
    phase: plan.items.length ? 'work' : 'done',
    setStartedAt: now,
    restEndsAt: now,
    restDurationMs: 0,
  }
}

export function completedSets(logs: SetLog[], itemId: string): number {
  let n = 0
  for (const l of logs) if (l.itemId === itemId) n++
  return n
}

export function lastLogFor(logs: SetLog[], itemId: string): SetLog | undefined {
  for (let i = logs.length - 1; i >= 0; i--) if (logs[i].itemId === itemId) return logs[i]
  return undefined
}

/** The next set to perform, or null when every planned set is logged. */
export function currentPosition(plan: Plan, logs: SetLog[]): Position | null {
  for (let i = 0; i < plan.items.length; i++) {
    const done = completedSets(logs, plan.items[i].id)
    if (done < plan.items[i].sets) return { itemIdx: i, setIdx: done }
  }
  return null
}

export function totalPlannedSets(plan: Plan): number {
  return plan.items.reduce((n, it) => n + it.sets, 0)
}

/** Reps/weight to pre-fill for the next set of an item: carry forward what was last logged. */
export function defaultsFor(state: WorkoutState, itemIdx: number): { reps: number; weight?: number } {
  const item = state.plan.items[itemIdx]
  const prev = lastLogFor(state.logs, item.id)
  return {
    reps: prev?.reps ?? item.targetReps,
    weight: item.weighted ? (prev?.weight ?? item.weight) : undefined,
  }
}

/** After plan/log changes: if nothing is left to do, the workout is done. */
function settle(s: WorkoutState): WorkoutState {
  if (s.phase !== 'done' && !currentPosition(s.plan, s.logs)) return { ...s, phase: 'done' }
  return s
}

export function workoutReducer(s: WorkoutState, a: Action): WorkoutState {
  switch (a.type) {
    case 'completeSet': {
      if (s.phase !== 'work') return s
      const pos = currentPosition(s.plan, s.logs)
      if (!pos) return { ...s, phase: 'done' }
      const item = s.plan.items[pos.itemIdx]
      const d = defaultsFor(s, pos.itemIdx)
      const log: SetLog = {
        itemId: item.id,
        exerciseId: item.exerciseId,
        name: item.name,
        weighted: item.weighted,
        setNumber: pos.setIdx + 1,
        reps: d.reps,
        weight: d.weight,
        at: a.now,
      }
      const logs = [...s.logs, log]
      const next = currentPosition(s.plan, logs)
      if (!next) return { ...s, logs, phase: 'done' }
      const restSec = next.itemIdx === pos.itemIdx ? item.restSec : s.plan.restBetweenExercisesSec
      if (restSec <= 0) return { ...s, logs, phase: 'work', setStartedAt: a.now }
      return {
        ...s,
        logs,
        phase: 'rest',
        restEndsAt: a.now + restSec * 1000,
        restDurationMs: restSec * 1000,
      }
    }

    case 'updateLog': {
      const log = s.logs[a.index]
      if (!log) return s
      const logs = s.logs.slice()
      logs[a.index] = {
        ...log,
        reps: a.reps !== undefined ? Math.max(0, Math.round(a.reps)) : log.reps,
        weight: a.weight !== undefined && log.weighted ? Math.max(0, a.weight) : log.weight,
      }
      return { ...s, logs }
    }

    case 'adjustRest': {
      if (s.phase !== 'rest') return s
      const restEndsAt = Math.max(a.now, s.restEndsAt + a.deltaMs)
      const remaining = restEndsAt - a.now
      return {
        ...s,
        restEndsAt,
        restDurationMs: Math.max(remaining, s.restDurationMs + a.deltaMs),
      }
    }

    case 'endRest':
      if (s.phase !== 'rest') return s
      return { ...s, phase: 'work', setStartedAt: a.now }

    case 'setSets': {
      if (s.phase === 'done') return s
      const item = s.plan.items[a.itemIdx]
      if (!item) return s
      // Never drop below the sets already logged (or 1 for an exercise not yet started).
      const min = Math.max(1, completedSets(s.logs, item.id))
      const sets = Math.min(50, Math.max(min, Math.round(a.sets)))
      if (sets === item.sets) return s
      const items = s.plan.items.slice()
      items[a.itemIdx] = { ...item, sets }
      return settle({ ...s, plan: { ...s.plan, items } })
    }

    case 'skipExercise': {
      // Skips the exercise the user is about to do (the current position).
      const pos = currentPosition(s.plan, s.logs)
      if (!pos) return settle(s)
      const item = s.plan.items[pos.itemIdx]
      const items = s.plan.items.slice()
      items[pos.itemIdx] = { ...item, sets: completedSets(s.logs, item.id) }
      const next = settle({ ...s, plan: { ...s.plan, items } })
      return next.phase === 'work' ? { ...next, setStartedAt: a.now } : next
    }

    case 'undoComplete': {
      // "I tapped Done by accident": drop the last log and go back to that set.
      if (s.phase !== 'rest' && s.phase !== 'done') return s
      if (!s.logs.length) return s
      return { ...s, logs: s.logs.slice(0, -1), phase: 'work', setStartedAt: a.now }
    }

    case 'finish':
      return { ...s, phase: 'done' }
  }
}
