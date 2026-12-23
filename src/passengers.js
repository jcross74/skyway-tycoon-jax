// Paths use the station's local coordinates. The south platform is the
// reference. The other entrance is a half-turn away, including its stairs.
import { miniature } from './models.js'
import { buildWalker, fanOutfits, walkingStep } from './riders.js'
import { platformHeight as deck, treadDepth } from './platform.js'
import { railScale, trackOffset, railLevel } from './guideways.js'

const ground = 0.22
const walkSpeed = 3.05
const stairSpeed = 1.43
const doorCenters = [-23.4, -6.6, 6.6, 23.4]
const wardrobe = [1, 5, 11, 7, 0, 16, 9, 12, 15, 10, 8]
const clamp = (v) => Math.min(1, Math.max(0, v))

// Timing is measured from the instant the door panels reach the open stops.
export const doorMotion = 0.82
export const doorDelay = 0.24
export const dwell = 3.4
export const openHalf = dwell - doorDelay - doorMotion
const closedAt = 2 * openHalf + doorMotion

function path(points) {
  const segments = []
  let time = 0,
    distance = 0
  for (let i = 1; i < points.length; i++) {
    const [x, z, y = deck] = points[i - 1]
    const [endX, endZ, endY = deck] = points[i]
    const dx = endX - x,
      dz = endZ - z,
      dy = endY - y
    const length = Math.hypot(dx, dz)
    const slope = Math.abs(dy) > 1 ? Math.sign(dy) : 0
    const duration = length / (slope ? stairSpeed : walkSpeed)
    segments.push({ x, z, y, dx, dz, dy, slope, length, duration, distance, time, yaw: Math.atan2(dx, dz) })
    time += duration
    distance += length
  }
  return { segments, time }
}

function sample(route, t) {
  const list = route.segments
  const i = list.findIndex((s) => t < s.time + s.duration)
  const leg = list[i < 0 ? list.length - 1 : i]
  const f = clamp((t - leg.time) / leg.duration)
  const slope = leg.slope
  const advance = f * leg.length
  // Turn the shoulders over a few steps instead of snapping at the landing.
  let yaw = leg.yaw
  if (i >= 0) {
    const turn = (other, weight) => {
      const delta = other.yaw - leg.yaw
      yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * weight * 0.5
    }
    if (i > 0) turn(list[i - 1], clamp(1 - (f * leg.duration) / 0.19))
    if (i + 1 < list.length) turn(list[i + 1], clamp(1 - ((1 - f) * leg.duration) / 0.19))
  }
  return {
    x: leg.x + leg.dx * f,
    z: leg.z + leg.dz * f,
    y: leg.y + leg.dy * f,
    yaw,
    slope,
    phase:
      i < 0 ? -1 : (slope ? advance / (2 * treadDepth) : (leg.distance + advance) / (2 * walkingStep)) % 1,
  }
}

