// HOK's elevated promenade, park and four corner openings. South ramps
// match the existing Gate 1 landing and the bridges to Daily's Place.
// https://www.hok.com/design-annual/hok-2024-design-annual/jacksonville-jaguars-stadium-of-the-future/
// https://www.jaguars.com/photos/new-renderings-stadium-of-the-future-september-2026
// https://www.jaguars.com/stadiumofthefuture/faqs
export function futureTerrace({ both, point, paint, triangle, block, disk, palm, beam }) {
  const pearl = 0xe6e5df,
    satin = 0xc0c9cc,
    dark = 0x213a43,
    bronze = 0xb37e51
  const concrete = 0xb8b9b4,
    teal = 0x006778,
    glass = 0x346681
  // A paved apron under the open concourse, with alternating planted
  // islands between the entry walks. Keep the station side clear.
  const edge = (i, inset) => {
    const a = (i * Math.PI) / 60,
      c = Math.cos(a),
      s = Math.sin(a)
    const scale = (Math.abs(c) ** 2.55 + Math.abs(s) ** 2.55) ** (-1 / 2.55)
    const trim = c < 0 && s > 0 ? Math.min(s * 50, 25) : 0
    return [(143 - inset - trim) * c * scale, (147 - inset) * s * scale]
  }
  for (let i = 0; i < 120; i++) {
    for (const [a, b, h, tint] of [
      [0, 2, 0.048, 0xb8ada1],
      [2, 11, 0.055, 0xe2dacb],
      [11, 12, 0.055, 0xb8ada1],
      [12, 36, 0.046, 0xd2cabe],
    ]) {
      const p = (j, d) => {
        const [x, z] = edge(j, d)
        return point(x, h, z)
      }
      paint.setHex(tint)
      triangle(p(i, a), p(i, b), p(i + 1, b))
      triangle(p(i, a), p(i + 1, b), p(i + 1, a))
    }
    if (i % 3 === 0 && (i < 31 || i > 61)) {
      const [x, z] = edge(i, 5.9)
      disk(x, z, 2.9, 0.04, 0.55, pearl, 12)
      disk(x, z, 2.5, 0.55, 0.71, 0x547c44, 12)
      palm(x, z, 0.71, 8.4 + 1.25 * (i % 4))
    }
  }

  // Each sweep runs from the sideline towards the scoreboard. Sweep the
  // flooring, fascia and handrail as quads so the curves have no open seams.
  function gallery(sx, sz, path, lookout = false) {
    const sections = path.map(([x, z, y, width], i) => {
      const a = path[Math.max(0, i - 1)],
        b = path[Math.min(path.length - 1, i + 1)]
      const dx = b[0] - a[0],
        dz = b[1] - a[1],
        length = Math.hypot(dx, dz)
      const nx = z === 0 ? 1 : x === 0 ? 0 : dz / length
      const nz = z === 0 ? 0 : x === 0 ? 1 : -dx / length
      return (depth, h) => [sx * (x - (depth ?? width) * nx), y + h, sz * (z - (depth ?? width) * nz)]
    })
    const profile = [
      // Depth from outer edge, height above deck and finish up to next row.
      [null, -1.18, bronze],
      [0.86, -1.18, dark],
      [0.86, -0.9, satin],
      [0, -0.9, pearl],
      [0, -0.28, lookout ? teal : pearl],
      [0, 0.08, satin],
      [0.22, 0.08, glass],
      [0.22, 1.16, satin],
      [0.12, 1.16, pearl],
      [0.12, 1.29, satin],
      [0.43, 1.29, dark],
      [0.43, 1.13, glass],
      [0.35, 1.13, concrete],
      [0.35, 0, 0xd8cbb8],
      [null, 0, dark],
    ]
    let previous
    for (const [i, section] of sections.entries()) {
      const row = profile.map(([d, h]) => point(...section(d, h)))
      if (previous) {
        const [start, end] = sx * sz > 0 ? [previous, row] : [row, previous]
        for (let k = 0; k < profile.length; k++) {
          const j = (k + 1) % profile.length
          paint.setHex(profile[k][2])
          triangle(start[k], start[j], end[j])
          triangle(start[k], end[j], end[k])
        }
        // Flush mullion caps only need one visible face against the glass.
        const panels = lookout ? 2 : 3
        const a = section(0.16, 0.03),
          b = sections[i - 1](0.16, 0.03)
        const half = (0.055 * sx * sz) / Math.hypot(a[0] - b[0], a[2] - b[2])
        const at = (t, h) => point(...a.map((v, k) => v + (b[k] - v) * t + (k === 1 ? h : 0)))
        paint.setHex(satin)
        for (let j = 0; j < panels; j++) {
          const t = (j + 0.5) / panels
          const left = at(t + half, 0),
            right = at(t - half, 1.15)
          triangle(left, at(t + half, 1.15), right)
          triangle(left, right, at(t - half, 0))
        }
      }
      previous = row
    }
  }

  function sideline(sx) {
    // Recessed club doors behind a warm timber soffit and round piers.
    for (const z of [-29, -18, -6, 6, 18, 29]) {
      disk(sx * 124.1, z, 0.78, 0, 7.98, pearl, 10)
      disk(sx * 124.1, z, 0.94, 0, 0.58, satin, 10)
    }
    for (let i = -4; i <= 4; i++) {
      const z = i * 3.22
      block(0.52, 3.08, 0, 4.26, dark, { x: sx * 120.94, z })
      for (const side of both) {
        block(0.16, 1.37, 0.17, 3.99, glass, { x: sx * 121.21, z: z + side * 0.73 })
        block(0.16, 0.085, 1, 2.37, satin, { x: sx * 121.3, z: z + side * 0.19 })
      }
    }
    block(0.66, 29.5, 4.26, 4.55, bronze, { x: sx * 121, z: 0 })
    block(6.4, 34, 0, 0.12, 0xc8c3ba, { x: sx * 124 })
  }

  for (const sx of both) {
    sideline(sx)
    for (const sz of both) {
      const southwest = sx < 0 && sz > 0
      const low = sz > 0 ? 7.14 : 9.14
      const side = [
        [127.4, 0, 9.14, 7.5],
        [127, 19, 9.14, 7],
        [125.8, 38, 9.14, 9],
        [123.1, 53, 9.14, 9],
        [118.5, 64, (low + 9.14) / 2, 11],
      ]
      const end = [
        [49, 122.4, low, 11],
        [31, 125, low, 7],
        [16, 126, low, 6],
        [0, 126.4, low, 6],
      ]
      if (southwest) {
        // Keep the actual staircase unobstructed. Both returns tuck behind
        // the arc in southwestGate, clear of the station's reserved area.
        gallery(sx, sz, [...side, [110, 70, low, 10], [101, 72, low, 9], [94, 74, low, 8]])
        gallery(sx, sz, [[54, 119.5, low, 9], ...end])
      } else {
        gallery(sx, sz, [
          ...side,
          [111, 75, low, 18],
          [99, 89, low, 23],
          [84, 102, low, 23],
          [67, 114.4, low, 18],
          ...end,
        ])
      }
      for (const [x, z, h] of [
        [120, 42, 9.14],
        [116.5, 59, (low + 9.14) / 2],
        [47, 116, low],
      ]) {
        disk(sx * x, sz * z, 0.85, 0, h - 0.7, concrete, 8)
      }

      // The 200-level overlooks reach the edge of the bowl between the
      // upper stand and end-zone screen. Stay below the screen sill.
      const polar = (a, r) => [15 + r * Math.cos(a), 45 + r * Math.sin(a)]
      const deck = []
      for (let i = 0; i <= 12; i++) {
        const t = i / 12
        const radius = 80 + 16 * Math.sin(Math.PI * t)
        const [x, z] = polar(0.39 + t * 0.71, radius)
        deck.push([x, z, 25.94, radius - 76])
      }
      gallery(sx, sz, deck, true)
      for (const i of [1, 3, 5, 7]) {
        const [x, z] = polar(0.335 + i * 0.099, 80)
        const start = southwest ? 21.6 : 0
        const p = (height, r) => [sx * (x + r * (x - 15)), height, sz * (z + r * (z - 45))]
        beam(p(start, 0), p(24.85, 0), 1.25, 1.1, pearl)
        beam(p(21.7, 0), p(24.84, i === 1 || i === 7 ? 0.035 : 0.123), 0.77, 0.75, satin)
      }
      // Tall café tables and planter boxes leave the sightlines open.
      for (let i = 0; i < 5; i++) {
        const [x, z] = polar(0.58 + i * 0.081, 86)
        disk(x * sx, z * sz, 0.16, 25.93, 26.98, dark, 6)
        disk(x * sx, z * sz, 0.75, 26.98, 27.08, bronze, 8)
      }
      for (const i of [4, 6, 8]) {
        const [x, z] = polar(0.39 + (i / 12) * 0.71, 81.3)
        block(2.8, 2.6, 25.92, 26.72, teal, { x: sx * x, z: sz * z, bevel: 0.45 })
        block(2.5, 2.3, 26.72, 27.35, 0x547c44, { x: sx * x, z: sz * z, bevel: 0.6, scale: 0.79 })
      }
      if (southwest) continue
      // Concrete planter seats frame the public park at ground level.
      for (const [x, z, h] of [
        [112, 87, 10.2],
        [85, 113, 8.7],
      ]) {
        disk(x * sx, z * sz, 4.35, 0, 0.59, pearl, 14)
        disk(x * sx, z * sz, 3.82, 0.59, 0.78, 0x527e44, 14)
        palm(x * sx, z * sz, 0.78, h)
      }
    }
  }
}
