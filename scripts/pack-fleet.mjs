// Run after fleet-source.py. Each material gets an independent error budget:
// keep narrow LEDs, glazing borders and wing mirrors when reducing body panels.
import { readFileSync, writeFileSync } from 'node:fs'
import { MeshoptEncoder as encoder, MeshoptSimplifier as simplify } from 'meshoptimizer'
import { Color } from 'three'

await Promise.all([encoder.ready, simplify.ready])
const input = new URL('../Unreal/EastBay/Art/Export/', import.meta.url)
const source = JSON.parse(readFileSync(new URL('fleet-source.json', input)))
const bytes = readFileSync(new URL('fleet-source.bin', input))
const aliases = { Metro: 'Sedan', Cove: 'Utility', Ridge: 'Pickup', Apex: 'Sport' }
const extension = 'EXT_meshopt_compression'
const doc = {
  asset: { version: '2.0', generator: 'Skyway East Bay' },
  extensionsRequired: [extension],
  extensionsUsed: [extension],
  scene: 0,
  scenes: [{ nodes: [] }],
  nodes: [],
  meshes: [],
  accessors: [],
  bufferViews: [],
  buffers: [{ byteLength: 0 }, { byteLength: 0, extensions: { [extension]: { fallback: true } } }],
}
const chunks = []
function append(blob) {
  const offset = doc.buffers[0].byteLength
  const pad = (4 - (blob.byteLength % 4)) % 4
  chunks.push(blob, Buffer.alloc(pad))
  doc.buffers[0].byteLength += blob.byteLength + pad
  return offset
}

function accessor(array, type, info = {}) {
  const index = type === 'SCALAR'
  const stride = index ? 2 : type === 'VEC4' ? 4 : 12
  const count = array.byteLength / stride
  const mode = index ? 'TRIANGLES' : 'ATTRIBUTES'
  const data = encoder.encodeGltfBuffer(new Uint8Array(array.buffer), count, stride, mode)
  const view = {
    buffer: 1,
    byteOffset: doc.buffers[1].byteLength,
    byteLength: array.byteLength,
    target: index ? 34963 : 34962,
    extensions: {
      [extension]: {
        buffer: 0,
        byteOffset: append(data),
        byteLength: data.length,
        byteStride: stride,
        mode,
        count,
      },
    },
  }
  doc.buffers[1].byteLength += (view.byteLength + 3) & ~3
  return (
    doc.accessors.push({
      bufferView: doc.bufferViews.push(view) - 1,
      count,
      type,
      componentType: index ? 5123 : type === 'VEC4' ? 5121 : 5126,
      ...info,
    }) - 1
  )
}

function reduce(part, target) {
  const values = new Float32Array(bytes.buffer, bytes.byteOffset + part.start, part.count * 6)
  const byVertex = new Map(),
    positions = [],
    normals = []
  const triangles = new Uint32Array(part.count)
  for (let i = 0; i < part.count; i++) {
    const p = [],
      n = []
    for (let k = 0; k < 3; k++) {
      p.push(Math.round(values[i * 6 + k] * 4096) / 4096)
      n.push(Math.round(values[i * 6 + 3 + k] * 1024) / 1024)
    }
    const key = p + ':' + n
    if (!byVertex.has(key)) {
      byVertex.set(key, positions.length / 3)
      positions.push(...p)
      normals.push(...n)
    }
    triangles[i] = byVertex.get(key)
  }
  const weight = part.kind === 'Paint' ? 0.032 : part.kind === 'Trim' ? 0.006 : 0.075
  const [indices] = simplify.simplifyWithAttributes(
    triangles,
    new Float32Array(positions),
    3,
    new Float32Array(normals),
    3,
    [weight, weight, weight],
    null,
    Math.min(triangles.length, 3 * target),
    part.kind === 'Wheel' ? 0.07 : 0.02,
    part.kind === 'Trim' ? ['Permissive'] : ['Permissive', 'Prune', 'RegularizeLight'],
  )
  const [remap, count] = encoder.reorderMesh(indices, true, true)
  const xyz = new Float32Array(3 * count),
    normal = new Float32Array(3 * count)
  for (let i = 0; i < remap.length; i++) {
    const j = remap[i]
    if (j >= count) continue
    for (let k = 0; k < 3; k++) {
      xyz[3 * j + k] = positions[3 * i + k]
      normal[3 * j + k] = normals[3 * i + k]
    }
    // The Unreal trims sit only a few millimetres off the sheet metal.
    // Leave enough relief for the flatter panels on the web mesh. Keep
    // registration plates and their lettering together on the same face.
    if (part.kind === 'Trim') {
      const x = xyz[3 * j],
        y = xyz[3 * j + 1],
        z = xyz[3 * j + 2]
      if (Math.abs(x) > 1.95) {
        xyz[3 * j] += (Math.sign(x) * (part.glow ? 32 : 14)) / 2048
      } else if (Math.abs(z) > 0.76 && y < 1.25) {
        xyz[3 * j + 2] += (Math.sign(z) * 9) / 2048
      }
      if (part.slot === 'M_CityPiano' && x > 1.25 && x < 1.92 && y > 0.7 && Math.abs(z) < 0.45)
        xyz[3 * j + 1] += 10 / 2048
    }
  }
  return { xyz, normal, indices }
}