function routes(x, slot) {
  // Side-by-side traffic has room to turn at the gap in the platform railing.
  const up = 17.95,
    down = slot === 1 ? 19.65 : 20.9
  const exitX = slot === 1 ? 7.15 : 8.6
  const queueX = x + 1.46 + slot * 1.54
  const climb = path([
    [1, 3, ground],
    [5.85, 8, ground],
    [5.85, 17.1, ground],
    [5, up, 0],
    [-11, up, deck / 2],
    [-15, up, deck / 2],
    [-31, up],
    [-31.9, up],
    [-32.65, 17.2],
    [-32.65, 10.92],
    [-31.68, 9.95],
    [queueX - 0.82, 9.95],
    [queueX, 9.13],
    [queueX, 7.65],
    [queueX, 6.17],
  ])
  // A busy doorway holds two people at the back of the vestibule and
  // one at the front. The first person off clears the way for the others.
  const inside = [
    [x - 0.8, 1.34, deck + 0.08],
    [x + 0.8, 1.34, deck + 0.08],
    [x, 2.6, deck + 0.08],
  ]
  const board = path([
    ...(slot ? [[queueX, 6.17]] : []),
    [x + 1.46, 6.17],
    [x + 0.2, 4.98],
    [x + 0.2, 3.85, deck + 0.13],
    inside[slot],
  ])
  const leave = path([
    inside[2 - slot],
    [x - 0.33, 3.85, deck + 0.13],
    [x - 0.33, 5],
    [x - 0.33, 7.8],
    [x - 1.12, 8.59],
    [-34.1, 8.59],
    [-35.08, 9.57],
    [-35.08, down - 0.92],
    [-34.16, down],
    [-31, down],
    [-15, down, deck / 2],
    [-11, down, deck / 2],
    [5, down, 0],
    [exitX - 0.78, down, ground],
    [exitX, down - 0.78, ground],
    [exitX, 7.6, ground],
    [exitX - 4.15, 3, ground],
  ])
  // Paths cross once where people joining the queue turn toward the track.
  climb.crossing = { x: queueX, time: climb.time - (8.59 - 6.17) / walkSpeed }
  leave.aisle = leave.segments.find((s) => s.z === 8.59 && s.dz === 0)
  return { climb, board, leave }
}
// Fill the center doors first, alternating platforms, before adding a
// second or third person to any doorway.
const paths = Array.from({ length: 3 }, (_, slot) =>
  [1, 2, 0, 3].flatMap((door, i) => {
    const route = routes(doorCenters[door], slot)
    return [1, -1].map((side) => ({
      route,
      side,
      slot,
      order: i + 4 * slot,
      delay: [0.08, 0.2, 0.04, 0.14][i] + (side < 0 ? 0.04 : 0),
    }))
  }),
).flat()
const positive = paths.filter(path => path.side === 1)
const negative = paths.filter(path => path.side === -1)
const queueStep = (7.65 - 6.17) / walkSpeed

// Pause at the edge of the aisle when a group leaving another doorway
// is about to pass. All walkers here travel at the same speed.
function yieldToExits(lane, trips) {
  const { x, time } = lane.route.climb.crossing
  const crossings = []
  for (const trip of trips) {
    const aisle = trip.route.aisle
    if (trip.side === lane.side && aisle && aisle.x > x) {
      crossings.push(trip.start + aisle.time + (aisle.x - x) / walkSpeed)
    }
  }
  crossings.sort((a, b) => a - b)
  for (const rider of lane.waiting) {
    const arrival = rider.start + time
    let clear = arrival
    for (const crossing of crossings) {
      if (Math.abs(clear - crossing) < 0.62) clear = crossing + 0.62
    }
    if (clear > arrival) {
      rider.hold = time - 0.59
      rider.delay = clear - arrival
    }
  }
}

// Space between the door queues and the ends of the platforms. Fill scattered
// positions before forming groups. The second platform is rotated 180 degrees.
// Pairs mark spots beside the lifts and benches, away from the aisle.
const spaces = [
  -10.6,
  1.6,
  -27.8,
  16.2,
  -37.3,
  [-29.2, 13.35],
  -15.4,
  20.2,
  -41.6,
  4.65,
  34.9,
  [5.7, 13.35],
  -8.65,
  13,
  [14.8, 13.35],
  39.1,
  [-39.2, 13.35],
  -12.3,
  18.5,
  [-13.5, 13.35],
  [-19.45, 13.35],
  -0.25,
  [26.4, 13.35],
  -29.7,
  [2.95, 13.35],
  [-27.6, 13.35],
  -35.35,
  [17.1, 13.35],
  [-37.6, 13.35],
  [30, 13.35],
  3.15,
  [-17.85, 13.35],
]

// A visit samples the daily estimate after fares and capacity have been applied.
// Only regular riders commute. The event crowd keeps its own pattern.
function exchangeSize(riders) {
  return riders > 0 ? Math.min(paths.length, Math.max(1, Math.round(riders / 200))) : 0
}

function demand(served, fans, direction) {
  const commuters = served - fans
  const inflow = commuters * (1 + 1.4 * Math.abs(direction)) + fans
  const counterflow = commuters * (1 - 0.48 * Math.abs(direction)) + fans
  const arriving = direction > 0 ? inflow : counterflow
  const departing = direction > 0 ? counterflow : inflow
  return {
    off: exchangeSize(arriving),
    on: exchangeSize(departing),
    waiting: Math.min(spaces.length * 2, Math.round(departing / 75)),
    offRegular: arriving ? 1 - fans / arriving : 1,
    onRegular: departing ? 1 - fans / departing : 1,
  }
}

