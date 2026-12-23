import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { streetSites } from '../src/hd-street-sites.js'
import { streetscape } from '../src/hd-streetscape.js'

test('sidewalk fixtures avoid a side street terminating midway along a road', () => {
  const roads = [
    [
      'secondary',
      false,
      [
        [0, 0],
        [300, 0],
      ],
    ],
    [
      'minor',
      false,
      [
        [128, 0],
        [128, 123],
      ],
    ],
    [
      'motorway',
      true,
      [
        [0, 150],
        [300, 150],
      ],
    ],
  ]
  const { street } = streetSites({}, { roads, buildings: [] })
  const sites = [...street(0, 0), ...street(0, -1), ...street(1, 0)]
  assert.ok(sites.some((s) => s.kind === 'signal'))
  assert.ok(sites.some((s) => s.kind === 'tree'))
  for (const { x, z } of sites) {
    assert.ok(Math.abs(z) > 9.25)
    assert.ok(Math.hypot(x - 128, Math.max(0, -z, z - 123)) > 6.75)
    assert.ok(z < 125)
  }
})

test('close-up trees follow construction cutaways and preserve the normal trees and venue lights', (t) => {
  const previous = globalThis.document
  const noop = () => {}
  const ctx = {
    createRadialGradient: () => ({ addColorStop: noop }),
    beginPath: noop,
    rect: noop,
    clip: noop,
    scale: noop,
    save: noop,
    restore: noop,
    translate: noop,
    moveTo: noop,
    lineTo: noop,
    fillRect: noop,
    stroke: noop,
    ellipse: noop,
    fill: noop,
    quadraticCurveTo: noop,
  }
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  t.after(() => {
    if (previous) globalThis.document = previous
    else delete globalThis.document
  })
  const scene = new T.Scene()
  const trees = ['oak', 'palm', 'trunk'].map((kind, i) => {
    const tree = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 1)
    tree.userData.treeKind = kind
    tree.setMatrixAt(0, new T.Matrix4().makeScale(8, 8, 8).setPosition(i * 8, 10, 0))
    return tree
  })
  scene.userData.treeBatches = trees
  scene.userData.lamps = [
    [0, 7, 2, 0xffffff],
    [10, 4.5, 3, 0xffc775],
  ]
  const bulbs = new T.BufferGeometry()
  const world = { scene, lights: { geometry: bulbs }, hdActive: true, clock: 0 }
  const camera = new T.PerspectiveCamera(48, 2, 0.2, 900)
  camera.position.set(4, 5, 18)
  camera.lookAt(4, 4, 0)
  const update = streetscape(world, { roads: [], buildings: [] })
  const group = scene.getObjectByName('River City streetscape')
  const total = () =>
    group.children
      .filter((mesh) => /^(Live oaks|Sabal palms)/.test(mesh.name))
      .reduce((n, mesh) => n + mesh.count, 0)
  update(camera)
  assert.equal(total(), 2)
  assert.equal(bulbs.drawRange.count, 1)
  assert.ok(trees.every((tree) => !tree.visible))
  trees[0].instanceMatrix.array[13] = -35
  trees[0].instanceMatrix.needsUpdate = true
  update(camera)
  assert.equal(total(), 1)
  world.hdActive = false
  update(null)
  assert.ok(!group.visible && trees.every((tree) => tree.visible))
  assert.equal(bulbs.drawRange.count, Infinity)
})
