import { Mesh } from 'three'
import { lamp, metal, pane, sign, stone } from './hd-shopfronts.js'

// Match the map's 81 × 46 m Berkman Plaza podium in landmarks.js. Adapt
// the residential entrance, arched openings and balconies for the Bay drive.
// https://www.jaxdailyrecord.com/news/2020/jul/08/face-lift-starting-on-the-plaza-condominium-downtown/
export function plaza(draw, material) {
  const { orient, panel, trim, quad } = draw
  const centerX = (81.66 - 81.652367) * 96150,
    centerZ = (30.325 - 30.324652) * 110900
  const c = Math.cos(0.25),
    s = Math.sin(0.25)
  const world = (x, z) => [centerX + x * c - z * s, centerZ + x * s + z * c]
  const white = 0xf0e3c8,
    sand = 0xd9b585,
    iron = 0x243336,
    brass = 0xb58a52
  function entrance(x) {
    trim(x - 4.6, x + 4.6, 4.36, 4.56, 0.26, 3.23, iron)
    quad([x - 4.6, 5.37, 3.23], [x + 4.6, 5.37, 3.23], [x + 4.6, 6.01, 0.27], [x - 4.6, 6.01, 0.27], 0x492b22)
    panel(x - 4.6, x + 4.6, 4.49, 5.39, 3.23, white, sign, 15)
    for (const side of [-1, 1]) {
      const u = x + 4.25 * side
      trim(u - 0.13, u + 0.13, 0.08, 4.4, 2.86, 3.14, iron)
      trim(u - 0.3, u + 0.3, 0.07, 0.65, 2.62, 3.21, sand)
      trim(x + side * 1.38 - 0.06, x + side * 1.38 + 0.06, 0.08, 3.55, 0.17, 0.34, iron)
      trim(x + side * 0.16 - 0.027, x + side * 0.16 + 0.027, 1.04, 2.11, 0.21, 0.43, brass, metal)
    }
  }
  function arch(x, r, door) {
    const spring = 5.29
    const pt = (i, radius, d) => {
      const theta = (Math.PI * i) / 12
      return [x + Math.cos(theta) * radius, spring + Math.sin(theta) * radius * 0.68, d]
    }
    for (let i = 0; i < 12; i++) {
      const a = pt(i, r, 0.46),
        b = pt(i, r + 0.35, 0.46),
        e = pt(i + 1, r + 0.35, 0.46),
        f = pt(i + 1, r, 0.46)
      quad(a, b, e, f, i === 5 || i === 6 ? white : 0xe2cfb2)
      quad(pt(i, r, 0.16), a, f, pt(i + 1, r, 0.16), sand)
      quad(b, pt(i, r + 0.35, 0.06), pt(i + 1, r + 0.35, 0.06), e, sand)
      const u = pt(i, r, 0.16),
        v = pt(i + 1, r, 0.16)
      quad([x, spring - 0.1, 0.16], u, pt(i + 0.5, r, 0.16), v, 0x24404a)
      if (i > 0 && i % 2 === 0)
        quad(
          [x - 0.04, spring, 0.21],
          [x + 0.04, spring, 0.21],
          pt(i - 0.05, r, 0.21),
          pt(i + 0.05, r, 0.21),
          brass,
        )
    }
    const sill = door ? 0.17 : 1.17
    panel(x - r, x + r, sill, spring, 0.128, 0xffffff, pane, 8)
    trim(x - r, x + r, spring - 0.145, spring, 0.07, 0.32, iron)
    trim(x - r, x + r, 3.5, 3.62, 0.09, 0.29, iron)
    for (const side of [-1, 1]) {
      const u = x + side * (r + 0.17)
      trim(u - 0.18, u + 0.18, 0.46, spring, 0.14, 0.46, white)
      trim(u - 0.3, u + 0.3, spring - 0.29, spring, 0.13, 0.54, white)
    }
    for (let k = -2; k <= 2; k++) {
      const u = x + (k * r) / 2
      trim(u - 0.045, u + 0.045, sill, spring - 0.14, 0.12, 0.25, iron)
    }
    if (!door) trim(x - r - 0.25, x + r + 0.25, 0.89, sill, 0.04, 0.58, white)
    else entrance(x)
  }
  function arcade(start, end, len, bays, main) {
    orient(start, end, len)
    panel(0, len, 0.05, 10, 0.045, 0xe0c4a1, stone)
    trim(0, len, 8.47, 8.85, 0.02, 0.34, white)
    trim(0, len, 9.53, 10.09, -0.12, 0.62, white)
    trim(0, len, 0.05, 0.51, 0.03, 0.3, 0xd0b899)
    const pitch = len / bays
    for (let i = 0; i < bays; i++) arch((i + 0.5) * pitch, pitch * 0.34, main && i === 4)
    for (let i = 0; i <= bays; i++) {
      const x = Math.max(0.47, Math.min(len - 0.47, i * pitch))
      trim(x - 0.38, x + 0.38, 0.21, 9.49, 0.09, 0.64, white, stone)
      trim(x - 0.45, x + 0.45, 0.06, 1.11, 0.04, 0.76, sand)
      trim(x - 0.45, x + 0.45, 8.83, 9.52, 0.04, 0.76, white)
      trim(x - 0.2, x + 0.2, 2.72, 3.58, 0.62, 0.86, iron)
      panel(x - 0.12, x + 0.12, 2.81, 3.52, 0.88, 0xffebaa, lamp)
    }
    // Raised pavers and clipped hedges behind the public sidewalk.
    const reach = main ? 3.62 : 6.3
    trim(0, len, 0.01, 0.078, 0.015, reach, 0xd3c1a8)
    for (let i = 0; i < bays; i++) {
      if (main && i === 4) continue
      const x = pitch * (i + 0.5)
      trim(x - pitch * 0.41, x + pitch * 0.41, 0.08, 0.65, 1.13, 2.44, sand)
      trim(x - pitch * 0.42, x + pitch * 0.42, 0.65, 0.78, 1.04, 2.52, white)
      for (let j = -3; j <= 3; j++)
        trim(
          x + j - 0.54,
          x + j + 0.51,
          0.78,
          1.32 + Math.sin(i + j) * 0.082,
          1.18 + j * 0.014,
          2.32 + j * 0.014,
          [0x435d31, 0x65824a, 0x566f3d][(i + j + 3) % 3],
        )
    }
  }
  arcade(world(40.5, -23), world(-40.5, -23), 81, 9, true)
  arcade(world(40.5, 23), world(40.5, -23), 46, 5, false)
  // The stone address marker and two blue pots face traffic from the east.
  // https://www.apartments.com/berkman-plaza-condos-jacksonville-fl/1pjghj7/
  orient([798, 37], [792, 31], Math.sqrt(72))
  const mid = Math.sqrt(18)
  function monument(a, b, y, top, rear, front, shade) {
    trim(mid + a, mid + b, y, top, rear, front, shade)
    quad([mid + b, y, rear], [mid + a, y, rear], [mid + a, top, rear], [mid + b, top, rear], shade)
  }
  monument(-4.5, 4.5, 0.01, 0.26, -1, 1.12, sand)
  monument(-4.41, 4.41, 0.26, 0.38, -0.93, 1.04, white)
  monument(-3.33, 3.33, 0.38, 2.61, -0.43, 0.27, 0xd2ab78)
  monument(-3.48, 3.48, 2.57, 2.79, -0.56, 0.43, white)
  panel(mid - 3, mid + 3, 0.75, 2.33, 0.296, white, sign, 14)
  for (const side of [-1, 1]) {
    const x = mid + 3.84 * side
    const ring = (i, y, r) => [x + r * Math.sin((i * Math.PI) / 6), y, 0.29 + r * Math.cos((i * Math.PI) / 6)]
    for (let i = 0; i < 12; i++) {
      quad(
        ring(i, 0.38, 0.23),
        ring(i + 1, 0.38, 0.23),
        ring(i + 1, 1, 0.45),
        ring(i, 1, 0.45),
        0x1d4d80,
        metal,
      )
      quad(
        ring(i, 1, 0.45),
        ring(i + 1, 1, 0.45),
        ring(i + 1, 1.25, 0.38),
        ring(i, 1.25, 0.38),
        0x305f94,
        metal,
      )
      quad(
        ring(i, 1.24, 0.38),
        ring(i + 1, 1.24, 0.38),
        ring(i + 1, 1.33, 0.43),
        ring(i, 1.33, 0.43),
        0x1c3b5c,
        metal,
      )
      for (let tier = 0; tier < 2; tier++) {
        const u = i + tier * 0.5
        const tip = ring(u, 1.66 + tier * 0.57 + 0.13 * Math.sin(i * 15), 0.65 - tier * 0.22)
        const a = ring(u - 0.49, 1.67, 0.4 - tier * 0.18),
          b = ring(u + 0.49, 1.67, 0.4 - tier * 0.18)
        const root = ring(u, 1.27, 0.04)
        quad(a, root, b, tip, i % 2 ? 0x456b33 : 0x65883a)
        quad(b, root, a, tip, 0x3e5a2b)
      }
    }
  }
  // Align the cantilevered balconies with the eleven floor bands.
  orient(world(36, -18.5), world(-36, -18.5), 72)
  for (let i = 0; i < 11; i++) {
    const y = 10 + (i * 96) / 11
    for (const x of [14, 27, 45, 58]) {
      trim(x - 5.6, x + 5.6, y + 0.17, y + 0.66, -0.15, 2.32, white)
      panel(x - 5.58, x + 5.58, y + 0.65, y + 1.99, 2.23, 0x485456)
      trim(x - 5.6, x + 5.6, y + 1.96, y + 2.1, 2.16, 2.32, iron, metal)
      for (let j = -6; j <= 6; j++)
        panel(x + 0.9 * j - 0.044, x + 0.9 * j + 0.044, y + 0.65, y + 2, 2.26, white)
    }
  }
  const mesh = new Mesh(draw.finish(), material)
  mesh.name = '400 East Bay · Plaza arcade'
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}
