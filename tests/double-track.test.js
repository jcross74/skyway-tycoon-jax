import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Group, Line3, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { distance, newGame, proposals, survey } from '../src/game.js'
import { laneCenter } from '../src/guideways.js'
import { loadFleet, makeTrain } from '../src/models.js'
import { cityPlanner } from '../src/routing.js'
import { linesFor, makeService, servicePose } from '../src/world.js'
import { geo, isWater } from './shoreline.js'

const city = newGame()
const planner = cityPlanner(geo, city, isWater)
function build(...ids) {
  let state = { ...city, metroLevel: 6 }
  for (let i = 1; i < ids.length; i++) {
    const target = proposals.find(p => p.id === ids[i])
    const plan = survey(state, ids[i - 1], target, [], 'elevated', isWater, planner)
    assert.ok(plan.next, ids[i - 1] + ' to ' + ids[i])
    state = plan.next
  }
  return makeService(state, ids)
}
const [north, acosta] = linesFor(city).map(ids => makeService(city, ids))
const direct = build('central', 'stadium')
const arena = build('central', 'arena', 'stadium', 'mathews', 'university')
const eastBay = build('central', 'eastbay', 'stadium', 'mathews', 'university')
const services = [north, acosta, direct, arena, eastBay]
const forward = car => ({ x: Math.cos(car.yaw), z: -Math.sin(car.yaw) })
const normal = ({ x, z }) => ({ x: -z, z: x })
const dot = (a, b) => a.x * b.x + a.z * b.z
const delta = (a, b) => ({ x: b.x - a.x, z: b.z - a.z })
const offset = (p, a, b) => dot(delta(a, p), normal(delta(a, b))) / distance(a, b)

test('all EverBank arrivals follow the Bay Street frontage before turning north to the southwest plaza', () => {
  // Check the built curves against road vertices in the map, independently of the route generator.
  const point = p => new Vector3(p.x, 0, p.z)
  function near(service, x, z, radius) {
    assert.ok(geo.roads.some(([, , path]) => path.some(([u, v]) => x === u && z === v)))
    const road = point({ x, z })
    assert.ok(service.hops.some(h => h.spans.some(({ a, b }) => {
      const nearest = new Line3(point(a), point(b)).closestPointToPoint(road, true, new Vector3())
      return nearest.distanceTo(road) < radius
    })), 'missed the street at ' + [x, z])
  }
  for (const service of [direct, eastBay]) {
    near(service, 1026, 71, 12)
    near(service, 1308, 149, 12)
    near(service, 1473, 251, 12)
  }
  near(arena, 1528, 52, 12) // South on A. Philip Randolph, west of the ballpark
  near(arena, 1473, 251, 32) // The turn cuts inside the junction.
  for (const service of [direct, arena, eastBay]) {
    near(service, 1751, 311, 10)
    near(service, 1899, 368, 16)
    const hop = service.hops.find(h => h.end === 'stadium')
    const arrival = service.stops.get('stadium') - hop.dwell
    const frontage = servicePose(service, arrival - 14).cars[1]
    const approach = servicePose(service, arrival - 6).cars[1]
    assert.ok(forward(frontage).x > 0.9 && distance(frontage, { x: 1935, z: 370 }) < 20)
    assert.ok(forward(approach).z < -0.95 && Math.abs(approach.x - 2030) < 15)
    const stop = hop.spans.at(-1).b
    assert.ok(distance(stop, { x: 2030, z: 205 }) < 25)
    const onward = service.hops.find(h => h.start === 'stadium')
    if (service !== direct) {
      assert.equal(onward.end, 'mathews')
      assert.ok(onward.spans[0].b.z < stop.z - 75, 'train doubled back toward Bay Street')
    }
  }
})

test('neither car moves when a service changes hops or reverses with its doors open', () => {
  for (const service of services) for (const [id, t] of service.stops) {
    for (const time of [t, 2 * service.time - t]) {
      const a = servicePose(service, time - 0.5), b = servicePose(service, time + 0.5)
      assert.equal(a.stop, id)
      assert.equal(b.stop, id)
      assert.equal(a.doors, 1)
      assert.equal(b.doors, 1)
      assert.equal(a.doorSide, b.doorSide)
      for (const [i, car] of a.cars.entries()) {
        assert.ok(distance(car, b.cars[i]) < 1e-5, id + ' shifted car ' + i)
        assert.ok(Math.cos(car.yaw - b.cars[i].yaw) > 0.99999999, id + ' rotated car ' + i)
      }
    }
  }
})