function mesh(name, parts, limit, extras) {
  const pos = [],
    nrm = [],
    col = [],
    idx = []
  const weight = (p) => Math.sqrt(p.count) * (p.glow ? 1.25 : 1)
  const total = parts.reduce((sum, p) => sum + weight(p), 0)
  for (const part of parts) {
    const reduced = reduce(part, Math.max(16, Math.round((limit * weight(part)) / total)))
    const base = pos.length / 3
    const rgb = new Color(part.kind === 'Paint' ? 0xffffff : part.color)
    // Both game shaders recognize the emissive front and rear lens channels.
    if (part.glow) rgb.r = 1
    else if (part.kind !== 'Paint') rgb.r = Math.min(0.95, rgb.r)
    for (const i of reduced.indices) idx.push(base + i)
    pos.push(...reduced.xyz)
    nrm.push(...reduced.normal)
    for (let i = 0; i < reduced.xyz.length; i += 3)
      col.push(Math.round(255 * rgb.r), Math.round(255 * rgb.g), Math.round(255 * rgb.b), 255)
  }
  if (!idx.length || pos.length / 3 >= 65536) throw Error(name)
  const min = [Infinity, Infinity, Infinity],
    max = min.map(() => -Infinity)
  for (let i = 0; i < pos.length; i++) {
    min[i % 3] = Math.min(min[i % 3], pos[i])
    max[i % 3] = Math.max(max[i % 3], pos[i])
  }
  const attributes = {
    POSITION: accessor(new Float32Array(pos), 'VEC3', { min, max }),
    NORMAL: accessor(new Float32Array(nrm), 'VEC3'),
  }
  if (!name.endsWith('Glass'))
    attributes.COLOR_0 = accessor(new Uint8Array(col), 'VEC4', { normalized: true })
  const indices = accessor(new Uint16Array(idx), 'SCALAR')
  const mesh = doc.meshes.push({ name, primitives: [{ attributes, indices }] }) - 1
  doc.scenes[0].nodes.push(doc.nodes.push({ name, mesh, extras }) - 1)
  return { min, max, count: idx.length / 3 }
}

const profiles = {}
for (const [model, { parts, extras }] of Object.entries(source.cars)) {
  const name = aliases[model] ?? model
  const part = (type, n) =>
    mesh(
      name + type,
      parts.filter((p) => p.kind === type),
      n,
      type === 'Paint' ? extras : undefined,
    )
  const paint = part('Paint', 3300),
    trim = part('Trim', 4300),
    glass = part('Glass', 420)
  // Use the same physical outline at every zoom and keep the axle origin.
  extras.front = paint.max[0]
  extras.length = paint.max[0] - paint.min[0]
  // On two-tone SUVs, the black roof belongs to the trim mesh.
  extras.height = Math.max(paint.max[1], trim.max[1], glass.max[1])
  const { length, width, height, front, belt, cabin, axle, radius } = extras
  profiles[name] = [length, width, height, front, belt, ...cabin, axle, radius]
  console.log(
    name,
    paint.count,
    trim.count,
    glass.count,
    'size',
    length,
    paint.max[1],
    paint.min[2],
    paint.max[2],
  )
}
console.log('wheel', mesh('Wheel', source.wheel, 810).count)
const json = Buffer.from(JSON.stringify(doc))
const length = (json.length + 3) & ~3
const header = new Uint32Array([0x46546c67, 2, 28 + length + doc.buffers[0].byteLength, length, 0x4e4f534a])
const bin = new Uint32Array([doc.buffers[0].byteLength, 0x004e4942])
writeFileSync(
  new URL('../public/acosta-cars.glb', import.meta.url),
  Buffer.concat([
    Buffer.from(header.buffer),
    json,
    Buffer.alloc(length - json.length, 32),
    Buffer.from(bin.buffer),
    ...chunks,
  ]),
)
const lines = Object.entries(profiles).map(
  ([key, v]) => '  ' + key + ': [' + v.map((x) => +x.toFixed(6)).join(', ') + '],',
)
const finishes = source.palette.map((hex) => '0x' + hex.toString(16).padStart(6, '0'))
writeFileSync(
  new URL('../src/fleet-data.js', import.meta.url),
  [
    '// Generated by scripts/pack-fleet.mjs from the East Bay vehicle meshes.',
    '// Length, width, height, front, belt, four roof stations, half wheelbase and radius in metres.',
    'export const profiles = {',
    ...lines,
    '}',
    'export const finishes = [' + finishes.join(', ') + ']',
    '',
  ].join('\n'),
)
console.log('GLB bytes:', header[2])
