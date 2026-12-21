export type Unit = 'kg' | 'lb'

/** Movement pattern: the first-level grouping of the exercise library. */
export type Pattern = 'push' | 'pull' | 'core'
/** Body area: the second-level grouping within a pattern. */
export type Area = 'chest' | 'shoulders' | 'back' | 'arms' | 'legs' | 'core' | 'full'

export interface Exercise {
  id: string
  name: string
  /** Weighted exercises log "reps @ weight"; bodyweight ones log reps only. */
  weighted: boolean
  pattern?: Pattern
  area?: Area
  custom?: boolean
}

export interface PlanItem {
  id: string
  exerciseId: string
  name: string
  weighted: boolean
  sets: number
  targetReps: number
  weight: number
  /** Rest after each set of this exercise (before the next set of the same exercise). */
  restSec: number
}

export interface Plan {
  items: PlanItem[]
  /** Rest after the last set of one exercise, before the first set of the next. */
  restBetweenExercisesSec: number
}

export interface SetLog {
  itemId: string
  exerciseId: string
  name: string
  weighted: boolean
  setNumber: number
  reps: number
  weight?: number
  at: number
}

export interface Routine {
  id: string
  name: string
  plan: Plan
}

export interface CompletedSession {
  id: string
  startedAt: number
  endedAt: number
  unit: Unit
  logs: SetLog[]
}

export interface Settings {
  unit: Unit
  sound: boolean
  vibrate: boolean
}
