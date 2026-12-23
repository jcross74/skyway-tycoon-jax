// Speeds are gameplay assumptions in mph, converted to meters per second.
// The map does not encode individual speed limits or one-way restrictions.
import { stations } from './locations.js'
import { locate, proposals } from './game.js'
import { activationThreshold, commuteDemand, downtown, stadiumCenter } from './commuters.js'
import { roadWidths as widths } from './road-widths.js'
import { eastBay, innerLane, outerLane } from './east-bay.js'

const speeds = { minor: 20, tertiary: 25, secondary: 30, primary: 35, trunk: 45, motorway: 60 }
const station = locate(stations.find((p) => p.id === 'lavilla'))
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
const dot = (a, b) => a.u * b.u + a.v * b.v
const turn = (a, b) => a.u * b.v - a.v * b.u
const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z)

function reverse(a) {
  return { ...a, x: a.x + a.u * a.length, z: a.z + a.v * a.length, u: -a.u, v: -a.v }
}

function closest(a, p) {
  const d = clamp((p.x - a.x) * a.u + (p.z - a.z) * a.v, 0, a.length)
  return Math.hypot(a.x + a.u * d - p.x, a.z + a.v * d - p.z)
}

// Join compatible street ends, preferring a straight continuation at a
// fork. This keeps a car on one street across map feature boundaries.
function streets(roads) {
  const bay = eastBay(roads)
  const ends = new Map(),
    entries = [],
    grid = new Map()
  function cells(s, visit) {
    const n = Math.ceil(s.length / 100)
    for (let i = 0; i <= n; i++) {
      const d = (s.length * i) / n
      const x = Math.floor((s.x + d * s.u) / 120),
        z = Math.floor((s.z + d * s.v) / 120)
      visit(x, z)
    }
  }
  function segments(road, points, lane) {
    const parts = []
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        [bx, bz] = points[i]
      const length = Math.hypot(bx - x, bz - z)
      if (!length) continue
      const a = { x, z, u: (bx - x) / length, v: (bz - z) / length, length, road, lane }
      parts.push(a)
      if (road === 'motorway') continue
      cells(a, (x, z) => {
        const key = x * 1000 + z
        if (!grid.has(key)) grid.set(key, [])
        grid.get(key).push(a)
      })
    }
    return parts
  }
  for (const [road, bridge, points] of roads) {
    if (bridge || !speeds[road] || bay?.lines.has(points)) continue
    const parts = segments(road, points, widths[road] * 0.23)
    if (!parts.length) continue
    const start = { parts, a: parts[0] },
      end = { parts, a: reverse(parts.at(-1)), back: true }
    start.other = end
    end.other = start
    for (const entry of [start, end]) {
      const key = Math.round(entry.a.x) + ',' + Math.round(entry.a.z)
      if (!ends.has(key)) ends.set(key, [])
      ends.get(key).push(entry)
      entries.push(entry)
    }
  }
  for (const choices of ends.values()) {
    for (const p of choices) {
      if (p.next) continue
      let best = 0.25
      for (const q of choices) {
        if (p === q || q.next || (p.a.road === 'motorway') !== (q.a.road === 'motorway')) continue
        const score = dot(p.a, q.a)
        if (score < best) {
          p.next = q
          best = score
        }
      }
      if (p.next) p.next.next = p
    }
  }
  const routes = []
  // Start at the open ends first, then pick up closed circuits.
  for (const closed of [false, true]) {
    for (const start of entries) {
      if (start.used || (!closed && start.next)) continue
      let e = start
      const path = []
      while (e && !e.used) {
        e.used = e.other.used = true
        if (e.back) {
          for (let j = e.parts.length - 1; j >= 0; j--) path.push(reverse(e.parts[j]))
        } else path.push(...e.parts)
        e = e.other.next
      }
      routes.push({ path, closed })
    }
  }

  // Turn back at the two end junctions, never by reversing onto the wrong
  // carriageway. The inner loop carries the additional game-day traffic.
  if (bay) {
    const path = [...bay.east, ...bay.west, bay.east[0]]
    for (const offset of [outerLane, innerLane]) {
      routes.push({ path: segments('primary', path, offset), oneWay: true, fans: offset === innerLane })
    }
  }

  // The simplified map often has crossing lines without a shared vertex.
  // Resolve crossings only on selected routes, using nearby grid cells.
  function crossings(s) {
    if (s.road === 'motorway') return []
    const seen = new Set(),
      cuts = []
    cells(s, (x, z) => {
      for (let i = x - 1; i <= x + 1; i++) {
        for (let j = z - 1; j <= z + 1; j++) {
          const key = i * 1000 + j
          if (seen.has(key)) continue
          seen.add(key)
          for (const b of grid.get(key) || []) {
            const det = turn(s, b)
            if (Math.abs(det) < 0.5) continue
            const dx = b.x - s.x,
              dz = b.z - s.z
            const t = (dx * b.v - dz * b.u) / det
            const u = (dx * s.v - dz * s.u) / det
            if (t >= -3 && t <= s.length + 3 && u >= -3 && u <= b.length + 3) cuts.push(t)
          }
        }
      }
    })
    return cuts
  }
  return { routes, crossings }
}

