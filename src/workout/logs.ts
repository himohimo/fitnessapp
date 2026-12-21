import type { SetLog } from '../types'
import { formatWeight } from '../lib/util'

export interface Group {
  itemId: string
  name: string
  weighted: boolean
  entries: { log: SetLog; index: number }[]
}

export function groupLogs(logs: SetLog[]): Group[] {
  const groups: Group[] = []
  const byItem = new Map<string, Group>()
  logs.forEach((log, index) => {
    let g = byItem.get(log.itemId)
    if (!g) {
      g = { itemId: log.itemId, name: log.name, weighted: log.weighted, entries: [] }
      byItem.set(log.itemId, g)
      groups.push(g)
    }
    g.entries.push({ log, index })
  })
  return groups
}

export const setLabel = (l: SetLog) => (l.weighted ? `${l.reps}×${formatWeight(l.weight ?? 0)}` : String(l.reps))

