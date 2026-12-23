// Short runs of Craftsman porches on the residential part of the ride.
// These are representative houses on open map lots, not address records.
// Street start, heading, signed distance from the corner (sign picks side).
// Front gables and masonry porch piers informed by the RAP spring home tour.
// https://riversideavondale.org/home-tour-locations/
const streets = [
  [-2298, 1695, 2.8952, [61, 115]],
  [-2469, 1738, 2.8859, [57, 79, -79]],
  [-2516, 1563, 1.3084, [45]],
  [-3689, 2520, 0.8766, [17, 39, 61, 123, 145, -19, -41, -63, -123, -145]],
  [-3766, 2586, 0.8709, [19, 41, 63, -19, -41, -63]],
  [-3894, 2949, 2.3473, [-55, -123, -145, -167, -189, -211]],
  [-3991, 3187, -2.3707, [19, 41, 63, -19, -41, -63]],
]
const siding = [0xe8d0a4, 0x8baba1, 0xc59683, 0xe4e0cd, 0x90abbd, 0xb5b496]
const slate = [0x58616a, 0x77594b, 0x515552, 0x74544b, 0x6c7978]
const trim = 0xf2ebd7,
  brick = 0x985644,
  moss = 0x347557,
  wood = 0x684733

export function addWestHouses({ site, block, point, wall, beam, both, finish }) {
  const box = (x, z, w, d, y, h, c, scale = 1) => block(w, d, y, y + h, c, { x, z, scale })
  let n = 0
  for (const [x, z, yaw, lots] of streets) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    for (const lot of lots) {
      const side = Math.sign(lot),
        d = Math.abs(lot)
      const u = x + c * d + side * 24 * s,
        v = z + s * d - side * 24 * c
      site(30.325 - v / 110900, -81.66 + u / 96150, 10, yaw + (side < 0 ? Math.PI : 0))
      const paint = siding[n % siding.length],
        tile = slate[n % slate.length]
      const tall = n % 4 === 1,
        eaves = tall ? 7.6 : 4.34,
        w = 10.7 + (n % 3) * 0.78
      function gable(x, z, w, d, y, h, hip) {
        const corners = (a, b, level) =>
          [
            [a, b],
            [-a, b],
            [-a, -b],
            [a, -b],
          ].map(([i, j]) => point(i + x, level, j + z))
        wall(corners(w / 2, d / 2, y), corners(0.04, d / 2 - hip, y + h), tile)
        for (const side of both) {
          beam([x + (side * w) / 2, y, z + d / 2], [x, y + h, z + d / 2 - hip], 0.21, 0.2, trim)
          box(x + (side * w) / 2, z, 0.19, d, y - 0.13, 0.16, trim)
        }
      }
      box(0, -1, w, 12, 0, 0.71, brick)
      box(0, -1, w, 12, 0.71, eaves - 0.71, paint)
      gable(0, -1, w + 1.16, 13.15, eaves, 2.6 + (n % 3) * 0.36, n % 2 ? 3.5 : 0)
      box((w / 2 - 1.36) * (n % 2 ? 1 : -1), -3.3, 1.12, 1.47, eaves - 0.2, 2.86, brick)
      box(0, 5.14, 1.44, 0.25, 0.7, 2.68, wood)
      for (const side of both) {
        for (const y of tall ? [1.32, 5.12] : [1.32]) {
          const x = side * w * 0.269
          box(x, 5.08, 2.74, 0.24, y - 0.12, 2.05, trim)
          for (const j of both) box(x + 0.62 * j, 5.23, 1.12, 0.12, y, 1.76, n % 3 ? 0x669894 : 0x76a2a4)
          box(x, 5.34, 2.62, 0.1, y + 1.12, 0.09, trim)
          for (const v of [-4, 1]) box(side * (w / 2 + 0.04), v, 0.14, 1.65, y, 1.76, 0x669894)
        }
        for (const u of [1.47, w * 0.36]) {
          box(side * u, 7.39, 0.76, 0.79, 0.6, 1.05, brick)
          box(side * u, 7.39, 0.82, 0.88, 1.65, 0.17, trim)
          box(side * u, 7.39, 0.53, 0.56, 1.82, 1.76, trim, 0.62)
        }
        box(side * w * 0.246, 7.39, w * 0.24, 0.24, 1.44, 0.15, trim)
        for (const j of [2.5, 3.74]) box(side * j, 8.8, 1.2, 1.09, 0.04, 1.06 - j * 0.05, moss, 0.81)
      }
      box(0, 6.53, w * 0.82, 3.23, 0, 0.7, brick)
      gable(0, 6.5, w * 0.86, 4.1, 3.55, 1.55, 0)
      box(0, 8.38, w * 0.86, 0.24, 3.44, 0.27, trim)
      for (let i = 0; i < 4; i++) box(0, 8.25 + i * 0.37, 2.42, 0.42, 0, 0.7 - i * 0.16, trim)
      box(0, 13.3, 1.61, 7.6, 0, 0.12, 0xd3ccb5)
      n++
    }
  }
  finish('Riverside and Avondale · front porches')
}
