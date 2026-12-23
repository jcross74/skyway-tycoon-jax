import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Scene, Box3, PerspectiveCamera, OrthographicCamera } from 'three'
import { boxOffices } from '../src/hd-box-office.js'
import { furniture } from '../src/hd-furniture.js'
import { roadWidths } from '../src/road-widths.js'

function nearestSidewalk(x, z, roads) {
  let clearance = Infinity
  for (const [type, , points] of roads) {
    const margin = type === 'motorway' || type === 'trunk' ? 1.8 : 4.5
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1],
        [c, d] = points[i]
      const dx = c - a,
        dz = d - b
      const t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1)))
      const distance = Math.hypot(x - a - t * dx, z - b - t * dz) - roadWidths[type] / 2 - margin
      clearance = Math.min(clearance, distance)
    }
  }
  return clearance
}

test('Sports district offices share the Pro Racer booth, clear the roads and sit on their respective plazas', (t) => {
  const text = []
  const previous = globalThis.document
  globalThis.document = {
    createElement: () => ({ getContext: () => ({ fillRect() {}, fillText: (line) => text.push(line) }) }),
  }
  t.after(() => {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  })
  const geo = JSON.parse(readFileSync(new URL('../public/geo.json', import.meta.url)))
  const scene = new Scene(),
    w = { scene, x: 2075, z: 182.5 }
  const camera = new PerspectiveCamera(),
    props = furniture()
  scene.userData.windowLight = { value: 0 }
  boxOffices(w, geo, {})(camera)
  assert.equal(scene.children.length, 0)
  const update = boxOffices(w, geo, props)
  const [group] = scene.children
  assert.equal(group.visible, false)
  assert.deepEqual(text, [
    'VYSTAR ARENA',
    'TICKETS',
    'JUMBO SHRIMP',
    'TICKETS',
    'EVERBANK STADIUM',
    'WILL CALL',
  ])
  assert.equal(group.children.length, 3)
  camera.position.set(1450, 2.8, 8)
  update(camera)
  assert.equal(group.visible, true)
  assert.deepEqual(
    group.children.map((site) => site.visible),
    [true, true, false],
  )
  group.updateMatrixWorld(true)
  group.children.forEach((site, i) => {
    const slab = new Box3().setFromObject(site.children[0])
    const body = site.children.find((mesh) => mesh.geometry === props.booth)
    const pane = site.children.find((mesh) => mesh.geometry === props.boothGlass)
    assert.ok(pane.material.transparent)
    const hull = new Box3().setFromObject(body)
    assert.ok(Math.abs(hull.min.y - slab.max.y) < 1e-5)
    const plaza = [0.53, 0.65, 0.14][i]
    assert.ok(slab.min.y <= plaza && slab.max.y >= plaza)
    const { x, z } = site.position
    if (i === 2) {
      const c = Math.cos(1.26),
        s = Math.sin(1.26)
      const u = (x - 2077) * c + (z - 183) * s,
        v = (z - 183) * c - (x - 2077) * s
      assert.ok(u - 2.25 > 11.4 && u + 2.25 < 17.5, 'clear of stair walls')
      assert.ok(v - 2.25 > 11.1 && v + 2.25 < 19.8, 'between gate marker and bollards')
    }
    const radius = Math.hypot(2.25, 2.25)
    assert.ok(nearestSidewalk(x, z, geo.roads) > radius, site.name)
    assert.ok(hull.containsBox(new Box3().setFromObject(pane)))
  })
  update(new OrthographicCamera())
  assert.deepEqual(
    group.children.map((site) => site.visible),
    [false, false, true],
  )
  update(null)
  assert.equal(group.visible, false)
})
