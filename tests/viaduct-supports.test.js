import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group, Line3, Matrix4, Raycaster, Vector3 } from 'three'
import { addBridges } from '../src/bridges.js'
import { distance, get, newGame, pathFor, proposals, survey, trackPath } from '../src/game.js'
import { laneCenter, railScale } from '../src/guideways.js'
import { itineraries } from '../src/metro.js'
import { roadWidths } from '../src/road-widths.js'
import { cityPlanner } from '../src/routing.js'
import { supportSite } from '../src/support-site.js'
import { crossheadLimits, terminalPaths, viaduct } from '../src/viaduct.js'
import { makeService, servicePose } from '../src/world.js'
import { geo, isWater } from './shoreline.js'

// Independent of the support planner's tiles and distance checks. Project
// each rendered foundation onto every nearby road, including rounded ends.
function checkClearances(roads) {
  const rows = new Map()
  const row = (z) => Math.floor(z / 60)
  const vector = ([x, z]) => new Vector3(x, 0, z)
  for (const [kind, , path] of roads) {
    const curb = roadWidths[kind] / 2 + 1.25
    for (let i = 1; i < path.length; i++) {
      const line = new Line3(vector(path[i - 1]), vector(path[i]))
      const { start: a, end: b } = line
      for (let j = row(Math.min(a.z, b.z) - 20); j <= row(Math.max(a.z, b.z) + 20); j++) {
        if (!rows.has(j)) rows.set(j, [])
        rows.get(j).push({ line, curb })
      }
    }
  }
  const matrix = new Matrix4(), center = new Vector3(), closest = new Vector3()
  return (deck) => {
    const piers = deck.getObjectByName('Skyway piers')
    const vertices = piers.geometry.attributes.position
    let radius = 0
    for (let j = 0; j < vertices.count; j++) {
      if (vertices.getY(j) <= 5.5) radius = Math.max(radius, Math.hypot(vertices.getX(j), vertices.getZ(j)))
    }
    assert.ok(radius > 4)
    for (let i = 0; i < piers.count; i++) {
      piers.getMatrixAt(i, matrix)
      center.setFromMatrixPosition(matrix)
      const base = radius * Math.hypot(matrix.elements[0], matrix.elements[2])
      for (const { line, curb } of rows.get(row(center.z)) || []) {
        if (center.x < Math.min(line.start.x, line.end.x) - 20 ||
            center.x > Math.max(line.start.x, line.end.x) + 20) continue
        line.closestPointToPoint(center, true, closest)
        assert.ok(center.distanceTo(closest) > base + curb, 'Footing on pavement near ' + center.toArray())
      }
    }
    return piers.count
  }
}

const stops = [{ id: 'a', x: 0, z: 0 }, { id: 'b', x: 400, z: 0 }]
const edge = { a: 'a', b: 'b', type: 'elevated', via: [] }
test('a single build places two running surfaces, one maintenance walk and four buffer stops', () => {
  const city = { stops, edges: [edge] }
  const deck = viaduct(new Group(), city)
  const positions = deck.getObjectByName('Skyway guideway').geometry.attributes.position
  const buffers = new Set()
  const rails = new Set()
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i)
    if (y > 18.9) assert.ok(Math.abs(z) <= 5.5)
    if (y > 25.6) buffers.add(Math.sign(x) + '/' + Math.sign(z))
    if (Math.abs(y - 23.08) < 0.001) rails.add(Math.round(z * 1000))
  }
  const sides = [-1, 1]
  assert.deepEqual(rails, new Set(sides.flatMap(s => sides.map(d =>
    Math.round((s * laneCenter + d * 0.41 * railScale) * 1000)))))
  assert.equal(buffers.size, 4)
  assert.ok(deck.count > 0)
  assert.equal(deck.getObjectByName('Skyway bearings').count, deck.userData.supports.length)
  for (const [a, b] of terminalPaths(city)) assert.ok(Math.abs(distance(a, b) - 50 * railScale) < 1e-6)
  deck.dispose()
})

test('a two-track viaduct spans a divided road, a bridge ramp and a cross street without lane obstructions', () => {
  const roads = [
    ['primary', false, [[-80, 8], [480, 8]]],
    ['primary', false, [[480, -8], [-80, -8]]],
    ['minor', false, [[151, -90], [151, 90]]],
    ['trunk', true, [[300, -80], [340, 90]]],
  ]
  const deck = viaduct(new Group(), { stops, edges: [edge] }, supportSite(roads))
  assert.ok(checkClearances(roads)(deck) >= 10)
  for (const support of deck.userData.supports) {
    const [left, right] = crossheadLimits(support)
    assert.ok(left < -laneCenter && right > laneCenter)
    assert.ok(support.offsets.every(offset => left < offset && offset < right))
  }
  deck.dispose()
  const tunnel = viaduct(new Group(), { stops, edges: [{ ...edge, type: 'tunnel' }] }, supportSite(roads))
  assert.equal(checkClearances(roads)(tunnel), 0)
  assert.equal(tunnel.userData.alignment.length, 0)
  tunnel.dispose()
})