function platformFlow(now, seed, paths) {
  const side = paths[0].side
  const parity = side < 0 ? 1 : 0
  const share = count => Math.floor((count + 1 - parity) / 2)
  let serial = seed * 13 + parity * 19
  const lanes = [],
    trips = []
  let lastOpening = -Infinity
  let daily, supporters, commute, load, exchange
  let standing = []
  const outfit = (n, fan = false) =>
    fan ? fanOutfits[(n * 5) % fanOutfits.length] : wardrobe[(n * 7) % wardrobe.length]
  function setLoad(clock, served, fans, direction) {
    if (daily === served && supporters === fans && commute === direction) return
    daily = served
    supporters = fans
    commute = direction
    load = demand(served, fans, direction)
    // Model both queues even at quiet stops, so a train serving only one
    // track never boards its passengers from the opposite platform.
    load.on = Math.max(load.on ? 1 : 0, share(load.on))
    load.off = Math.max(load.off ? 1 : 0, share(load.off))
    load.waiting = share(load.waiting)
    const { on: count, waiting: onDeck, onRegular: regular } = load
    // Stagger the turnover of a large crowd. People already waiting keep
    // their clothes when more passengers arrive for the game.
    const previous = standing.filter((person) => clock < person.end)
    standing = Array.from({ length: onDeck }, (_, i) => {
      const n = 2 * i + parity + seed * 17
      const index = (i + (side < 0 ? 5 : 0)) % spaces.length
      const spot = spaces[index]
      const [x, z] = Array.isArray(spot) ? spot : [spot, 6.75]
      const start = clock === now || i < previous.length ? clock : clock + ((n * 0.618) % 1)
      const style = outfit(n + 37, i >= Math.round(onDeck * regular))
      return {
        side,
        style,
        x,
        z: z + Math.sin(n * 2.1) * 0.52,
        yaw: Math.PI + Math.sin(n * 3.6) * 0.82,
        start,
        end: Infinity,
      }
    })
    for (let i = onDeck; i < previous.length; i++) {
      const p = previous[i]
      if (p.end === Infinity) p.end = clock + ((i * 0.618) % 1) * 2.2
      if (clock < p.end) standing.push(p)
    }
    if (lanes.length > count) lanes.length = count
    while (lanes.length < count) {
      const rank = lanes.length
      const { route, side, order } = paths[rank]
      const stagger = [21, 12, 5, 30, 16, 25, 8, 3, 19, 10, 27.92, 14][order] + (side < 0 ? 1.45 : 0)
      const waiting = [
        { start: clock - route.climb.time - 5, ticket: serial++ },
        { start: clock - stagger, ticket: serial++ },
      ]
      lanes.push({ ...paths[rank], waiting })
    }
    for (const [i, lane] of lanes.entries()) lane.fan = i >= Math.round(count * regular)
    // Start with people already descending from an earlier train.
    if (clock === now) {
      for (let rank = 0; rank < load.off; rank++) {
        const { route, side, order } = paths[rank]
        if (order % 2 !== 0) continue
        const top = route.leave.segments.find((p) => p.slope < 0).time
        const age = [4.2, 18.75, 11, 1.6, 8, 15.3][order / 2] + (side < 0 ? 1.28 : 0)
        trips.push({
          route: route.leave,
          side,
          start: clock - top - age,
          outfit: outfit(serial++, rank >= Math.round(load.off * load.offRegular)),
        })
      }
    }
  }
  function visit(opening) {
    // If multiple services share a platform, serve one door exchange at a time.
    if (opening - lastOpening < 2 * dwell - 0.01) return
    lastOpening = opening
    exchange = { off: load.off, on: 0 }
    // Riders getting off have first use of all doors, including those
    // without a boarding queue in the opposite direction.
    for (let i = 0; i < load.off; i++) {
      const { route, side, delay, slot } = paths[i]
      trips.push({
        route: route.leave,
        side,
        start: opening + delay + [0, 0.18, 0.72][slot],
        outfit: outfit(serial++, i >= Math.round(load.off * load.offRegular)),
        opening,
      })
    }
    for (const lane of lanes) {
      const { route, side, delay, waiting, order } = lane
      const boardAt = opening + 1.91 + delay
      if (waiting[0].start + route.climb.time + (waiting[0].delay ?? 0) > boardAt) continue
      const rider = waiting.shift()
      exchange.on++
      // Keep the rider waiting beside the doorway, then visible inside the
      // vestibule until the doors close. Never despawn someone on the sill.
      trips.push({
        route: route.board,
        side,
        start: boardAt,
        outfit: outfit(rider.ticket, lane.fan),
        rider,
        lane,
        opening,
        closed: opening + closedAt,
      })
      const next = waiting[0]
      // Leave room for the tail of the line as it turns into the doorway.
      next.advance = boardAt + 0.64 + 0.51 * Math.floor((lanes.length - 1) / 4)
      const nextStart = Math.max(opening + order * 1.35 + delay, next.start + 5.3)
      waiting.push({ start: nextStart, ticket: serial++ })
    }
    for (const lane of lanes) yieldToExits(lane, trips)
  }
  function update(clock, opening, served, fans = 0, direction = 0) {
    // Rebuilding a route or reassigning a train can interrupt a stop.
    // Those already on the platform keep walking. Cancel the rest of the
    // exchange so nobody steps into empty track.
    const interrupted =
      clock < lastOpening + closedAt && (opening == null || Math.abs(opening - lastOpening) > 0.001)
    for (let i = trips.length - 1; i >= 0; i--) {
      const trip = trips[i]
      if (clock >= (trip.closed ?? trip.start + trip.route.time)) {
        trips.splice(i, 1)
      } else if (interrupted && trip.opening === lastOpening) {
        const outside = sample(trip.route, clock - trip.start).z >= 3.85
        if (!trip.rider && outside) continue
        if (trip.rider && outside) {
          const { waiting } = trip.lane
          waiting.pop()
          waiting.unshift(trip.rider)
        }
        trips.splice(i, 1)
      }
    }
    if (interrupted) lastOpening = -Infinity
    if (opening == null) exchange = null
    // Finish the current exchange even if rush hour ends during a stop.
    if (clock >= lastOpening + closedAt) setLoad(clock, served, fans, direction)
    if (opening != null) visit(opening)
  }
  function draw(clock, emit, reduced = false) {
    function place(side, style, pose, role) {
      if (side < 0) {
        pose.x = -pose.x
        pose.z = -pose.z
        pose.yaw += Math.PI
      }
      emit(pose, style, role)
    }
    function approach(rider, lane, advance) {
      if (clock < rider.start) return
      const route = lane.route.climb
      const end = route.time - queueStep + Math.min(queueStep, Math.max(0, clock - advance))
      let age = clock - rider.start
      if (age >= rider.hold) age -= Math.min(age - rider.hold, rider.delay)
      const pose = sample(route, Math.min(age, end))
      if (age === rider.hold || (age >= end && (clock < advance || clock >= advance + queueStep)))
        pose.phase = -1
      place(lane.side, outfit(rider.ticket, lane.fan), pose, pose.phase < 0 ? 'waiting' : 'approach')
    }
    for (const { side, style, x, z, yaw, start, end } of standing) {
      if (clock < start || clock >= end) continue
      place(side, style, { x, y: deck, z, yaw, phase: -1, slope: 0 }, 'platform')
    }
    if (reduced) return
    for (const lane of lanes) {
      const { waiting } = lane
      approach(waiting[0], lane, waiting[0].advance ?? -Infinity)
      approach(waiting[1], lane, Infinity)
    }
    for (const trip of trips) {
      const age = clock - trip.start
      if (trip.rider && age < 0) {
        approach(trip.rider, trip.lane, -Infinity)
        continue
      }
      // An arriving train hides these figures until its sliding doors part.
      if (age < -doorMotion - 0.7) continue
      const pose = sample(trip.route, age)
      if (age < 0) pose.phase = -1
      place(trip.side, trip.outfit, pose, trip.rider ? 'board' : 'leave')
    }
  }
  return {
    update,
    draw,
    get exchange() {
      return exchange
    },
  }
}

