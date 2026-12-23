// Paths use the station's local coordinates. The south platform is the
// reference. The other entrance is a half-turn away, including its stairs.
import { Object3D } from 'three'
import { fanOutfits, walkingStep } from './riders.js'
import { platformHeight as deck, treadDepth, riserHeight } from './platform.js'
import { railScale, trackOffset, railLevel } from './guideways.js'

const ground = 0.22
const walkSpeed = 3.05
const front = 6.17,
  rearSpot = front + walkingStep,
  aisleZ = 8.67
const stairSpeed = treadDepth * 1.96
const doorCenters = [-23.4, -6.6, 6.6, 23.4]
const wardrobe = [1, 5, 11, 7, 0, 16, 9, 12, 15, 10, 8]
const clamp = (v) => Math.min(1, Math.max(0, v))
function smooth(v) {
  const t = clamp(v)
  return t * t * (3 - 2 * t)
}
const turn = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * smooth(t)
const cycle = (steps) => (steps * 0.5 - Math.floor(steps * 0.5)) % 1

// Timing is measured from the instant the door panels reach the open stops.
export const doorMotion = 0.82
export const doorDelay = 0.24
export const dwell = 3.4
export const openHalf = dwell - doorDelay - doorMotion
const closedAt = 2 * openHalf + doorMotion

function path(points, exitSlot = 0) {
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
    // Let a busy vestibule feed into one stair lane. Increase the gap
    // between riders as they walk along the guardrail, clear of the doors.
    const merge = exitSlot && x === -35.08 && dx === 0 ? exitSlot * 0.41 : 0
    const duration = length / (slope ? stairSpeed : walkSpeed) + merge
    segments.push({ x, z, y, dx, dz, dy, slope, length, duration, distance, time, yaw: Math.atan2(dx, dz) })
    time += duration
    distance += length
  }
  // Anchor the gait to the treads. Fit a whole number of steps to
  // each lane around the return landing.
  const flights = segments.filter((leg) => leg.slope)
  let steps = -(flights[0]?.distance ?? 0) / walkingStep
  for (const leg of segments) {
    const next = flights.find((flight) => flight.distance > leg.distance)
    const prev = flights.findLast((flight) => flight.distance < leg.distance)
    const span = next && prev ? next.distance - (prev.distance + prev.length) : 0
    leg.step = leg.slope ? treadDepth : span ? span / Math.round(span / walkingStep) : walkingStep
    leg.steps = leg.slope ? Math.round(steps) : steps
    steps = leg.steps + leg.length / leg.step
  }
  // Round only level corners. Do not cut across a riser, railing or sill.
  for (let i = 1; i < segments.length; i++) {
    const a = segments[i - 1],
      b = segments[i]
    if (a.yaw === b.yaw) continue
    if (b.slope) {
      a.stairYaw = b.yaw
      continue
    }
    if (a.slope) continue
    const radius = Math.min(0.56, 0.48 * a.length, 0.48 * b.length)
    a.exit = b.entry = {
      radius,
      from: a.yaw,
      to: b.yaw,
      x: b.dx / b.length - a.dx / a.length,
      z: b.dz / b.length - a.dz / a.length,
    }
  }
  return { segments, time, flights }
}

