import { PlaneGeometry } from 'three'

// Street meshes in Riverside Avenue coordinates. Local +x points toward
// downtown, +z across the tracks toward the river. Keep the parking court
// between the grocery and the three smaller buildings facing the guideway.
export function addBrooklyn(kit) {
  const { site, block, sign, beam, disk, terrace, triangle, paint, point, palm, both } = kit
  const cream = 0xeee5cc,
    white = 0xf6f4e9,
    ink = 0x182d33,
    brass = 0xc39053
  const blue = 0x285671,
    shade = 0x344146,
    steel = 0x627579,
    wood = 0xa76236
  const at = (x, z, r, angle) => site(30.325 - z / 110900, -81.66 + x / 96150, r, angle)
  const box = (x, z, w, d, y, h, c) => block(w, d, y, y + h, c, { x, z })
  function face(x, y, z, width, height, color) {
    const a = point(x - width / 2, y, z),
      b = point(x + width / 2, y, z)
    const c = point(x + width / 2, y + height, z),
      d = point(x - width / 2, y + height, z)
    paint.setHex(color)
    triangle(a, b, c)
    triangle(a, c, d)
  }
  // Use single-sided panes, and recess the glazing behind actual transoms,
  // sills and columns. The darker bars separate the warm interior lights.
  function storefront(x, z, w, n, door) {
    box(x, z, w, 0.25, 0.24, 4.02, ink)
    const pitch = w / n
    for (let i = 0; i < n; i++) {
      const u = x + (i - (n - 1) / 2) * pitch,
        y = i === door ? 0.34 : 0.67
      face(u, y, z + 0.15, pitch - 0.13, 3.11 - y, i === door ? blue : i % 3 === 1 ? 0x76a2a4 : 0x38637c)
      face(u, 3.23, z + 0.15, pitch - 0.13, 0.83, i % 4 ? 0x669894 : 0x76a2a4)
      if (i === door) {
        face(u, 0.35, z + 0.19, 0.075, 2.78, ink)
        for (const s of both) box(u + s * 0.14, z + 0.23, 0.04, 0.08, 1.1, 0.65, brass)
      } else box(u, z + 0.07, pitch, 0.46, 0.2, 0.46, cream)
    }
    box(x, z + 0.11, w, 0.22, 3.1, 0.13, ink)
  }
  function canopy(x, z, w) {
    box(x, z + 1.27, w, 2.6, 4.12, 0.17, shade)
    box(x, z + 2.56, w, 0.12, 4.06, 0.31, ink)
    for (const side of both) {
      const u = x + side * (w / 2 - 0.54)
      beam([u, 5.4, z + 0.08], [u, 4.29, z + 2.39], 0.07, 0.08, ink)
      box(x + side * w * 0.27, z + 1.36, 1.52, 0.18, 4.08, 0.06, 0xffe690)
    }
  }
  function unit(x, z, h) {
    box(x, z, 3.18, 2.53, h, 1.05, 0xb7b6aa)
    face(x, h + 0.15, z + 1.3, 2.76, 0.72, steel)
    disk(x, z, 0.98, h + 1.05, h + 1.13, shade, 10)
  }
  function table(x, z, y, tint) {
    box(x, z, 0.12, 0.12, y, 0.8, ink)
    box(x, z, 1.08, 0.91, y + 0.78, 0.09, wood)
    for (const side of both) {
      box(x + side * 0.86, z, 0.46, 0.48, y + 0.43, 0.09, tint)
      box(x + side * 1.06, z, 0.075, 0.48, y, 0.99, tint)
      box(x + side * 0.67, z, 0.069, 0.45, y, 0.44, shade)
    }
  }

  // The projected footprints around Jackson and Stonewall streets include
  // two overlapping source polygons for 192 Riverside. One site clears both.
  // https://www.regencycenters.com/property/detail/60648/Brooklyn-Station-on-Riverside
  for (const [x, z] of [
    [-1165, 213],
    [-1143, 127],
    [-1078, 154],
    [-1034, 121],
  ])
    at(x, z, 8, 0)
  at(-1138.8, 249.08, 0, -0.603)
  // 192 Riverside. First Watch's mark is the typemark from its local page.
  // https://firstwatch.com/locations/riverside
  box(-1, -44.3, 18.6, 19.9, 0, 6.84, 0x995f45)
  box(-1, -44.3, 18.92, 20.24, 6.84, 0.29, cream)
  box(-1, -44.3, 17.82, 19.03, 7.13, 0.1, steel)
  unit(-4, -49, 7.23)
  terrace(-1, -33.7, 19.9, 7.9, 1.4, 0, 0, 0.24, 0xd1bca5)
  storefront(-4.72, -34.22, 9.88, 6, 2)
  box(-4.72, -34.44, 10.32, 0.86, 4.21, 3.87, cream)
  box(-4.72, -34.44, 10.5, 1.1, 7.88, 0.28, shade)
  sign('FIRST WATCH', -4.72, 6.24, -33.93, 5.38, 3.31, 0, ink)
  for (let i = -9; i <= 9; i++) {
    const x = -4.72 + i * 0.525,
      c = i % 2 ? ink : white
    beam([x, 4.51, -34.1], [x, 3.46, -32.2], 0.525, 0.09, c)
    box(x, -32.21, 0.525, 0.08, 3.19, 0.29, c)
  }
  // Original streetcar vignette after the neighborhood's two trolley murals.
  // https://www.regencycenters.com/in-development/brooklyn-station-on-riverside-success-story
  const cyan = 0x80b4bc,
    marine = 0x215472,
    mist = 0xcbe1da
  face(4.2, 0.41, -34.29, 7.52, 6.19, cyan)
  face(4.2, 0.44, -34.23, 7.52, 0.98, marine)
  for (const s of both) {
    beam([4.2 + s * 1.22, 0.49, -34.16], [4.2 + s * 0.8, 1.75, -34.16], 0.054, 0.12, cream)
    beam([4.2, 5.65, -34.15], [4.2 + s * 3.57, 6.44, -34.15], 0.04, 0.06, marine)
    face(4.2 + s * 1.21, 1.06, -34.17, 0.65, 0.74, ink)
  }
  face(4.2, 1.51, -34.18, 4.56, 4, marine)
  face(4.2, 5.29, -34.13, 5.16, 0.34, mist)
  face(4.2, 2.56, -34.12, 4.46, 0.19, cream)
  face(4.2, 1.87, -34.12, 4.46, 0.12, cream)
  for (let j = -1; j <= 1; j++) {
    face(4.2 + j * 1.43, 2.91, -34.12, 1.24, 1.44, mist)
    face(4.2 + j * 1.43, 3.11, -34.07, 1.03, 1.04, marine)
    face(4.2 + j * 1.43, 3.88, -34.04, 1.03, 0.055, cyan)
  }
  function roundel(x, y, z, radius, color) {
    const rim = (i) =>
      point(x + Math.cos((i * Math.PI) / 8) * radius, y + Math.sin((i * Math.PI) / 8) * radius, z)
    paint.setHex(color)
    for (let i = 0; i < 16; i++) triangle(point(x, y, z), rim(i), rim(i + 1))
  }
  roundel(4.2, 2.26, -34.07, 0.43, ink)
  roundel(4.2, 2.26, -34.04, 0.31, cream)
  for (let j = -6; j <= 6; j++) face(4.2 + j * 0.23, 0.96, -34.09, 0.095, 0.72, marine)
  face(4.2, 0.91, -34.05, 3.27, 0.12, ink)
  for (const side of both) {
    const x = 4.2 + side * 2.87
    roundel(x, 3.05, -34.1, 0.21, marine)
    face(x, 3.16, -34.05, 0.61, 0.11, marine)
    face(x, 1.85, -34.1, 0.6, 1.02, marine)
    for (const leg of both) face(x + leg * 0.15, 1.06, -34.07, 0.24, 0.95, marine)
  }
  sign('162', 4.2, 4.83, -34.09, 1.84, 0.73, 0, white, ink)
  box(8.22, -44, 0.37, 15, 0.6, 3.38, blue)
  for (let i = -3; i <= 3; i++) box(8.44, -44 + 2.32 * i, 0.23, 0.22, 0.22, 4.09, ink)
  box(8.64, -44, 1.21, 15.6, 4.25, 0.2, shade)
  for (const x of [-8, -1]) table(x, -32.36, 0.24, shade)

  // 150 Riverside. The green letters are rearranged from the grocer's
  // stacked logo into the long storefront wordmark.
  // https://www.thefreshmarket.com/images/logo-color.svg
  terrace(62, -71, 99, 42, 4, 0, 0, 0.13, 0x818982)
  for (let i = 0; i < 25; i++) {
    const u = 17 + i * 3.57
    if (u < 51 || (u > 74 && u < 89)) box(u, -70, 0.09, 6.8, 0.13, 0.025, cream)
  }
  box(63, -107.25, 56, 37, 0, 9.1, 0xc4b8a3)
  box(63, -107.25, 56.5, 37.4, 9.1, 0.36, cream)
  box(63, -107.25, 55, 36, 9.46, 0.11, 0x878578)
  for (const x of [43, 57, 76]) unit(x, -116, 9.57)
  box(63, -87.72, 32, 3.4, 0.05, 11.05, white)
  box(63, -87, 32.5, 3.1, 10.95, 0.35, steel)
  sign('THE FRESH MARKET', 63, 8.04, -85.96, 28.8, 3.01, 0, 0x18884d)
  for (const [x, w] of [
    [23, 25],
    [99, 17],
  ]) {
    box(x, -103, w, 22.6, 0, 7.2, cream)
    box(x, -103, w + 0.39, 23, 7.2, 0.34, shade)
    storefront(x, -91.58, w - 0.8, Math.round(w / 2), 2)
    canopy(x, -91.3, w - 0.6)
  }
  box(61, -87.48, 95, 10, 0, 0.25, 0xd7caba)
  for (const x of [41.24, 84.76]) {
    storefront(x, -88.62, 10.46, 5, 2)
    canopy(x, -88.46, 10.8)
    box(x, -88.62, 10.64, 0.42, 5.55, 1.36, shade)
    for (let i = -3; i <= 3; i++) face(x, 6.16 + i * 0.17, -88.37, 10.4, 0.075, steel)
  }
  storefront(63, -85.9, 29.6, 15, 7)
  canopy(63, -85.75, 31.03)
  for (const x of [48, 54, 60, 66, 72, 78]) {
    box(x, -85.61, 0.42, 0.71, 0.2, 5.96, white)
    box(x, -82.9, 0.18, 0.18, 0.25, 0.94, ink)
    box(x, -82.9, 0.2, 0.2, 1.12, 0.19, 0xffe690)
  }
  for (const x of [29, 46, 82, 95]) {
    terrace(x, -78, 4.4, 4.4, 1.2, 0, 0.12, 0.38, cream)
    disk(x, -78, 1.89, 0.5, 0.68, 0x527349, 9)
    palm(x, -78, 0.67, 8.9)
  }
  for (let i = 0; i < 8; i++) box(59 + i * 1.12, -77.32, 0.55, 9.83, 0.13, 0.024, cream)

  // BurgerFi's covered deck faces the avenue. Green seating, fan and
  // pendant bulbs are visible just below train-window height.
  // https://www.burgerfi.com/location/us/fl/jacksonville-riverside/
  // https://connect.regencycenters.com/blog/5-reasons-visit-new-burgerfi-brooklyn-station-riverside/
  box(103.9, -46.39, 21.3, 17.78, 0, 7.1, wood)
  box(103.9, -46.39, 21.6, 18.06, 7.1, 0.35, ink)
  unit(108, -50, 7.45)
  box(103.9, -42.7, 22, 27.2, 0, 0.29, 0xbcb5a6)
  storefront(103.9, -37.38, 20.73, 11, 5)
  box(103.9, -37.44, 20.98, 0.65, 4.3, 4.75, white)
  box(103.9, -37.38, 21.19, 0.98, 9.04, 0.23, shade)
  sign('BURGERFI', 103.9, 6.98, -37.04, 15.8, 3.27, 0, ink)
  box(103.9, -34.14, 21.42, 6.66, 4.3, 0.28, ink)
  box(103.9, -34.14, 21.56, 6.74, 4.57, 0.09, steel)
  for (const x of [93.56, 99.63, 108.22, 114.24]) {
    box(x, -31.07, 0.23, 0.25, 0.28, 4.04, ink)
    beam([x, 3.59, -31.07], [x, 4.29, -32.13], 0.12, 0.14, shade)
  }
  for (const x of [95.8, 99, 108.8, 112]) table(x, -33.37, 0.29, 0x89be34)
  box(103.9, -31.36, 20.85, 0.05, 3.89, 0.05, ink)
  for (let x = 94; x < 114; x += 1.13) box(x, -31.36, 0.12, 0.12, 3.7, 0.19, 0xffe690)
  disk(104, -34.74, 0.19, 3.6, 4.3, ink, 8)
  for (let i = 0; i < 3; i++) {
    const dx = 2.24 * Math.cos((i * Math.PI) / 3),
      dz = 2.24 * Math.sin((i * Math.PI) / 3)
    beam([104 - dx, 3.6, -34.74 - dz], [104 + dx, 3.6, -34.74 + dz], 0.23, 0.065, steel)
  }
  for (let i = 0; i < 9; i++) box(93.19, -47 + i * 1.11, 0.15, 0.92, 0.53, 4.86, i % 2 ? wood : 0xb77f51)

  // 90 Riverside. Zunzibar took over the former Burrito Gallery roof deck.
  // https://www.jaxdailyrecord.com/news/2026/nov/12/zunzibar-sets-nov-16-opening-date-in-brooklyn/
  // https://zunzibar.com/locations/jacksonville-fl  https://www.maydayicecream.com/locations
  box(154, -44.74, 50, 22.52, 0, 7.91, 0xad7051)
  box(154, -44.74, 50.46, 22.96, 7.91, 0.25, cream)
  box(154, -43.01, 50.78, 27, 0, 0.24, 0xcdbeae)
  let left = 129
  for (const [w, tint] of [
    [13, white],
    [6, cream],
    [7, 0x46636b],
    [8, cream],
    [16, 0x184759],
  ]) {
    const x = left + w / 2
    storefront(x, -33.33, w - 0.42, Math.round(w / 2), 1)
    box(x, -33.38, w - 0.26, 0.58, 4.3, 3.46, tint)
    box(left + 0.16, -33.18, 0.42, 0.72, 0.25, 7.65, cream)
    canopy(x, -33.16, w - 0.36)
    left += w
  }
  sign('MAYDAY', 145, 6.19, -33.02, 3.16, 3.16, 0, white)
  sign('ZUNZIBAR', 171, 6.2, -33.01, 12.45, 3.19, 0, white)
  for (const x of [134, 143, 155]) unit(x, -49, 8.16)
  box(170.7, -42.15, 15.82, 15.5, 8.17, 0.14, wood)
  for (const x of [163.14, 170.72, 178.22]) {
    for (const z of [-47.9, -35.02]) box(x, z, 0.24, 0.22, 8.3, 3.93, ink)
    box(x, -41.4, 0.29, 14.87, 12.17, 0.34, ink)
  }
  for (let i = 0; i < 17; i++) box(170.7, -48.53 + i * 0.88, 16.27, 0.32, 12.5, 0.23, brass)
  for (const x of [165, 168, 173, 176]) table(x, -37.8, 8.31, 0x3fb8af)
  for (const y of [8.47, 9.04, 9.55]) box(170.7, -34.43, 15.82, 0.09, y, 0.09, ink)
  for (let i = 0; i <= 8; i++) box(162.86 + i * 1.96, -34.43, 0.1, 0.1, 8.29, 1.32, ink)
  for (const x of [130.5, 150.2, 165]) {
    box(x, -30.82, 2.2, 0.91, 0.22, 0.59, shade)
    box(x, -30.82, 2.31, 1.02, 0.81, 0.52, 0x456d46)
  }

  // The structures by the river have their own local grid and sightlines.
  addWinston(kit, { at, box, face, unit })
}

