import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { fanSeats } from '../src/hd-fan-seats.js'

test('game-day coaches fold only the middle seats, share buffers and restore the ordinary cabin', async () => {
  const bytes = await readFile(new URL('../public/showcase-train.glb', import.meta.url))
  const { scene } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  )
  // Match the vertical compression of the undercarriage in fitCoach.
  const floor = 1.45 / 2.04
  scene.traverse((mesh) => {
    if (!mesh.isMesh) return
    const p = mesh.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i)
      p.setY(i, y - Math.min(1.03, y) * (1 - floor / 1.03))
    }
  })
  const original = new Map()
  scene.traverse((mesh) => {
    if (mesh.isMesh) original.set(mesh.name, mesh.geometry)
  })
  const a = scene.clone(),
    b = scene.clone()
  fanSeats(a, false)
  fanSeats(a, true)
  fanSeats(a, true)
  fanSeats(b, true)
  for (const [name, source] of original) {
    const folded = a.getObjectByName(name).geometry
    assert.equal(b.getObjectByName(name).geometry, folded)
    assert.equal(scene.getObjectByName(name).geometry, source)
    if (name !== 'Cabin' && name !== 'Satin') {
      assert.equal(folded, source)
      continue
    }
    assert.notEqual(folded, source)
    const old = source.attributes.position
    const { position: p, normal: n } = folded.attributes
    const moved = new Set()
    for (let i = 0; i < p.count; i++) {
      if (old.getZ(i) === p.getZ(i)) continue
      moved.add(i)
      assert.ok(Math.abs(p.getX(i)) < 3.5)
      assert.ok(Math.sign(p.getZ(i)) === Math.sign(old.getZ(i)))
      assert.ok(Math.abs(p.getZ(i)) > 1.685 && Math.abs(p.getZ(i)) < 1.88)
      assert.ok(p.getY(i) >= floor - 0.003 && p.getY(i) < floor + 0.85)
      assert.ok(Math.abs(1 - Math.hypot(n.getX(i), n.getY(i), n.getZ(i))) < 0.001)
    }
    assert.equal(moved.size, name === 'Cabin' ? 16 * 192 : 16 * 24)
    // A partial selection would stretch the remaining triangles across the aisle.
    for (let i = 0; i < folded.index.count; i += 3) {
      const changed = moved.has(folded.index.getX(i))
      assert.equal(moved.has(folded.index.getX(i + 1)), changed)
      assert.equal(moved.has(folded.index.getX(i + 2)), changed)
    }
  }
  fanSeats(a, false)
  fanSeats(a, false)
  for (const [name, geometry] of original) assert.equal(a.getObjectByName(name).geometry, geometry)
  assert.notEqual(b.getObjectByName('Cabin').geometry, original.get('Cabin'))
  fanSeats(a, true)
  assert.equal(a.getObjectByName('Cabin').geometry, b.getObjectByName('Cabin').geometry)
})