// Ease into and out of a walk without changing the time of any waypoints
// outside the first/last fraction of a second. A hold splits a walk into
// independent intervals. Sampling a paused clock always returns the same pose.
function sample(route, t, from = 0, until = route.time) {
  const ramp = Math.min(0.32, (until - from) / 2)
  const age = Math.max(0, t - from),
    left = Math.max(0, until - t)
  const edge = Math.min(age, left)
  const stride = ramp > 0 ? smooth(edge / ramp) : 0
  const offset = edge < ramp ? edge * (1 - edge / ramp) ** 3 : 0
  const time = Math.min(until, Math.max(from, t)) + (age < left ? -offset : offset)
  const list = route.segments
  const leg = list.find((s) => time < s.time + s.duration) ?? list.at(-1)
  const advance = clamp((time - leg.time) / leg.duration) * leg.length
  const phase = cycle(leg.steps + advance / leg.step)
  let distance = leg.distance + advance
  const flight = route.flights.find(
    (s) => distance >= s.distance - walkingStep && distance <= s.distance + s.length + walkingStep,
  )
  // Shorten the last stride into each flight and the first stride out.
  // Match velocity at the riser without changing cadence or tread timing.
  if (flight && !leg.slope) {
    const before = distance < flight.distance
    const gap = before ? flight.distance - distance : distance - flight.distance - flight.length
    const ramp = Math.min(walkingStep, leg.length)
    if (gap < ramp) distance += (before ? 1 : -1) * gap * (1 - stairSpeed / walkSpeed) * (1 - gap / ramp) ** 3
  }
  const f = clamp((distance - leg.distance) / leg.length)
  let yaw = leg.yaw,
    x = leg.x + leg.dx * f,
    z = leg.z + leg.dz * f
  const corner = f < 0.5 ? leg.entry : leg.exit
  if (corner) {
    const gap = Math.min(advance, leg.length - advance)
    if (gap < corner.radius) {
      // Quadratic tangent fillet, expressed as an offset from either leg.
      const bend = (corner.radius - gap) ** 2 / (4 * corner.radius)
      x += corner.x * bend
      z += corner.z * bend
      yaw = turn(corner.from, corner.to, 0.5 + ((f < 0.5 ? 0.5 : -0.5) * gap) / corner.radius)
    }
  }
  if (leg.stairYaw != null && f > 0.5) yaw = turn(yaw, leg.stairYaw, f * 2 - 1)
  return {
    x,
    z,
    yaw,
    y: leg.y + leg.dy * (leg.slope ? f : smooth(f)),
    slope: leg.slope,
    phase: t < from || t >= until ? -1 : phase,
    stride,
    cycle: phase,
    stairSlope: flight?.slope ?? 0,
    upper: flight && Math.max(flight.y, flight.y + flight.dy) === deck,
    entered: flight ? distance - flight.distance : Infinity,
    remaining: flight ? flight.distance + flight.length - distance : Infinity,
  }
}

