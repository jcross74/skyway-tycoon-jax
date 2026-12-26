import { bayAngle, bayPoint, cowford, everBankOutline, holmes } from './bay-sites.js'

// Map-scale shells double as the construction survey. Street cameras replace
// only this batch, preserving the same lots, curb line and roof heights.
export function bayMap({ site, block, wall, cap, sign, both }, buildings) {
  function place(x, z, r, a = 0.238) {
    site(30.325 - z / 110900, -81.66 + x / 96150, r, a)
  }
  function shop(u, v, r) {
    place(...bayPoint(u, v), r, bayAngle)
  }
  const bone = 0xe8d8be,
    glass = 0x36627b
  place(4, -101.25, 31)
  block(35, 52.5, 0, 9.85, 0x984e44)
  for (let i = 0; i < 17; i++) {
    const y = 9.85 + i * 3.64
    block(35, 52.5, y, y + 2.35, glass)
    block(35.38, 52.88, y + 2.35, y + 3.64, 0xb19081)
  }
  for (let i = 0; i < 4; i++) {
    const y = 71.7 + i * 3.65
    block(35, 52 - i * 7, y, y + 2.92, glass)
    block(35.6, 52.6 - i * 7, y + 2.92, y + 3.65, bone)
  }
  for (const side of both) {
    block(0.34, 30.7, 72.14, 79.24, 0x111f30, { x: side * 17.88 })
    sign('VyStar', side * 18.11, 75.76, 0, 27, 5.78, (side * Math.PI) / 2, 0xffffff, 0x111f30)
  }

  place(20, -151, 22)
  block(32, 35.65, 0, 26, 0xc6986a)
  for (let j = 0; j < 6; j++) block(32.14, 35.79, 6.1 + j * 3.29, 8.59 + j * 3.29, glass)
  for (let j = -5; j <= 5; j++) block(0.78, 36, 5.4, 26.12, 0xc6986a, { x: j * 3.1 })
  block(32.3, 35.9, 4.87, 6.41, bone)
  block(13, 8, 26, 29.5, 0xb4ac98)
  place(-36, -136, 27)
  block(38.3, 88.9, 0, 21.2, 0x29282a)
  for (let j = 0; j < 7; j++) block(39.21, 89.71, 2.8 + j * 3.19, 3.9 + j * 3.19, 0xada196)

  // Both models use the same stepped outline from the city extract.
  place(-221, -295, 49, 0)
  const footprint = everBankOutline(buildings)
  if (footprint) {
    const ring = (y) => footprint.map(([x, z]) => [x, y, z]).reverse()
    wall(ring(0), ring(9.42), glass)
    for (let i = 0; i < 26; i++) {
      const y = 9.42 + i * 4.22
      wall(ring(y), ring(y + 2.89), 0x255d76, true)
      wall(ring(y + 2.89), ring(y + 4.22), 0xd3d2ca)
    }
    wall(ring(119.14), ring(130), 0xc5c7c7)
    // A concave roof needs a triangulated cap.
    cap(ring(130), bone, true)
  } else {
    place(-221, -295, 0, -0.54)
    block(87, 49, 0, 130, glass, { bevel: 4 })
  }

  const { west, front, width, depth } = cowford
  shop(west + width / 2, front - depth / 2, 14)
  block(width, depth, 0, 12.58, 0xd6bf9c)
  block(width + 1, depth + 1, 8.7, 9.35, bone)
  sign('COWFORD CHOPHOUSE', 0, 4.94, depth / 2 + 0.2, 9.82, 0.79, 0, 0x211d1a, 0xfff2c8)
  block(14, 10.1, 12.58, 16.48, 0x323133, { x: 1.1, z: -3.1 })
  for (const side of both)
    for (let j = -2; j <= 2; j++) {
      for (const y of [0.42, 5.7]) {
        block(1.92, 0.22, y, y + 2.7, glass, { x: j * 3.1, z: (side * depth) / 2 })
        block(0.22, 1.92, y, y + 2.7, glass, { x: (side * width) / 2, z: j * 3.5 })
      }
    }
  shop(20, -42, 10)
  block(15.3, 14, 0, 10, 0xc6a47a)
  const { pitch } = holmes
  shop(holmes.west + pitch * 2.5, front - holmes.depth / 2, 18)
  block(5 * pitch, holmes.depth, 0, 11.55, 0xac5835)
  block(5 * pitch, 2.2, 3.5, 4, 0x56352a, { z: holmes.depth / 2 + 0.9 })
  sign('THE ALBATROSS', 2 * pitch, 3.74, holmes.depth / 2 + 2.02, 4.4, 0.44, 0, bone, 0x44271d)
  for (let i = -2; i <= 2; i++) {
    block(pitch - 0.6, 0.9, 11.5, 12.42, bone, { x: i * pitch, z: 13 })
    for (const j of [-1, 0, 1]) block(1.3, 0.26, 5.5, 8.41, glass, { x: i * pitch + 1.88 * j, z: 13.5 })
  }
}
