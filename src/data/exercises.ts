import type { Area, Exercise, Pattern } from '../types'

export const PATTERNS: { id: Pattern; label: string }[] = [
  { id: 'push', label: 'Push' },
  { id: 'pull', label: 'Pull' },
  { id: 'core', label: 'Core' },
]

export const AREA_LABELS: Record<Area, string> = {
  chest: 'Chest',
  shoulders: 'Shoulders',
  back: 'Back',
  arms: 'Arms',
  legs: 'Legs',
  core: 'Abs',
  full: 'Full body',
}

/** Second-level grouping, in display order, for each movement pattern. */
export const PATTERN_AREAS: Record<Pattern, Area[]> = {
  push: ['chest', 'shoulders', 'arms', 'legs'],
  pull: ['back', 'arms', 'legs'],
  core: ['core', 'full'],
}

const bw = (id: string, name: string, pattern: Pattern, area: Area): Exercise => ({ id, name, weighted: false, pattern, area })
const wt = (id: string, name: string, pattern: Pattern, area: Area): Exercise => ({ id, name, weighted: true, pattern, area })

export const PRESET_EXERCISES: Exercise[] = [
  // Push
  bw('pushups', 'Push-ups', 'push', 'chest'),
  bw('dips', 'Dips', 'push', 'chest'),
  wt('bench', 'Bench press', 'push', 'chest'),
  wt('incline-db', 'Incline DB press', 'push', 'chest'),
  bw('pike-pushups', 'Pike push-ups', 'push', 'shoulders'),
  wt('ohp', 'Overhead press', 'push', 'shoulders'),
  wt('lateral-raise', 'Lateral raise', 'push', 'shoulders'),
  bw('diamond-pushups', 'Diamond push-ups', 'push', 'arms'),
  wt('triceps-ext', 'Triceps extension', 'push', 'arms'),
  bw('air-squats', 'Air squats', 'push', 'legs'),
  bw('lunges', 'Lunges', 'push', 'legs'),
  wt('squat', 'Back squat', 'push', 'legs'),
  wt('legpress', 'Leg press', 'push', 'legs'),
  // Pull
  bw('pullups', 'Pull-ups', 'pull', 'back'),
  bw('chinups', 'Chin-ups', 'pull', 'back'),
  bw('inverted-row', 'Inverted rows', 'pull', 'back'),
  wt('row', 'Barbell row', 'pull', 'back'),
  wt('pulldown', 'Lat pulldown', 'pull', 'back'),
  wt('curl', 'Dumbbell curl', 'pull', 'arms'),
  wt('hammer-curl', 'Hammer curl', 'pull', 'arms'),
  wt('deadlift', 'Deadlift', 'pull', 'legs'),
  wt('rdl', 'Romanian deadlift', 'pull', 'legs'),
  bw('glute-bridge', 'Glute bridges', 'pull', 'legs'),
  // Core
  bw('situps', 'Sit-ups', 'core', 'core'),
  bw('leg-raises', 'Leg raises', 'core', 'core'),
  bw('russian-twists', 'Russian twists', 'core', 'core'),
  bw('burpees', 'Burpees', 'core', 'full'),
  bw('mountain-climbers', 'Mountain climbers', 'core', 'full'),
]

export interface LibrarySection {
  pattern: Pattern | null
  areas: { area: Area | null; exercises: Exercise[] }[]
}

/**
 * Group exercises Push/Pull/Core → body area. Exercises without a group (older custom
 * ones) go in a leading "My exercises" section. Empty groups are dropped.
 */
export function groupLibrary(exercises: Exercise[]): LibrarySection[] {
  const sections: LibrarySection[] = []
  const ungrouped = exercises.filter((e) => !e.pattern || !e.area || !PATTERN_AREAS[e.pattern]?.includes(e.area))
  if (ungrouped.length) sections.push({ pattern: null, areas: [{ area: null, exercises: ungrouped }] })
  for (const { id: pattern } of PATTERNS) {
    const areas = PATTERN_AREAS[pattern]
      .map((area) => ({ area, exercises: exercises.filter((e) => e.pattern === pattern && e.area === area) }))
      .filter((a) => a.exercises.length)
    if (areas.length) sections.push({ pattern, areas })
  }
  return sections
}
