import { storage } from './storage'
import { applyStatusBarStyle } from './statusBar'
import { syncAmbient, syncScore } from './sound'

// SPEC 10.1: "Settings: animations, colour-blind patterns, AI speed, and 'Reset all data' with a
// confirmation."
export type AiSpeed = 'slow' | 'normal' | 'fast'

// STYLE.md 3.5: "The theme follows the phone's setting, and Settings can force light or dark."
// 'system' defers to the OS's `prefers-color-scheme` (handled by tokens.css's media query); 'light'/'dark'
// force one regardless of the OS setting.
export type ThemePreference = 'system' | 'light' | 'dark'

export interface Settings {
  version: 1
  animations: boolean
  sound: boolean
  /** Plan item 53: master volume, 0 to 1. */
  volume: number
  /** Plan item 53: the table's sounds (cues) on or off; Ambience is `ambient`. */
  effects: boolean
  ambient: boolean
  /** Plan item 213: the market score's level, 0 (off) to 1; silent whenever Sound is off. */
  music: number
  colourBlindPatterns: boolean
  aiSpeed: AiSpeed
  theme: ThemePreference
  /** Plan item 141: Cath marks the move she'd play (Easy and Normal; never on Hard or the Daily). */
  suggestions: boolean
}

export const SETTINGS_KEY = 'cathnivore:settings:v1'

export const DEFAULT_SETTINGS: Settings = {
  version: 1,
  animations: true,
  sound: true,
  volume: 0.8,
  effects: true,
  ambient: false,
  music: 0.5,
  colourBlindPatterns: false,
  aiSpeed: 'normal',
  theme: 'system',
  suggestions: true,
}

export function loadSettings(): Settings {
  const raw = storage.get(SETTINGS_KEY)
  if (!raw) return DEFAULT_SETTINGS
  try {
    const parsed = JSON.parse(raw) as Settings
    if (parsed.version !== 1) return DEFAULT_SETTINGS
    return { ...DEFAULT_SETTINGS, ...parsed }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function saveSettings(settings: Settings): void {
  storage.set(SETTINGS_KEY, JSON.stringify(settings))
  applyAnimationsSetting(settings.animations)
  applyThemeSetting(settings.theme)
  void applyStatusBarStyle(settings.theme)
  syncAmbient()
  syncScore()
}

// STYLE.md 11: "with reduced motion switched on, use fades only" is the OS-level `prefers-reduced-motion`
// media query (handled in CSS directly); this is the separate, explicit Settings toggle (SPEC 10.1) that
// turns animations off entirely. A plain `<html>` class keeps every animated element's CSS in one place
// (global.css) rather than threading a prop through Map/sheets/etc.
export function applyAnimationsSetting(animations: boolean): void {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('no-animations', !animations)
  // AAA UI M1: the in-game setting also drives the shared motion grammar (base.css .stagger, motion.ts).
  document.documentElement.classList.toggle('reduce-motion', !animations)
}

// tokens.css already defines both a `prefers-color-scheme: dark` media query and a `[data-theme="dark"]`/
// `[data-theme="light"]` attribute override (the media query is itself guarded by `:not([data-theme=
// "light"])` so an explicit light override always wins over a dark OS setting). This just sets or clears
// that attribute; 'system' clears it so the media query alone decides.
export function applyThemeSetting(theme: ThemePreference): void {
  if (typeof document === 'undefined') return
  if (theme === 'system') {
    document.documentElement.removeAttribute('data-theme')
  } else {
    document.documentElement.setAttribute('data-theme', theme)
  }
}

// The AI teammate's "thinking" pause before it starts its real decision (Game.tsx) — on top of this, the
// MCTS-in-Worker teammate itself takes up to SPEC 9.2's 400ms deadline (src/ai/mcts.ts's `AI_TEAMMATE_BOT`)
// to actually choose. This delay alone doesn't dictate feel; it's a speed the player controls.
// Plan item 34: how long each enemy-turn step and each of the AI teammate's picks stays on show.
// Plan item 966: a beat is a whole memo move now, 500-900 ms, so a round end plays in 4 s or less at Normal.
export const ENEMY_STEP_MS: Record<AiSpeed, number> = { slow: 1300, normal: 750, fast: 550 }
export const TEAMMATE_PICK_MS: Record<AiSpeed, number> = { slow: 2600, normal: 1700, fast: 750 }

export const AI_SPEED_DELAY_MS: Record<AiSpeed, number> = {
  slow: 500,
  normal: 150,
  fast: 40,
}
