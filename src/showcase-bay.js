import { glazing, curbside } from './showcase-shops.js'
import { signBatch } from './showcase-lettering.js'
import { scenicCommuter } from './scenic-commuter.js'

import { bayAngle as turn, bayPoint, cowford, holmes } from './bay-sites.js'
export { bayPoint, bayPalms } from './bay-sites.js'

// https://www.dcoop.com/commercial/cowford-chophouse
// https://cowfordchophouse.com/about/
const c = Math.cos(turn), s = Math.sin(turn)
export function bayStreet({
  stone,
  faceBrick,
  carModels,
  site,
  box,
  scene,
  point,
  profile,
  oval,
  frames,
  sides,
}) {
  const panes = glazing(scene, point)
  const { sign, finish } = signBatch(scene, point, 'The Elbow • East Bay shopfronts')
  const loc = (u, v, angle = 0, r = 0) => site(...bayPoint(u, v), r, turn + angle)
  const limestone = 0xc6ab89,
    sill = 0xe2d0b1,
    soot = 0x252425,
    bronze = 0x655240,
    glass = 0x203342
  const bar = (x, z, w, d, y, h, tint) => box(w, d, y, y + h, tint, { x, z })
  const arc = (x, y, z, r, half = true) =>
    Array.from({ length: 17 }, (_, j) => {
      const a = (j * Math.PI * (half ? 1 : 2)) / 16
      return point(x + r * Math.cos(a), y + r * Math.sin(a), z)
    })
  function arch(x, door) {
    const y = 3.17,
      w = 1.02
    const rim = arc(x, y, 0.028, w)
    // A curved glass fanlight, inset soffit, concentric stonework and keystone.
    frames.sides(
      rim.map(([a, , b]) => [a, y, b]),
      rim,
      glass,
      0,
      false,
      false,
    )
    frames.sides(rim, arc(x, y, 0.23, w), bronze, 0, false, false)
    frames.sides(arc(x, y, 0.23, w), arc(x, y, 0.23, w + 0.246), sill, 0, false, false)
    frames.sides(arc(x, y, 0.23, w + 0.246), arc(x, y, -0.01, w + 0.246), limestone, 0, false, false)
    bar(x, 0.17, 0.33, 0.29, 4.03, 0.54, sill)
    bar(x, 0.026, w * 2, 0.065, 0.34, y - 0.34, door ? 0x3f2819 : glass)
    if (!door) panes.window(x, 0.098, 0.44, 2, 2.6, true)
    bar(x, 0.104, w * 2, 0.09, y - 0.104, 0.104, soot)
    bar(x, 0.11, 0.072, 0.102, 0.27, 3.73, soot)
    for (const side of sides) {
      const edge = x + side * (w + 0.123)
      bar(edge, 0.085, 0.242, 0.29, 0.23, y - 0.23, sill)
      bar(edge, 0.164, 0.35, 0.28, 3, 0.18, sill)
      bar(
        x + side * 0.5,
        0.074,
        0.952,
        0.035,
        door ? 0.87 : 0.58,
        door ? 1.86 : 2.33,
        door ? 0x192433 : 0x354955,
      )
      bar(x + side * 0.5, 0.1, 0.88, 0.035, 2.77, 0.036, 0xd4b685)
      if (door) bar(x + side * 0.104, 0.17, 0.044, 0.06, 1.04, 0.7, 0xe6bc7c)
      else bar(x + side * 0.5, 0.1, 0.86, 0.07, 0.74, 0.16, 0x985d30)
    }
    if (!door) bar(x, 0.1, 2.55, 0.49, 0.14, 0.37, limestone)
  }
  const { width: w, depth: d, west, front } = cowford
  loc(west + w / 2, front - d / 2, 0, 13.5)
  box(w, d, 0.09, 12.58, 0xd6bf9c, { skin: stone })
  for (const [y, out, hue, h] of [
    [0.1, 0.28, sill, 0.24],
    [5.3, 0.17, sill, 0.14],
    [8.58, 0.22, sill, 0.19],
    [8.77, 0.48, bronze, 0.12],
    [9.18, 0.63, sill, 0.26],
    [9.46, 0.73, 0xf8d887, 0.081],
    [12.21, 0.33, sill, 0.2],
    [12.48, 0.38, 0x645c51, 0.18],
  ]) {
    box(w + 2 * out, d + 2 * out, y, y + h, hue)
  }
  // Rooftop glass railing, canopy, terrace service bar and low tables.
  box(w - 0.62, d - 0.62, 12.58, 13.45, 0x60878e, { floors: 1 })
  box(11, 6, 12.6, 16.3, 0x323133, { x: 2, z: -4 })
  box(14, 10.1, 16.25, 16.48, soot, { x: 1.1, z: -3.1 })
  for (const k of sides) {
    bar(1.1 + k * 6.91, 1.86, 0.17, 0.17, 12.57, 3.85, soot)
    bar(1.1 + k * 6.91, -8.02, 0.17, 0.17, 12.57, 3.85, soot)
  }
  frames.cap(
    [
      [-5.87, -8.1],
      [-5.87, 1.91],
      [8.07, 1.91],
      [8.07, -8.1],
    ].map(([x, z]) => point(x, 16.241, z)),
    0xa08055,
  )
  for (let j = -2; j <= 2; j++) {
    bar(j * 2.9, 2, 0.115, 0.12, 12.59, 3.71, soot)
    bar(j * 2.9, 4, 0.12, 0.12, 12.59, 1, soot)
    bar(j * 2.9, 4, 1.56, 0.68, 13.54, 0.09, 0xb97b49)
  }
  function stoneFace(width, count) {
    for (let i = 0; i < count; i++) {
      const x = ((i - (count - 1) * 0.5) * (width - 2.35)) / count
      arch(x, i === Math.floor(count / 2))
      bar(x, 0.049, 1.93, 0.19, 5.7, 2.74, soot)
      bar(x, 0.156, 1.76, 0.05, 5.79, 2.54, glass)
      panes.window(x, 0.187, 5.79, 1.78, 2.54)
      bar(x, 0.204, 1.78, 0.08, 7.07, 0.08, soot)
      bar(x, 0.168, 2.15, 0.45, 5.57, 0.18, sill)
      bar(x, 0.17, 2.15, 0.36, 8.39, 0.16, sill)
      const rim = arc(x, 10.83, 0.05, 0.32, false)
      frames.cap(rim.slice(0, -1).reverse(), soot)
      frames.sides(rim, arc(x, 10.83, 0.114, 0.415, false), sill, 0, false, false)
    }
    for (let i = 0; i <= count; i++) {
      const x = (i / count - 0.5) * (width - 2)
      bar(x, 0.09, 0.21, 0.26, 9.49, 2.94, sill)
      bar(x, 0.075, 0.43, 0.19, 0.07, 8.58, 0xd7bd9a)
    }
    for (let i = 0; i < width - 0.35; i += 0.54) bar(i - width / 2 + 0.29, 0.26, 0.26, 0.58, 8.86, 0.34, sill)
    bar(0, 0.27, 9.89, 0.29, 4.47, 0.94, soot)
    sign('COWFORD  CHOPHOUSE', 0, 4.94, 0.43, 9.82, 0.79, 0, '#211d1a', '#fff2c8')
  }
  loc(west + w / 2, front)
  stoneFace(w, 5)
  loc(west, front - d / 2, Math.PI / 2)
  stoneFace(d, 6)

  // Five adjoining shop bays in the Holmes Building. Paired brick piers,
  // three tall windows per bay, a continuous awning and stepped parapets.
  // https://www.petrajax.com/wp-content/uploads/2019/03/105-113-East-Bay-Street-Flyer.pdf
  // https://dtjax.com/elbow/
  const { pitch } = holmes
  loc(west + w + pitch * 2.5, front - holmes.depth / 2, 0, 18.6)
  box(5 * pitch, holmes.depth, 0.01, 11.5, 0xa05334)
  box(5 * pitch, 27.4, 10.76, 11.06, 0xca9966)
  box(5 * pitch, 27.43, 4.47, 4.71, sill)
  loc(west + w + pitch * 2.5, front)
  for (let j = 0; j < 5; j++) {
    const mid = (j - 2) * pitch
    const color = [0xb66b3a, 0x99472d, 0xb86234, 0xab532c, 0xb6703d][j]
    box(pitch, 0.15, 4.73, 10.79, color, { x: mid, z: 0.025, skin: faceBrick })

    bar(mid, -0.16, pitch - 0.5, 0.81, 11.26, 0.55, color)
    bar(mid, -0.16, pitch - 0.3, 0.91, 11.79, 0.18, sill)
    bar(mid, -0.14, pitch * 0.56, 0.84, 11.89, 0.48, color)
    bar(mid, -0.14, pitch * 0.59, 1.02, 12.35, 0.14, sill)
    for (const k of [-1, 0, 1]) {
      const x = mid + k * 1.88
      bar(x, 0.15, 1.36, 0.19, 5.43, 3.08, sill)
      bar(x, 0.27, 1.1, 0.11, 5.63, 2.69, 0x36404a)
      panes.window(x, 0.311, 5.66, 1.1, 2.63)
      bar(x, 0.34, 0.052, 0.06, 5.66, 2.67, soot)
      bar(x, 0.34, 1.14, 0.08, 7.19, 0.08, soot)
      bar(x, 0.27, 1.53, 0.29, 5.39, 0.17, 0xf3d5b3)
      bar(x, 0.24, 1.61, 0.31, 8.46, 0.16, sill)
      bar(x, 0.21, 0.36, 0.41, 8.32, 0.6, sill)
      bar(x, 0.13, 0.64, 0.1, 10.02, 0.19, bronze)
      bar(x, 0.12, 1.7, 0.16, 0.12, 3.67, glass)
      panes.window(x, 0.215, 0.28, 1.69, 2.62, j === 4 || j === 0)
      bar(x, 0.22, 1.79, 0.1, 2.83, 0.084, soot)
      bar(x + 0.9, 0.2, 0.14, 0.25, 0.11, 3.52, bronze)
      if (k) bar(x, 0.23, 1.8, 0.32, 0.1, 0.7, 0x264437)
      else bar(x + 0.55, 0.31, 0.064, 0.08, 1.08, 0.68, 0xe8c188)
    }
    bar(mid - pitch / 2, 0.17, 0.37, 0.46, 0.07, 11.81, 0xdfb483)
    const back = [point(mid + pitch / 2, 4.22, 0.22), point(mid - pitch / 2, 4.22, 0.22)]
    const edge = back.map(([x, y, z]) => [x - s * 1.57, y - 0.81, z + c * 1.57])
    frames.sides(edge, back, 0x56352a, 0, false, false)
    bar(mid, 1.76, pitch, 0.12, 3.07, 0.37, 0x44271d)
    const name = j === 4 ? 'THE ALBATROSS' : String(105 + j * 2)
    sign(name, mid, 3.25, 1.84, j === 4 ? 3.51 : 0.73, 0.31, 0, '#44271d')
  }
  // Alley return and a set-back wall behind the roof deck.
  loc(20, -42, 0, 10)
  box(15.3, 14, 0, 10.02, 0xc6a47a, { floors: 2 })
  loc(0, 0)
  bar(37.93, -11.25, 54.09, 4.53, 0.026, 0.124, 0xd4bc9f)
  bar(11.34, -21.2, 3.44, 24.29, 0.03, 0.119, 0xd4bc9f)
  for (let j = 0; j < 26; j++) bar(12 + j * 2, -11.25, 0.05, 4.52, 0.124, 0.012, 0x897366)
  for (const x of [16, 32, 53]) {
    profile(oval(x, -9.6, 0.11, 0.11, 10), 0.11, 4.19, soot)
    profile(oval(x, -9.6, 0.21, 0.21, 10), 0.11, 0.72, soot)
    bar(x, -9.6, 1.21, 0.113, 3.84, 0.15, soot)
    for (const side of sides) {
      const u = x + side * 0.49
      profile(oval(u, -9.6, 0.177, 0.177, 10), 3.98, 4.39, 0xf6ebd5)
      bar(u, -9.6, 0.43, 0.43, 4.39, 0.087, soot)
      box(0.41, 0.41, 4.47, 4.66, soot, { x: u, z: -9.6, taper: 0.11 })
    }
  }
  curbside(scene, carModels, point, turn)
  if (carModels) for (const x of [28, 42, 57]) box(4.29, 1.77, 0.086, 0.094, 0x21262c, { x, z: -7.76, bevel: 0.39 })
  panes.finish()
  for (const [x, z, id, yaw] of [
    [18, -11.8, 2, 1.5],
    [19.2, -11.4, 10, -2],
    [25.6, -12.06, 11, -0.8],
    [39.93, -11.7, 0, 2],
    [46.3, -12.1, 12, 1.48],
  ]) {
    const guest = scenicCommuter(id)
    if (!guest) continue
    guest.position.set(...point(x, 0.13, z))
    guest.rotation.y = yaw - turn
    scene.add(guest)
  }
  finish()
}
