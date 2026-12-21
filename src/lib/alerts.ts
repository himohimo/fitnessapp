/**
 * Rest-timer alerts. Beeps are scheduled on the Web Audio clock when the rest starts,
 * so they fire on time even if JS timers get throttled. The AudioContext has to be
 * created/resumed inside a user gesture (iOS), hence unlockAudio() on taps.
 */
let ctx: AudioContext | null = null
let scheduled: OscillatorNode[] = []

export const isAudioReady = () => ctx !== null && ctx.state === 'running'

export function unlockAudio() {
  try {
    if (!ctx) ctx = new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    ctx = null
  }
}

function tone(at: number, freq: number, dur: number, volume = 0.25) {
  if (!ctx) return
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.value = freq
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(volume, at + 0.01)
  gain.gain.setValueAtTime(volume, at + dur - 0.03)
  gain.gain.linearRampToValueAtTime(0, at + dur)
  osc.connect(gain).connect(ctx.destination)
  osc.start(at)
  osc.stop(at + dur)
  scheduled.push(osc)
  osc.onended = () => {
    scheduled = scheduled.filter((o) => o !== osc)
  }
}

export function cancelAlerts() {
  for (const o of scheduled) {
    try {
      o.stop()
    } catch {
      /* already stopped */
    }
  }
  scheduled = []
}

/** 3-2-1 pips then a double "go" tone at endsAt (epoch ms). */
export function scheduleRestAlerts(endsAt: number) {
  cancelAlerts()
  if (!ctx) return
  const delay = (endsAt - Date.now()) / 1000
  if (delay <= 0) return
  const end = ctx.currentTime + delay
  for (const before of [3, 2, 1]) {
    if (delay > before) tone(end - before, 660, 0.12)
  }
  tone(end, 990, 0.35, 0.35)
  tone(end + 0.45, 990, 0.5, 0.35)
}

export function playTap() {
  if (!ctx) return
  tone(ctx.currentTime, 520, 0.06, 0.12)
}

export function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* unsupported (iOS) */
  }
}
