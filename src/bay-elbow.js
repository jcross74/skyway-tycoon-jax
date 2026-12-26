import { bayAngle, bayPoint, holmes } from './bay-sites.js'
import { parkedCar } from './parked-cars.js'
import { finishes } from './fleet-data.js'

// The city lot at 112 E Bay is across from the Holmes Building. Keep
// the Ocean sidewalk clear and leave a drive aisle on the east end.
// https://dtjax.com/poi/bay-and-ocean-lot/
function oceanLot(kit) {
  const { site, block, sign } = kit
  const [x, z] = bayPoint(43.5, 26.5)
  site(30.325 - z / 110900, -81.66 + x / 96150, 10, bayAngle)
  block(59, 23, 0, 0.116, 0x585f64)
  block(1.4, 23, 0.116, 0.29, 0xb4b0a8, { x: -28.8 })
  block(51.2, 0.35, 0.116, 0.28, 0xb4b0a8, { x: -1.4, z: -11.3 })
  const occupied = [[0, 2, 5, 6, 9, 11, 13, 15], [1, 4, 8, 10, 14]]
  for (const [row, slots] of occupied.entries()) {
    const side = row ? 1 : -1
    for (let i = 0; i <= 16; i++) {
      const x = i * 3.2 - 27
      block(0.096, 6.3, 0.116, 0.128, 0xd8d8d0, { x, z: 6.65 * side })
      if (!slots.includes(i)) continue
      const yaw = (i + row) % 3 ? side * Math.PI / 2 : -side * Math.PI / 2
      parkedCar(kit, x + 1.6, side * 6.65, 0.116, yaw, finishes[(i * 5 + row + 3) % finishes.length])
    }
  }
  for (const x of [-24, -20]) block(0.12, 0.12, 0.116, 2.64, 0x2e373b, { x, z: -10.55 })
  block(5.2, 0.16, 1.03, 2.64, 0x173047, { x: -22, z: -10.55 })
  sign('BAY & OCEAN LOT', -22, 2.1, -10.65, 4.6, 0.57, Math.PI, 0xfdf9ef)
  sign('112 E BAY ST', -22, 1.49, -10.65, 3.2, 0.34, Math.PI, 0xfdf9ef)
}

