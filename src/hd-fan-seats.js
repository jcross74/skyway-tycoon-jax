import { Color } from 'three'

// The coach is already fitted to the station sill by hd-trains.js. Only
// the two banks of eight blue seats between the doors fold for game days.
const floor = 1.45 / 2.04
const folded = new WeakMap()
const deployedCoaches = new WeakMap()

function fold(mesh) {
  const source = mesh.geometry
  if (folded.has(source)) return folded.get(source)
  const geometry = source.clone()
  const { position, normal, color } = geometry.attributes
  const tint = new Color()
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const z = position.getZ(i),
      depth = Math.abs(z)
    const height = position.getY(i) - floor
    if (Math.abs(x) > 3.5 || depth < 0.94 || depth > 1.75 || height < -0.01 || height > 1.2) continue
    const paint = tint.fromBufferAttribute(color, i).getHex()
    const side = Math.sign(z)
    const nx = normal.getX(i),
      ny = normal.getY(i),
      nz = normal.getZ(i)
    let y, d, dy, dz
    if (mesh.name === 'Cabin' && paint === 0x256288) {
      // Quarter-turn the cushions, compressing the padding against the back.
      // Rotate the original bevel normals with the inverse scale.
      y = 0.46 - (depth - 1.331)
      d = 1.75 + 0.7 * (height - 0.456)
      dy = -side * nz
      dz = (side * ny) / 0.7
    } else if (mesh.name === 'Cabin' && paint === 0x266a90) {
      y = height - 0.366
      d = 1.846 + 0.46 * (depth - 1.67)
      dy = ny
      dz = nz / 0.46
    } else if (mesh.name === 'Satin' && paint === 0x627687) {
      // Retract the steel strut into a low bracket against the sidewall.
      y = 0.32 * height
      d = 1.77 + 0.37 * (depth - 1.47)
      dy = ny / 0.32
      dz = nz / 0.37
    } else continue
    position.setXYZ(i, x, floor + y, side * d)
    const length = Math.hypot(nx, dy, dz)
    normal.setXYZ(i, nx / length, dy / length, dz / length)
  }
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  folded.set(source, geometry)
  return geometry
}

export function fanSeats(model, deployed) {
  const active = deployedCoaches.get(model)
  if (deployed) {
    if (active) return
    const original = new Map()
    for (const name of ['Cabin', 'Satin']) {
      const mesh = model.getObjectByName(name)
      if (!mesh?.isMesh) continue
      original.set(mesh, mesh.geometry)
      mesh.geometry = fold(mesh)
    }
    deployedCoaches.set(model, original)
  } else if (active) {
    for (const [mesh, source] of active) mesh.geometry = source
    deployedCoaches.delete(model)
  }
}