function lanePoint(s, d) {
  // Positive Z points south. Turning clockwise from (u,v) gives the right lane.
  return { x: s.x + d * s.u - s.v * s.lane, z: s.z + d * s.v + s.u * s.lane }
}

// Build a cyclic lane with rounded corners. At a road end the car steers
// through a semicircle onto the other lane instead of jumping back to spawn.
function lane(path, crossings) {
  const points = []
  function add(p, s, factor = 1) {
    const speed = speeds[s.road] * 0.44704 * factor
    points.push({ ...p, speed, road: s.road })
  }
  function trim(s, other) {
    const cosine = dot(s, other)
    // Keep a turnaround out of the cross traffic on a through road.
    const setback = cosine < -0.999 ? s.lane + 10 : 2 + 11 * Math.sqrt(1 - Math.min(1, cosine))
    return Math.min(s.length * 0.42, setback)
  }
  for (let i = 0; i < path.length; i++) {
    const a = path[i],
      b = path[(i + 1) % path.length]
    const start = trim(a, path[(i + path.length - 1) % path.length])
    const end = a.length - trim(a, b)
    const cuts = crossings(a)
    const count = Math.ceil((end - start) / 8)
    for (let j = 0; j <= count; j++) {
      const d = start + ((end - start) * j) / count
      const crossing = cuts.some((t) => Math.abs(d - t) < 8)
      add(lanePoint(a, d), a, crossing ? 0.72 : 1)
    }
    if (dot(a, b) < -0.999) {
      for (let j = 1; j < 16; j++) {
        const t = (Math.PI * j) / 16
        const d = end + Math.sin(t) * a.lane,
          r = Math.cos(t) * a.lane
        add({ x: a.x + d * a.u - r * a.v, z: a.z + d * a.v + r * a.u }, a)
      }
    } else {
      const p = lanePoint(a, end),
        q = lanePoint(b, trim(b, a))
      const h = distance(p, q) * 0.39
      const steps = Math.max(3, Math.ceil(h * 1.4))
      for (let j = 1; j < steps; j++) {
        const t = j / steps,
          f = 1 - t
        const w = t * t * (3 - 2 * t),
          bend = 3 * t * f * h
        add(
          {
            x: p.x + (q.x - p.x) * w + bend * (f * a.u - t * b.u),
            z: p.z + (q.z - p.z) * w + bend * (f * a.v - t * b.v),
          },
          a,
        )
      }
    }
  }
  return points
}

// Use curvature for corner speeds. Propagate braking backwards from slow
// points and acceleration forwards, including across the loop boundary.
function schedule(points) {
  const n = points.length
  for (let i = 0; i < n; i++) {
    const p = points[i],
      q = points[(i + 1) % n]
    p.length = Math.max(0.0001, distance(p, q))
    p.u = (q.x - p.x) / p.length
    p.v = (q.z - p.z) / p.length
  }
  let slowest = 0
  for (let i = 0; i < n; i++) {
    const a = points[(i + n - 1) % n],
      p = points[i]
    const curvature = (2 * Math.hypot(p.u - a.u, p.v - a.v)) / (a.length + p.length)
    if (curvature > 0) p.speed = Math.min(p.speed, Math.max(2.6, Math.sqrt(2.7 / curvature)))
    if (p.speed < points[slowest].speed) slowest = i
    p.hx = a.u + p.u
    p.hz = a.v + p.v
  }
  for (let j = 0; j < n; j++) {
    const i = (slowest + n - j) % n
    const p = points[i],
      previous = points[(i + n - 1) % n]
    previous.speed = Math.min(previous.speed, Math.sqrt(p.speed ** 2 + 2 * 3.1 * previous.length))
  }
  let duration = 0
  for (let j = 0; j < n; j++) {
    const i = (slowest + j) % n
    const p = points[i],
      q = points[(i + 1) % n]
    q.speed = Math.min(q.speed, Math.sqrt(p.speed ** 2 + 2 * 2.1 * p.length))
  }
  for (let i = 0; i < n; i++) {
    const p = points[i],
      q = points[(i + 1) % n]
    p.time = duration
    p.dt = (2 * p.length) / (p.speed + q.speed)
    duration += p.dt
  }
  return duration
}

