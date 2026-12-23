import { project, locate, proposals } from './service-map.js'
import { eventIn, isWeekend as weekend } from './service-calendar.js'
export { project, locate, proposals, eventIn }
import { buildBounds } from './mapExtent.js'
import {
  closeServiceDay,
  claimRoutes,
  levels,
  corridors,
  isCampus,
  isBeach,
  requiredLevel,
  lockReason,
} from './metro.js'
import { stations, links } from './locations.js'
import { platformApproach } from './platform-approach.js'
import { closeHearingDay, openHearingStation, validHearings } from './council.js'

export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const stadiumDistrict = 'Stadium District'
const stadium = proposals.find((p) => p.id === 'stadium')
export const targets = ['Brooklyn', 'Riverside', 'Avondale', 'San Marco', 'Springfield', stadiumDistrict]
// The simulated service day covers 7 AM to 7 PM. At 1x, one real second
// advances the schedule by ten minutes. Vehicles retain their physical speeds.
export const secondsPerDay = 72
export function serviceClock({ day, elapsed = 0 }) {
  const minutes = 7 * 60 + Math.floor(elapsed * ((12 * 60) / secondsPerDay) + 1e-8)
  let peak = null
  if (!weekend(day)) {
    if (minutes < 10 * 60) peak = 'morning'
    else if (minutes >= 16 * 60) peak = 'evening'
  }
  return { minutes, peak }
}

// Fictional afternoon home games, in minutes on the service clock.
export const kickoff = 13 * 60
export const finalWhistle = 16 * 60 + 15
export const pregameArrival = (kickoff - 30 - serviceClock({ day: 0 }).minutes) * secondsPerDay / (12 * 60)

// Positive values bring drivers in. Fans arrive over several hours but
// leave together, with the heaviest traffic just after the final whistle.
export function gameTraffic(s, minutes = serviceClock(s).minutes) {
  if (eventIn(s) !== 0) return 0
  const untilKickoff = kickoff - minutes
  if (untilKickoff > 0 && untilKickoff < 180) {
    return Math.min(1, (180 - untilKickoff) / 75, untilKickoff / 30)
  }
  const sinceFinal = minutes - finalWhistle
  if (sinceFinal > 0 && sinceFinal < 150) {
    return -Math.min(1, sinceFinal / 15, (150 - sinceFinal) / 75)
  }
  return 0
}

// Positive weights are places people travel to for work. Negative weights
// represent residential stops and park-and-ride gateways.
export function commuteWeight(stop) {
  if (isCampus(stop)) return 0.9
  if (stop.id === 'airport') return 0
  if (stop.id === 'cecil-commerce') return 0.85
  if (isBeach(stop)) return -0.35
  if (stop.district === 'Downtown') return 1
  if (stop.id === 'eastbay') return 0.5
  if (stop.district === stadiumDistrict) return 0
  if (['health', 'vincent', 'baptist', 'riverplace', 'sanmarco'].includes(stop.id)) return 0.65
  if (stop.id === 'kings' || stop.id === 'lavilla') return -1
  return -0.8
}
// Jan 1, 2027 is a Friday. These are fictional trips, before service and
// capacity constraints, for the completed Shipyards waterfront scenario.
export function waterfront(s) {
  const offices = weekend(s.day) ? 90 : 610
  const fans = eventIn(s) === 0 ? 320 : 0
  const hotel = (weekend(s.day) ? 680 : 460) + fans
  return { offices, hotel, fans, total: offices + hotel + 380 }
}
export const trainCost = 1250000
export const accessCost = 600000
export const length = (path) => path.slice(1).reduce((s, p, i) => s + distance(p, path[i]), 0)
export const get = (s, id) => s.stops.find((n) => n.id === id)

