import test from 'node:test'
import assert from 'node:assert/strict'
import {
  curvedPath,
  customStop,
  distance,
  get,
  length,
  metrics,
  newGame,
  pathFor,
  recover,
  survey,
  trackPath,
} from '../src/game.js'
import { makeService, servicePose } from '../src/world.js'
import { laneCenter, railScale } from '../src/guideways.js'

const city = newGame()
const start = get(city, 'lavilla')
const end = customStop(city, { x: start.x - 600, z: start.z + 650 })
const corner = { x: end.x, z: start.z }
const quote = (via, wet = () => false) => survey(city, start.id, end, via, 'elevated', wet)

test('a draft keeps straight leads and rounds successive turns in both directions', () => {
  const points = [
    { x: 0, z: 0 },
    { x: 200, z: 0 },
    { x: 200, z: 60 },
    { x: 400, z: 60 },
  ]
  for (const n of [0, 1, 2]) assert.deepEqual(curvedPath(points.slice(0, n)), points.slice(0, n))
  const path = curvedPath(points)
  assert.deepEqual(curvedPath([points[0], points[1], ...points.slice(1)]), path)
  assert.equal(path[0], points[0])
  assert.equal(path.at(-1), points.at(-1))
  assert.equal(path[1].z, 0)
  assert.equal(path.at(-2).z, 60)
  assert.ok(path.length > points.length && path.length < 100)
  assert.ok(length(path) < length(points))
  let previous
  for (let i = 1; i < path.length; i++) {
    const p = path[i - 1],
      q = path[i]
    const d = distance(p, q)
    assert.ok(d > 0 && q.x >= p.x && q.z >= p.z)
    const heading = Math.atan2(q.z - p.z, q.x - p.x)
    if (previous !== undefined) assert.ok(Math.abs(heading - previous) < 0.1)
    previous = heading
  }
})

test('the preview, quote, network and restored route use the same curve and water crossing', () => {
  const via = [{ ...corner }]
  const draft = curvedPath([start, ...via, end])
  const dry = quote(via, (p) => distance(p, corner) < 24)
  assert.equal(dry.water, 0)
  const q = quote(via, (p) => distance(p, corner) < 50)
  assert.ok(q.water > 0 && q.water < 100)
  assert.equal(q.metres, length(draft))
  assert.ok(Math.abs(q.metrics.metres - metrics(city).metres - q.metres) < 1e-8)
  assert.equal(q.track, Math.round((q.metres * 1650 + q.water * 3300) / 1000) * 1000)
  assert.equal(q.next.cash, city.cash - q.price)
  assert.equal(city.stops.length, 8)
  assert.equal(city.edges.length, 7)
  via[0].x += 90
  const saved = recover(JSON.stringify(q.next))
  const edge = saved.edges.at(-1)
  assert.deepEqual(edge.via, [corner])
  const restored = pathFor(saved, edge)
  assert.deepEqual(restored.slice(1, -1), draft.slice(1, -1))
  assert.deepEqual(metrics(saved), q.metrics)
})

test('spacing is checked on handles, while short samples are valid for a train to follow', () => {
  assert.match(quote([corner, { ...corner, z: corner.z + 39 }]).error, /bends/)
  const { next, edge } = quote([corner])
  const route = trackPath(next, edge)
  const service = makeService(next, [start.id, end.id])
  assert.equal(service.hops[0].length, length(route))
  assert.deepEqual(
    service.hops[0].spans.map((span) => span.b),
    route.slice(1),
  )
  for (const [id, time] of service.stops) {
    const [a, b] = servicePose(service, time).cars
    assert.ok(Math.abs(distance(a, b) - 30 * railScale) < 1e-6)
    assert.ok(Math.abs(distance(get(next, id), { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }) - laneCenter) < 1e-6)
  }
})

test('legacy and original guideways keep their exact surveyed vertices', () => {
  const { next, edge } = quote([corner])
  delete edge.curved
  const old = recover(JSON.stringify(next))
  assert.equal(old.edges.length, next.edges.length)
  for (const link of old.edges) {
    assert.deepEqual(pathFor(old, link), [get(old, link.a), ...link.via, get(old, link.b)])
  }
})
