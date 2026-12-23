import test from 'node:test'
import assert from 'node:assert/strict'
import { Frustum, Matrix4, OrthographicCamera, PerspectiveCamera, Scene, Sphere, Vector3 } from 'three'
import { addLandmarks } from '../src/landmarks.js'
import { visitorLimit, visitorPose, visibleVisitors } from '../src/hd-visitors.js'
import { westScenes } from '../src/west-camera.js'
import { streetOutfits } from '../src/riders.js'

const scene = new Scene()
addLandmarks(scene)
const sites = scene.userData.visitorSites

test('landmark guests stay apart, use street outfits and stop for reduced motion', () => {
  assert.deepEqual(new Set(sites.map(site => site.name)), new Set([
    'Riverside Arts Market visitors', 'Cummer Museum visitors', 'Memorial Park visitors', 'SIP rooftop guests',
  ]))
  for (const { guests, name, extent } of sites) {
    assert.equal(scene.getObjectByName(name), undefined, 'No baked stand-ins')
    if (name === 'SIP rooftop guests') assert.ok(guests.every(g => g.y >= 14.3))
    else assert.ok(guests.filter(g => g.speed).length >= 3, name)
    for (const g of guests) {
      assert.ok(Number.isInteger(g.outfit) && g.outfit >= 0 && g.outfit < streetOutfits)
      assert.deepEqual(visitorPose(g, 0, true), visitorPose(g, 145, true))
      assert.equal(visitorPose(g, 145, true).stride, 0)
    }
    for (let step = 0; step < 400; step++) {
      const frame = guests.map(g => visitorPose(g, step * 0.25, false))
      for (let i = 0; i < frame.length; i++) {
        const a = frame[i]
        assert.ok(Number.isFinite(a.yaw) && a.py > 0)
        assert.ok(extent.containsPoint(new Vector3(a.px, a.py + 0.94, a.pz)), name)
        for (let j = 0; j < i; j++) {
          const b = frame[j]
          assert.ok((a.px - b.px) ** 2 + (a.pz - b.pz) ** 2 >= 0.75 ** 2, name)
        }
      }
    }
  }
})

test('visitors ease up to the ends of their paths, pause and retrace their steps without sliding', () => {
  for (const { guests } of sites) for (const g of guests.filter(g => g.speed)) {
    const path = { ...g, offset: 0 }
    const at = t => visitorPose(path, t, false)
    const dist = (a, b) => Math.hypot(a.px - b.px, a.pz - b.pz)
    const leg = path.length / path.speed + 0.42 + path.pause
    assert.ok(dist(at(0), at(2 * leg)) < 1e-6)
    assert.ok(Math.abs(dist(at(0), at(leg)) - path.length) < 1e-6)
    assert.equal(at(leg - 0.5).stride, 0)
    assert.equal(dist(at(leg - 0.5), at(leg)), 0)
    assert.ok(Math.abs(dist(at(1), at(1.1)) - 1.24 * (at(1.1).phase - at(1).phase)) < 1e-6)
    for (let i = 0; i < 2 * leg; i += 0.05)
      assert.ok(dist(at(i), at(i + 0.05)) < 0.05 * path.speed + 1e-6)
  }
})

function visitorsInView(camera, scale, origin = camera.position) {
  camera.updateMatrixWorld()
  const frustum = new Frustum().setFromProjectionMatrix(new Matrix4()
    .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  return visibleVisitors({ scene, clock: 145, scale }, camera, origin, frustum, new Sphere(undefined, 1.6))
}

test('ride cameras only request visible outfits and keep distant guests compact', () => {
  const scenes = westScenes(() => 0)
  for (const title of ['Market shoppers', 'Garden walk', 'Life at Memorial Park', 'Memorial Park']) {
    const [, , [x, y, z, tx, ty, tz, fov]] = scenes.find(([, name]) => name === title)
    const camera = new PerspectiveCamera(fov, 1.68, 0.42, 2600)
    camera.position.set(x, y, z)
    camera.lookAt(tx, ty, tz)
    const visible = visitorsInView(camera, 0.3)
    assert.ok(visible.length > 0 && visible.length <= visitorLimit)
    assert.equal(visible.some(v => !v.compact), title !== 'Memorial Park')
    for (const v of visible) assert.ok(v.d <= 160 ** 2)
  }
  assert.deepEqual(visibleVisitors({scene}, null), [])
})

test('map zoom preserves each guest and pose while changing detail, and skips tiny figures', () => {
  const camera = new OrthographicCamera(-80, 80, 80, -80, 1, 1000)
  for (const { extent: { center } } of sites) {
    camera.position.copy(center).add(new Vector3(0, 100, 45))
    camera.lookAt(center)
    const guests = scale => visitorsInView(camera, scale, center)
    assert.deepEqual(guests(0.4), [])
    const far = guests(3)
    assert.ok(far.length > 0 && far.length <= visitorLimit)
    assert.ok(far.every(v => v.compact))
    assert.deepEqual(guests(14), far.map(v => ({ ...v, compact: false })))
  }
  camera.position.set(0, 100, 45)
  camera.lookAt(0, 0, 0)
  assert.deepEqual(visitorsInView(camera, 4, new Vector3()), [])
})