function move(car, points, time) {
  let i = car.index
  if (points[i].time > time) i = 0
  while (i + 1 < points.length && points[i + 1].time <= time) i++
  const p = points[i],
    q = points[(i + 1) % points.length]
  const elapsed = time - p.time
  const acceleration = (q.speed - p.speed) / p.dt
  const f = (elapsed * (p.speed + (acceleration * elapsed) / 2)) / p.length
  car.index = i
  car.x = p.x + f * (q.x - p.x)
  car.z = p.z + f * (q.z - p.z)
  car.yaw = -Math.atan2(p.hz + f * (q.hz - p.hz), p.hx + f * (q.hx - p.hx))
  car.road = p.road
  car.speed = p.speed + elapsed * acceleration
  car.braking = acceleration < -0.7
}

// Give the first arrival a clear crossing. Work in seconds to the
// intersection so that a faster car several lengths back can still yield.
function yieldAtCrossing(a, b) {
  const det = turn(a, b)
  if (Math.abs(det) < 0.54) return
  const x = b.x - a.x,
    z = b.z - a.z
  const da = (x * b.v - z * b.u) / det
  const db = (x * a.v - z * a.u) / det
  if (da < -7 || db < -7) return
  const ta = da / a.speed,
    tb = db / b.speed
  const gap = 7 / a.speed + 7 / b.speed
  if (Math.min(ta, tb) > 3.4 || Math.abs(ta - tb) > gap) return
  const waiting = ta > tb ? a : b
  const remaining = ta > tb ? da : db
  if (remaining < 1) return
  const delay = Math.max(0.2, Math.min(ta, tb) + gap)
  waiting.limit = Math.min(waiting.limit, Math.max(0.15, remaining / delay / waiting.cruise))
}

function checkCrossings(cars) {
  const cells = new Map()
  for (const car of cars) {
    car.limit = 1
    if (car.road === 'motorway') continue
    car.u = Math.cos(car.yaw)
    car.v = -Math.sin(car.yaw)
    const x = Math.floor(car.x / 96),
      z = Math.floor(car.z / 96)
    for (let i = x - 1; i <= x + 1; i++) {
      for (let j = z - 1; j <= z + 1; j++) {
        const others = cells.get(i * 1000 + j)
        if (others) for (const other of others) yieldAtCrossing(car, other)
      }
    }
    const key = x * 1000 + z
    if (!cells.has(key)) cells.set(key, [])
    cells.get(key).push(car)
  }
}

// A road can cross downtown or bend around it. Classify by the car's
// current heading, not by the order of the points in the map.
function commuteLane(car) {
  const x = downtown.x - car.x,
    z = downtown.z - car.z
  const radius = Math.hypot(x, z)
  const projection = x * Math.cos(car.yaw) - z * Math.sin(car.yaw)
  if (radius > 4000 || Math.abs(projection) < Math.max(120, radius * 0.45)) return null
  return projection > 0
}

// Bay Street bends past the south lots. Aim that stretch at the junction
// by the lots so eastbound cars don't become departures halfway around the bend.
const southEntrance = { x: 2224, z: 429 }
function stadiumHeading(car) {
  const alongBay = car.road === 'primary' && car.z > 225 && car.x < 2380
  const target = alongBay ? southEntrance : stadiumCenter
  const x = target.x - car.x,
    z = target.z - car.z
  const radius = Math.hypot(x, z)
  const along = x * Math.cos(car.yaw) - z * Math.sin(car.yaw)
  if (radius > 1750 || Math.abs(along) < Math.max(32, radius * 0.3)) return 0
  return Math.sign(along)
}

