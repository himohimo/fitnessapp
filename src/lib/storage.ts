import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'

const PREFIX = 'setwise.'

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    if (raw != null) return JSON.parse(raw) as T
  } catch {
    /* storage unavailable or corrupt: fall back */
  }
  return fallback
}

export function save(key: string, value: unknown) {
  try {
    if (value === null || value === undefined) localStorage.removeItem(PREFIX + key)
    else localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    /* quota / private mode: ignore */
  }
}

/** useState that persists to localStorage. */
export function useStored<T>(key: string, fallback: T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => load(key, fallback))
  useEffect(() => save(key, value), [key, value])
  return [value, setValue]
}
