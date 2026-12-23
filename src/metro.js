import { metroRoutes } from './metroSites.js'
import { metroBounds } from './mapExtent.js'

// Expansion grants are separate from the original six-neighborhood campaign.
// A completed service day is the accounting boundary for both requirements.
export const levels = [
  { name: 'Central Jacksonville', riders: 0, fares: 0, grant: 0 },
  { name: 'Arlington & inner suburbs', riders: 7500, fares: 45000, grant: 18000000, radius: 7900 },
  { name: 'Regency, Northside & Westside', riders: 11000, fares: 125000, grant: 24000000, radius: 13400 },
  { name: 'UNF, Town Center & Baymeadows', riders: 15000, fares: 275000, grant: 30000000 },
  { name: 'Jacksonville International Airport', riders: 19000, fares: 475000, grant: 40000000 },
  { name: '103rd Street & Cecil Center', riders: 24000, fares: 750000, grant: 47000000 },
  { name: 'The Beaches', riders: 30000, fares: 1100000, grant: 55000000 },
]
export const corridors = {
  arlington: 'Arlington & JU',
  regency: 'Arlington to Regency',
  north: 'Northside',
  west: 'Westside',
  south: 'Southside',
  southeast: 'UNF & Town Center',
  airport: 'JAX Airport',
  cecil: 'Cecil Center',
  beaches: 'The Beaches',
  campuses: 'Colleges & universities',
}
export const campuses = [
  'uf-lavilla',
  'fscj-downtown',
  'waters',
  'ju',
  'fscj-kent',
  'fscj-north',
  'fscj-south',
  'fscj-deerwood',
  'unf',
]
// Cecil has its own grant, so the original nine-campus goal stays achievable
// at tier three, including for players continuing an existing save.
export const isCampus = (p) => p.id === 'cecil' || campuses.includes(p.id)
export const isBeach = (p) => ['beaches', 'neptune', 'beaches-town', 'penman'].includes(p.id)
export const routeAward = 10000000

export const extensions = {
  airport: {
    tier: 4,
    tour: 'Visit the JAX terminal',
    note: 'Branch at Capper Road for River City Marketplace and the terminal. Airport demand stays steady through the weekend.',
  },
  cecil: {
    tier: 5,
    tour: 'Visit FSCJ Cecil Center',
    note: 'Turn west at Blanding & 103rd. Jobs at Cecil Commerce Center and classes at FSCJ bring more weekday riders.',
  },
  beaches: {
    tier: 6,
    tour: 'Visit Jacksonville Beach Pier',
    note: 'Cross the Intracoastal, then turn north for Neptune and Atlantic Beach. Weekend demand at the coast rises 35%.',
  },
}

// An existing connection at the branch point can serve the extension even
// if the player used a different alignment to reach it.
export function routeStops(s, route, compactMap = false) {
  const extension = awardStops[route]
  if (extensions[route] && (compactMap || s.stops.some((p) => p.id === extension[0]))) return extension
  return itineraries[route]
}

// Suggested connections are guidance. A player can serve the stops with
// other alignments, including tunnels, custom stations and interchanges.
const east = ['central', 'arena', 'stadium', 'mathews', 'university']
const north = ['rosa', 'fscj-downtown', 'eighth', ...metroRoutes.north]
const west = ['lavilla', 'brooklyn', 'fivepoints', ...metroRoutes.west]
const southeast = [...east, ...metroRoutes.regency.slice(1), ...metroRoutes.southeast.slice(1)]
const branch = (approach, extension) => [...approach.slice(0, approach.indexOf(extension[0])), ...extension]
export const itineraries = {
  arlington: [...east, ...metroRoutes.arlington.slice(3)],
  regency: [...east, ...metroRoutes.regency.slice(1)],
  north,
  west,
  south: metroRoutes.south,
  southeast,
  airport: branch(north, metroRoutes.airport),
  cecil: branch(west, metroRoutes.cecil),
  beaches: branch(southeast, metroRoutes.beaches),
  campuses,
}
export const awardStops = { ...metroRoutes, campuses }

const nextAreas = [
  ['Arlington', 'arlington'], ['Regency', 'regency'], ['UNF', 'southeast'],
  ['JAX Airport', 'airport'], ['Cecil Center', 'cecil'], ['The Beaches', 'beaches'],
]

// Counts are banked only at the close of service. Keep the weaker of the
// two requirements in the HUD so a full train never disguises a fare gap.
export function regionalGoal(s) {
  const tier = levels[s.metroLevel + 1]
  if (!tier) {
    const routes = Object.keys(awardStops)
    const route = routes.find(id => !s.completedMetro.includes(id))
    if (!route) return null
    return { title: 'Regional routes', route, reward: routeAward, value: s.completedMetro.length, goal: routes.length }
  }
  const [area, route] = nextAreas[s.metroLevel]
  const fares = s.fareCents / 100
  const tickets = fares / tier.fares <= s.bestDay / tier.riders
  return {
    title: area + (tickets ? ' · fares' : ' · best day'),
    value: tickets ? Math.floor(fares) : s.bestDay,
    goal: tickets ? tier.fares : tier.riders,
    reward: tier.grant,
    tickets, tier, route,
  }
}

export function requiredLevel({ x, z }) {
  // These grants extend the previous build rectangle in three directions.
  // Use the same test for planned stations, custom stops and track bends.
  if (x >= metroBounds.maxX) return 6
  if (x <= metroBounds.minX) return 5
  if (z <= metroBounds.minZ) return 4
  // The entire original build area remains available to existing saves.
  if (x > -5700 && x < 4600 && z > -4200 && z < 4900) return 0
  const distance = Math.hypot(x, z)
  if (distance <= levels[1].radius) return 1
  return distance <= levels[2].radius ? 2 : 3
}
export function unlocked(s, point) {
  return requiredLevel(point) <= (s.metroLevel ?? 0)
}
export function lockReason(level) {
  const tier = levels[level]
  return (
    'Requires ' +
    tier.riders.toLocaleString('en-US') +
    ' riders in a day and $' +
    tier.fares.toLocaleString('en-US') +
    ' in total fares.'
  )
}
export function closeServiceDay(s, riders) {
  s.fareCents += Math.round(riders * s.fare * 100)
  s.bestDay = Math.max(s.bestDay, riders)
  while (s.metroLevel < levels.length - 1) {
    const tier = levels[s.metroLevel + 1]
    if (s.bestDay < tier.riders || s.fareCents < tier.fares * 100) break
    s.metroLevel++
    s.grants += tier.grant
    s.cash += tier.grant
  }
}
export function claimRoutes(s, events) {
  const stops = new Set(s.stops.map((p) => p.id))
  for (const [id, line] of Object.entries(awardStops)) {
    if (s.completedMetro.includes(id) || !line.every((stop) => stops.has(stop))) continue
    s.completedMetro.push(id)
    s.grants += routeAward
    s.cash += routeAward
    events.push({ title: corridors[id] + ' connected', reward: routeAward, bonus: true })
  }
}