// Each platform has its own opening time, queue and interruption state.
// Keep coordinates relative to the corresponding rail until rendering.
export function stationFlow(now, seed = 0) {
  const a = platformFlow(now, seed, positive), b = platformFlow(now, seed, negative)
  return {
    update(clock, opening, served, fans, direction, opposite = opening) {
      a.update(clock, opening, served, fans, direction)
      b.update(clock, opposite, served, fans, direction)
    },
    draw(clock, emit, reduced) {
      a.draw(clock, emit, reduced)
      b.draw(clock, emit, reduced)
    },
    get exchange() {
      if (!a.exchange || !b.exchange) return a.exchange || b.exchange
      return { off: a.exchange.off + b.exchange.off, on: a.exchange.on + b.exchange.on }
    },
  }
}

// Cache the walking cycle by clothing, gait and footfall. Reuse one mesh
// per visible rider, sharing pose geometry across platforms and renderers.
const frames = new Map()
function poseMesh(outfit, phase, slope) {
  const count = 14
  const frame = phase < 0 ? -1 : Math.round(phase * count) % count
  const key = (outfit * 3 + slope + 1) * (count + 1) + frame + 1
  let mesh = frames.get(key)
  if (!mesh) {
    const actor = miniature('Walker pose ' + key, (parts) => buildWalker(parts, outfit, frame / count, slope))
    mesh = actor.children[0]
    mesh.castShadow = false
    frames.set(key, mesh)
  }
  return mesh
}