// Round each handle with a circular arc tangent to both legs. Restrict the
// setback so adjacent curves cannot overlap or bend through a platform.
export function curvedPath(controls, maxTrim = 110) {
  // Dragging a handle over a neighbor is harmless in the preview. The
  // survey checks spacing on the original controls before a build.
  const points = controls.filter((p, i) => !i || distance(controls[i - 1], p) > 0)
  if (points.length < 3) return points
  const path = [points[0]]
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1],
      b = points[i],
      c = points[i + 1]
    const before = distance(a, b),
      after = distance(b, c)
    const ux = (b.x - a.x) / before,
      uz = (b.z - a.z) / before
    const vx = (c.x - b.x) / after,
      vz = (c.z - b.z) / after
    const turn = Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz)
    const tangent = Math.tan(Math.abs(turn) / 2)
    const trim = Math.min(
      maxTrim,
      140 * tangent,
      before * 0.4,
      after * 0.4,
      i === 1 ? before - 38 : Infinity,
      i === points.length - 2 ? after - 38 : Infinity,
    )
    // Straight runs and exact reversals have no usable arc.
    if (trim < 0.1 || trim / tangent < 0.1) {
      path.push(b)
      continue
    }
    const entry = { x: b.x - ux * trim, z: b.z - uz * trim }
    const radius = trim / tangent
    const steps = Math.max(2, Math.ceil(Math.abs(turn) / (Math.PI / 36)))
    path.push(entry)
    for (let j = 1; j < steps; j++) {
      const angle = (Math.abs(turn) * j) / steps
      const along = radius * Math.sin(angle)
      const across = Math.sign(turn) * radius * (1 - Math.cos(angle))
      path.push({ x: entry.x + ux * along - uz * across, z: entry.z + uz * along + ux * across })
    }
    path.push({ x: b.x + vx * trim, z: b.z + vz * trim })
  }
  path.push(points.at(-1))
  return path
}

export function pathFor(s, e) {
  // New surveys save the cleared track separately from the player's handles.
  if (e.alignment) return [get(s, e.a), ...e.alignment, get(s, e.b)]
  const points = [get(s, e.a), ...e.via, get(s, e.b)]
  // The original guideway and earlier saves store surveyed vertices.
  return e.curved ? curvedPath(points) : points
}
export const connections = (s, id) => s.edges.filter((e) => e.a === id || e.b === id)
// Give both directions the same straight track through the platform. The
// survey polyline remains the source of construction and operation costs.
export function trackPath(s, e) {
  const path = pathFor(s, e)
  const line = e.alignment ? path : alignPlatforms(s, path, e)
  // Older saves can have angled entrances. Keep the original handles,
  // prices and survey data intact when rebuilding the physical track.
  return stationApproaches(s, line, e) ?? line
}

export function stationApproaches(s, path, edge, clear) {
  for (const reverse of [false, true]) {
    const stop = reverse ? path.at(-1) : path[0]
    const first = connections(s, stop.id)[0]
    if (!first || first === edge) continue
    const incoming = pathFor(s, first)
    const ref = first.a === stop.id ? incoming[1] : incoming.at(-2)
    const points = reverse ? path.slice().reverse() : path
    const fitted = platformApproach(points, ref, clear)
    if (!fitted) return
    if (fitted !== points) path = reverse ? fitted.reverse() : fitted
  }
  return path
}

export function alignPlatforms(s, path, edge) {
  function align() {
    const [stop, next] = path
    const first = connections(s, stop.id)[0]
    if (!first || first === edge) return
    const incoming = pathFor(s, first)
    const ref = incoming[0] === stop ? incoming[1] : incoming.at(-2)
    const length = distance(stop, ref)
    if (!length || distance(stop, next) < 38) return
    const dx = (ref.x - stop.x) / length
    const dz = (ref.z - stop.z) / length
    const along = dx * (next.x - stop.x) + dz * (next.z - stop.z)
    if (Math.abs(along) < 32) return
    const d = Math.sign(along) * Math.min(50, Math.abs(along) * 0.81)
    path.splice(1, 0, { x: stop.x + d * dx, z: stop.z + d * dz })
  }
  align()
  path.reverse()
  align()
  return path.reverse()
}
export const districts = (s) =>
  targets.filter((d) => (d === stadiumDistrict ? get(s, 'stadium') : s.stops.some((n) => n.district === d)))
export const bounds = (p) =>
  p.x > buildBounds.minX && p.x < buildBounds.maxX && p.z > buildBounds.minZ && p.z < buildBounds.maxZ
export const nearest = (items, p) =>
  items.reduce((a, b) => (!a || distance(p, b) < distance(p, a) ? b : a), null)

export function newGame() {
  return {
    version: 1,
    day: 0,
    elapsed: 0,
    cash: 25000000,
    trains: 5,
    fare: 2,
    step: 0,
    serial: 0,
    stops: stations.map(locate),
    edges: links.map(([a, b, via = []]) => ({
      a,
      b,
      via: via.map((p) => project(...p)),
      type: 'elevated',
      price: 0,
      water: 0,
    })),
    status: 'playing',
    history: [],
    visits: [],
    earnings: 0,
    fareCents: 0,
    bestDay: 0,
    metroLevel: 0,
    completedMetro: [],
    grants: 0,
    stadiumGrant: false,
    hearings: {},
  }
}

