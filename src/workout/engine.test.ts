import { describe, expect, it } from 'vitest'
import type { Plan } from '../types'
import { createWorkout, currentPosition, workoutReducer, type Action, type WorkoutState } from './engine'

const plan: Plan = {
  restBetweenExercisesSec: 120,
  items: [
    { id: 'a', exerciseId: 'pushups', name: 'Push-ups', weighted: false, sets: 3, targetReps: 10, weight: 0, restSec: 60 },
    { id: 'b', exerciseId: 'bench', name: 'Bench press', weighted: true, sets: 2, targetReps: 8, weight: 60, restSec: 90 },
  ],
}

const run = (s: WorkoutState, ...actions: Action[]) => actions.reduce(workoutReducer, s)
const start = () => createWorkout('w1', plan, 0)

describe('workout engine', () => {
  it('starts on set 1 of the first exercise', () => {
    const s = start()
    expect(s.phase).toBe('work')
    expect(currentPosition(s.plan, s.logs)).toEqual({ itemIdx: 0, setIdx: 0 })
  })

  it('completing a set logs target reps and starts the exercise rest timer', () => {
    const s = run(start(), { type: 'completeSet', now: 1000 })
    expect(s.phase).toBe('rest')
    expect(s.restEndsAt).toBe(61_000)
    expect(s.logs).toHaveLength(1)
    expect(s.logs[0]).toMatchObject({ itemId: 'a', setNumber: 1, reps: 10, weight: undefined })
  })

  it('edited reps carry forward as the default for the next set', () => {
    const s = run(
      start(),
      { type: 'completeSet', now: 0 },
      { type: 'updateLog', index: 0, reps: 15 },
      { type: 'endRest', now: 60_000 },
      { type: 'completeSet', now: 70_000 },
    )
    expect(s.logs.map((l) => l.reps)).toEqual([15, 15])
  })

  it('uses the between-exercise rest after the last set of an exercise', () => {
    let s = start()
    for (let i = 0; i < 3; i++) s = run(s, { type: 'completeSet', now: i * 100 }, { type: 'endRest', now: i * 100 + 50 })
    // Third completeSet moved us to rest before bench; endRest put us in work.
    expect(currentPosition(s.plan, s.logs)).toEqual({ itemIdx: 1, setIdx: 0 })
    s = run(start(), { type: 'completeSet', now: 0 }, { type: 'endRest', now: 1 }, { type: 'completeSet', now: 2 }, { type: 'endRest', now: 3 }, { type: 'completeSet', now: 10 })
    expect(s.restDurationMs).toBe(120_000)
  })

  it('logs weight for weighted exercises and carries weight changes forward', () => {
    let s = start()
    s = run(s, { type: 'skipExercise', now: 0 })
    expect(currentPosition(s.plan, s.logs)).toEqual({ itemIdx: 1, setIdx: 0 })
    s = run(s, { type: 'completeSet', now: 1 })
    expect(s.logs[0]).toMatchObject({ reps: 8, weight: 60 })
    s = run(s, { type: 'updateLog', index: 0, weight: 62.5 }, { type: 'endRest', now: 2 }, { type: 'completeSet', now: 3 })
    expect(s.logs[1].weight).toBe(62.5)
    expect(s.phase).toBe('done')
  })

  it('finishes after the final set with no rest', () => {
    let s = start()
    for (let i = 0; i < 5; i++) s = run(s, { type: 'completeSet', now: i }, { type: 'endRest', now: i })
    expect(s.phase).toBe('done')
    expect(s.logs).toHaveLength(5)
  })

  it('can add or remove sets mid-workout but never below what is logged', () => {
    let s = run(start(), { type: 'completeSet', now: 0 }, { type: 'endRest', now: 1 }, { type: 'completeSet', now: 2 })
    s = run(s, { type: 'setSets', itemIdx: 0, sets: 1, now: 3 })
    expect(s.plan.items[0].sets).toBe(2)
    // Cursor moved on to bench since push-ups are now complete.
    expect(currentPosition(s.plan, s.logs)).toEqual({ itemIdx: 1, setIdx: 0 })
    s = run(s, { type: 'setSets', itemIdx: 0, sets: 4, now: 3 })
    expect(currentPosition(s.plan, s.logs)).toEqual({ itemIdx: 0, setIdx: 2 })
  })

  it('adjusts the rest timer and never lets it end in the past', () => {
    let s = run(start(), { type: 'completeSet', now: 0 })
    s = run(s, { type: 'adjustRest', deltaMs: 15_000, now: 1000 })
    expect(s.restEndsAt).toBe(75_000)
    s = run(s, { type: 'adjustRest', deltaMs: -500_000, now: 2000 })
    expect(s.restEndsAt).toBe(2000)
  })

  it('undo returns to the set that was just completed', () => {
    const s = run(start(), { type: 'completeSet', now: 0 }, { type: 'undoComplete', now: 5 })
    expect(s.phase).toBe('work')
    expect(s.logs).toHaveLength(0)
    expect(s.setStartedAt).toBe(5)
  })

  it('zero rest goes straight to the next set', () => {
    const p: Plan = { ...plan, items: [{ ...plan.items[0], restSec: 0 }] }
    const s = workoutReducer(createWorkout('x', p, 0), { type: 'completeSet', now: 9 })
    expect(s.phase).toBe('work')
    expect(s.setStartedAt).toBe(9)
  })
})