function admit(car, volume, cars, inView) {
  const wanted = !!car.tracked || car.threshold < volume
  if (car.visible !== wanted && !inView?.(car)) car.visible = wanted
  if (car.visible) cars.push(car)
  else car.limit = 1
}

// Both carriageways from the west approach to the south lots.
export const onBayStreet = (car) =>
  car.road === 'primary' && car.x >= 1490 && car.x < 2150 && car.z > 225 && car.z < 470

// An extra driver may enter halfway between two ordinary cars, then moves,
// queues and yields independently. Only active cars affect other drivers.
function dispatch(route, demand, cars, inView, gameTraffic) {
  const { fleet, slots, moving, duration, points } = route
  moving.length = 0
  for (let i = 0; i < fleet.length; i++) {
    const back = fleet[i],
      front = fleet[(i + 1) % fleet.length],
      car = slots[i]
    moving.push(back)
    if (!car.visible) {
      if (!demand.inbound && !demand.outbound && !gameTraffic) continue
      const gap = front === back ? duration : (duration + front.phase - back.phase) % duration
      if (gap < 8.6) continue
      car.phase = (back.phase + gap / 2) % duration
      move(car, points, car.phase)
      car.cruise = car.speed
      car.pace = Math.min(front.pace, back.pace)
      car.speed *= car.pace
    }
    const inbound = route.downtown ? commuteLane(car) : null
    const commute = inbound === null ? 0 : inbound ? demand.inbound : demand.outbound
    // On the stadium approaches, fan traffic competes for the same gaps as
    // rush hour. Keep normal two-way traffic and the commute elsewhere.
    const fans = gameTraffic && gameTraffic * stadiumHeading(car)
    const volume = fans < 0 ? commute * (1 + fans) : Math.max(commute, fans)
    admit(car, volume, cars, inView)
    if (car.visible) moving.push(car)
  }
}

// Keep street traffic visible at proposed suburban stations. Short local
// routes leave more of the fleet available for the downtown rush and highways.
function serveDistricts(routes) {
  const local = routes.filter((r) => !r.downtown && !r.approach && r.length >= 260 && r.length <= 1600)
  for (const stop of proposals) {
    if (!stop.region || distance(stop, downtown) < 3000) continue
    let best,
      score = 600
    for (const route of local) {
      for (const s of route.path) {
        if (
          s.road === 'motorway' ||
          Math.abs(s.x - stop.x) > s.length + score ||
          Math.abs(s.z - stop.z) > s.length + score
        )
          continue
        const cost = closest(s, stop) + (s.road === 'minor' ? 65 : 0)
        if (cost < score) {
          score = cost
          best = route
        }
      }
    }
    if (best) best.priority = 80
  }
}