// The city's operating contract pays a credit per boarding in addition to fare revenue.
// Longer routes need more trains to keep the same frequency.
export function metrics(s) {
  let metres = 0,
    infrastructure = 0
  const adj = new Map(s.stops.map((p) => [p.id, []]))
  const existing = new Set()
  for (const e of s.edges) {
    const path = pathFor(s, e),
      len = length(path)
    adj.get(e.a).push([e.b, len])
    adj.get(e.b).push([e.a, len])
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i]
      const key = [a.x + ',' + a.z, b.x + ',' + b.z].sort().join('/')
      if (existing.has(key)) continue
      existing.add(key)
      metres += distance(a, b)
    }
    infrastructure += e.type === 'tunnel' ? len * 6 : e.water * 4
  }
  // Shorter links to the CBD attract more daily commuters than circuitous routes.
  const travel = { central: 0 },
    pending = ['central']
  while (pending.length) {
    const id = pending.shift()
    for (const [dst, d] of adj.get(id))
      if ((travel[dst] ?? Infinity) > travel[id] + d) {
        travel[dst] = travel[id] + d
        pending.push(dst)
      }
  }
  const hub = get(s, 'central')
  const capacity = s.trains * 1600
  const wait = Math.max(2, Math.round((((metres / 1000) * 4.2 + s.stops.length * 0.7) / s.trains) * 10) / 10)
  const service = Math.min(1.08, 1 - Math.max(-2, wait - 5) * 0.035)
  const gameDay = eventIn(s) === 0
  const fansByStop = {}
  const demand = s.stops.map((p) => {
    const detour = p.original === false ? Math.max(0, travel[p.id] - distance(p, hub) - 750) / 13000 : 0
    const fans = !gameDay ? 0 : p.id === 'stadium' ? 3000 : p.id === 'arena' ? 900 : 0
    const bay = p.id === 'eastbay' ? waterfront(s) : null
    // Class days bring commuters to campus. Weekend service retains
    // residential and recreation trips. These are fictional planning weights.
    let locationDemand = bay ? (p.demand * bay.total) / 1450 : p.demand
    if (weekend(s.day)) {
      if (isCampus(p)) locationDemand *= 0.47
      if (isBeach(p)) locationDemand *= 1.35
      if (p.id === 'cecil-commerce') locationDemand *= 0.66
    }
    // Fans share the same fare, access and capacity constraints as other riders.
    if (fans) fansByStop[p.id] = fans / (locationDemand + fans)
    if (bay?.fans) fansByStop[p.id] = bay.fans / bay.total
    return (
      (locationDemand + fans) *
      (p.upgraded ? 1.35 : 1) *
      Math.max(0.6, 1 - detour) *
      Math.max(0.4, service) *
      (1 - (s.fare - 2) * 0.145)
    )
  })
  const total = demand.reduce((a, b) => a + b, 0)
  const riders = Math.min(capacity, Math.round(total))
  // Round cumulative boardings so station totals always add up to the network total.
  let cumulative = 0
  const byStop = Object.fromEntries(
    s.stops.map((p, i) => {
      const before = Math.round(cumulative)
      cumulative += (demand[i] / total) * riders
      const served = Math.round(cumulative) - before
      if (fansByStop[p.id]) fansByStop[p.id] = Math.round(fansByStop[p.id] * served)
      return [p.id, served]
    }),
  )
  const fares = Math.round(riders * s.fare * 30),
    subsidy = riders * 42
  const running = s.trains * 33500
  const upkeep = Math.round(
    metres * 14 + infrastructure + s.stops.length * 11500 + s.stops.filter((p) => p.upgraded).length * 3600,
  )
  const profit = fares + subsidy - upkeep - running
  return {
    riders,
    byStop,
    fansByStop,
    metres,
    capacity,
    wait,
    fares,
    subsidy,
    upkeep,
    running,
    profit,
    unserved: Math.max(0, Math.round(total) - riders),
  }
}

export function milestones(s, m = metrics(s)) {
  const served = districts(s).length
  return [
    { title: 'Reach 7,500 daily riders', value: m.riders, goal: 7500, reward: 8000000 },
    { title: 'Serve 3 new neighborhoods', value: served, goal: 3, reward: 10000000 },
    {
      title: `Connect all ${targets.length} neighborhoods`,
      value: served,
      goal: targets.length,
      reward: 8000000,
    },
    {
      title: 'Carry 15,000 riders at a profit',
      value: m.riders,
      goal: 15000,
      extra: m.profit > 0 && served === targets.length,
      reward: 0,
    },
  ]
}

