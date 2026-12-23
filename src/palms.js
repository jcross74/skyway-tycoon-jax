import { trackOffset } from './guideways.js'

// Keep the wing planter beyond the switchback landing at x=1. The
// entrance at x=-35 stays clear, including the overhanging fronds.
export function palms({ box, quad, walls, cap }) {
  for (const s of [-1, 1]) {
    plant(s, 10.74, 20.5, 14.1, 1)
    plant(s, 43.5, 13.2, 11.3, 0.8)
  }

  function plant(s, x0, z0, height, scale) {
    const x = x0 * s,
      z = (z0 + trackOffset) * s
    box(x, 0.62, z, 2.58, 0.86, 3.84, 0x1d6465)
    box(x, 1.06, z, 2.78, 0.29, 4.02, 0xffda98)
    box(x, 1.22, z, 2.48, 0.08, 3.62, 0x6c4836)

    // Each ring starts where the previous scar finished, even on a bend.
    const lean = (y) => s * 1.48 * scale * (y / height) ** 2
    const ring = (y, r) =>
      Array.from({ length: 7 }, (_, i) => {
        const a = (i * 2 * Math.PI) / 7
        return [x + lean(y) + r * Math.cos(a), y, z + r * Math.sin(a)]
      })
    const scars = Math.round(10 * scale)
    let last = ring(1.24, scale * 0.78)
    for (let i = 1; i <= scars; i++) {
      const y = 1.24 + ((height - 1.24) * i) / scars
      const r = scale * (0.5 + 0.29 * (i / scars - 0.6) ** 2)
      const lip = ring(y - 0.21, r + 0.095)
      walls(last, lip, i % 2 ? 0xb16d38 : 0x975632)
      last = ring(y, r)
      walls(lip, last, 0x633d2b)
    }
    cap(last, 0x6a7737)

    // Dark lower leaves droop below the crown. The shorter upright
    // fronds catch the sun. Split the edges with tapered gaps between
    // leaflets so the silhouette still reads from across the station.
    const greens = [0x0f4c42, 0x176045, 0x257752, 0x538838, 0x85a331, 0xb5ba37]
    const fronds = Math.round(14 * scale)
    const leaflets = Math.round(6 * scale)
    for (let i = 0; i < fronds; i++) {
      const a = i * 2.4 + s * 0.68 + x0
      const u = Math.cos(a),
        v = Math.sin(a)
      const tier = i / (fronds - 1)
      const reach = scale * (7.85 - 3.55 * tier)
      const rise = scale * (2.15 + 2.75 * tier)
      const drop = scale * (5.8 - 4.38 * tier)
      function point(t, side) {
        return [
          x + lean(height) + u * t * reach - v * side,
          height + rise * Math.sin(2.08 * t) - drop * t ** 3 - Math.abs(side) * 0.63,
          z + v * t * reach + u * side,
        ]
      }
      const tint = Math.floor(tier * 2.8) + (i % 2)
      for (let j = 0; j < leaflets; j++) {
        const t = j / leaflets,
          end = (j + 1) / leaflets
        const width = scale * (0.16 + Math.sin(((t + end) * Math.PI) / 2) * 1.08)
        for (const side of [-1, 1]) {
          const blade = [
            point(t, 0),
            point(t + 0.115, side * width),
            point(end + 0.064, side * width * 0.84),
            point(end, 0),
          ]
          const color = greens[tint + (side > 0 ? 1 : 0) + (j === 2 ? 1 : 0)]
          quad(...blade, color)
          quad(...blade.reverse(), color)
        }
      }
    }

    // Underplant the palms with short fans and coral flowers.
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4
      const u = Math.cos(a),
        v = Math.sin(a)
      const leaf = (t, w, h) => [x + 1.42 * t * u - v * w, 1.27 + h, z + 1.88 * t * v + u * w]
      const tip = leaf(1, 0, 0.51 + 0.27 * (i % 4))
      const blade = [leaf(0.1, 0, 0), leaf(0.6, 0.46, 0.62), tip, leaf(0.6, -0.46, 0.62)]
      quad(...blade, greens[2 + (i % 3)])
      quad(...blade.reverse(), greens[1])
      if (i % 3 === 0) {
        const bud = leaf(0.67, 0, 0.8)
        const petals = [
          leaf(0.46, 0, 1.18),
          leaf(0.67, -0.32, 1.23),
          leaf(0.86, 0, 1.08),
          leaf(0.67, 0.32, 1.2),
        ]
        for (let j = 0; j < 4; j++) cap([bud, petals[(j + 1) % 4], petals[j]], 0xef553a)
        cap(petals, 0xff9751)
      }
    }
  }
}
