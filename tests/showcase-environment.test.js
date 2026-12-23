import assert from 'node:assert/strict'
import test from 'node:test'
import { Triangle, Vector3 } from 'three'
import { treeGeometry } from '../src/showcase-canopy.js'

function checkTree(mesh, palm) {
  const { position, normal, uv, color } = mesh.attributes
  for (const [attribute, size] of [
    [position, 3],
    [normal, 3],
    [uv, 2],
    [color, 3],
  ]) {
    assert.equal(attribute.itemSize, size)
    assert.equal(attribute.count, position.count)
    assert.ok(attribute.array.every(Number.isFinite))
  }
  assert.ok(uv.array.every((v) => v >= 0 && v <= 1))
  // Sunlit leaves may use a brightness multiplier above one.
  assert.ok(color.array.every((v) => v > 0 && v < 2))
  const point = new Vector3()
  const sphere = mesh.boundingSphere
  assert.ok(sphere.radius > 0 && sphere.radius < 11)
  for (let i = 0; i < position.count; i++) {
    assert.ok(Math.abs(point.fromBufferAttribute(normal, i).length() - 1) < 0.001)
    assert.ok(point.fromBufferAttribute(position, i).distanceTo(sphere.center) <= sphere.radius + 1e-5)
  }

  const indices = mesh.index.array
  assert.equal(indices.length % 3, 0)
  assert.ok(indices.every((i) => Number.isInteger(i) && i >= 0 && i < position.count))
  assert.equal(new Set(indices).size, position.count)
  const face = new Triangle()
  for (let i = 0; i < indices.length; i += 3) {
    face.a.fromBufferAttribute(position, indices[i])
    face.b.fromBufferAttribute(position, indices[i + 1])
    face.c.fromBufferAttribute(position, indices[i + 2])
    assert.ok(face.getArea() > 1e-6, 'degenerate face at index ' + i)
  }

  mesh.computeBoundingBox()
  const { min, max } = mesh.boundingBox
  assert.ok(min.y >= -0.3 && min.y <= 0, 'trunk meets the terrain')
  assert.ok(max.y > 10 && max.y < 18)
  for (const axis of ['x', 'z']) {
    const span = max[axis] - min[axis]
    assert.ok(palm ? span > 6 && span < 11 : span > 11 && span < 19)
  }
}

for (const palm of [false, true]) {
  test(`Overhead ${palm ? 'palm' : 'oak'} preserves the distant tree triangle budget`, () => {
    const tree = treeGeometry(palm, 0, false, { overhead: true })
    checkTree(tree, palm)
    assert.equal(tree.index.count, treeGeometry(palm, 0, false).index.count)
  })

  for (const variant of [0, 1, 2]) {
    const name = (palm ? 'River palm ' : 'Live oak ') + variant
    test(name + ' keeps its silhouette as distant branches simplify', () => {
      const near = treeGeometry(palm, variant, true)
      const far = treeGeometry(palm, variant, false)
      checkTree(near, palm)
      checkTree(far, palm)
      assert.ok(far.index.count * 4 <= near.index.count, 'remove at least 75% of faces')
      assert.ok(far.attributes.position.count < near.attributes.position.count)
      // A coarser crown may omit a frond, but the tree should not visibly
      // jump sideways or change height as the train crosses the LOD boundary.
      for (const end of ['min', 'max']) {
        for (const axis of ['x', 'y', 'z']) {
          const change = Math.abs(near.boundingBox[end][axis] - far.boundingBox[end][axis])
          assert.ok(change < (end === 'min' && axis === 'y' ? 0.1 : 1), end + '.' + axis)
        }
      }
    })
  }
}
