import test from 'node:test'
import assert from 'node:assert/strict'
import { createTraffic, onBayStreet } from '../src/traffic.js'
import { eastBay, bayMarkings } from '../src/east-bay.js'
import { geo } from './shoreline.js'

// Independent check using the paired carriageways at the Shipyards and
// Daily's Place. Compare actual motion against the surveyed centerlines.
function distanceTo(line, { x, z }) {
  let result = Infinity
  for (let i = 1; i < line.length; i++) {
    const [a, b] = line[i - 1], [c, d] = line[i]
    const u = c - a, v = d - b
    const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v)))
    result = Math.min(result, Math.hypot(x - a - t * u, z - b - t * v))
  }
  return result
}

test('Bay Street cars stay on their carriageway before and after a game', () => {
  const { east, west } = eastBay(geo.roads)
  assert.ok(east.some(([x, z]) => x === 1899 && z === 368))
  assert.ok(west.some(([x, z]) => x === 2037 && z === 400))
  const sim = createTraffic(geo.roads)
  for (const demand of [1, -1]) {
    const seen = new Set()
    for (let i = 0; i < 80; i++) {
      const previous = sim.cars.filter(onBayStreet).map(c => [c, c.x, c.z])
      sim.update(0.25, null, false, undefined, demand)
      for (const [car, x, z] of previous) {
        if (!car.visible || !onBayStreet(car)) continue
        assert.ok(Math.hypot(car.x - x, car.z - z) <= 4, 'car jumped between lanes')
        const direction = Math.sign(car.x - x)
        const [own, opposite] = direction > 0 ? [east, west] : [west, east]
        assert.ok(distanceTo(own, car) < 4.5, 'left the marked lanes')
        assert.ok(distanceTo(opposite, car) > 8, 'crossed the median')
        seen.add(car.fan ? 'fan' + direction : direction)
      }
    }
    assert.ok(seen.has(1) && seen.has(-1) && seen.has('fan' + demand))
  }
})

test('the divided street and markings use mapped junctions regardless of feature order', t => {
  const bay = eastBay(geo.roads.toReversed())
  assert.equal(bay.lines.size, 10)
  assert.equal(eastBay([['primary', false, [[1473, 251], [1729, 320]]]]), undefined)
  const old = globalThis.Path2D
  t.after(() => {
    if (old === undefined) delete globalThis.Path2D
    else globalThis.Path2D = old
  })
  globalThis.Path2D = class {
    starts = 0
    moveTo(x, z) { this.starts++; this.lineTo(x, z) }
    lineTo(x, z) { assert.ok(Number.isFinite(x) && Number.isFinite(z)) }
    closePath() {}
  }
  const { divider, median, arrows } = bayMarkings(bay)
  assert.equal(divider.starts, 2)
  assert.equal(median.starts, 2)
  assert.equal(arrows.starts, 16)
})