export function checkGoals(s, service) {
  const events = []
  if (s.cash < 0) {
    s.status = 'lost'
    return events
  }
  if (!s.stadiumGrant && get(s, 'stadium')) {
    const reward = 4000000
    s.stadiumGrant = true
    s.grants += reward
    s.cash += reward
    events.push({ title: 'EverBank Stadium grant', value: 1, goal: 1, reward, bonus: true })
  }
  claimRoutes(s, events)
  const goals = milestones(s, service)
  while (s.step < goals.length) {
    const g = goals[s.step]
    if (g.value < g.goal || g.extra === false) break
    s.grants += g.reward
    s.cash += g.reward
    s.step++
    if (s.step === goals.length) s.status = 'won'
    events.push(g)
  }
  return events
}

export function advanceTime(s, seconds) {
  if (s.status !== 'playing' || !Number.isFinite(seconds) || seconds <= 0) return false
  s.elapsed += seconds
  if (s.elapsed + 1e-9 < secondsPerDay) return false
  while (s.elapsed + 1e-9 >= secondsPerDay && s.status === 'playing') {
    s.elapsed = Math.max(0, s.elapsed - secondsPerDay)
    advanceDay(s)
  }
  return true
}

export function advanceDay(s) {
  if (s.status !== 'playing') return
  const m = metrics(s)
  const net = Math.round(m.profit / 30)
  closeServiceDay(s, m.riders)
  s.earnings += net
  s.cash += net
  closeHearingDay(s, m)
  s.day++
  if (s.day % 7 === 0) {
    s.history.push({ day: s.day, cash: s.cash, profit: m.profit, riders: m.riders })
    if (s.history.length > 52) s.history.shift()
  }
  if (s.cash < 0) s.status = 'lost'
}

export function customStop(s, p) {
  const near = nearest([...proposals, ...stations.map(locate)], p)
  const d = distance(p, near),
    district = d < 1250 ? near.district : 'Jacksonville'
  const demand = Math.round(480 + Math.max(0, 1 - d / 1200) * near.demand * 0.59)
  const num = s.stops.filter((n) => n.district === district).length + 1
  return { ...p, id: 'new' + s.serial, name: district + ' ' + num, district, demand }
}

export function survey(s, a, stop, via, type, isWater, planner) {
  const built = get(s, stop.id)
  const src = get(s, a)
  if (!src || !bounds(stop) || via.some((p) => !bounds(p)))
    return { error: 'Choose a site inside the city limits.' }
  const level = Math.max(built ? 0 : requiredLevel(stop), ...via.map(requiredLevel))
  if (level > s.metroLevel) return { error: lockReason(level), requiredLevel: level }
  if (a === stop.id || s.edges.some((e) => (e.a === a && e.b === stop.id) || (e.a === stop.id && e.b === a)))
    return { error: 'Choose two stations without a direct link.' }
  if (!built && isWater(stop)) return { error: 'Choose dry land for the station.' }
  // A custom stop here would permanently block the required stadium platform.
  if (!built && stop.id !== stadium.id && !get(s, stadium.id) && distance(stop, stadium) < 220) {
    return { error: 'Leave 220 m for EverBank Stadium or select the stadium site.' }
  }
  const nearestDist = distance(nearest(s.stops, stop), stop)
  if (!built && nearestDist < 220) return { error: 'Leave at least 220 m between stations.' }
  const controls = [src, ...via, stop]
  for (let i = 1; i < controls.length; i++) {
    if (distance(controls[i - 1], controls[i]) < 40) return { error: 'Leave more room between bends.' }
  }
  const limit = 'Build a shorter section first. Each link can span up to 4.5 km.'
  if (distance(src, stop) > 4500) return { error: limit }
  const plan = planner?.(s, controls, type)
  if (plan?.error) return plan
  const path = plan?.path ?? curvedPath(controls)
  if (plan) {
    const locked = path.find((p) => !bounds(p) || requiredLevel(p) > s.metroLevel)
    if (locked) return { error: 'Keep the bends within the unlocked area.' }
  }
  let water = 0,
    metres = 0
  for (let i = 1; i < path.length; i++) {
    const p = path[i - 1],
      q = path[i],
      d = distance(p, q)
    const n = Math.ceil(d / 20)
    for (let j = 0.5; j < n; j++)
      if (isWater({ x: p.x + ((q.x - p.x) * j) / n, z: p.z + ((q.z - p.z) * j) / n })) water += d / n
    metres += d
  }
  if (metres > 4500) return { error: limit, path }
  const track = Math.round((type === 'tunnel' ? metres * 3250 : metres * 1650 + water * 3300) / 1000) * 1000
  const stationPrice = built ? 0 : 1400000
  const price = track + stationPrice
  const edge = { a, b: stop.id, via: via.map(({ x, z }) => ({ x, z })), type, price, water }
  if (plan) edge.alignment = path.slice(1, -1).map(({ x, z }) => ({ x, z }))
  else if (via.length) edge.curved = true
  const dest = built || {
    ...stop,
    original: false,
    demand: Math.round(stop.demand * Math.min(1, 0.5 + nearestDist / 1100)),
  }
  const next = {
    ...s,
    serial: s.serial + 1,
    stops: built ? s.stops : [...s.stops, dest],
    edges: [...s.edges, edge],
    cash: s.cash - price,
  }
  openHearingStation(next, dest.id)
  return { price, water, metres, track, stationPrice, next, metrics: metrics(next), dest, edge, path, rerouted: plan?.rerouted }
}

