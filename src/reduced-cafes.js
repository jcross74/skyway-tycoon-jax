import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshLambertMaterial, Uint8BufferAttribute } from 'three'
import { cafeTerrace } from './hd-cafes.js'

const tau = 2 * Math.PI
const iron = 0x294851, brass = 0xe6aa55, cream = 0xffefcf
const height = 0.858

// Bake the survey transforms once. Every piece, including the soft contact
// shade, belongs to the same indexed draw and follows the same cutaway.
function furniture(layout) {
  const positions = [], colors = [], indices = []
  const color = new Color()
  let x, z, c, s
  function place(site, yaw = site.yaw) {
    x = site.x
    z = site.z
    c = Math.cos(yaw)
    s = Math.sin(yaw)
  }
  function vertex(u, y, v, tint, alpha = 1) {
    color.setHex(tint)
    colors.push(Math.round(color.r * 255), Math.round(color.g * 255), Math.round(color.b * 255), Math.round(alpha * 255))
    return positions.push(x + u * c + v * s, y, z - u * s + v * c) / 3 - 1
  }
  function ring(u, y, v, radius, n, tint, alpha = 1) {
    return Array.from({ length: n }, (_, i) => {
      const a = tau * i / n
      return vertex(u + radius * Math.sin(a), y, v + radius * Math.cos(a), tint, alpha)
    })
  }
  function cap(edge) {
    for (let i = 2; i < edge.length; i++) indices.push(edge[0], edge[i - 1], edge[i])
  }
  const quad = (a, b, c, d) => indices.push(a, b, c, a, c, d)
  function join(bottom, top) {
    for (let i = 0; i < bottom.length; i++) {
      const j = (i + 1) % bottom.length
      quad(bottom[i], bottom[j], top[j], top[i])
    }
  }
  function shade(r, n) {
    const center = vertex(0, 0.016, 0, 0x241916, 0.39)
    const edge = ring(0, 0.016, 0, r, n, 0x241916, 0)
    for (let i = 0; i < n; i++) indices.push(center, edge[i], edge[(i + 1) % n])
  }

  function table() {
    shade(0.402, 10)
    const foot = ring(0, 0.011, 0, 0.194, 6, 0x1b3037)
    const stem = ring(0, 0.094, 0, 0.062, 6, iron)
    join(foot, stem)
    join(stem, ring(0, 0.8, 0, 0.043, 6, iron))
    join(ring(0, 0.797, 0, 0.475, 12, 0x945027), ring(0, height, 0, 0.457, 12, brass))
    // Six alternating boards cut to the circumference of the brass rim.
    const wood = [0xd59857, 0xeaa960, 0xe4b371, 0xd69652, 0xe5aa60, 0xc78549]
    for (let i = 0; i < 6; i++) {
      const point = (j, side) => {
        const angle = j * Math.PI / 6
        return vertex(side * 0.457 * Math.sin(angle), height, 0.457 * Math.cos(angle), wood[i])
      }
      const a = point(i, -1), b = point(i + 1, 1)
      if (i > 0) indices.push(a, point(i, 1), b)
      if (i < 5) indices.push(a, b, point(i + 1, -1))
    }
  }

  function chair() {
    shade(0.29, 8)
    // The seat faces local +Z. Splay the legs and carry the rear pair
    // up into a curved bentwood back with a brass top edge.
    for (const side of [-1, 1]) {
      for (const back of [false, true]) {
        const z = back ? -0.172 : 0.196
        join(ring(side * (back ? 0.164 : 0.198), 0, z, 0.027, 3, iron),
          ring(side * 0.154, back ? 0.899 : 0.464, back ? -0.182 : 0.155, 0.022, 3, iron))
      }
    }
    join(ring(0, 0.454, 0.022, 0.247, 8, 0x82311e), ring(0, 0.502, 0.022, 0.262, 8, 0xd1592e))
    cap(ring(0, 0.502, 0.022, 0.262, 8, 0xd85a32))
    const back = [-1, 0, 1].map(side => {
      const z = side ? -0.159 : -0.272
      const point = (y, offset, tint) => vertex(side * 0.233, y, z + offset, tint)
      return [point(0.831, 0, 0x9d361d), point(0.981, 0, 0xd1562b),
        point(0.981, 0.045, brass), point(0.831, 0.045, 0xb73b20)]
    })
    for (let i = 0; i < 2; i++) {
      const a = back[i], b = back[i + 1]
      for (let j = 0; j < 3; j++) quad(a[j], a[j + 1], b[j + 1], b[j])
    }
    cap(back[0].reverse())
    cap(back[2])
  }

  function setting() {
    const shoulder = ring(0, height + 0.106, -0.13, 0.106, 6, 0xd46b40)
    join(ring(0, height, -0.13, 0.065, 6, 0x9f4229), shoulder)
    join(shoulder, ring(0, height + 0.14, -0.13, 0.106, 6, 0xf7a35c))
    cap(ring(0, height + 0.14, -0.13, 0.106, 6, 0x54301c))
    for (let i = 0; i < 6; i++) {
      const a = 2.4 * i
      const point = (r, y, w, tint) => vertex(r * Math.sin(a) + w * Math.cos(a), height + y,
        -0.13 + r * Math.cos(a) - w * Math.sin(a), tint)
      const tint = [0x83a943, 0x58913b, 0x4c8252][i % 3]
      quad(point(0, 0.14, 0, 0x25462a), point(0.069, 0.215, -0.052, tint),
        point(0.147, 0.29 - i * 0.018, 0, tint), point(0.069, 0.215, 0.052, tint))
    }
    for (const side of [-1, 1]) {
      const u = 0.252 * side, v = 0.1 + 0.071 * side
      cap(ring(u, height + 0.013, v, 0.092, 6, 0xe5ceaa))
      join(ring(u, height + 0.013, v, 0.037, 6, 0xdcbf98), ring(u, height + 0.093, v, 0.056, 6, cream))
      cap(ring(u, height + 0.093, v, 0.056, 6, 0x593320))
    }
  }

  for (const site of layout) {
    place(site, 0)
    table()
    place(site)
    setting()
    for (const seat of site.chairs) {
      place(seat)
      chair()
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Uint8BufferAttribute(colors, 4, true))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function reducedCafes(world) {
  const terrace = cafeTerrace(world)
  if (!terrace) return () => {}
  let mesh
  return function update(camera) {
    if (!terrace.visible(camera)) {
      if (mesh) mesh.visible = false
      return
    }
    if (!mesh) {
      const material = new MeshLambertMaterial({ vertexColors: true, transparent: true })
      mesh = new Mesh(furniture(terrace.layout), material)
      mesh.name = 'Reduced East Bay café terraces'
      terrace.place(mesh)
    }
    mesh.visible = true
  }
}
