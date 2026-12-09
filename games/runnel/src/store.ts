// Saved progress for Runnel: the game in progress for each mode, daily results, and stats. Everything is
// kept in localStorage under one key; any storage failure (private browsing, quota) degrades to an
// in-memory copy so the game still plays.

import type { OrchardResult } from './orchard'

export type Size = 'small' | 'medium' | 'large'

export const SIZE_RADIUS: Record<Size, number> = { small: 2, medium: 3, large: 4 }

export interface SavedGame {
  /** `daily-YYYY-MM-DD` or `practice-<size>-<random>`. */
  seed: string
  radius: number
  rots: number[]
  locks: number[]
  taps: number
  elapsedMs: number
  solved: boolean
  /** Cath's tip was used on this puzzle. */
  hinted?: boolean
  /** Plan item 478: every turn [cell, +1 or -1, ms on the puzzle's clock], for the solve's replay. Saves from before
   *  it have none, and their win hides Watch. */
  log?: [number, 1 | -1, number][]
}

export interface DailyResult {
  number: number
  timeMs: number
  taps: number
  par: number
}

export interface SaveData {
  version: 1
  daily: Record<string, SavedGame>
  practice: Partial<Record<Size, SavedGame>>
  results: Record<string, DailyResult>
  bestPractice: Partial<Record<Size, number>>
  practiceSolved: number
  seenHelp: boolean
  /** Orchard campaign: best result per solved level and the game in progress per level. */
  orchard?: Record<number, OrchardResult>
  orchardGames?: Record<number, SavedGame>
  /** Bea's picks: board codes saved to replay, newest first (max 8). */
  picks?: string[]
  /** Workshop codes the player has tested and solved in Practice (plan item 39: only these can be shared). */
  workshopSolved?: string[]
  /** Seasonal events: board indexes solved per event id, and the ids whose exclusive crop is earned. */
  eventDone?: Record<string, number[]>
  eventCrops?: string[]
  /** Plan item 193: the week's big valley, its game in progress and its result, keyed by the week's Sunday. */
  sunday?: Record<string, SavedGame>
  sundayResults?: Record<string, DailyResult>
  /** Plan item 653: the first-week climb: boards solved so far (set once it starts), its board in play, and done (finished or skipped). */
  climb?: number
  climbGame?: SavedGame
  climbDone?: boolean
  /** Plan item 934: the daily's first-day coach finished (or a daily solved without it). */
  dailyCoach?: boolean
}

const KEY = 'runnel:v1'

function empty(): SaveData {
  return { version: 1, daily: {}, practice: {}, results: {}, bestPractice: {}, practiceSolved: 0, seenHelp: false }
}

let memory: SaveData | null = null
// Screenshot hooks (`?shotwin`) play in memory only, so a shot never writes a real result (plan item 37).
let frozen = typeof location !== 'undefined' && new URLSearchParams(location.search).has('shotwin')

export function freezeSaves(on = true): void {
  frozen = on
}

export function load(): SaveData {
  if (memory) return memory
  let data = empty()
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SaveData>
      if (parsed && parsed.version === 1) data = { ...data, ...parsed }
    }
  } catch {
    // Unreadable or blocked storage: start fresh in memory.
  }
  memory = data
  return data
}

/**
 * A storage view that serves Runnel's save from memory and everything else from localStorage, so shared readers
 * (Cath's Week chip) see this visit's results even when saves are frozen (plan item 682).
 */
export function saveView(): Pick<Storage, 'getItem'> {
  return {
    getItem: (k: string) => {
      if (k === KEY) return JSON.stringify(load())
      try {
        return localStorage.getItem(k)
      } catch {
        return null
      }
    },
  }
}

export function save(data: SaveData): void {
  memory = data
  // Keep only the last 14 days of in-progress dailies so the save never grows without limit.
  const days = Object.keys(data.daily).sort()
  for (const day of days.slice(0, Math.max(0, days.length - 14))) delete data.daily[day]
  if (frozen) return
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
  } catch {
    // Storage full or blocked; the in-memory copy still works for this visit.
  }
}

export interface Stats {
  played: number
  streak: number
  maxStreak: number
  averageMs: number | null
}

function previousDay(day: string): string {
  const t = Date.parse(`${day}T00:00:00Z`) - 86_400_000
  return new Date(t).toISOString().slice(0, 10)
}

/** Daily stats. The streak counts consecutive solved days ending today or yesterday. */
export function dailyStats(data: SaveData, today: string): Stats {
  const days = Object.keys(data.results).sort()
  let maxStreak = 0
  let run = 0
  let prev = ''
  for (const day of days) {
    run = prev && previousDay(day) === prev ? run + 1 : 1
    maxStreak = Math.max(maxStreak, run)
    prev = day
  }
  let streak = 0
  let cursor = data.results[today] ? today : previousDay(today)
  while (data.results[cursor]) {
    streak++
    cursor = previousDay(cursor)
  }
  const times = days.map((d) => data.results[d]!.timeMs)
  const averageMs = times.length ? times.reduce((a, b) => a + b, 0) / times.length : null
  return { played: days.length, streak, maxStreak, averageMs }
}

export function formatTime(ms: number): string {
  const total = Math.floor(ms / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}
