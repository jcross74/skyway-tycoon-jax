import assert from 'node:assert/strict'
import test from 'node:test'
import { Mesh, Raycaster } from 'three'
import { reducedFixtures } from '../src/reduced-fixtures.js'

test('the reduced garden shades most of the soil with overlapping, upward-facing leaves', () => {
  const { garden } = reducedFixtures()
  const bed = new Mesh(garden)
  const ray = new Raycaster()
  ray.ray.direction.set(0, -1, 0)
  const { color } = garden.attributes
  const leaf = ({ face: { a } }) => color.getY(a) > color.getX(a)
  let soil = 0, covered = 0, layered = 0
  // Sample the actual mulch outline. Exclude foliage overhanging the edge.
  for (let i = -34; i <= 34; i++) for (let j = -15; j <= 15; j++) {
    ray.ray.origin.set(i / 10, 2, j / 10)
    const hits = ray.intersectObject(bed)
    if (!hits.length || hits.every(leaf)) continue
    soil++
    if (!leaf(hits[0])) continue
    covered++
    if (hits.filter(leaf).length > 1) layered++
  }
  assert.ok(covered > soil * 0.65)
  assert.ok(layered > soil * 0.2)
})