// 221 Riverside. The street entrance is on the landward side. The oval
// fitness wing projects past the brick pool hall toward the Northbank path.
// https://www.rsandh.com/wp-content/uploads/2021/04/RSandH_Design_Vol1.pdf#page=15
// https://www.news4jax.com/community/2016/08/23/ymca-prepares-to-open-revamped-facility-in-riverside/
// https://www.loc8nearme.com/florida/jacksonville/winston-family-ymca/2799147/
function addWinston(kit, { at, box, face, unit }) {
  const { point, windowPanel, wall, cap, paint, beam, sign, terrace, lamp, palm, both } = kit
  const white = 0xf4f3eb,
    limestone = 0xdecbb4,
    silver = 0xaebbc0,
    graphite = 0x334b56,
    teak = 0xa86c43
  const { cos, sin, PI } = Math,
    angle = -0.63
  at(-1061, 463, 35, 0)
  at(-1094, 421, 45, angle)
  terrace(0, 1, 74, 79, 7, 0, 0, 0.28, 0xdac7af)
  box(-15.2, 0, 28.8, 56.7, 0.27, 12.85, 0xad6444)
  box(-15.2, 0, 29.46, 57.3, 13, 0.72, white)
  box(-15.2, 0, 28.1, 56.2, 13.72, 0.14, 0x91a2a2)
  for (const z of [-17, -8, 1, 10, 19]) {
    box(-29.66, z, 0.24, 7.8, 2.21, 9.33, 0x437e88)
    box(-29.84, z, 0.23, 0.19, 2.21, 9.43, silver)
  }
  for (const y of [4.81, 8.55]) box(-29.78, 1, 0.3, 46, y, 0.29, white)
  for (const x of [-23, -15]) unit(x, -6, 13.86)
  // Windows on the river end of the natatorium.
  for (let i = 0; i < 7; i++) {
    const x = -26.68 + 3.24 * i
    face(x, 1.74, 28.45, 2.98, 10.1, i % 3 ? 0x2c6474 : 0x669894)
    face(x, 1.74, 28.49, 0.11, 10.1, graphite)
    box(x - 1.62, 28.47, 0.31, 0.55, 0.28, 12.71, limestone)
  }
  for (const y of [5.51, 8.88]) box(-16.99, 28.56, 22.6, 0.38, y, 0.26, white)
  box(-3.38, 28.5, 4.49, 1.04, 0.25, 13.82, white)
  box(-3.38, 28.53, 4.83, 1.32, 14.05, 0.25, silver)
  sign('YMCA', -3.38, 10.79, 29.11, 4.03, 3.44, 0, 0x038ab4)

  // The Riverside Avenue doors sit back beneath a suspended steel canopy.
  box(14.83, -15.6, 35.55, 25.06, 0.26, 13.6, 0x36627b)
  box(14.83, -15.6, 36, 25.67, 13.86, 0.58, white)
  for (let i = 0; i < 15; i++) box(-1.89 + i * 2.39, -28.14, 0.14, 0.3, 0.26, 12.92, silver)
  for (const y of [4.45, 8.3]) box(14.8, -28.11, 35.53, 0.42, y, 0.23, silver)
  box(14.8, -28.32, 35.55, 0.53, 10.39, 3.47, white)
  sign('WINSTON FAMILY YMCA', 14.8, 12.07, -28.66, 30.3, 2.85, PI, 0x128978)
  box(-7.24, -28.69, 6.6, 1.4, 0.25, 13.89, white)
  sign('YMCA', -7.24, 10.64, -29.46, 5.39, 4.37, PI, 0x008eab)
  // The partner center occupies the brick wing beside the entrance.
  // https://fcymca.org/wp-content/uploads/2017/03/AnnualReport2016.pdf#page=8
  sign('LUTHER & BLANCHE COGGIN', -20, 10.34, -28.43, 16.72, 1.13, PI, white)
  sign('FAMILY HEALTHY LIVING CENTER', -20, 8.98, -28.43, 17.05, 1.13, PI, white)
  for (let i = 0; i < 4; i++) {
    const x = -13.17 - i * 4.46
    box(x, -28.41, 3.91, 0.18, 1.67, 4.21, 0x2c6474)
    box(x, -28.55, 0.11, 0.16, 1.66, 4.21, silver)
    box(x, -28.53, 4.19, 0.45, 1.5, 0.17, limestone)
  }
  box(11.65, -30.53, 23, 5.65, 4.9, 0.47, graphite)
  box(11.65, -30.53, 23.4, 5.79, 5.34, 0.14, silver)
  for (const x of [2, 7, 16, 21]) beam([x, 7.1, -28.25], [x, 5.36, -33.03], 0.1, 0.1, graphite)
  for (const x of [10.54, 12.72]) {
    box(x, -28.28, 2.1, 0.26, 0.3, 3.18, 0x76a2a4)
    box(x, -28.48, 0.09, 0.16, 1.08, 1.11, white)
  }
  for (const x of [0, 27.8]) {
    box(x, -32.4, 3.68, 2.11, 0.24, 0.64, limestone)
    box(x, -32.4, 3.51, 1.98, 0.88, 0.52, 0x4e785a)
    palm(x, -32.4, 0.89, 4.62)
  }
  // The street ends at the east corner of the forecourt. Mark the turn
  // with a band of darker pavers and a line of low path lights.
  box(11.65, -44.42, 5.66, 13.4, 0, 0.26, limestone)
  box(25.59, -51.1, 33.53, 4.71, 0, 0.24, limestone)
  box(11.65, -43.46, 3.55, 10.6, 0.26, 0.02, 0xcfa688)
  for (const z of [-39.6, -45.7])
    for (const side of both) {
      box(11.65 + side * 2.59, z, 0.23, 0.23, 0.26, 0.91, graphite)
      box(11.65 + side * 2.59, z, 0.24, 0.24, 1.17, 0.18, 0xffe690)
    }

  // Carry the façade normals through all the slender frames. The sun and
  // nearby buildings should sweep across the curve as the camera moves.
  const rx = 20,
    rz = 25,
    cx = 11.3,
    cz = 9.69,
    n = 60
  const oval = (t, y, r = 0) => point(cx + (rx + r) * cos(t), y, cz + (rz + r) * sin(t))
  const ring = (y, r = 0) => Array.from({ length: n }, (_, i) => oval((i * 2 * PI) / n, y, r))
  function normal(t) {
    const a = angle + Math.atan2(rx * sin(t), rz * cos(t))
    return [cos(a), sin(a)]
  }
  const glazing = [0x38637c, 0x326f7c, 0x437e88]
  let distance = 0
  for (let i = 0; i < n; i++) {
    const a = (2 * PI * i) / n,
      b = (2 * PI * (i + 1)) / n
    const end = distance + Math.hypot(rx * (cos(b) - cos(a)), rz * (sin(b) - sin(a)))
    for (let j = 0; j < 3; j++) {
      const y = 0.3 + j * 5.32
      paint.setHex(i % 13 === 8 && j === 0 ? 0x76a2a4 : glazing[j])
      windowPanel(
        oval(a, y),
        oval(a, y + 5.3),
        oval(b, y + 5.3),
        oval(b, y),
        distance,
        end,
        normal(a),
        normal(b),
      )
    }
    distance = end
    const wide = i % 5 === 0
    box(
      cx + rx * cos(a),
      cz + rz * sin(a),
      wide ? 0.43 : 0.116,
      wide ? 0.43 : 0.116,
      0.28,
      15.91,
      wide ? white : silver,
    )
  }
  for (let j = 0; j < 3; j++) {
    const y = 0.29 + j * 5.32
    wall(ring(y, 0.18), ring(y + 0.36, 0.18), white)
    wall(ring(y + 3.84, 0.055), ring(y + 3.95, 0.055), silver)
    wall(ring(y + 4.44, 0.068), ring(y + 5.32, 0.068), 0x234b5f)
  }
  const lip = 2.82
  wall(ring(15.87), ring(16.17, lip), graphite)
  wall(ring(16.17, lip), ring(18.88, lip), white)
  wall(ring(18.88, lip), ring(19.09, lip + 0.13), silver)
  cap(ring(19.09, lip + 0.13), white)
  cap(ring(19.12, lip - 1.28), 0xd1d6d3)
  // Wrap one sign texture on the same ellipse as the soffit. Keep the
  // original centre and tangent for the night-light atlas and map baker.
  const mid = 0.953,
    w = 29,
    h = 2.47,
    a = rx + lip + 0.095,
    b = rz + lip + 0.095
  const yaw = Math.atan2(b * cos(mid), a * sin(mid))
  const letters = sign(
    'WINSTON FAMILY YMCA',
    cx + a * cos(mid),
    17.49,
    cz + b * sin(mid),
    w,
    h,
    yaw,
    0x008978,
  )
  if (letters) {
    const sheet = new PlaneGeometry(w, h, 48, 1)
    const xyz = sheet.attributes.position
    for (let i = 0; i < xyz.count; i++) {
      const t = mid - xyz.getX(i) / Math.hypot(a * sin(mid), b * cos(mid))
      const dx = a * (cos(t) - cos(mid)),
        dz = b * (sin(t) - sin(mid))
      xyz.setXYZ(i, cos(yaw) * dx - sin(yaw) * dz, xyz.getY(i), sin(yaw) * dx + cos(yaw) * dz)
    }
    sheet.computeVertexNormals()
    letters.geometry.dispose()
    letters.geometry = sheet
  }

  // Follow the mapped retaining wall and turn back at the end of Weaver
  // Park. Keep the promenade, bollards and path junctions clear of water.
  const walk = (x, z, u, v, w, y, tint) => beam([x, y, z], [u, y, v], w, 0.16, tint)
  walk(-16, 32, 7, 64, 4.4, 0.34, limestone)
  walk(22, 30, 34, 60, 3.9, 0.33, limestone)
  const nodes = [
    [-63, 63],
    [-34, 64.7],
    [20, 66.43],
    [33, 63.8],
    [46.2, 51.37],
    [91, 44],
  ]
  for (let i = 1; i < nodes.length; i++) {
    const [x, z] = nodes[i - 1],
      [u, v] = nodes[i]
    walk(x, z, u, v, 7, 0.43, limestone)
    walk(x, z + 0.61, u, v + 0.61, 3.46, 0.45, 0xc1977e)
    walk(x, z + 3.29, u, v + 3.29, 0.55, 0.51, white)
    for (const y of [0.88, 1.48]) beam([x, y, z + 3.23], [u, y, v + 3.23], 0.1, 0.1, graphite)
    const steps = Math.ceil(Math.hypot(u - x, v - z) / 4.5)
    for (let j = 0; j < steps; j++)
      box(x + ((u - x) * j) / steps, z + ((v - z) * j) / steps + 3.23, 0.15, 0.15, 0.51, 1.06, graphite)
  }
  for (const [x, z] of [
    [-42, 64],
    [-24, 65],
    [1, 65.8],
    [28, 64.1],
    [55, 50],
    [73, 46.92],
  ]) {
    palm(x - 3.36, z - 6.46, 0.06, 7.4)
    for (const side of both) box(x + side * 0.89, z - 2.27, 0.17, 0.57, 0.48, 0.47, graphite)
    box(x, z - 2.23, 2.42, 0.63, 0.91, 0.09, teak)
    box(x, z - 2.51, 2.42, 0.09, 1.09, 0.32, teak)
    box(x + 2.38, z - 2, 0.17, 0.17, 0.42, 0.91, graphite)
    box(x + 2.38, z - 2, 0.19, 0.19, 1.29, 0.24, 0xffe690)
    lamp(x + 2.38, 1.46, z - 2, 0xffc174)
  }
}
