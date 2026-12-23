// Offline only. Run after pack-commuters.py.
// npm install --prefix /private/tmp/skyway-commuter-lods --ignore-scripts meshoptimizer@1.3.0
// node scripts/pack-commuter-lods.mjs /private/tmp/skyway-commuter-lods
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { Vector3 } from 'three'
import { commuterMesh, readCommuter } from '../src/commuter.js'

const root = new URL('../public/commuters/', import.meta.url)
const require = createRequire(resolve(process.argv[2] ?? '.', 'package.json'))
const { MeshoptEncoder, MeshoptSimplifier } = await import(require.resolve('meshoptimizer'))
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])

// Feed the simplifier positions from real poses so elbows, shoulders and knees
// retain enough vertices to bend. Bone IDs themselves aren't continuous values.
const poses = [
  { stride: 1, phase: 0 },
  { stride: 1, phase: 0.7, slope: 1 },
  { stride: 0, phase: 0, cheer: 1 },
]
function simplify(model) {
  const actor = commuterMesh(model)
  const { position, normal, uv } = model.geometry.attributes
  const weights = [0.028, 0.028, 0.028, 0.9, 0.9, 0.13, 0.13, 0.13, ...Array(poses.length * 3).fill(0.58)]
  const stride = weights.length
  const features = new Float32Array(position.count * stride)
  const point = new Vector3()
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(normal, i).toArray(features, i * stride)
    features[i * stride + 3] = uv.getX(i)
    features[i * stride + 4] = uv.getY(i)
    // Keep the eyes, mouth and nose readable. The other attributes track
    // moving joints, so these extra normals matter only on the face.
    if (position.getY(i) > model.joints.neck_01[1] && Math.abs(position.getX(i)) < 0.12 &&
        position.getZ(i) > model.joints.head[2] && uv.getX(i)<0.6 && uv.getY(i)>0.4)
      point.toArray(features, i * stride + 5)
  }
  for (const [p, pose] of poses.entries()) {
    actor.userData.pose({ ...pose, time: 0, station: true })
    for (let i = 0; i < position.count; i++) {
      actor.getVertexPosition(i, point).toArray(features, i * stride + 8 + 3 * p)
    }
  }
  // Keep atlas seams. Only collapse onto original vertices, so all four
  // influences, normals and texture coordinates survive byte for byte.
  const [indices] = MeshoptSimplifier.simplifyWithAttributes(
    Uint32Array.from(model.geometry.index.array),
    position.array,
    3,
    features,
    stride,
    weights,
    null,
    2950 * 3,
    0.05,
    ['RegularizeLight', 'Prune', 'PreserveFolds'],
  )
  assert(indices.length >= 6000 && indices.length <= 9000, model.name)
  return indices
}

function pack(source, indices) {
  const [remap, count] = MeshoptEncoder.reorderMesh(indices, true, false)
  const start = 12 + source.readUInt32LE(4)
  const originalCount = source.readUInt32LE(8)
  const header = Buffer.from(source.subarray(0, start))
  header.writeUInt32LE(count, 8)
  const chunks = [header]
  let offset = start
  // JXP1 arrays in the order used by readCommuter. Both normal arrays
  // need their own padding to align the following 16-bit UVs.
  for (const size of [6, 3, 4, 8]) {
    const bytes = count * size
    const stream = Buffer.alloc(bytes + (bytes % 2))
    for (let i = 0; i < remap.length; i++) {
      if (remap[i] === 0xffffffff) continue
      const at = offset + i * size
      source.copy(stream, remap[i] * size, at, at + size)
    }
    chunks.push(stream)
    offset += originalCount * size
    offset += offset % 2
  }
  chunks.push(Buffer.from(Uint16Array.from(indices).buffer))
  return Buffer.concat(chunks)
}

for (const file of readdirSync(root).filter((f) => /^\w+\.bin$/.test(f)).sort()) {
  const source = readFileSync(new URL(file, root))
  const model = readCommuter(source.buffer.slice(source.byteOffset, source.byteOffset + source.length))
  const indices = simplify(model)
  const packed = pack(source, indices)
  writeFileSync(new URL(file.replace('.bin', '.lod.bin'), root), packed)
  console.log(model.name, model.geometry.index.count / 3, '→', indices.length / 3, 'triangles,', packed.length, 'bytes')
}