export function updatePassengers(world) {
  const { stations, trains, clock, scale, ridership } = world
  const pool = (world.walkerPool ??= [])
  const walkers = (world.walkers ??= [])
  const platformFans = (world.platformFans ??= [])
  walkers.length = 0
  platformFans.length = 0
  for (const [id, station] of stations) {
    const flow = station.userData.flow
    let opening = null, opposite = null
    for (const train of trains) {
      if (train.stop !== id) continue
      // Give a train already at this platform priority over a second arrival.
      const at = clock - train.doorTime
      if (train.platformSide === -1) opposite = Math.min(opposite ?? Infinity, at)
      if (train.platformSide === 1) opening = Math.min(opening ?? Infinity, at)
    }
    const weight = station.userData.commute
    const direction = world.peak === 'morning' ? weight : world.peak === 'evening' ? -weight : 0
    flow.update(clock, opening, ridership.byStop[id], ridership.fansByStop[id], direction, opposite)
    if (scale < 2) continue
    const pt = world.screen(station.position, 18)
    const r = scale * 61
    if (pt.x < -r || pt.x > world.w + r || pt.y < -r || pt.y > world.h + r) continue
    const modelScale = station.scale.x
    const yaw = station.rotation.y,
      c = Math.cos(yaw),
      s = Math.sin(yaw)
    flow.draw(
      clock,
      (pose, outfit, role) => {
        // At stations spanning a street the last run of treads is a flat
        // concourse. Leave door timing and every remaining footfall intact.
        const base = station.userData.concourse
        if (base && pose.y < base + ground) {
          pose.y = base + ground
          pose.slope = 0
        }
        const x = pose.x
        const z = pose.z + Math.sign(pose.z) * trackOffset
        const y = modelScale === railScale ? railLevel(pose.y) : pose.y
        const px = station.position.x + modelScale * (x * c + z * s)
        const pz = station.position.z + modelScale * (z * c - x * s)
        const screen = world.screen({ x: px, z: pz }, y)
        const margin = scale * 5
        if (
          screen.x < -margin ||
          screen.x > world.w + margin ||
          screen.y < -margin ||
          screen.y > world.h + margin
        )
          return
        const frame = poseMesh(outfit, pose.phase, pose.slope)
        let walker = pool[walkers.length]
        if (!walker) {
          walker = frame.parent.clone()
          walker.name = 'Walking passenger'
          pool.push(walker)
          world.scene?.add(walker)
        }
        walker.visible = true
        walker.scale.setScalar(modelScale)
        walker.position.set(px, y, pz)
        walker.rotation.y = yaw + pose.yaw
        walker.children[0].geometry = frame.geometry
        walkers.push(walker)
        // Only passengers already standing on the deck can join the chant.
        // A queue can briefly stop on its way up the stairs or across the aisle.
        if (id === 'stadium' && !world.reduce && pose.y === deck && !pose.slope &&
          (role === 'platform' || role === 'waiting') && fanOutfits.includes(outfit)) {
          platformFans.push({ walker, outfit, x, z, idle: frame.geometry })
        }
      },
      world.reduce,
    )
  }
  for (let i = walkers.length; i < pool.length; i++) pool[i].visible = false
}