export function createTraffic(roads, low = false) {
  const { routes, crossings } = streets(roads)
  const cars = [],
    extras = [],
    active = []
  // Leave room for the longer routes through Arlington and the outer districts.
  const budget = low ? 720 : 1450
  let seed = 797
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  let bayRoute
  for (const route of routes) {
    let length = 0,
      stadium = Infinity,
      center = Infinity,
      near = Infinity,
      mph = 0
    for (const s of route.path) {
      length += s.length
      mph += s.length * speeds[s.road]
      center = Math.min(center, closest(s, downtown))
      stadium = Math.min(stadium, closest(s, stadiumCenter))
      near = Math.min(near, closest(s, station))
    }
    route.length = length
    route.opening = near < 65 && length > 250
    route.downtown = center < 2250
    route.approach = stadium < 650 && length >= 220
    const weight = (mph / length) ** 0.6 * Math.min(1, length / 350)
    route.priority = route.opening ? 100 : weight * (route.downtown ? 2 : 1) * random()
    // Keep everyday traffic in both directions on Bay even on game days.
    if (!route.fans && route.approach && length > (bayRoute?.length ?? 0) && route.path.some(onBayStreet)) {
      bayRoute = route
    }
  }
  if (bayRoute) bayRoute.priority = 90
  serveDistricts(routes)
  routes.sort((a, b) => b.priority - a.priority)
  for (const route of routes) {
    // Give the quieter approaches a game-day fleet even if none of the
    // ordinary drivers use them, including on low graphics.
    const eventOnly = route.fans || cars.length >= budget
    if (eventOnly && (!route.approach || !route.path.some((s) => s.road !== 'minor'))) continue
    if (route.length < 32) continue
    const outbound = route.path
    const inbound = [...outbound].reverse().map(reverse)
    const loops = route.oneWay ? [outbound] : route.closed ? [outbound, inbound] : [outbound.concat(inbound)]
    for (const path of loops) {
      if (!eventOnly && cars.length >= budget) break
      const points = lane(path, crossings)
      const duration = schedule(points)
      // Time headways preserve a safe gap even where the line slows down.
      const headway = (route.opening ? 8.5 : route.downtown ? 15 : 27) * (low ? 1.35 : 1)
      const n = eventOnly
        ? Math.max(1, Math.floor(duration / (low ? 5.8 : 4.8)))
        : Math.min(budget - cars.length, Math.max(1, Math.round(duration / headway)))
      const interval = duration / n
      const fleet = []
      let phase = random() * interval
      if (route.opening) {
        const nearest = points.reduce((a, b) => (distance(a, station) < distance(b, station) ? a : b))
        phase = (nearest.time + duration - 1.5) % interval
      }
      for (let j = 0; j < n; j++) {
        const jitter = j === 0 ? 0 : (random() - 0.5) * 0.26 * interval
        const car = {
          index: 0,
          phase: (duration + phase + j * interval + jitter) % duration,
          y: 0.12,
          visible: !eventOnly,
          pace: 1,
          limit: 1,
        }
        move(car, points, car.phase)
        car.cruise = car.speed
        if (eventOnly) {
          car.fan = true
          car.threshold = activationThreshold(extras.length)
          extras.push(car)
        } else cars.push(car)
        fleet.push(car)
      }
      fleet.sort((a, b) => a.phase - b.phase)
      const slots =
        !eventOnly && ((route.downtown && route.length >= 250) || route.approach) && interval >= 8
          ? fleet.map((car) => {
              const extra = {
                ...car,
                commuter: true,
                visible: false,
                threshold: activationThreshold(extras.length),
              }
              extras.push(extra)
              return extra
            })
          : null
      active.push({
        fleet,
        duration,
        points,
        slots,
        moving: slots ? [] : fleet,
        downtown: route.downtown && route.length >= 250,
        approach: route.approach,
        eventOnly,
        awake: !eventOnly,
      })
    }
  }
  let untilCheck = 0
  const base = cars.length
  const demand = commuteDemand()
  function refresh(inView, gameTraffic) {
    cars.length = base
    for (const route of active) {
      if (route.eventOnly) {
        if (!route.awake && !gameTraffic) continue
        route.awake = !!gameTraffic
        for (const car of route.fleet) {
          admit(car, gameTraffic && gameTraffic * stadiumHeading(car), cars, inView)
          if (car.visible) route.awake = true
        }
      } else if (route.slots) dispatch(route, demand, cars, inView, route.approach ? gameTraffic : 0)
    }
  }
  return {
    cars,
    pool: [...cars, ...extras],
    update(dt, peak = null, reset = false, inView, gameTraffic = 0) {
      if (!demand.update(dt, peak, reset)) return
      if (!dt) {
        refresh(undefined, gameTraffic)
        untilCheck = 0
        return
      }
      while (dt > 0) {
        if (untilCheck <= 0) {
          refresh(inView, gameTraffic)
          checkCrossings(cars)
          untilCheck = 0.2
        }
        const step = Math.min(dt, untilCheck)
        dt -= step
        untilCheck -= step
        for (const { moving: fleet, duration, points, awake } of active) {
          if (!awake) continue
          for (let i = 0; i < fleet.length; i++) {
            const car = fleet[i],
              ahead = fleet[(i + 1) % fleet.length]
            const gap = (duration + ahead.phase - car.phase) % duration
            const room = car.fan || car.commuter || ahead.commuter ? (gap - 2.7) / 1.5 : (gap - 3) / 3
            const limit = ahead === car ? car.limit : Math.min(car.limit, clamp(room, 0.08, 1))
            const change = clamp(limit - car.pace, (-3.8 * step) / car.cruise, (2 * step) / car.cruise)
            car.phase = (car.phase + step * (car.pace + change / 2)) % duration
            car.pace += change
            move(car, points, car.phase)
            car.cruise = car.speed
            car.speed *= car.pace
            car.braking ||= change < (-0.5 * step) / car.cruise
          }
        }
      }
    },
  }
}
