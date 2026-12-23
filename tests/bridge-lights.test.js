import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Group } from 'three'
import { addBridges, updateBridgeLights, paintBridgeLights } from '../src/bridges.js'

const geo = JSON.parse(readFileSync(new URL('../public/geo.json', import.meta.url), 'utf8'))

test('bridge lights stay out of daytime tiles and switch palettes without moving traffic', () => {
  const scene = new Group()
  const bridges = addBridges(scene, geo)
  assert.deepEqual(bridges, addBridges(null, geo))
  const lamps = scene.getObjectByName('Bridge lights')
  const halo = scene.getObjectByName('Bridge halos')
  for (const mesh of scene.children) {
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
    assert.ok(mesh.instanceColor.array.every(Number.isFinite))
  }
  assert.ok(!lamps.visible && !halo.visible)
  const w = { scene, night: 0.5 }
  updateBridgeLights(w)
  assert.ok(lamps.visible && halo.visible)
  assert.equal(lamps.material.opacity, 0.5)
  const ordinary = lamps.instanceColor.array.slice()
  w.homeGame = true
  updateBridgeLights(w)
  assert.notDeepEqual(lamps.instanceColor.array, ordinary)
  assert.deepEqual(lamps.instanceColor.array, halo.instanceColor.array)
  const version = lamps.instanceColor.version
  updateBridgeLights(w)
  assert.equal(lamps.instanceColor.version, version)
  w.night = 0
  updateBridgeLights(w)
  assert.ok(!lamps.visible && !halo.visible)
  w.homeGame = false
  w.night = 1
  updateBridgeLights(w)
  assert.deepEqual(lamps.instanceColor.array, ordinary)
})

test('fixed-view light strokes reuse projected geometry across color and zoom changes', () => {
  const saved = globalThis.Path2D
  let created = 0
  globalThis.Path2D = class {
    constructor() {
      created++
    }
    moveTo(x, y) {
      assert.ok(Number.isFinite(x + y))
    }
    lineTo(x, y) {
      assert.ok(Number.isFinite(x + y))
    }
  }
  try {
    const w = {
      bridges: addBridges(null, geo),
      screen: () => ({ x: 100, y: 200 }),
      co: Math.cos(-0.65),
      si: Math.sin(-0.65),
      st: Math.sin(0.56),
      ct: Math.cos(0.56),
      night: 0,
      scale: 1,
    }
    const colors = new Set()
    const canvas = {
      save() {},
      restore() {},
      translate() {},
      scale() {},
      stroke() {
        colors.add(this.strokeStyle)
      },
    }
    paintBridgeLights(canvas, w)
    assert.equal(colors.size, 0)
    w.night = 1
    paintBridgeLights(canvas, w)
    const paths = created
    assert.ok(paths > 0)
    const standard = new Set(colors)
    colors.clear()
    w.homeGame = true
    w.scale = 4
    paintBridgeLights(canvas, w)
    assert.notDeepEqual(colors, standard)
    assert.equal(created, paths)
  } finally {
    if (saved === undefined) delete globalThis.Path2D
    else globalThis.Path2D = saved
  }
})
