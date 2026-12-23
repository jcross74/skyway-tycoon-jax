import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Group, Matrix4, Vector3 } from 'three'
import { addBridges } from '../src/bridges.js'
import { namedStops } from '../src/service-map.js'
import { arrivalSites } from '../src/arrival-sites.js'
import { addLandmarks } from '../src/landmarks.js'
import { printIndex, printUrl } from '../src/arrival-prints.js'

test('all named stops have a complete visual sequence made from the city’s geometry', () => {
  const scene = new Group()
  addLandmarks(scene)
  addBridges(scene, JSON.parse(readFileSync(new URL('../public/geo.json', import.meta.url))))
  assert.deepEqual(new Set(arrivalSites.keys()), new Set(namedStops.keys()))
  const meshes = scene.children.filter(obj => obj.isMesh && obj.castShadow)
  for (const obj of meshes) obj.geometry.computeBoundingBox()
  for (const [id, sites] of arrivalSites) {
    assert.ok(sites.some(p => !p.station), id)
    const sequence = new Set()
    for (let frame = -20; frame < 60; frame++) {
      const index = printIndex(id, frame / 10, 6)
      if (index >= 0) sequence.add(index)
    }
    assert.deepEqual([...sequence], [...sites.keys()], id)
    assert.equal(printIndex(id, 6, 6), -1)
    for (const [index, p] of sites.entries()) {
      const views = [false, true].map(night => {
        const clip = readFileSync(new URL('../public' + printUrl(id, index, night), import.meta.url))
        assert.equal(clip.toString('ascii',8,12), 'WEBP', p.name)
        assert.ok(clip.length > 1500, p.name)
        return clip
      })
      assert.ok(!views[0].equals(views[1]), 'Missing night view for ' + p.name)
      assert.ok([p.x,p.z,p.angle,p.w,p.h,p.d].every(Number.isFinite), p.name)
      // Check for real above-ground vertices around the anchor, including
      // the older meshes containing many buildings in one district.
      const r = Math.hypot(p.w,p.d)/2
      assert.ok(meshes.some(obj => {
        if (p.draw && obj.name !== 'Station approach · ' + p.name) return false
        // Bridge members share a unit box, with placement in the instance matrix.
        if (obj.isInstancedMesh) {
          if (id !== 'mathews' || !obj.name.includes('Mathews')) return false
          const matrix = new Matrix4(), center = new Vector3()
          for (let i = 0; i < obj.count; i++) {
            obj.getMatrixAt(i, matrix)
            center.setFromMatrixPosition(matrix)
            if (center.y > 40 && Math.hypot(center.x-p.x,center.z-p.z) < r) return true
          }
          return false
        }
        const b = obj.geometry.boundingBox
        if (b.max.x < p.x-r || b.min.x > p.x+r || b.max.z < p.z-r || b.min.z > p.z+r) return false
        const pos = obj.geometry.attributes.position
        for (let i = 0; i < pos.count; i++) {
          if (pos.getY(i) > .25 && Math.hypot(pos.getX(i)-p.x,pos.getZ(i)-p.z) < r) return true
        }
      }), p.name)
    }
  }
})
