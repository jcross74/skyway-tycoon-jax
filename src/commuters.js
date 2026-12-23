import { locate } from './game.js'
import { everBank } from './locations.js'

export const stadiumCenter = locate(everBank)

// Downtown's office core, in the same map metres as the roads and bridge decks.
export const downtown = { x: 0, z: -250 }

// A golden-ratio step spreads adjacent cars across the demand curve.
export const activationThreshold = (index) => ((index + 1) * 0.61803398875) % 1

// Ramp up and disperse over half a game hour. Each extra driver has a
// different threshold so the entire network doesn't change at once.
export function commuteDemand() {
  let initialized = false
  const demand = {
    inbound: 0,
    outbound: 0,
    update(dt, peak, reset) {
      if (!Number.isFinite(dt) || dt < 0 || (initialized && !dt && !reset)) return false
      const step = initialized && !reset ? dt / 3 : 1
      initialized = true
      demand.inbound = Math.min(1, Math.max(0, demand.inbound + (peak === 'morning' ? step : -step)))
      demand.outbound = Math.min(1, Math.max(0, demand.outbound + (peak === 'evening' ? step : -step)))
      return true
    },
  }
  return demand
}
