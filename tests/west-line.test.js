import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Raycaster, Vector3 } from 'three'
import { geo, isWater } from './shoreline.js'
import { distance, get, newGame, recover, trackPath } from '../src/game.js'
import { buildCrossovers, railScale } from '../src/guideways.js'
import { viaduct } from '../src/viaduct.js'
import { footprintIndex } from '../src/footprints.js'
import { landmarkExclusions, landmarkFootprints } from '../src/landmark-footprints.js'
import { streetPath } from '../src/routing.js'
import { trainConflict } from '../src/train-clearance.js'
import { linesFor, makeService, servicePose } from '../src/world.js'
import { westLine, westStops, westTimes } from '../src/west-line.js'
import { westScenes } from '../src/west-camera.js'

const { city, planner } = westLine(geo, isWater)
const service = makeService(city, linesFor(city)[0])
const { offset, when, duration } = westTimes(service)

test('both coaches ride the guide beam through LaVilla and at every west platform in both directions', (t) => {
  const deck = viaduct(new Group(), city, planner.supportSite, (builder) => buildCrossovers([service], builder))
  t.after(() => deck.dispose())
  const track = deck.getObjectByName('Skyway guideway')
  // Stop above the walkway and concrete so only the steel guide beam counts.
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 1)
  function check(clock, label) {
    for (const { x, z, yaw } of servicePose(service, clock).cars) {
      for (const d of [-9.4 * railScale, 9.4 * railScale]) {
        ray.ray.origin.set(x + d * Math.cos(yaw), 24, z - d * Math.sin(yaw))
        assert.ok(ray.intersectObject(track).length, 'unsupported bogie at ' + label)
      }
    }
  }
  for (const id of westStops) {
    const time = service.stops.get(id)
    check(time, id + ' inbound')
    check(2 * service.time - time, id + ' outbound')
  }
  for (let time = -10; time <= 10; time++) {
    check(offset + time, 'LaVilla replay ' + time + 's')
    check(service.stops.get('lavilla') + time, 'LaVilla return ' + time + 's')
  }
  const stop = get(city, 'lavilla')
  const spans = deck.userData.alignment.filter(({ start, end }) =>
    distance(stop, start) < 0.001 || distance(stop, end) < 0.001)
  assert.equal(spans.filter((s) => s.terminal).length, 1, 'buffer beyond the rear coach')
  assert.equal(spans.filter((s) => !s.terminal).length, 1, 'one shared lead towards the fork')
})

test('every west stop fits a through train on the surveyed street alignment', () => {
  const { blocked, platform } = footprintIndex(
    geo.buildings,
    landmarkExclusions,
    landmarkFootprints,
    newGame(),
  )
  assert.deepEqual(recover(JSON.stringify(city)), city)
  assert.ok(city.cash > 0)
  let direction
  const yaw = (p, q) => Math.atan2(q.z - p.z, q.x - p.x)
  for (let i = 1; i < westStops.length; i++) {
    const a = get(city, westStops[i - 1]),
      b = get(city, westStops[i])
    const edge = city.edges.find((e) => e.a === a.id && e.b === b.id)
    const path = trackPath(city, edge)
    assert.deepEqual(
      path.map(({ x, z }) => [x, z]),
      streetPath(a, b).map(({ x, z }) => [x, z]),
      b.name,
    )
    assert.equal(platform(b, path.at(-2)), null, b.name)
    assert.equal(trainConflict(path, blocked), null, b.name)
    for (let j = 1; j < path.length; j++) assert.equal(blocked(path[j - 1], path[j]), null, b.name)
    if (direction != null) assert.ok(Math.cos(yaw(a, path[1]) - direction) > 0.999, a.name + ' platform kink')
    direction = yaw(path.at(-2), b)
  }
})
test('the Saturday train visits every platform in order with no jumps or reversals', () => {
  const stops = []
  let last
  for (let time = 0; time < duration; time += 0.1) {
    const { cars, stop } = servicePose(service, offset + time)
    if (stop && stop !== stops.at(-1)) stops.push(stop)
    const centre = cars.map((p) => [p.x / 2, p.z / 2]).reduce(([x, z], [u, v]) => [x + u, z + v])
    if (last) assert.ok(Math.hypot(centre[0] - last[0], centre[1] - last[1]) < 2.4, 'coach jump at ' + time)
    last = centre
  }
  assert.deepEqual(stops, westStops)
  for (const stop of westStops) {
    const pose = servicePose(service, offset + when(stop))
    assert.equal(pose.stop, stop)
    assert.equal(pose.doors, 1)
  }
})
test('the tour has time for every shot, including all three riverfront signs', () => {
  const scenes = westScenes(when)
  assert.equal(scenes[0][0], 0)
  for (const [i, [time, name, shot]] of scenes.entries()) {
    assert.ok((scenes[i + 1]?.[0] ?? duration) - time >= 4, name)
    if (Array.isArray(shot)) assert.ok(shot.length === 7 && shot.every(Number.isFinite), name)
  }
  for (const name of ['Winston Family YMCA', 'Riverside Arts Market', 'Cummer Museum', 'Biscottis']) {
    assert.ok(
      scenes.some(([, label, shot]) => label === name && Array.isArray(shot)),
      name,
    )
  }
})
