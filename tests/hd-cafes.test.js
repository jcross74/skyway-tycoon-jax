import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as T from 'three'
import { cityBlocks } from '../src/city.js'
import { furniture } from '../src/hd-furniture.js'
import { cafes } from '../src/hd-cafes.js'
import { streetSites } from '../src/hd-street-sites.js'

test('East Bay terraces face diners toward their tables and preserve sidewalk and door clearance', () => {
  const geo = JSON.parse(readFileSync(new URL('../public/geo.json', import.meta.url)))
  const buildings = geo.buildings.filter(([, r]) => r.some(([x, z]) => x === 798 && z === 2))
  const scene = new T.Scene()
  cityBlocks(scene, { buildings }, () => false, [], new T.MeshLambertMaterial())
  const w = { scene }
  const { street, span } = streetSites(w, geo)
  const fixtures = street(Math.floor(820 / span), 0)
  const update = cafes(w, geo, furniture())
  const camera = new T.PerspectiveCamera()
  camera.position.set(841, 4, 18)
  update(camera)
  scene.updateMatrixWorld()
  const tables = scene.getObjectByName('Tables'),
    seats = scene.getObjectByName('Seats')
  const group = tables.parent
  assert.equal(group.visible, true)
  assert.equal(seats.count, 2 * tables.count)
  assert.equal(group.children.length, 3)
  const matrix = new T.Matrix4(),
    target = new T.Matrix4()
  for (const mesh of [tables, seats]) {
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix)
      const center = new T.Vector3().setFromMatrixPosition(matrix)
      if (mesh === seats) {
        tables.getMatrixAt(i >> 1, target)
        const toTable = new T.Vector3().setFromMatrixPosition(target).sub(center).normalize()
        assert.ok(toTable.dot(new T.Vector3(0, 0, 1).transformDirection(matrix)) > 0.95)
      }
      for (const x of [-1, 1]) {
        for (const z of [-1, 1]) {
          const corner = new T.Vector3(x, 0, z).multiplyScalar(0.5)
          const { x: width, z: depth } = mesh.geometry.boundingBox.getSize(new T.Vector3())
          corner.x *= width
          corner.z *= depth
          corner.applyMatrix4(matrix)
          assert.ok(corner.z > 0.5, 'clear of window piers')
          for (const door of [1.5, 4.5, 10.5])
            assert.ok(Math.abs(corner.x - (door * Math.hypot(63, 16)) / 12) > 1.3, 'clear of entrances')
          corner.applyMatrix4(group.matrixWorld)
          const distance = ((corner.x - 1026) * 119 - (corner.z - 71) * 484) / Math.hypot(119, 484)
          assert.ok(distance > 8 + 1.04 + 0.65, 'clear sidewalk walking lane')
          for (const p of fixtures)
            assert.ok(Math.hypot(corner.x - p.x, corner.z - p.z) > 0.9, 'clear street furniture')
        }
      }
    }
  }
  const { record } = scene.userData.blocks[0]
  record.geometry.attributes.position.setY(record.first, -1)
  update(camera)
  assert.equal(group.visible, false)
  record.geometry.attributes.position.setY(record.first, 0)
  update(camera)
  assert.equal(group.visible, true)
  update(null)
  assert.equal(group.visible, false)
  camera.position.x = 1200
  update(camera)
  assert.equal(group.visible, false)
})
