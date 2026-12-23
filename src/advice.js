import {
  accessCost,
  get,
  metrics,
  milestones,
  proposals,
  districts,
  nearest,
  survey,
  targets,
} from './game.js'

// The advisor reads the actual network, including player-built alternatives.
// A suggestion can open a quote or an inspector but can never spend funds.
const firstLines = [
  ['lavilla', 'brooklyn'],
  ['brooklyn', 'fivepoints'],
  ['fivepoints', 'avondale'],
  ['rosa', 'main'],
  ['sanmarco', 'square'],
  ['central', 'arena'],
  ['arena', 'stadium'],
]

const localSites = proposals.filter((p) => targets.includes(p.district)).sort((a, b) => b.demand - a.demand)

export function upgradeForecast(s, station, second) {
  const stops = s.stops.map((p) => (p.id === station.id || p.id === second?.id ? { ...p, upgraded: true } : p))
  return metrics({ ...s, stops })
}

// Mirror the ticket controls, leaving the choice to the player. A cheaper
// ticket cannot complete a neighborhood goal or overcome a full fleet.
export function fareForecast(s, m = metrics(s)) {
  const goal = milestones(s, m)[s.step]
  if (!goal || (s.step !== 0 && s.step !== 3) || m.riders >= goal.goal || m.capacity < goal.goal) return null
  let fare = s.fare
  while (fare > 0) {
    fare = Math.max(0, fare - 0.25)
    const forecast = metrics({ ...s, fare })
    if (forecast.riders < goal.goal || forecast.profit <= 0) continue
    const next = milestones(s, forecast)[s.step]
    if (next.extra !== false) {
      return { fare, riders: forecast.riders, profit: forecast.profit, reward: next.reward }
    }
  }
  return null
}

// Two platform upgrades cost less than a train. Check whether they can earn
// the grant before sending a player with limited funds to another district.
function riderUpgrade(s, m, station, goal) {
  if (m.capacity < goal.goal || s.cash < accessCost) return
  const reaches = (forecast) => forecast.riders >= goal.goal && (s.step === 0 || forecast.profit > 0)
  const here = station && !station.upgraded && upgradeForecast(s, station)
  if (here && reaches(here)) return { kind: 'upgrade', stop: station, count: here.riders }
  // With capacity to spare, the busiest platforms gain the most riders
  // from the same access improvements. Always quote just the first purchase.
  const [first, second] = s.stops
    .filter((p) => !p.upgraded)
    .sort((a, b) => m.byStop[b.id] - m.byStop[a.id])
  if (!first) return
  const one = first === station ? here : upgradeForecast(s, first)
  if (reaches(one) || (second && s.cash >= 2 * accessCost && reaches(upgradeForecast(s, first, second)))) {
    return { kind: 'upgrade', stop: first, count: one.riders }
  }
}

export function advice(s, m, station) {
  const goal = milestones(s, m)[s.step]
  if (!goal) return { kind: 'metro' }
  if (m.unserved > 0 && s.trains < 40) return { kind: 'fleet', count: m.unserved }
  if (s.step === 0 || goal.extra) {
    const upgrade = riderUpgrade(s, m, station, goal)
    if (upgrade) return upgrade
  }
  const link = neighborhoodLinks(s)[0]
  if (link) return link
  if (m.profit <= 0) return { kind: 'fares' }
  // Lower-demand routes can serve all six neighborhoods short of 15,000.
  // Try a local stop that adds demand, even if another train will be needed.
  // Water affects the actual quote, but not the model's ridership estimate.
  if (m.riders < goal.goal) {
    for (const stop of localSites) {
      if (get(s, stop.id)) continue
      const from = nearest(s.stops, stop).id
      const forecast = survey(s, from, stop, [], 'elevated', () => false).metrics
      if (forecast && forecast.riders + forecast.unserved > m.riders) return { kind: 'link', from, stop }
    }
  }
  return { kind: 'metro' }
}

// The mayor can look ahead to the next district even when the immediate
// operating advice is to buy a train or improve a platform.
export function neighborhoodLinks(s) {
  const served = districts(s)
  const links = []
  for (const [preferred, id] of firstLines) {
    const site = localSites.find((p) => p.id === id)
    if (!site || get(s, id) || served.includes(site.district)) continue
    // A waterfront stop can replace the arena as the approach to EverBank.
    if (id === 'arena' && s.stops.some((p) => p.district === site.district)) continue
    // A player may have opened Arts Market instead of Five Points, for example.
    const from = (get(s, preferred) || nearest(s.stops, site)).id
    if (id === 'stadium' && links.some((link) => link.stop.id === 'arena')) continue
    links.push({ kind: 'link', from, stop: site })
  }
  return links
}
