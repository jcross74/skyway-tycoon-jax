// The enclosed mall in the map data, prior to the east wing redevelopment.
// The bus plaza is a game interpretation of JTA's Regency Square Hub.
// https://www.jtafla.com/media/ihhmhcmy/03-transit-development-plan-update-2019.pdf#page=100
export function addRegency({ site, block, terrace, beam, disk, palm, sign, lamp, both }) {
  const ivory = 0xf6ead2,
    trim = 0xfff9ed,
    sand = 0xd7b58e,
    terracotta = 0xad5441
  const pane = 0x669894,
    navy = 0x244567,
    metal = 0x93a5a9,
    roof = 0xd7d5c7
  const blue = 0x1671ab,
    teal = 0x11888d,
    gold = 0xffb93f,
    pavement = 0x78868e
  // Clear the individual anchors and concourses without erasing the shops
  // across Arlington Expressway. Work in the map's metre coordinates below.
  for (const [x, z, r] of [
    [9971, 87, 90],
    [10115, -26, 72],
    [10135, 132, 125],
    [10247, 177, 77],
    [10352, 183, 66],
    [10522, 170, 157],
    [10698, 164, 76],
    [10384, 282, 59],
    [10222, 284, 57],
  ]) {
    site(30.325 - z / 110900, x / 96150 - 81.66, r, 0)
  }
  site(30.325, -81.66, 0, 0)
  const box = (x, z, w, d, y, h, c, bevel = 0) => block(w, d, y, y + h, c, { x, z, bevel })
  function vent(x, z, y) {
    box(x, z, 9, 7, y, 1.75, metal)
    box(x, z, 9.2, 7.25, y + 1.75, 0.4, trim)
    for (const s of both) disk(x + s * 2.05, z, 1.64, y + 2.15, y + 2.41, navy, 8)
  }
  function wing(x, z, w, d, h, tint) {
    box(x, z, w, d, 0, h, tint, 2)
    box(x, z, w + 0.55, d + 0.55, h - 3.6, 2.4, sand, 2)
    box(x, z, w + 1, d + 1, h - 1.2, 1.2, ivory, 2)
    box(x, z, w - 4, d - 4, h, 0.31, roof)
    for (const side of both) {
      box(x, z + side * (d / 2 - 1.35), w - 3, 1.8, h, 0.65, trim)
      box(x + side * (w / 2 - 1.35), z, 1.8, d - 3, h, 0.63, trim)
    }
    for (const s of both) {
      vent(x + s * w * 0.29, z - d * 0.28, h + 0.31)
      for (let j = -1; j <= 1; j++) box(x + j * w * 0.36, z + s * d * 0.5, 2.45, 1.8, 0, h - 1, ivory)
    }
    box(x, z + d * 0.5, 25, 1.9, 0, 9, pane)
    box(x, z + d * 0.5 + 2, 32, 7, 8.6, 1.25, trim)
    for (let i = -2; i <= 2; i++) box(x + i * 5.4, z + d * 0.5 + 1, 0.64, 0.72, 0, 8.7, ivory)
  }
  // West wing, angled arcade, central anchor and the long east gallery.
  wing(9971, 85, 124, 118, 21, terracotta)
  wing(10119, -26, 116, 71, 17, ivory)
  wing(10093, 101, 119, 73, 11, ivory)
  box(10118, 39, 65, 65, 0, 10, ivory)
  beam([10133, 12, 97], [10210, 12, 176], 67, 2, roof)
  beam([10133, 6, 97], [10210, 6, 176], 66, 12, sand)
  terrace(10144, 190, 82, 77, 34, 0, 0, 12.8, ivory)
  terrace(10144, 190, 84, 79, 35, 0, 12.8, 2.3, terracotta)
  terrace(10144, 190, 79, 74, 32, 0, 15.1, 0.32, roof)
  disk(10144, 190, 15, 15.4, 18, pane)
  wing(10247, 176, 125, 73, 13, ivory)
  wing(10352, 183, 85, 102, 21, terracotta)
  sign('IMPACT', 10352, 14, 235.1, 29, 5.4, 0, trim, terracotta)
  wing(10699, 166, 81, 104, 18, ivory)
  wing(10527, 172, 264, 116, 12.5, ivory)
  box(10535, 113, 177, 31, 0, 11, ivory, 6)
  box(10566, 98, 37, 19, 0, 12, sand)
  for (const x of [10452, 10584]) {
    box(x, 232, 64, 15, 0, 11.7, sand)
    for (let i = -2; i <= 2; i++) {
      box(x + i * 11.3, 239.45, 10.4, 0.45, 0.4, 6.2, pane)
      box(x + i * 11.3, 240.7, 11, 3.5, 6.6, 0.75, terracotta)
    }
  }
  // Raised glazed clerestories on the roof of the east concourse.
  for (const x of [10453, 10519, 10585]) {
    box(x, 174, 55, 23, 12.8, 2.7, metal)
    for (const s of both) {
      beam([x, 18.9, 174], [x, 15.6, 174 + s * 11.5], 54, 0.5, 0x78bbca)
      for (let j = -3; j <= 3; j++)
        beam([x + j * 8.8, 19.2, 174], [x + j * 8.8, 15.9, 174 + s * 11.5], 0.7, 0.66, trim)
    }
    for (const dz of [-30, 32]) vent(x - 13, 174 + dz, 12.81)
  }
  box(10519, 209, 24, 50, 12.6, 3.1, metal)
  box(10519, 209, 22, 48, 15.7, 0.4, 0x78bbca)
  // Projecting entrance and palm court facing the existing drop-off loop.
  box(10519, 232, 60, 20, 0, 18, ivory, 4)
  box(10519, 242, 44, 1, 0, 11, navy)
  for (let j = -3; j <= 3; j++) box(10519 + j * 6, 242.5, 5.55, 0.7, 0.3, 10.45, pane)
  box(10519, 244, 58, 9, 9.5, 1.45, terracotta, 1.4)
  for (const s of both) {
    const x = 10519 + s * 25
    box(x, 241, 8, 9, 0, 21, terracotta, 1)
    box(x, 241, 9, 10, 20, 1.55, ivory)
    block(9, 10, 21.55, 25, teal, { x, z: 241, scale: 0.2 })
    for (const j of [0, 1]) palm(x + s * (9 + 11 * j), 248, 0.2, 12 + j * 2)
  }
  box(10519, 242, 43, 2, 11.6, 6.95, terracotta)
  sign('REGENCY SQUARE', 10519, 15, 243.12, 42, 5.9, 0, trim)
  box(10519, 246, 56, 9, 0.03, 0.29, ivory)
  for (let j = 0; j < 7; j++) box(10506 + j * 1.45, 255, 0.84, 9, 0.12, 0.06, trim)
  terrace(10519, 269, 24, 12, 5, 0, 0.1, 0.6, ivory)
  terrace(10519, 269, 22, 10, 4, 0, 0.7, 0.48, 0x739e50)
  for (const s of both) palm(10519 + s * 7, 269, 1.1, 9.4)
  // Shaded parking aisles, separated by the mapped ring road and driveways.
  function parking(x, z, w, d) {
    box(x, z, w, d, 0.03, 0.12, pavement, 4)
    const colors = [0xe6e7da, 0x326a8a, 0xb13f37, 0xf2dec0, 0x303e47]
    for (let row = 0; row < Math.floor((d - 2) / 20); row++) {
      const cz = z - d / 2 + 14 + row * 20
      for (let j = 0; j < Math.floor((w - 20) / 3.6); j++) {
        const cx = x - w / 2 + 10 + j * 3.6
        box(cx, cz, 0.14, 11, 0.16, 0.03, ivory)
        if ((j * 7 + row * 3 + x) % 11 > 3) continue
        const pz = cz + (j % 2 ? 2.9 : -2.9)
        box(cx + 1.8, pz, 2.28, 4.9, 0.18, 1.08, colors[(row + j) % 5])
        box(cx + 1.8, pz, 2.13, 2.97, 1.26, 0.68, navy)
        box(cx + 1.8, pz, 2.05, 2.1, 1.94, 0.16, colors[(row + j) % 5])
      }
      box(x, cz, w - 16, 0.16, 0.16, 0.03, ivory)
      for (const s of both) {
        const px = x + s * (w / 2 - 5)
        box(px, cz, 5, 14, 0.15, 0.38, 0x7eaa58, 2)
        if (row % 2) palm(px, cz, 0.52, 9)
        else {
          box(px, cz, 0.32, 0.32, 0.5, 9, metal)
          box(px, cz, 3, 1, 9.5, 0.38, ivory)
          lamp(px, 9.8, cz, 0xffdb91)
        }
      }
    }
  }
  parking(9982, 202, 143, 65)
  parking(10212, 285, 156, 65)
  parking(10473, 295, 66, 42)
  parking(10594, 297, 109, 59)
  parking(10691, 278, 68, 45)
  // Transfer island north of the proposed Skyway deck at (10339,351).
  box(10372, 287, 122, 62, 0.03, 0.13, pavement, 9)
  terrace(10372, 287, 108, 18, 8, 0, 0.16, 0.55, ivory)
  box(10372, 287, 89, 12, 0.7, 0.22, sand)
  for (const s of both) {
    box(10372, 287 + 8 * s, 91, 0.85, 0.72, 0.09, gold)
    for (let i = -2; i <= 2; i++) box(10372 + i * 19, 287 + s * 4, 0.46, 0.46, 0.72, 5.3, navy)
    beam([10372, 6, 287], [10372, 7.6, 287 + s * 7], 92, 0.71, blue)
    for (const x of [10343, 10372, 10401]) {
      box(x, 287 + s * 5, 7, 1.2, 0.9, 0.73, teal)
      lamp(x, 5.91, 287 + s * 4, 0xffe9bc)
    }
  }
  sign('REGENCY SQUARE HUB', 10372, 6.67, 294.15, 37, 3.3, 0, trim, navy)
  function bus(x, z, color) {
    box(x, z, 13.5, 3.2, 0.52, 1.4, color, 0.35)
    box(x, z, 13.45, 3.13, 1.92, 1.6, navy, 0.33)
    box(x, z, 13.5, 3.2, 3.52, 0.38, trim, 0.3)
    box(x, z, 6.6, 2.25, 3.9, 0.43, metal)
    for (let i = -3; i <= 3; i++) box(x + 1.63 * i, z, 0.12, 3.19, 1.92, 1.6, trim)
    for (const s of both)
      for (const offset of [-4.2, 4.2]) {
        beam([x + offset, 1, z + s * 1.52], [x + offset, 1, z + s * 1.79], 1.52, 1.51, navy)
      }
  }
  bus(10344, 299, blue)
  bus(10383, 299, terracotta)
  bus(10397, 275, blue)
  for (const x of [10325, 10418]) palm(x, 287, 0.74, 11)
  for (let i = 0; i < 6; i++) box(10362 + i * 1.35, 307, 0.86, 21, 0.17, 0.04, trim)
}
