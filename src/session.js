import { recover } from './game.js'

const SAVE = 'skyway.city.v1'
const SETTINGS = 'skyway.settings'
const prefs = [
  'sound', 'intercom', 'voice', 'residentVoice', 'reduce', 'low',
  'volume', 'labels', 'routes', 'demand', 'briefed', 'stadium2028',
]

function applyPreferences(u, raw) {
  let config
  try {
    config = JSON.parse(raw)
  } catch {
    // A damaged preferences entry should not disable saving a healthy city.
    return
  }
  if (!config || typeof config !== 'object' || Array.isArray(config)) return
  for (const key of prefs) {
    if (typeof config[key] !== typeof u[key]) continue
    if (key === 'volume') {
      if (Number.isFinite(config.volume)) u.volume = Math.min(100, Math.max(0, config.volume))
    } else u[key] = config[key]
  }
  // Keep older muted games quiet when new voices are introduced.
  if (typeof config.voice !== 'boolean') u.voice = u.sound
  if (typeof config.intercom !== 'boolean') u.intercom = u.sound
  if (typeof config.residentVoice !== 'boolean') u.residentVoice = u.voice
}

export function loadSession(u, host = window) {
  let city
  try {
    const storage = host.localStorage
    city = recover(storage.getItem(SAVE), () => null)
    u.saved = !!city
    applyPreferences(u, storage.getItem(SETTINGS))
  } catch {
    u.storage = false
  }
  return city
}

export function saveSession(s, u, host = window) {
  // Continue can always reopen the in-memory city within this tab.
  if (!u.title) u.saved = true
  if (!u.storage) return
  try {
    const storage = host.localStorage
    if (!u.title) storage.setItem(SAVE, JSON.stringify(s))
    storage.setItem(SETTINGS, JSON.stringify(Object.fromEntries(prefs.map((k) => [k, u[k]]))))
  } catch {
    u.storage = false
  }
}

// Hold the geometry and editor history while inspecting other panels.
// A new build or an explicit exit to the map starts with a clean slate.
// Never hold the old quote or its proposed city across a fare or fleet change.
export function draftForPanel(u, w, panel) {
  if (!panel || panel === 'build') return null
  if (u.returnDraft) return u.returnDraft
  if (u.panel !== 'build' && u.mailOrigin?.panel !== 'build') return null
  if (!u.origin || !(u.end || u.via.length || u.bending || u.edits.length || u.opened)) return null
  const { origin, end, via, edits, bending, type, planningRoute, hearingTarget, projectHearing, opened, top } = u
  const { x, z, scale, rotation, pitch } = w
  return {
    plan: { origin, end, via, edits, bending, type, planningRoute, hearingTarget, projectHearing, opened, top },
    camera: { x, z, scale, rotation, pitch, ...w.goal },
    width: w.w, height: w.h,
  }
}
