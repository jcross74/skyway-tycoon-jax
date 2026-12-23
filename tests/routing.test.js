import assert from 'node:assert/strict'
import test from 'node:test'
import { briefingPath } from '../src/briefing-places.js'
import {
  connections,
  customStop,
  distance,
  get,
  length,
  newGame,
  pathFor,
  proposals,
  recover,
  survey,
  trackPath,
} from '../src/game.js'
import { footprintIndex } from '../src/footprints.js'
import { landmarkExclusions, landmarkFootprints } from '../src/landmark-footprints.js'
import { itineraries } from '../src/metro.js'
import { cityPlanner } from '../src/routing.js'
import { geo, isWater } from './shoreline.js'
import alignments from '../src/street-alignments.json' with { type: 'json' }
import { trainConflict } from '../src/train-clearance.js'
import { terminalPaths } from '../src/viaduct.js'
import { linesFor, makeService } from '../src/world.js'

const startingCity = newGame()
const { blocked, platform } = footprintIndex(
  geo.buildings,
  landmarkExclusions,
  landmarkFootprints,
  startingCity,
)
const proposal = (id) => proposals.find((p) => p.id === id)
const coords = (path) => path.map(({ x, z }) => [x, z])

const plan = cityPlanner(geo, startingCity, isWater)

// Independent of roadCost's raster. Measure against finite road segments at
// one-metre intervals, weighting partial metres and the short chords of bends.
function streetShare(path, roads) {
  const xs = path.map((p) => p.x)
  const zs = path.map((p) => p.z)
  const left = Math.min(...xs) - 14
  const right = Math.max(...xs) + 14
  const top = Math.min(...zs) - 14
  const bottom = Math.max(...zs) + 14
  const segments = []
  for (const [kind, , line] of roads) {
    if (kind === 'rail') continue
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1]
      const [u, v] = line[i]
      if (Math.max(x, u) < left || Math.min(x, u) > right || Math.max(z, v) < top || Math.min(z, v) > bottom)
        continue
      const dx = u - x
      const dz = v - z
      const d2 = dx * dx + dz * dz
      if (d2) segments.push({ x, z, dx, dz, d2 })
    }
  }
  let nearby = 0
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]
    const b = path[i]
    const d = distance(a, b)
    const count = Math.ceil(d)
    for (let j = 0; j < count; j++) {
      const f = (j + 0.5) / count
      const px = a.x + (b.x - a.x) * f
      const pz = a.z + (b.z - a.z) * f
      const close = segments.some(({ x, z, dx, dz, d2 }) => {
        const u = px - x
        const v = pz - z
        const t = Math.max(0, Math.min(1, (u * dx + v * dz) / d2))
        return (u - t * dx) ** 2 + (v - t * dz) ** 2 <= 14 ** 2
      })
      if (close) nearby += d / count
    }
  }
  return nearby / length(path)
}

test('Brooklyn follows the streets with a clear 20 m corridor from LaVilla', () => {
  const q = survey(startingCity, 'lavilla', proposal('brooklyn'), [], 'elevated', isWater, plan)
  assert.equal(q.error, undefined)
  const share = streetShare(q.path, geo.roads)
  assert.ok(share >= 0.85, `Only ${(100 * share).toFixed(1)}% within 14 m of a street`)
  for (let i = 1; i < q.path.length; i++) assert.equal(blocked(q.path[i - 1], q.path[i], 10), null)
  const [a, lead] = q.path
  const ref = pathFor(startingCity, connections(startingCity, 'lavilla')[0])[1]
  const heading = (p) => Math.atan2(p.z - a.z, p.x - a.x)
  assert.ok(Math.abs(heading(ref) - heading(lead)) < 0.001)
  assert.ok(distance(a, lead) >= 50)
  assert.equal(q.water, 0)
  assert.equal(q.price, 3450000)
})

test('the mayor traces the buildable route and skips blocked destinations', () => {
  const start = get(startingCity, 'lavilla')
  const preview = (end) => briefingPath(startingCity, [start, end], 'elevated', { isWater, planner: plan })
  const stop = proposal('brooklyn')
  const quote = survey(startingCity, start.id, stop, [], 'elevated', isWater, plan)
  assert.deepEqual(coords(preview(stop)), coords(quote.path))
  const arena = customStop(startingCity, { x: 1440, z: -66 })
  assert.deepEqual(preview(arena), [])
})

test('at least 90% of the combined planned mileage runs within 14 m of a mapped street', () => {
  let total = 0, nearby = 0
  for (const pair of Object.keys(alignments)) {
    const [a, b] = pair.split('/')
    const stops = get(startingCity, a) ? startingCity.stops : [...startingCity.stops, proposal(a)]
    const city = { ...startingCity, stops, metroLevel: 6 }
    const q = survey(city, a, get(city, b) || proposal(b), [], 'elevated', isWater, plan)
    assert.equal(q.error, undefined, pair + ' ' + q.error)
    total += q.metres
    nearby += q.metres * streetShare(q.path, geo.roads)
  }
  assert.ok(nearby / total >= 0.9, (nearby / total * 100).toFixed(1) + '% near streets')
})

