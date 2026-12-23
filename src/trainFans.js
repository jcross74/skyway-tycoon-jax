import { Mesh, MeshBasicMaterial, MathUtils } from 'three'
import { miniature, openDoors } from './models.js'
import { buildTrainFan, buildWalker, fanOutfits } from './riders.js'
import { platformDelay } from './intercom.js'

// A lit cabin stays legible through the windows on the evening run. Each
// pose is one shared mesh for both sides of a coach, including the glazing.
const cabinLight = new MeshBasicMaterial({ vertexColors: true })
const poses = []
const steps = 24
const clamp = x => Math.max(0, Math.min(1, x))

export function cheerFrame(cue, coach) {
  return cue ? gesture(cue, coach * 0.09) : 0
}

function gesture(cue, delay) {
  const t = cue.elapsed - delay
  const remaining = cue.duration - cue.elapsed
  if (t <= 0 || remaining <= 0) return 0
  // Raise both hands on the long U, dip at the consonant, punch up for
  // the second syllable and settle back into the car as the crowd fades.
  const lift = clamp(t / 0.43) * clamp(remaining / 0.59)
  const dip = Math.exp(-(((t - cue.duration * 0.46) / 0.19) ** 2))
  const bounce = 0.049 * (1 - Math.cos(t * 10))
  return Math.round(steps * lift * (1 - 0.34 * dip - bounce))
}

// Fans nearest the approaching car react first. A small, stable offset
// within each group keeps neighbours distinct, even after a pause.
const platformPoses = new Map()
function cheerOnPlatform(world, train, cue) {
  if (!world.platformFans?.length) return
  if (!cue) {
    // A mute or view change can arrive while the simulation is paused.
    for (const { walker, idle } of world.platformFans) {
      if (walker.children[0].geometry === idle) continue
      walker.children[0].geometry = idle
      world.dirty = true
    }
    return
  }
  const station = world.stations.get('stadium')
  const p = train.model.position
  const yaw = station.rotation.y
  const fromLeft = (p.x - station.position.x) * Math.cos(yaw) - (p.z - station.position.z) * Math.sin(yaw) < 0
  for (const { walker, outfit, x, z, idle } of world.platformFans) {
    const distance = clamp(0.5 + (fromLeft ? x : -x) / 90)
    const delay = platformDelay + distance * 0.29 + 0.055 * (1 + Math.sin(x * 3.4 + z))
    const frame = gesture(cue, delay)
    const key = outfit * (steps + 1) + frame
    let geometry = frame ? platformPoses.get(key) : idle
    if (!geometry) {
      const model = miniature('Platform cheer ' + key, parts => buildWalker(parts, outfit, -1, 0, frame / steps))
      geometry = model.children[0].geometry
      platformPoses.set(key, geometry)
    }
    if (walker.children[0].geometry !== geometry) {
      walker.children[0].geometry = geometry
      world.dirty = true
    }
  }
}

function cabin(parts, frame) {
  const { box, beam } = parts
  const rubber = 0x0b2734, marine = 0x16496a
  box(0, 4.41, 0, 13, 5.82, 1.6, 0x37677b)
  for (const side of [-1, 1]) {
    // Interior bench, handrail and light strip sit behind the passengers.
    box(0, 3.41, side * 1.1, 13, 1.6, 0.59, 0x133046)
    box(0, 6.26, side * 1.54, 13, 0.09, 0.1, 0xe3a956)
    box(0, 6.87, side * 0.85, 13, 0.13, 0.1, 0xffdf9b)
    for (const end of [-1, 1]) {
      box(end * 6.46, 5.3, side * 2.18, 0.08, 4.05, 2.84, rubber)
      box(end * 3.19, 4.4, side * 1.54, 0.09, 5.8, 0.1, 0xe3a956)
    }
    const z = side * 3.53
    box(0, 3.41, z, 13, 0.25, 0.17, marine)
    box(0, 7.21, z, 13, 0.23, 0.17, marine)
    for (const y of [3.54, 7.08]) box(0, y, z, 13, 0.09, 0.21, rubber)
    for (let i = -2; i <= 2; i++) box(i * 3.19, 5.31, z, 0.23, 3.59, 0.21, rubber)
    const row = side === 1 ? [0, 1, 3, 2] : [4, 2, 5, 3]
    for (const [i, outfit] of row.entries()) {
      const x = (i - 1.5) * 3.19
      for (const d of [-1, 1]) {
        beam(x + d * 1.24, 7.08, x + d * 1.5, 6.82, z, 0.12, 0.2, rubber)
        beam(x + d * 1.24, 3.54, x + d * 1.5, 3.8, z, 0.12, 0.2, rubber)
      }
      beam(x - 1.29, 6.96, x - 0.7, 6.96, side * 3.62, 0.055, 0.04, 0x75afb1)
      const delay = [0.16, 0, 0.24, 0.08][i]
      const lift = clamp((frame / steps - delay) / (1 - delay))
      buildTrainFan(parts, fanOutfits[outfit], x, side, lift)
    }
  }
}

function pose(frame) {
  if (!poses[frame]) {
    const model = miniature('Jaguars supporters ' + frame, parts => cabin(parts, frame))
    const geometry = model.children[0].geometry
    // Bake the overhead lighting once. Keep the jersey fronts bright and
    // give the sides of the faces and sleeves some depth even after dark.
    const { normal, color } = geometry.attributes
    for (let i = 0; i < color.count; i++) {
      const light = 0.65 + 0.36 * Math.abs(normal.getZ(i)) + 0.63 * normal.getY(i)
      color.setXYZ(i, color.getX(i) * light, color.getY(i) * light, color.getZ(i) * light)
    }
    poses[frame] = geometry
  }
  return poses[frame]
}

export function updateTrainFans(world, gameDay, arrival, cue) {
  const previous = world.fanShot
  world.fanShot = null
  const destinations = gameDay && world.scale >= 2 && Object.keys(world.ridership.fansByStop)
  const reply = destinations && !world.reduce && arrival?.next === 'stadium' && !arrival.stop && cue
  cheerOnPlatform(world, arrival, reply)
  for (const train of world.trains) {
    // Before kickoff the crowd has already stepped off the returning train.
    const returning = world.gameTraffic > 0 && train.from === 'stadium' && !train.stop
    const occupied = destinations && !returning && destinations.some(id => train.line.stops.has(id))
    if (occupied !== !!train.supporters) {
      if (occupied) {
        train.supporters = train.cars.map(car => {
          const cabin = new Mesh(pose(0), cabinLight)
          car.add(cabin)
          return cabin
        })
      } else {
        train.supporters.forEach(mesh => mesh.removeFromParent())
        train.supporters = null
      }
      openDoors(train, train.doors)
      world.dirty = true
    }
    if (!occupied) continue
    const answer = train === arrival && reply
    train.supporters.forEach((mesh, i) => {
      const next = pose(cheerFrame(answer, i))
      if (mesh.geometry !== next) world.dirty = true
      mesh.geometry = next
    })
    if (answer && !world.fallback && !world.goal && train.model.visible && world.follow === 'train') {
      const amount = MathUtils.smoothstep(answer.elapsed, -2, 0) *
        MathUtils.smoothstep(answer.duration - answer.elapsed, 0, 1.32)
      const platform = MathUtils.smoothstep(answer.elapsed, platformDelay, 2.5)
      // Cut to the real south board for the held end of the response.
      const board = MathUtils.smoothstep(answer.elapsed / answer.duration, 0.69, 1)
      if (amount > 0) world.fanShot = { train, amount, platform, board }
    }
  }
  if (previous && !world.fanShot) world.dirty = true
}
