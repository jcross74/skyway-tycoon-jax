import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, MeshLambertMaterial } from 'three'
import { hipRoof, appendRoof } from '../src/city-roofs.js'
import { cityBlocks } from '../src/city.js'
import { splitDistricts } from '../src/city-facades.js'
import { addLandmarks } from '../src/landmarks.js'

const footprint = [
  [1030, 1110],
  [1050, 1110],
  [1050, 1122],
  [1030, 1122],
]
test('roof slopes cover either survey winding, preserving the maximum surveyed height', () => {
  for (const ring of [footprint, [...footprint].reverse()]) {
    const ridge = hipRoof(ring, 15)
    const index = [],
      vertices = []
    appendRoof(ring, ridge, 15 - ridge.rise, 0, index, (p, y) => vertices.push([...p, y]))
    assert.equal(vertices.length, 6)
    assert.equal(index.length, 18)
    let area = 0
    for (let i = 0; i < index.length; i += 3) {
      const [[x, z], [a, b], [c, d]] = index.slice(i, i + 3).map((j) => vertices[j])
      const cross = (b - z) * (c - x) - (a - x) * (d - z)
      assert.ok(cross > 0)
      area += cross / 2
    }
    assert.equal(area, 240)
    assert.equal(Math.max(...vertices.map((a) => a[2])), 15)
  }
  assert.equal(hipRoof(footprint, 48), undefined)
  assert.equal(
    hipRoof(
      [
        [0, 0],
        [20, 0],
        [6, 6],
        [0, 20],
      ],
      12,
    ),
    undefined,
  )
})

test('moving the camera away restores an indexed building including the ridge and wall vertices', () => {
  const scene = new Scene()
  const { clearTracks } = cityBlocks(
    scene,
    { buildings: [[5, footprint]] },
    () => false,
    [],
    new MeshLambertMaterial(),
  )
  const geometry = scene.children[0].geometry
  const { position, color } = geometry.attributes
  assert.equal(position.count, 22)
  assert.equal(geometry.index.count, 42)
  assert.equal(color.array.BYTES_PER_ELEMENT, 1)
  const original = position.array.slice()
  const state = { stops: [], edges: [] }
  assert.ok(
    clearTracks(state, { si: 0, co: 1, ct: 0.8, st: 0.6, vehicle: { x: 1040, y: 1, z: 1108 }, width: 9 }),
  )
  for (let i = 0; i < position.count; i++) assert.equal(position.getY(i), -1)
  assert.ok(clearTracks(state))
  for (let i = 0; i < original.length; i++) assert.ok(Math.abs(position.array[i] - original[i]) < 1e-5)
})

test('district culling retains the full set of landmark panes, illuminated windows and curved normals', () => {
  const scene = new Scene()
  let vertices = 0,
    split = 0
  addLandmarks(scene, (mesh, starts) => {
    vertices += mesh.geometry.attributes.position.count
    splitDistricts(mesh, starts)
    split += mesh.children.length
  })
  let curved = 0,
    seen = 0
  assert.ok(split > 0)
  scene.traverse(({ geometry: g, material }) => {
    if (!g) return
    const { position, glazing, glazingU, normal } = g.attributes
    if (!glazing && material !== scene.userData.officeLights.material) return
    seen += position.count
    if (!glazing) return
    assert.equal(position.count, glazing.count)
    assert.equal(position.count, glazingU.count)
    assert.ok(glazingU.array.every(Number.isFinite))
    for (let i = 0; i < position.count; i += 3) {
      if (!glazing.getX(i)) continue
      assert.equal(glazing.getX(i + 1), 1)
      assert.equal(glazing.getX(i + 2), 1)
      if (Math.abs(normal.getX(i) - normal.getX(i + 2)) > 0.001) curved++
    }
  })
  assert.equal(vertices, seen)
  assert.ok(curved > 100)
})
