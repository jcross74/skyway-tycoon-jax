import { BufferGeometry, Color, Float32BufferAttribute } from 'three'
import { inflateSync } from 'three/addons/libs/fflate.module.js'
import { counts, data } from './hd-furniture-data.js'

// Only the HD chunk carries the baked vertices. Preserve the independent
// panes so the windows can reflect the city while the seats stay opaque.
export function furniture() {
  const bytes = new DataView(inflateSync(Uint8Array.from(atob(data), (c) => c.charCodeAt(0))).buffer)
  const result = {},
    tint = new Color()
  let offset = 0
  for (const [name, count] of Object.entries(counts)) {
    const xyz = new Float32Array(3 * count),
      normals = new Float32Array(3 * count),
      colors = new Float32Array(3 * count)
    for (let i = 0; i < count; i++, offset += 12) {
      for (let c = 0; c < 3; c++) {
        xyz[3 * i + c] = bytes.getInt16(offset + 2 * c, true) * 0.001
        normals[3 * i + c] = bytes.getInt8(offset + 6 + c) / 127
      }
      tint.setHex(bytes.getUint32(offset + 8) & 0xffffff).toArray(colors, 3 * i)
    }
    const mesh = new BufferGeometry()
    mesh.setAttribute('position', new Float32BufferAttribute(xyz, 3))
    mesh.setAttribute('normal', new Float32BufferAttribute(normals, 3))
    mesh.setAttribute('color', new Float32BufferAttribute(colors, 3))
    mesh.computeBoundingBox()
    result[name] = mesh
  }
  return result
}
