import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as T from 'three'
import { furniture } from '../src/hd-furniture.js'
import { marina } from '../src/hd-marina.js'
import { addBoats } from '../src/boats.js'
import { landmarkFootprints } from '../src/landmark-footprints.js'
import { footprintIndex } from '../src/footprints.js'

const geo = JSON.parse(readFileSync(new URL('../public/geo.json', import.meta.url)))
function clip(x, z, ring) {
  let inside = false
  for (let i = 0; i < ring.length; i++) {
    const [a, b] = ring[i],
      [c, d] = ring[(i + 1) % ring.length]
    if (b > z !== d > z && x < a + ((c - a) * (z - b)) / (d - b)) inside = !inside
  }
  return inside
}

test('the Northbank landing sits in the river and clears the simulated fleet, docks and buildings', () => {
  const w = { scene: new T.Scene() }
  const props = furniture()
  const update = marina(w, geo, props)
  const root = w.scene.children[0]
  assert.equal(root.visible, false)
  update(new T.PerspectiveCamera())
  root.updateMatrixWorld()
  assert.ok(root.visible && root.children.length <= 5)
  const mesh = root.getObjectByName('Floating platforms')
  const matrix = new T.Matrix4(),
    centers = []
  const footprints = footprintIndex(geo.buildings, [], landmarkFootprints)
  const river = geo.water.find((polygon) =>
    polygon.some((ring) => ring.some(([x, z]) => x === 613 && z === 226)),
  )
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix)
    const { x, z } = new T.Vector3().setFromMatrixPosition(matrix).applyMatrix4(mesh.matrixWorld)
    assert.ok(river.some((ring) => clip(x, z, ring)))
    assert.ok(!footprints.occupied(x, z, 2))
    for (const point of centers) assert.ok(Math.hypot(point.x - x, point.z - z) > 2.49)
    centers.push({ x, z })
  }
  const sim = {}
  addBoats(sim)
  for (const vessel of sim.boats) {
    const clearance = Math.hypot(vessel.length, vessel.width) + 4
    for (const p of vessel.channel.getSpacedPoints(1200)) {
      if (Math.abs(p.x - 650) > 100 || Math.abs(p.z - 250) > 100) continue
      for (const { x, z } of centers) assert.ok(Math.hypot(p.x - x, p.z - z) > clearance)
    }
  }
  update(null)
  assert.ok(!root.visible)
})

test('the HD city can load without the optional dock asset', () => {
  const scene = new T.Scene()
  marina({ scene }, geo, { rail: new T.BoxGeometry() })(new T.PerspectiveCamera())
  assert.equal(scene.children.length, 0)
})