function routes(x, slot) {
  // Use concentric turns on the landing so incoming and departing riders
  // can walk past each other. Both directions stay to their right.
  const landing = (radius, direction) =>
    Array.from({ length: 9 }, (_, i) => {
      const angle = (i / 8) * Math.PI
      return [-3 + Math.sin(angle) * radius, 20 + direction * Math.cos(angle) * radius, deck / 2]
    })
  const queueX = x + 1.46 + slot * 1.54
  const climb = path([
    [-35, 3, ground],
    [-35, 21.7, ground],
    [-33.95, 22.75, ground],
    [-31, 22.75, 0],
    ...landing(2.75, 1),
    [-31, 17.25],
    [-32.65, 17.25],
    [-32.65, 10.92],
    [-31.68, 9.95],
    [queueX - 0.82, 9.95],
    [queueX, 9.13],
    [queueX, rearSpot],
    [queueX, front],
  ])
  // A busy doorway holds two people at the back of the vestibule and
  // one at the front. The first person off clears the way for the others.
  const inside = [
    [x - 0.8, 1.34, deck + 0.08],
    [x + 0.8, 1.34, deck + 0.08],
    [x, 2.6, deck + 0.08],
  ]
  const board = path([
    ...(slot ? [[queueX, front]] : []),
    [x + 1.46, front],
    [x + 0.32, 4.98],
    [x + 0.23, 3.85, deck + 0.13],
    inside[slot],
  ])
  const leave = path(
    [
      inside[2 - slot],
      [x - 0.33, 3.85, deck + 0.13],
      [x - 0.33, 5],
      [x - 0.33, aisleZ - 0.79],
      [x - 1.12, aisleZ],
      [-34.1, aisleZ],
      [-35.08, 9.57],
      [-35.08, 18.03],
      [-34.16, 18.95],
      [-31, 18.95],
      ...landing(1.05, -1),
      [-31, 21.05, 0],
      [-32.22, 21.05, ground],
      [-33, 20.27, ground],
      [-33, 3, ground],
    ],
    slot,
  )
  // Paths cross once where people joining the queue turn toward the track.
  climb.crossing = { x: queueX, time: climb.time - (aisleZ - front) / walkSpeed }
  leave.aisle = leave.segments.find((s) => s.z === aisleZ && s.dz === 0)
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
const positive = paths.filter((path) => path.side === 1)
const negative = paths.filter((path) => path.side === -1)
const queueStep = (rearSpot - front) / walkSpeed

// A group leaving the train has priority. Work from the front of
// the arriving line so a rider held at a crossing also leaves room
// for the person behind them, even when heading to different doors.
function yieldToExits(lanes, trips, opening) {
  const queue = lanes.flatMap(({ waiting, route }) =>
    waiting.map((rider) => ({ rider, ...route.climb.crossing })),
  )
  queue.sort((a, b) => a.rider.start - b.rider.start)
  const exits = trips
    .filter((t) => t.route.aisle)
    .map((t) => ({
      x: t.route.aisle.x,
      time: t.start + t.route.aisle.time + t.route.aisle.x / walkSpeed,
    }))
    .sort((a, b) => a.time - b.time)
  const stopped = []
  for (const { rider, x, time } of queue) {
    const arrival = rider.start + time
    if (arrival + (rider.delay ?? 0) <= opening) continue
    let clear = arrival,
      hold = time - 0.73
    for (const ahead of stopped) {
      const release = ahead.start + ahead.delay + 0.44
      if (hold < ahead.hold - 0.44 || rider.start >= release) continue
      hold = ahead.hold - 0.44
      clear = Math.max(clear, release + time)
    }
    for (const exit of exits) {
      if (exit.x <= x) continue
      const crossing = exit.time - x / walkSpeed
      if (Math.abs(clear - crossing) < 0.74) clear = crossing + 0.74
    }
    if (clear > arrival) {
      rider.hold = hold
      rider.delay = clear - arrival
      stopped.push(rider)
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
  const share = (count) => Math.floor((count + 1 - parity) / 2)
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
      const fan = i >= Math.round(onDeck * regular)
      const style = outfit(n + (fan ? 37 : 40), fan)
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
      const stagger = [38, 27, 13, 44, 23, 32, 17, 10, 35, 20, 41, 30][order] + (side < 0 ? 1.45 : 0)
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
        const age = [4.2, 27.75, 13, 1.6, 9, 31.3][order / 2] + (side < 0 ? 1.28 : 0)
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
    exchange = { off: 0, on: 0 }
    // Riders getting off have first use of all doors, including those
    // without a boarding queue in the opposite direction.
    // If two trains arrive close together, the earlier crowd may still
    // be passing a door. Only show exits that can merge into that stream
    // and reach the stair in the same order, one shoulder width apart.
    const earlier = trips.filter((t) => t.route.aisle)
    const aisleEnd = (route) => route.aisle.time + route.aisle.duration
    for (let i = 0; i < load.off; i++) {
      const { route, side, delay, slot } = paths[i]
      const start = opening + delay + [0, 0.18, 0.72][slot]
      if (
        earlier.some((t) => {
          const gap = start - t.start + aisleEnd(route.leave) - aisleEnd(t.route)
          const stairs = start - t.start + route.leave.flights[0].time - t.route.flights[0].time
          return Math.abs(gap) < 0.5 || Math.sign(gap) * stairs < 0.88
        })
      )
        continue
      exchange.off++
      trips.push({
        route: route.leave,
        side,
        start,
        outfit: outfit(serial++, i >= Math.round(load.off * load.offRegular)),
        opening,
      })
    }
    const arrivals = lanes.flatMap((lane) => lane.waiting.map((r) => r.start))
    for (const lane of lanes) {
      const { route, side, delay, waiting, order } = lane
      const boardAt = opening + 1.91 + delay
      const clear = boardAt + 0.64 + 0.51 * Math.floor((lanes.length - 1) / 4)
      if (waiting[0].start + route.climb.time + (waiting[0].delay ?? 0) > boardAt) {
        // A late arrival must also wait behind the other boarding lanes.
        waiting[0].advance = clear
        continue
      }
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
      next.advance = clear
      // Refill the farthest first. This keeps the same service interval
      // while riders take the stairs at a measured pace.
      const rank = 4 * lane.slot + [2, 1, 3, 0][order % 4]
      let nextStart = Math.max(opening + rank * 1.35 + delay, next.start + 5.3)
      for (const t of arrivals.sort((a, b) => a - b)) {
        if (Math.abs(t - nextStart) < 1) nextStart = t + 1
      }
      arrivals.push(nextStart)
      waiting.push({ start: nextStart, ticket: serial++ })
    }
    yieldToExits(lanes, trips, opening)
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
    function approach(rider, lane, advance, boardIn = Infinity) {
      if (clock < rider.start) return
      const route = lane.route.climb
      const rear = route.time - queueStep
      let age = clock - rider.start,
        from = 0,
        until = route.time
      if (rider.delay) {
        if (age < rider.hold + rider.delay) until = rider.hold
        else {
          from = rider.hold
          age -= rider.delay
        }
      }
      // A person who reached the rear spot before the line moved
      // takes one short step. Later arrivals can walk through it.
      if (rider.start + (rider.delay ?? 0) + rear < advance) {
        if (clock < advance) until = Math.min(until, rear)
        else {
          age = rear + clock - advance
          from = rear
        }
      }
      const pose = sample(route, age, from, until)
      if (boardIn < 0.28) pose.yaw = turn(pose.yaw, lane.route.board.segments[0].yaw, (0.28 - boardIn) / 0.5)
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
        approach(trip.rider, trip.lane, -Infinity, -age)
        continue
      }
      // An arriving train hides these figures until its sliding doors part.
      if (age < -doorMotion - 0.7) continue
      const pose = sample(trip.route, age)
      // Start with a glance toward the opening. A rider waiting in
      // the car faces the platform; a boarder starts facing the track.
      if (age < 0.22) pose.yaw = turn(trip.rider ? Math.PI : 0, pose.yaw, (0.28 + age) / 0.5)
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
  const a = platformFlow(now, seed, positive),
    b = platformFlow(now, seed, negative)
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

// On raised concourses the first 27 risers are replaced by thirteen level
// steps. Keep the arriving foot and the timetable of every visible riser.
function concourse(pose, base) {
  if (pose.stairSlope) {
    const removed = (base / riserHeight) * treadDepth
    if (pose.stairSlope > 0) pose.entered -= removed
    else pose.remaining -= removed
    if (pose.slope && pose.y < base) {
      const gap = pose.stairSlope > 0 ? pose.entered : pose.remaining
      pose.phase = pose.cycle = cycle(1 + (pose.stairSlope * gap * 13) / removed)
      pose.y = base + ground * smooth(-gap / walkingStep)
      pose.slope = 0
    }
  }
  if (pose.y < base) pose.y = base + ground
}

// The rig and the miniature share the same root. Horizontal distances are
// in platform coordinates; vertical limits are relative to the scaled rig.
function walkingMotion(motion, pose, base, modelScale, y) {
  // An actor may be reused for a different platform or a moving passenger.
  motion.cheer = 0
  motion.stride = pose.stride ?? 0
  motion.phase = pose.cycle ?? 0
  motion.slope = pose.slope
  motion.y = pose.y
  motion.scale = modelScale
  const gap = Math.min(pose.entered ?? Infinity, pose.remaining ?? Infinity)
  motion.stairBlend = pose.stairSlope ? smooth(1 + gap / walkingStep) : 0
  motion.stairSlope = motion.stairBlend ? pose.stairSlope : 0
  motion.entered = motion.stairBlend ? pose.entered : Infinity
  motion.remaining = motion.stairBlend ? pose.remaining : Infinity
  const top = modelScale === railScale ? railLevel(deck) : deck
  motion.floor = motion.stairSlope ? ((pose.upper ? deck / 2 : base + ground) - y) / modelScale : -Infinity
  motion.ceiling = motion.stairSlope ? ((pose.upper ? top : deck / 2) - y) / modelScale : Infinity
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
    let opening = null,
      opposite = null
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
        const base = station.userData.concourse ?? 0
        if (base && !pose.upper) concourse(pose, base)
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
        let walker = pool[walkers.length]
        if (!walker) {
          // Simulation transforms are shared with the canvas view. The
          // WebGL renderer pools the actual character rigs separately.
          walker = new Object3D()
          pool.push(walker)
        }
        walker.visible = true
        // The close-up layer can reuse the exact gait and wardrobe without
        // taking over the queue, stair or door animation.
        walker.userData.outfit = outfit
        walker.userData.phase = pose.phase
        walker.userData.slope = pose.slope
        walker.userData.role = role
        walker.userData.cheerSeed = null
        walkingMotion((walker.userData.motion ??= {}), pose, base, modelScale, y)
        walker.scale.setScalar(modelScale)
        walker.position.set(px, y, pz)
        walker.rotation.y = yaw + pose.yaw
        walkers.push(walker)
        // Only passengers already standing on the deck can join the chant.
        // A queue can briefly stop on its way up the stairs or across the aisle.
        if (
          id === 'stadium' &&
          !world.reduce &&
          pose.y === deck &&
          !pose.slope &&
          (role === 'platform' || role === 'waiting') &&
          fanOutfits.includes(outfit)
        ) {
          walker.userData.cheerSeed = Math.abs(Math.round(31 * x + 13 * z))
          platformFans.push({ walker, outfit, x, z })
        }
      },
      world.reduce,
    )
  }
  for (let i = walkers.length; i < pool.length; i++) pool[i].visible = false
}
