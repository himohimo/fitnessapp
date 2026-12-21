/** Works on plain http (LAN testing from a phone), unlike crypto.randomUUID. */
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec))
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, '0')}`
}

/** Seconds as a compact label: 45s, 1:30, 2:00 */
export function formatRest(sec: number): string {
  return sec < 60 ? `${sec}s` : formatClock(sec)
}

export function formatWeight(w: number): string {
  return Number.isInteger(w) ? String(w) : w.toFixed(w * 10 === Math.round(w * 10) ? 1 : 2)
}

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