test('tunnel platforms carry both trains on short guide beams without a surface line between stops', (t) => {
  const city = {
    stops: [...stops, { id: 'c', x: 800, z: 0 }],
    edges: [{ ...edge, type: 'tunnel' }, { ...edge, a: 'c', b: 'b', type: 'tunnel' }],
  }
  const service = makeService(city, ['a', 'b', 'c'])
  const deck = viaduct(new Group(), city)
  t.after(() => deck.dispose())
  const track = deck.getObjectByName('Skyway guideway')
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 1)
  for (const [id, time] of service.stops) {
    for (const clock of [time, 2 * service.time - time]) {
      const pose = servicePose(service, clock)
      assert.equal(pose.stop, id)
      assert.equal(pose.hidden, false)
      for (const { x, z, yaw } of pose.cars) {
        for (const d of [-9.4 * railScale, 9.4 * railScale]) {
          ray.ray.origin.set(x + d * Math.cos(yaw), 24, z - d * Math.sin(yaw))
          assert.ok(ray.intersectObject(track).length, 'unsupported tunnel train at ' + id)
        }
      }
    }
  }
  assert.equal(deck.userData.berths.length, 3)
  assert.equal(deck.userData.supports.length, 0)
  for (const x of [200, 600]) {
    ray.ray.origin.set(x, 24, laneCenter)
    assert.equal(ray.intersectObject(track).length, 0)
  }
})

test('the Acosta median clears both trains and all six elevated road lanes, including the ramps', () => {
  const scene = new Group()
  const spans = addBridges(scene, geo).filter(s => s.singleDirection)
  const median = scene.getObjectByName('Acosta Skyway median')
  const city = newGame()
  const deck = viaduct(scene, city, cityPlanner(geo, city, isWater).supportSite)
  scene.updateMatrixWorld()
  function sweep(a, b, offset, level, structures) {
    const vector = b.clone().sub(a)
    const side = new Vector3(vector.z, 0, -vector.x).normalize()
    const start = a.clone().addScaledVector(side, offset)
    start.y += level
    const ray = new Raycaster(start, vector.clone().normalize(), 0, vector.length())
    const hit = ray.intersectObjects(structures)[0]
    assert.ok(!hit, hit?.object.name + ' at ' + hit?.point.toArray())
  }
  // Check the lane centers and outer edges against the actual triangles.
  // A ground-only road index won't catch beams crossing at deck height.
  assert.equal(spans.length, 6)
  for (const { a, b, width, lanes } of spans) {
    for (let lane = 0; lane < lanes; lane++) {
      const center = ((lane + 0.5) / lanes - 0.5) * (width - 4)
      for (const edge of [-1.6, 0, 1.6]) {
        for (const height of [0.5, 1.5, 3]) {
          sweep(new Vector3(a[0], a[2], a[1]), new Vector3(b[0], b[2], b[1]),
            center + edge, height, [median, deck])
        }
      }
    }
  }
  const edge = city.edges.find(e => e.a === 'central' && e.b === 'sanmarco')
  const path = trackPath(city, edge)
  const i = path.findIndex((p, i) => i && distance(path[i - 1], p) > 700)
  const onRail = p => new Vector3(p.x, 23, p.z)
  for (const side of [-1, 1]) {
    for (let across = -2.3; across <= 2.3; across += 0.2) {
      sweep(onRail(path[i - 1]), onRail(path[i]), side * laneCenter + across, 2.75, [median])
    }
  }
  deck.dispose()
})

test('rendered piers stay off the street on the original, East Bay replay and regional routes', () => {
  const base = newGame()
  base.metroLevel = 6
  const planner = cityPlanner(geo, base, isWater)
  const inspect = checkClearances(geo.roads)
  const site = id => proposals.find(s => s.id === id)
  const original = viaduct(new Group(), base, planner.supportSite)
  assert.ok(inspect(original) > 60)
  // Southbank and Northbank use one pair of tracks west of Central.
  const [a, b] = pathFor(base, base.edges.find(e => e.a === 'jefferson')).slice(-2)
  const shared = original.userData.alignment.filter(({ start, end }) =>
    [start, end].every(p => distance(p, a) + distance(p, b) < distance(a, b) + 1e-6))
  assert.equal(shared.length, 1)
  original.dispose()
  // Inspect each new span separately to avoid holding every district's
  // triangle buffers in memory for the duration of the regional test.
  function connect(city, from, id) {
    const link = survey(city, from, site(id), [], 'elevated', isWater, planner)
    assert.ok(!link.error, id + ' ' + link.error)
    const path = trackPath(link.next, link.edge)
    const deck = viaduct(new Group(), {
      stops: [path[0], path.at(-1)], edges: [link.edge],
    }, planner.supportSite)
    assert.ok(inspect(deck) > 0, id)
    const sequence = [path[0], ...deck.userData.supports, path.at(-1)]
    const limit = id === 'stadium' ? 100 : 135
    for (let i = 1; i < sequence.length; i++)
      assert.ok(distance(sequence[i - 1], sequence[i]) < limit, 'Unsupported span near ' + id)
    deck.dispose()
    return link.next
  }
  connect(base, 'central', 'stadium')
  let city = base
  for (const path of [
    ['lavilla', 'brooklyn', 'fivepoints', 'avondale'], ['rosa', 'main'], ['sanmarco', 'square'],
    ['central', 'arena', 'stadium'], ...Object.values(itineraries),
  ]) {
    for (let i = 1; i < path.length; i++) {
      const from = path[i - 1], id = path[i]
      if (!get(city, id) && get(city, from)) city = connect(city, from, id)
    }
  }
  assert.ok(city.stops.length > 60)
})