export function recover(raw, fallback = newGame) {
  try {
    const s = JSON.parse(raw)
    s.stadiumGrant ??= false
    s.visits ??= []
    // Version 1 saved net cash, which cannot recover historical fare totals.
    // Retain its full network and start the new ledger from the next day.
    s.fareCents ??= 0
    s.bestDay ??= 0
    s.metroLevel ??= 0
    s.completedMetro ??= []
    s.hearings ??= {}
    // Earlier saves only stored the date.
    if (!Number.isFinite(s.elapsed) || s.elapsed < 0 || s.elapsed >= secondsPerDay) s.elapsed = 0
    const validPoint = (p) => Number.isFinite(p.x) && Number.isFinite(p.z) && bounds(p)
    if (
      s.version !== 1 ||
      !['playing', 'lost', 'won'].includes(s.status) ||
      typeof s.stadiumGrant !== 'boolean' ||
      !Number.isSafeInteger(s.metroLevel) ||
      !levels[s.metroLevel] ||
      !Number.isSafeInteger(s.fareCents) ||
      s.fareCents < 0 ||
      !Number.isSafeInteger(s.bestDay) ||
      s.bestDay < 0 ||
      !Array.isArray(s.completedMetro) ||
      !s.completedMetro.every((id) => Object.hasOwn(corridors, id)) ||
      new Set(s.completedMetro).size !== s.completedMetro.length ||
      !['cash', 'day', 'step', 'trains', 'serial', 'grants', 'earnings'].every((k) =>
        Number.isSafeInteger(s[k]),
      ) ||
      s.day < 0 ||
      !validHearings(s) ||
      s.step < 0 ||
      s.step > 4 ||
      s.trains < 1 ||
      s.trains > 40 ||
      !Number.isFinite(s.fare) ||
      s.fare < 0 ||
      s.fare > 5 ||
      new Set(s.stops.map((p) => p.id)).size !== s.stops.length ||
      !links.every(([a, b], i) => s.edges[i]?.a === a && s.edges[i]?.b === b) ||
      !s.stops.every((p) => connections(s, p.id).length > 0) ||
      !Array.isArray(s.history) ||
      !Array.isArray(s.visits) ||
      s.visits.length >= levels.length ||
      !s.visits.every(
        (v, i) =>
          levels.some((t) => t.riders === v.riders) &&
          v.riders > (s.visits[i - 1]?.riders || 0) &&
          typeof v.pending === 'boolean' &&
          typeof v.story === 'string' &&
          Number.isSafeInteger(v.grant) &&
          v.grant >= 0,
      ) ||
      !stations.every((n) => get(s, n.id)) ||
      !s.stops.every(
        (p) =>
          validPoint(p) &&
          typeof p.name === 'string' &&
          typeof p.district === 'string' &&
          /^[a-z0-9_\-]+$/i.test(p.id) &&
          Number.isFinite(p.demand) &&
          p.demand > 0,
      ) ||
      !s.edges.every(
        (e) =>
          get(s, e.a) &&
          get(s, e.b) &&
          e.via.every(validPoint) &&
          (e.alignment === undefined || (Array.isArray(e.alignment) && e.alignment.every(validPoint))) &&
          Number.isFinite(e.price) &&
          Number.isFinite(e.water),
      ) ||
      !Number.isFinite(metrics(s).profit)
    )
      return fallback()
    return s
  } catch {
    return fallback()
  }
}
