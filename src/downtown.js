import { addVisitorSite } from './hd-visitors.js'
import { addTheatreEntrance } from './florida-theatre.js'

// Local footprints follow the two narrow lots along East Bay and East Forsyth.
// https://www.sipontheroof.com/  https://digitalcommons.unf.edu/historical_architecture_main/28/
export function addDowntown(kit) {
  const { site, point, block, sign, disk, beam, both, palm, lamp, scene } = kit
  const cream = 0xfff1cd,
    stone = 0xf2c58d,
    brick = 0xc46640,
    navy = 0x0d334b,
    glass = 0x236789,
    coral = 0xed5f39,
    teal = 0x11888d,
    metal = 0x255068,
    brass = 0xf6b347

  // SIP above Decca Live. Recess the roof pavilion so the tables still have
  // a clear sight line down the block and towards the St. Johns River.
  // The west neighbor is Hutchinson–Suddath in bay-elbow.js.
  site(30.32543, -81.6532, 8)
  site(30.325537, -81.653601, 19, 0.245)
  {
    const x = 38.8, width = 61.5, height = 11, tint = 0xc58464
    block(width, 29.4, 0, height, tint, { x })
    block(width, 29.6, height, height + 0.41, cream, { x })
    block(width - 1.2, 28.2, height + 0.41, height + 0.58, 0x816f64, { x })
    for (let u = x - width / 2 + 2; u < x + width / 2 - 1; u += 3.9) {
      for (const y of [1.3, 6.6]) {
        block(2.5, 0.36, y, y + 3.6, navy, { x: u, z: 14.71 })
        block(2.08, 0.38, y + 0.28, y + 3.36, glass, { x: u, z: 14.74 })
        block(2.86, 0.56, y + 3.6, y + 3.95, stone, { x: u, z: 14.78 })
      }
    }
    for (const dx of [-3.7, 3.7]) {
      block(3, 4.1, height + 0.6, height + 1.56, 0xdac6b6, { x: x + dx, z: -5 })
      disk(x + dx, -5, 1.17, height + 1.56, height + 1.67, metal, 12)
    }
    block(width, 1.12, 5.4, 5.92, 0x124541, { x, z: 15.23 })
    // 331, 333 and 335 East Bay share the block east of Decca. Keep the
    // doors on existing window bays and their shades below the cornice.
    for (const [name, u, span, paint, letters] of [
      ['LIVE BAR', 17.85, 6.2, 0x311f26, 0xff8581],
      ['MYTH', 33.45, 5.3, 0x171825, 0xe2ddff],
      ['ELEMENT BISTRO + BAR', 49.05, 11.6, 0x223a37, cream],
    ]) {
      block(3.1, 0.36, 0.06, 4.35, paint, { x: u, z: 14.98 })
      for (const side of both) {
        block(1.3, 0.25, 0.33, 3.85, glass, { x: u + side * 0.73, z: 15.11 })
        block(0.066, 0.14, 0.95, 1.59, brass, { x: u + side * 0.25, z: 15.29 })
      }
      block(span + 0.45, 1.84, 4.11, 4.36, paint, { x: u, z: 15.82 })
      block(span, 0.21, 4.35, 5.54, paint, { x: u, z: 16.62 })
      sign(name, u, 4.94, 16.74, span - 0.35, 1.01, 0, letters, paint)
    }
  }
  block(15.8, 30, 0, 13.8, brick)
  for (const y of [1, 7.3, 13.6]) block(16.1, 30.4, y, y + 0.42, stone)
  for (const side of both) {
    const z = side * 15.14
    for (let i = -2; i <= 2; i++) {
      const x = i * 2.96
      for (const y of [1.5, 8.5]) {
        block(2.15, 0.35, y, y + 3.85, navy, { x, z })
        block(1.8, 0.41, y + 0.2, y + 3.55, glass, { x, z })
        block(0.13, 0.48, y, y + 3.8, navy, { x, z })
        block(2.4, 0.54, y + 3.8, y + 4.12, cream, { x, z })
      }
    }
  }
  block(15.55, 29.8, 14, 14.3, 0xc98d5d)
  for (let i = -6; i <= 6; i++) block(0.045, 29, 14.3, 14.34, 0x80503a, { x: i * 1.16 })
  block(9.6, 10, 14.3, 17.9, navy, { x: -1.8, z: -8 })
  block(10, 10.35, 17.9, 18.2, cream, { x: -1.8, z: -8 })
  block(8.6, 1.35, 14.3, 15.55, teal, { x: -1.8, z: -1.9 })
  block(8.9, 1.55, 15.55, 15.72, cream, { x: -1.8, z: -1.9 })
  sign('SIP', -1.8, 16.84, -2.96, 3.1, 1.65, 0, 0xffd391)
  for (let x = -5; x <= 2; x += 1.4) {
    disk(x, -0.25, 0.11, 14.31, 15.03, metal, 6)
    disk(x, -0.25, 0.4, 15.03, 15.18, 0xe68b54, 9)
    lamp(x, 17.1, -2.72, 0xfdb14e)
  }
  for (const side of both) {
    const x = side * 7.54
    block(0.26, 30, 14.3, 15.42, navy, { x })
    for (const z of [-14, -7, 0, 7, 14]) {
      disk(x, z, 0.11, 14.32, 18.45, metal, 5)
      if (z < 0) continue
      // Catenaries of warm festoon lights above the cocktail tables.
      if (side === 1) {
        for (let i = 0; i < 14; i++) {
          const wire = (k) => [(k - 7) * 1.077, 17.45 + ((k - 7) / 7) ** 2, z]
          beam(wire(i), wire(i + 1), 0.053, 0.052, navy)
          const [u, y, v] = wire(i)
          disk(u, v, 0.115, y - 0.26, y, 0xffe690, 8)
          lamp(u, y - 0.14, v + 0.17, 0xffbd64)
        }
      }
    }
    for (const z of [3.3, 8.8]) {
      const u = side * 4.3
      disk(u, z, 0.19, 14.32, 15.24, metal, 6)
      disk(u, z, 1.14, 15.24, 15.39, cream, 14)
      disk(u, z, 0.15, 15.39, 15.84, 0xffe690, 8)
      for (const i of both) {
        disk(u + i * 0.5, z, 0.14, 15.4, 15.62, 0xb4dcdd, 8)
        block(2.45, 0.86, 14.3, 14.84, coral, { x: u, z: z + i * 1.67, bevel: 0.24 })
        block(2.45, 0.23, 14.78, 15.45, 0xe69560, { x: u, z: z + i * 2 })
      }
    }
    palm(side * 5.8, 13, 14.3, 3.8)
  }
  // Stand along the open sides of the cocktail tables and behind the stools.
  addVisitorSite(kit, 'SIP rooftop guests', point(0, 0, 17), [
    [-2.76, 3.72, -1.88, 1],
    [-2.83, 2.75, -1.05, 11],
    [2.74, 8.28, 1.12, 4],
    [2.81, 9.32, 2.08, 8],
    [0.6, 0.62, 2.6, 3],
    [2, 0.64, -2.55, 6],
    [-1.38, 0.54, 3.0, 2],
  ].map(([x, z, yaw, outfit]) => ({ x, z, y: 14.3, yaw, outfit })))
  block(15.3, 0.43, 14.3, 15.68, metal, { z: 14.75 })
  block(9, 0.55, 14.5, 17.73, teal, { z: 14.77 })
  sign('S I P', 0, 16.13, 15.08, 8.9, 3.1, 0, cream, 0x066565)
  block(10, 2.6, 5.5, 6.2, navy, { z: 16.1 })
  sign('DECCA LIVE', 0, 5.22, 17.44, 9.6, 1.68, 0, cream, navy)
  for (const x of [-3.5, 3.5]) lamp(x, 16.52, 15.35, 0x35ffde)

  // Florida Theatre auditorium, stage house and East Forsyth entrance.
  site(30.326307, -81.655766, 31, 0.247)
  block(46, 33, 0, 23, brick, { bevel: 1 })
  block(26, 27, 22.9, 32, 0xab6a50, { x: 8, z: 2 })
  block(26.6, 27.6, 31.7, 32.65, cream, { x: 8, z: 2 })
  block(16, 33.1, 0, 37, stone, { x: -23 })
  for (const y of [9, 32, 36.8]) {
    block(17.2, 34, y, y + 0.82, cream, { x: -23 })
    block(16.8, 33.6, y - 0.49, y, brick, { x: -23 })
  }
  for (const x of [-28, -24.6, -21.2, -17.8])
    for (let y = 11; y < 32; y += 3.63) {
      block(2.11, 33.7, y, y + 2.72, navy, { x })
      block(1.74, 33.8, y + 0.32, y + 2.65, glass, { x })
      block(2.53, 34, y - 0.19, y + 0.14, cream, { x })
    }
  for (let x = -12; x <= 21; x += 5.15) {
    block(1.15, 1.25, 0, 23.4, 0xd3875d, { x, z: -16.6 })
    block(1.75, 1.82, 22.9, 24, stone, { x, z: -16.6 })
  }
  addTheatreEntrance({block, beam, sign, disk, both})

  // The Northbank CSX digital display faces the river and downtown.
  // https://www.jaxdailyrecord.com/news/2025/mar/06/csx-switches-on-one-of-a-kind-digital-signage-on-headquarters/
  site(30.32447, -81.66407, 55, -0.3)
  block(96, 48, 0, 8, stone, { bevel: 4 })
  // Recessed glazing behind the riverfront colonnade and its palm terrace.
  block(93, 15, 0, 0.46, cream, { z: 31, bevel: 2 })
  block(82, 0.6, 0.46, 7.3, navy, { z: 24 })
  for (let x = -36; x <= 36; x += 6) {
    block(5.35, 0.15, 0.63, 6.95, glass, { x, z: 24.36 })
    block(0.84, 0.94, 0.46, 7.3, cream, { x: x + 3, z: 25.75 })
  }
  block(0.84, 0.94, 0.46, 7.3, cream, { x: -39, z: 25.75 })
  block(85, 3.8, 7.15, 8, cream, { z: 25.3 })
  block(16, 6.2, 5.35, 5.93, navy, { z: 27 })
  block(16.25, 6.35, 5.93, 6.23, brass, { z: 27 })
  for (const side of both) {
    block(32, 4.5, 0.46, 1.2, stone, { x: side * 26, z: 34, bevel: 1 })
    block(31, 3.7, 1.2, 1.67, 0x439451, { x: side * 26, z: 34, bevel: 0.8 })
    for (const x of [13, 26, 39]) {
      palm(x * side, 34, 1.67, x === 26 ? 14 : 12)
      lamp(x * side, 2, 35, 0xffbc64)
    }
  }
  block(88, 41, 8, 101, glass)
  // One full-height mullion per bay behind the fifteen projecting sills.
  // The limestone end walls wrap the corners and leave a narrow window stack.
  for (let i = -10; i <= 10; i++) block(0.42, 41.5, 8, 101, metal, { x: 4.1 * i })
  for (const side of both) {
    const x = side * 44.2
    block(1.5, 25.8, 8, 101, cream, { x, z: -8.3 })
    block(1.5, 9.8, 8, 101, cream, { x, z: 16.3 })
    block(0.6, 0.45, 8, 101, metal, { x, z: 8 })
    for (const z of [-16, -11, -6, -1, 16])
      block(0.25, 0.28, 8, 101, 0xd9c296, { x: side * 44.9, z })
  }
  for (let floor = 0; floor < 15; floor++) {
    const y = 8 + floor * 6.2
    block(89, 42, y + 4.79, y + 6.2, cream)
    block(89.2, 42.15, y + 4.52, y + 4.79, metal)
    for (let i = -10; i <= 10; i++) {
      for (const side of both)
        if ((i * 207 + floor * 73 + side * 13 + 3000) % 17 < 7)
          block(3.19, 0.095, y + 0.6, y + 4.28, (floor + i) % 3 ? 0x76a2a4 : 0x669894, {
            x: i * 4.1 + 1.94,
            z: 20.57 * side,
          })
    }
  }
  for (const x of [-42, -33, 33, 42]) block(2.15, 43.35, 8, 102, cream, { x })
  block(90.5, 43, 100.8, 103, cream)
  block(87.5, 40, 103, 103.28, 0xd9c296)
  block(47, 23, 103.25, 109, metal)
  block(47.5, 23.45, 108.7, 109.3, cream)
  for (let i = 0; i < 5; i++) block(47.25, 23.34, 103.62 + i, 103.96 + i, 0x7eaeb6)
  for (const i of both) {
    const z = i * 21.8
    block(54, 2.3, 89.8, 103, navy, { z })
    block(54.5, 2.4, 89.8, 90.49, brass, { z })
    const normal = sign('CSX', 0, 96.62, i * 23, 52, 11.88, i === 1 ? 0 : Math.PI, 0xffce42, 0x003462)
    const game = sign('GO JAGS', 0, 96.62, i * 23, 52, 11.88, i === 1 ? 0 : Math.PI, 0xfff6d5, 0x007781)
    if (game) {
      game.visible = false
      ;(scene.userData.csx ??= []).push({ normal, game })
    }
    for (const x of [-26, 26]) lamp(x, 96, z + i * 1.35, 0x11fded)
  }
  for (let j = -2; j <= 2; j++) {
    block(6.8, 8, 109.3, 110.5, stone, { x: j * 8 })
    disk(j * 8, 0, 2.85, 110.5, 110.8, navy, 12)
    for (const z of [-1.5, 0, 1.5]) block(5.1, 0.28, 110.8, 110.95, 0x7eaeb6, { x: j * 8, z })
  }
}
