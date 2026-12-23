import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Group, Ray, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { distance, newGame } from '../src/game.js'
import { footprintIndex } from '../src/footprints.js'
import { railScale } from '../src/guideways.js'
import { makeService, servicePose } from '../src/world.js'
import { fairCrossing } from '../src/showcase-alignment.js'
import { buildBridge } from '../src/showcase-bridge.js'
import { geo } from './shoreline.js'

const city = newGame()
const ids = ['central', 'sanmarco', 'riverplace']
const original = makeService(city, ids)
const line = makeService(city, ids, fairCrossing)
const hop = line.hops[0]

function heading({ a, b }) {
  return Math.atan2(b.z - a.z, b.x - a.x)
}
function difference(a, b) {
  return (Math.acos(Math.cos(a - b)) * 180) / Math.PI
}

test('Acosta curves and the Central switch have no abrupt changes in heading', () => {
  for (const spans of [hop.spans, ...hop.lanes.map((lane) => lane.sections)]) {
    for (let i = 1; i < spans.length; i++) {
      const before = spans[i - 1],
        after = spans[i]
      assert.ok(distance(before.b, after.a) < 1e-6)
      assert.ok(difference(heading(before), heading(after)) < 0.7, 'corner at ' + after.start)
    }
  }
  assert.deepEqual(line.hops[1].spans, original.hops[1].spans)
  assert.deepEqual(makeService(city, ids), original)
})

test('Both Acosta berths keep the surveyed location and a straight boarding edge', () => {
  const spans = hop.spans,
    previous = original.hops[0].spans
  assert.deepEqual(spans[0].a, previous[0].a)
  assert.deepEqual(spans.at(-1).b, previous.at(-1).b)
  for (const s of spans) {
    if (s.start < 26.5) assert.ok(difference(heading(s), heading(previous[0])) < 0.001)
    if (s.start + s.d > hop.length - 26.5) assert.ok(difference(heading(s), heading(previous.at(-1))) < 0.001)
  }
})

// Index only the flat tops of the actual running surfaces. The vertical
// faces, concrete below them and hardware between tracks cannot count.
function contactTest(mesh) {
  const p = mesh.geometry.attributes.position
  const tiles = new Map()
  const cell = (x) => Math.floor(x / 6)
  for (let i = 0; i < p.count; i += 3) {
    const y = p.getY(i)
    if (y < 23 || y > 23.016 || p.getY(i + 1) !== y || p.getY(i + 2) !== y) continue
    const triangle = [0, 1, 2].map((j) => new Vector3().fromBufferAttribute(p, i + j))
    const [a, b, c] = triangle
    for (let x = cell(Math.min(a.x, b.x, c.x)); x <= cell(Math.max(a.x, b.x, c.x)); x++) {
      for (let z = cell(Math.min(a.z, b.z, c.z)); z <= cell(Math.max(a.z, b.z, c.z)); z++) {
        const key = x + ',' + z
        if (!tiles.has(key)) tiles.set(key, [])
        tiles.get(key).push(triangle)
      }
    }
  }
  const ray = new Ray(new Vector3(), new Vector3(0, -1, 0))
  const hit = new Vector3()
  return (x, z) => {
    ray.origin.set(x, 24, z)
    return tiles.get(cell(x) + ',' + cell(z))?.some(([a, b, c]) => ray.intersectTriangle(a, b, c, true, hit))
  }
}

test('Acosta supports both coaches through the switch, curves and platforms in both directions', async () => {
  const bridge = new Group()
  buildBridge(bridge, geo, hop)
  const beam = contactTest(bridge.getObjectByName('Guideway and segmental decks'))
  const tread = contactTest(bridge.getObjectByName('Running beams'))
  // The tyres sit fore and aft of each bogie. Check both edges of each
  // tread on the production coach, including the outside of a bend.
  const bytes = await readFile(new URL('../public/showcase-train.glb', import.meta.url))
  const { scene } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '',
  )
  const trim = scene.getObjectByName('Trim').geometry.attributes.position
  const tyres = new Map()
  for (let i = 0; i < trim.count; i++) {
    if (trim.getY(i) !== 0) continue
    const x = trim.getX(i), z = trim.getZ(i)
    tyres.set(x + ',' + z, [x, z, tread])
  }
  assert.equal(tyres.size, 16)
  const contacts = [...tyres.values(), [-9.4 * railScale, 0, beam], [9.4 * railScale, 0, beam]]
  const duration = line.stops.get('sanmarco')
  for (let frame = 0; frame < duration * 60; frame++) {
    const t = frame / 60
    for (const clock of [t, 2 * line.time - t]) {
      const pose = servicePose(line, clock)
      for (const { x, z, yaw } of pose.cars) {
        const c = Math.cos(yaw), s = Math.sin(yaw)
        for (const [u, v, supported] of contacts) {
          if (!supported(x + u * c + v * s, z - u * s + v * c))
            assert.fail('No contact towards ' + pose.next + ' at ' + t + 's, local point ' + [u, v])
        }
      }
    }
  }
})

test('The full width of the eased bridge approach clears buildings outside station sites', () => {
  // Use raw footprints before the game removes any existing station footprints.
  const sites = footprintIndex(geo.buildings)
  for (const { a, b, d, start } of hop.spans) {
    // Clip chords at the station boundaries so long spans cannot bypass the check.
    const begin = Math.max(0, (30 - start) / d),
      end = Math.min(1, (hop.length - 30 - start) / d)
    if (begin >= end) continue
    const point = (t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })
    assert.ok(!sites.blocked(point(begin), point(end), 6.2, 0.15), 'building at ' + start)
  }
})

test('The Acosta clock carries both cars continuously through acceleration and braking', () => {
  const duration = 2 * hop.dwell + hop.travel
  assert.ok(Math.abs(line.stops.get('sanmarco') - duration) < 1e-9)
  assert.ok(Math.abs(line.hops[1].time - duration) < 1e-9)
  const start = 2 * line.time - duration
  let last = servicePose(line, start + 0.001)
  assert.equal(last.stop, 'sanmarco')
  for (let n = 1; n < duration * 60; n++) {
    const pose = servicePose(line, start + n / 60)
    assert.equal(pose.next, 'central')
    assert.ok(last.remaining - pose.remaining >= -1e-6)
    assert.ok(last.remaining - pose.remaining <= 19 / 60 + 1e-6)
    for (const [i, car] of pose.cars.entries()) {
      assert.ok(distance(car, last.cars[i]) < 0.36)
      assert.ok(difference(car.yaw, last.cars[i].yaw) < 0.75)
    }
    last = pose
  }
  assert.equal(last.stop, 'central')
  assert.equal(last.remaining, 0)
})
