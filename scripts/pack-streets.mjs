// Invoked by pack-streets.py. Repaint each prop for Jacksonville, using the
// FBX palette islands to separate trim from woodwork without texture sheets.
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import { Box3, Vector3, TextureLoader, Texture } from 'three'
import { deflateRawSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const palette = {
  rail: (u, v) => (u < 0.13 ? 0x758c8d : v < 0.06 ? 0xf3e6cc : v < 0.08 ? 0x53a0a4 : 0x264e5b),
  dock: (u, v, x, y, z) =>
    u > 0.107
      ? 0x627680
      : u < 0.09
        ? 0x354453
        : y < 0.64
          ? 0x6a513b
          : Math.abs(x) > 1
            ? 0x937053
            : Math.round(10 * z) % 2
              ? 0xbf956f
              : 0xc49c75,
  booth: (u, v, x, y) =>
    u > 0.14
      ? 0xecc489
      : u > 0.13
        ? v > 0.29
          ? 0x087076
          : 0x124459
        : u > 0.099
          ? y > 2
            ? 0xfcb653
            : 0xe9dec2
          : u > 0.093
            ? 0xf4e6c5
            : 0x152e3b,
  shelter: (u, v) =>
    u < 0.093 ? 0x23515c : u < 0.2 ? 0x192d39 : v > 0.131 ? 0x148c98 : v > 0.121 ? 0xe9b14c : 0x103746,
  table: (u) => (u < 0.08 ? 0xeab774 : 0x274657),
  chair: (u) => (u < 0.08 ? 0xd14b2d : 0x2a454c),
}

// Read centimetre-space source meshes, keeping the common transform for
// panes and frames. The local units of the street survey are metres.
TextureLoader.prototype.load = () => new Texture()
const batches = {}
for (const [kind, tint] of Object.entries(palette)) {
  const file = readFileSync(join(process.argv[2], kind + '.fbx'))
  const model = new FBXLoader().parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '')
  const box = new Box3().setFromObject(model)
  const origin = box.getCenter(new Vector3())
  origin.y = box.min.y
  model.traverse((part) => {
    if (!part.isMesh) return
    const glass = part.name.includes('Glass')
    const key = kind + (glass ? 'Glass' : '')
    const { geometry } = part
    const mesh = geometry.index ? geometry.toNonIndexed() : geometry.clone()
    mesh.applyMatrix4(part.matrixWorld).translate(-origin.x, -origin.y, -origin.z).scale(0.01, 0.01, 0.01)
    if (!mesh.attributes.normal) mesh.computeVertexNormals()
    const { position: p, normal, uv } = mesh.attributes
    const bytes = Buffer.alloc(p.count * 12)
    for (let i = 0; i < p.count; i++) {
      const offset = i * 12
      const color = glass ? 0x80b6bd : tint(uv.getX(i), uv.getY(i), p.getX(i), p.getY(i), p.getZ(i))
      for (let j = 0; j < 3; j++) {
        bytes.writeInt16LE(Math.round(p.getComponent(i, j) * 1000), offset + 2 * j)
        bytes.writeInt8(Math.round(normal.getComponent(i, j) * 127), offset + 6 + j)
        bytes[offset + 9 + j] = (color >>> (16 - 8 * j)) & 255
      }
    }
    ;(batches[key] ??= []).push(bytes)
  })
}

const lengths = {},
  parts = []
for (const [name, batch] of Object.entries(batches)) {
  const data = Buffer.concat(batch)
  lengths[name] = data.length / 12
  parts.push(data)
  console.log(name, data.length / 36, 'triangles')
}
const payload = deflateRawSync(Buffer.concat(parts), { level: 9 })
const output = [
  '// Generated city furniture for Skyway Tycoon. Rebuild with scripts/pack-streets.py.',
  '// Derived from licensed Synty POLYGON Shopping Plaza, Palm City, Shops and Pro Racer models.',
  'export const counts = ' + JSON.stringify(lengths),
  "export const data = '" + payload.toString('base64') + "'",
  '',
]
writeFileSync(new URL('../src/hd-furniture-data.js', import.meta.url), output.join('\n'))