test('local and metropolitan lines keep the quoted geometry through construction, service and reload', () => {
  const routes = [
    ['lavilla', 'brooklyn', 'fivepoints', 'avondale'],
    ['rosa', 'main'],
    ['sanmarco', 'square'],
    ['central', 'arena', 'stadium'],
    ...Object.entries(itineraries)
      .filter(([id]) => id !== 'campuses')
      .map(([, stops]) => stops),
  ]
  let city = { ...startingCity, metroLevel: 6, cash: 1_000_000_000 }
  const expected = new Map()
  for (const stops of routes) {
    for (let i = 1; i < stops.length; i++) {
      const from = stops[i - 1]
      const to = stops[i]
      const label = from + ' → ' + to
      if (get(city, to)) {
        assert.ok(
          connections(city, from).some((e) => e.b === to),
          label,
        )
        continue
      }
      const q = survey(city, from, proposal(to), [], 'elevated', isWater, plan)
      assert.equal(q.error, undefined, label + ' ' + q.error)
      const { path, edge, next } = q
      assert.ok(distance(path[0], path[1]) >= 38 - 1e-6, label)
      assert.ok(distance(path.at(-1), path.at(-2)) >= 38 - 1e-6, label)
      assert.equal(platform(q.dest, path.at(-2)), null, label)
      for (let j = 1; j < path.length; j++) assert.equal(blocked(path[j - 1], path[j]), null, label)
      assert.equal(trainConflict(path, blocked), null, label)
      assert.deepEqual(coords(pathFor(next, edge)), coords(path), label)
      assert.deepEqual(coords(trackPath(next, edge)), coords(path), label)
      assert.equal(q.metres, length(path), label)
      const price = 1_400_000 + Math.round((q.metres * 1650 + q.water * 3300) / 1000) * 1000
      assert.equal(q.price, price, label)
      assert.equal(edge.price, price, label)
      assert.equal(next.cash, city.cash - price, label)
      expected.set(to, coords(path))
      city = next
    }
  }
  const saved = recover(JSON.stringify(city))
  assert.deepEqual(saved, city)
  // A terminal deck ends at the platform edge, with no further track joint.
  for (const [a, b] of terminalPaths(saved)) assert.equal(blocked(a, b, 4, 0), null, a.id)
  for (const line of linesFor(saved)) {
    for (const hop of makeService(saved, line).hops) {
      const edge = connections(saved, hop.start).find((e) => e.a === hop.end || e.b === hop.end)
      if (!edge.alignment) continue
      const path = [hop.spans[0].a, ...hop.spans.map((span) => span.b)]
      if (hop.start === edge.b) path.reverse()
      assert.deepEqual(coords(path), expected.get(edge.b), edge.b)
      assert.deepEqual(coords(pathFor(saved, edge)), expected.get(edge.b), edge.b)
      expected.delete(edge.b)
    }
  }
  assert.deepEqual([...expected.keys()], [])
})

test('a tunnel still needs a clear platform and an obstructed elevated bend cannot be silently discarded', () => {
  const arena = { x: 1440, z: -66 }
  const site = customStop(startingCity, arena)
  for (const type of ['elevated', 'tunnel']) {
    const q = survey(startingCity, 'central', site, [], type, isWater, plan)
    assert.match(q.error, /platform/i)
    assert.ok(q.conflict)
    assert.equal(q.next, undefined)
  }
  const bend = survey(startingCity, 'central', proposal('stadium'), [arena], 'elevated', isWater, plan)
  assert.match(bend.error, /bend/i)
  assert.ok(bend.conflict)
  assert.equal(bend.next, undefined)
  const tunnel = survey(startingCity, 'central', proposal('stadium'), [arena], 'tunnel', isWater, plan)
  assert.equal(tunnel.error, undefined)
  const long = survey(
    startingCity,
    'central',
    get(startingCity, 'lavilla'),
    [{ x: 3100, z: -1200 }],
    'tunnel',
    isWater,
    plan,
  )
  assert.match(long.error, /4\.5 km/)
  assert.equal(long.next, undefined)
})

test('unlisted urban stops follow a street even with an unobstructed shortcut along railway tracks', () => {
  const city = newGame()
  const start = { ...customStop(city, { x: 1500, z: -2800 }), id: 'local-origin' }
  city.stops.push(start)
  const end = customStop(city, { x: 2200, z: -2800 })
  const roads = [
    [
      'primary',
      false,
      [
        [1500, -2800],
        [1620, -2680],
        [2080, -2680],
        [2200, -2800],
      ],
    ],
    [
      'rail',
      false,
      [
        [1500, -2800],
        [2200, -2800],
      ],
    ],
  ]
  const dry = () => false
  const planner = cityPlanner({ roads, buildings: [] }, city, dry)
  const q = survey(city, start.id, end, [], 'elevated', dry, planner)
  assert.equal(q.error, undefined)
  assert.ok(q.metres > distance(start, end))
  assert.ok(streetShare(q.path, roads) >= 0.8)
})
