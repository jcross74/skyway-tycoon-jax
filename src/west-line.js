import { newGame, survey, proposals } from './game.js'
import { cityPlanner } from './routing.js'

// Saturday service to the market. Build each segment with the same planner,
// platform clearances and fares that a player gets in the construction tool.
export const westStops = ['lavilla', 'brooklyn', 'arts', 'fivepoints', 'vincent', 'willow', 'avondale']

export function westLine(geo, isWater) {
  let city = { ...newGame(), day: 1, elapsed: 24 }
  const planner = cityPlanner(geo, city, isWater)
  for (let i = 1; i < westStops.length; i++) {
    const site = proposals.find((p) => p.id === westStops[i])
    const result = survey(city, westStops[i - 1], site, [], 'elevated', isWater, planner)
    if (!result.next) throw new Error(site.name + ' — ' + result.error)
    city = result.next
  }
  return { city, planner }
}

export function westTimes(service) {
  // The Northbank line's first terminus is Avondale. Start just into
  // the returning half of the cycle so the front coach faces west.
  const departure = service.stops.get('lavilla') - 0.01
  const when = (id) => Math.max(0, departure - service.stops.get(id))
  return { offset: service.time * 2 - departure, when, duration: when('avondale') }
}