test('only departing trains switch tracks, with both cars following the crossover continuously', () => {
  const hop = direct.hops[0]
  for (const time of [0, direct.time]) {
    const span = time ? hop.spans.at(-1) : hop.spans[0]
    const lateral = p => time ? offset(p, span.b, span.a) : offset(p, span.a, span.b)
    let previous = servicePose(direct, time).cars
    for (const car of previous) assert.ok(Math.abs(lateral(car) + laneCenter) < 0.01)
    // Stay on the straight portion of the terminal approach through the end of the switch.
    for (let frame = 0; frame <= 6.5 * 60; frame++) {
      const elapsed = hop.dwell + frame / 60
      const arrival = servicePose(direct, time - elapsed).cars
      const departure = servicePose(direct, time + elapsed).cars
      for (const [i, car] of departure.entries()) {
        assert.ok(Math.abs(lateral(arrival[i]) + laneCenter) < 0.01)
        assert.ok(lateral(car) >= lateral(previous[i]) - 1e-5)
        assert.ok(distance(car, previous[i]) < 0.34, 'car jumped at the switch')
        assert.ok(Math.cos(car.yaw - previous[i].yaw) > Math.cos(0.01))
      }
      previous = departure
    }
    for (const car of previous) assert.ok(Math.abs(lateral(car) - laneCenter) < 0.3)
  }
})

test('both cars stay on their respective guides across the Acosta Bridge and beside East Bay', () => {
  for (const [service, id] of [[acosta, 'sanmarco'], [eastBay, 'eastbay']]) {
    const hop = service.hops.find(h => h.end === id)
    const span = service === acosta ? hop.spans.find(s => s.d > 650) : hop.spans.at(-1)
    const time = hop.time + hop.dwell + (span.start + span.d / 2) / 19 + hop.ramp / 2
    for (const side of [1, -1]) {
      const pose = servicePose(service, side === 1 ? time : 2 * service.time - time)
      for (const car of pose.cars) {
        assert.ok(Math.abs(offset(car, span.a, span.b) - side * laneCenter) < 0.02, id)
      }
    }
  }
})

test('opposing coach bodies clear each other on the double track, including the Central to Johnson bend', async t => {
  const bytes = await readFile(new URL('../public/skyway.glb', import.meta.url))
  const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  t.mock.method(GLTFLoader.prototype, 'loadAsync', () => new GLTFLoader().parseAsync(data, ''))
  await loadFleet()
  const car = makeTrain(new Group()).cars[0]
  const geometry = car.children[0].geometry
  geometry.computeBoundingBox()
  const { min, max } = geometry.boundingBox
  const length = Math.max(-min.x, max.x) * car.scale.x
  const width = Math.max(-min.z, max.z) * car.scale.z
  const pos = geometry.attributes.position
  function radius(axis, dir, exact) {
    const u = dot(axis, dir), v = dot(axis, normal(dir))
    if (!exact) return length * Math.abs(u) + width * Math.abs(v)
    // A box includes empty space beyond the tapered cab. Project the real vertices on tight turns.
    let r = 0
    for (let i = 0; i < pos.count; i++)
      r = Math.max(r, Math.abs(pos.getX(i) * car.scale.x * u + pos.getZ(i) * car.scale.z * v))
    return r
  }
  function clear(a, b) {
    if (distance(a, b) > 2 * Math.hypot(length, width)) return true
    const u = forward(a), v = forward(b)
    const separated = exact => [u, v, normal(u), normal(v)].some(axis =>
      Math.abs(dot(delta(a, b), axis)) > radius(axis, u, exact) + radius(axis, v, exact))
    return separated(false) || separated(true)
  }
  for (const service of services) {
    // Exclude the shared terminal berths and switches. Vary meeting time so
    // cab-to-cab and cab-to-side passes are both exercised on curves.
    for (let time = 12; time < service.time - 12; time += 0.05) {
      const outbound = servicePose(service, time)
      for (let skew = -1; skew <= 1; skew += 0.5) {
        const inbound = servicePose(service, 2 * service.time - time + skew)
        for (const a of outbound.cars) for (const b of inbound.cars)
          assert.ok(clear(a, b), 'insufficient clearance approaching ' + outbound.next + ' at ' + time)
      }
    }
  }
})