// East Bay's north sidewalk faces local +Z. The façades all share the
// downtown mesh, glazing shader and dusk pass, including the pub windows.
export function addBayElbow(kit) {
  oceanLot(kit)
  const { site, point, block, beam, disk, sign, lamp, paint, triangle, both } = kit
  const ink = 0x172f38,
    limestone = 0xf3ddb3,
    bronze = 0xb48454
  // Flat inlays avoid extruding a separate box for each sash and lintel.
  function panel(x, y, z, w, h, tint) {
    const a = point(x - w / 2, y, z),
      b = point(x + w / 2, y, z)
    const c = point(x + w / 2, y + h, z),
      d = point(x - w / 2, y + h, z)
    paint.setHex(tint)
    triangle(a, b, c)
    triangle(a, c, d)
  }

  // 119–121 E Bay. Fit the two-storey 1928 restaurant between Holmes
  // and the narrow lots to its east. Keep the café furniture by the wall.
  // https://paopropertysearch.coj.net/Basic/Detail.aspx?RE=0734500000
  // https://www.moderncities.com/article/2021-oct-clustering-and-the-future-of-bay-street
  // https://baystreetsportsgrill.com/menu
  const [grillX, grillZ] = bayPoint(holmes.west + 5 * holmes.pitch + 7.25, holmes.front - 12.6)
  site(30.325 - grillZ / 110900, -81.66 + grillX / 96150, 7, bayAngle)
  block(14.2, 24, 0, 8.62, 0xc9855b)
  block(14.41, 24.4, 8.56, 8.9, limestone)
  block(13.47, 23.55, 8.9, 9, 0x827563)
  block(2.7, 2.3, 9, 9.84, 0xcebda2, { x: 4, z: -6 })
  disk(4, -6, 0.83, 9.84, 9.94, ink, 10)
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 2.22
    panel(x, 5.26, 12.04, 1.62, 2.43, limestone)
    panel(x, 5.4, 12.08, 1.35, 2.16, i % 3 ? 0x36627b : 0x669894)
    panel(x, 6.65, 12.12, 1.36, 0.1, ink)
    block(1.85, 0.36, 5.22, 5.4, limestone, { x, z: 12.09 })
  }
  block(13.47, 0.27, 0.08, 3.63, ink, { z: 12.04 })
  for (let i = -3; i <= 3; i++) {
    const x = i * 1.87
    panel(x, i ? 0.57 : 0.14, 12.2, 1.7, i ? 1.97 : 2.4, i ? 0x76a2a4 : 0x285671)
    panel(x, 2.66, 12.2, 1.7, 0.53, 0x669894)
  }
  panel(0, 0.14, 12.23, 0.08, 2.4, ink)
  beam([0, 3.82, 12.04], [0, 3.16, 13.38], 13.66, 0.16, 0x1e574e)
  block(13.65, 0.14, 2.91, 3.18, ink, { z: 13.37 })
  block(9, 0.34, 3.56, 5.11, ink, { z: 12.29 })
  sign('BAY STREET', 0, 4.55, 12.5, 8.75, 0.94, 0, 0x124549, 0xfff1ce)
  sign('S P O R T S   G R I L L', 0, 3.94, 12.5, 8.75, 0.41, 0, limestone, 0x99532e)
  for (const x of [-4.72, 4.72]) {
    const z = 13.82
    disk(x, z, 0.59, 0.77, 0.85, bronze, 8)
    block(0.09, 0.09, 0, 2.54, ink, { x, z })
    // Octagonal parasols, with the centre lifted clear of the shaft.
    const rim = (i) =>
      point(x + 1.3 * Math.cos((i * Math.PI) / 4), 2.18, z + 1.3 * Math.sin((i * Math.PI) / 4))
    for (let i = 0; i < 8; i++) {
      paint.setHex(i % 2 ? 0xc43a2b : 0xe55036)
      triangle(point(x, 2.58, z), rim(i + 1), rim(i))
    }
    for (const side of both) {
      block(0.5, 0.52, 0.1, 0.5, ink, { x: x + side * 0.95, z })
      block(0.09, 0.51, 0.47, 0.98, ink, { x: x + side * 1.16, z })
    }
  }

  // Blackstone Building at Market. Street shops, four decks behind a
  // precast grid, then six floors of uninterrupted blue mirror glass.
  // https://www.jaxdailyrecord.com/news/2001/nov/02/downtown-real-estate-6/
  // https://www.showcase.com/233-e-bay-st-jacksonville-fl-32202/32571371/
  site(30.325757, -81.654628, 12, 0.245)
  const precast = 0xd3ae95
  block(39.3, 28.4, 0, 4.82, 0x285671)
  for (let i = -5; i <= 5; i++) {
    const x = i * 3.93
    block(0.64, 0.9, 0, 4.81, limestone, { x, z: 14.82 })
    if (i === 5) continue
    const shop = x + 1.965
    panel(shop, 0.32, 14.26, 3.13, 2.73, Math.abs(shop) < 4 ? 0x76a2a4 : 0x38637c)
    panel(shop, 0.32, 14.31, 0.1, 2.73, ink)
    panel(shop, 3.19, 14.26, 3.13, 0.55, 0x669894)
  }
  block(10.2, 2.8, 3.19, 4.19, ink, { z: 15.52 })
  sign('B L A C K S T O N E', 0, 3.69, 16.97, 9.5, 0.84, 0, limestone)
  for (const x of [-3.1, 3.1]) lamp(x, 3.11, 15.96, 0xffc478)
  block(39.2, 28.7, 4.7, 16.93, 0x293942)
  for (let i = 0; i <= 4; i++) {
    const y = 4.43 + 3.04 * i
    block(41.6, 30.62, y, y + 1.48, precast)
    block(41.08, 30.08, y + 1.48, y + 1.68, 0x976f5c)
  }
  for (const side of both) {
    for (let i = -6; i <= 6; i++) block(0.88, 0.88, 4.47, 18, precast, { x: i * 3.39, z: side * 14.86 })
    for (let i = -4; i <= 4; i++) block(0.88, 0.88, 4.47, 18, precast, { x: side * 20.35, z: i * 2.97 })
  }
  block(41.5, 30.5, 17.9, 38.84, 0x346681)
  for (let i = 0; i <= 6; i++) {
    const y = 18.01 + i * 3.43
    block(41.57, 30.57, y, y + 0.66, 0x1f4059, { pane: true })
    block(41.65, 30.65, y + 0.64, y + 0.73, ink)
  }
  for (let i = -11; i <= 11; i++) block(0.096, 30.7, 18, 39.19, ink, { x: i * 1.73 })
  for (let i = -7; i <= 7; i++) block(41.7, 0.096, 18, 39.19, ink, { z: i * 1.9 })
  block(41.73, 30.73, 39.19, 39.52, 0x9aaba7)
  block(40.6, 29.7, 39.52, 39.6, 0x746e64)
  block(14.1, 8, 39.6, 42.3, 0xc1ada1, { z: -4 })
  for (const x of [-11, 11]) {
    block(4.8, 6.6, 39.6, 40.8, 0xafa69a, { x, z: -4 })
    for (const z of [-5.5, -2.5]) disk(x, z, 1.32, 40.8, 40.91, ink, 10)
  }

  // 315 E Bay. Hutchinson–Suddath occupies the lot immediately west
  // of Decca. Its gold type and arched upper windows face down Bay.
  // https://www.oldcitypr.com/news/group-behind-decca-live-expands-portfolio-with-purchase-of-historic-hutchinson-suddath-building
  site(30.325572, -81.6537624, 6, 0.245)
  block(15.72, 29.4, 0, 15.49, 0xd7a368)
  block(15.84, 29.75, 15.46, 15.91, limestone)
  block(14.86, 28.9, 15.91, 15.98, 0x75644d)
  for (let i = -2; i <= 2; i++) {
    const x = i * 2.95
    for (let row = 0; row < 3; row++) {
      const y = 5.09 + row * 3.42
      const tint = (i + row) % 3 ? 0x285671 : 0x76a2a4
      panel(x, y, 14.75, 1.94, 1.92, tint)
      const arch = (j, radius) =>
        point(
          x + radius * Math.cos((j * Math.PI) / 6),
          y + 1.92 + radius * 0.73 * Math.sin((j * Math.PI) / 6),
          14.75,
        )
      for (let j = 0; j < 6; j++) {
        const a = arch(j, 0.97),
          b = arch(j + 1, 0.97)
        paint.setHex(tint)
        triangle(point(x, y + 1.92, 14.75), a, b)
        paint.setHex(0xb87a45)
        triangle(a, arch(j, 1.18), b)
        triangle(b, arch(j, 1.18), arch(j + 1, 1.18))
      }
      panel(x, y, 14.79, 0.11, 2.6, ink)
      panel(x, y + 1.8, 14.79, 1.94, 0.12, ink)
      block(2.44, 0.44, y - 0.15, y, limestone, { x, z: 14.79 })
    }
  }
  for (let i = -7; i <= 7; i++) block(0.49, 0.46, 15.03, 15.46, limestone, { x: i * 1.05, z: 14.87 })
  const black = 0x172828
  block(14.72, 0.3, 0, 4.52, black, { z: 14.73 })
  for (let i = -4; i <= 4; i++) {
    const x = i * 1.6
    panel(x, i ? 0.69 : 0.12, 14.95, 1.42, i ? 1.95 : 2.52, i % 2 ? 0x76a2a4 : 0x285671)
    panel(x, 2.74, 14.95, 1.42, 0.48, 0xffe690)
  }
  for (const x of [-4.87, 0, 4.87]) {
    beam([x, 3.64, 14.8], [x, 3.1, 16.11], 4.66, 0.18, black)
    block(4.66, 0.15, 2.86, 3.12, black, { x, z: 16.12 })
  }
  sign('KEANE’S TAVERN', 0, 4.03, 14.96, 10.48, 0.93, 0, 0xffcf78, black)
}
