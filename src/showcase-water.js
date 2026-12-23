import * as T from 'three'

// Original entry lettering. No assumed office tenant atop the tower.
// https://oneenterprisecenter.com/ advertises the naming rights separately.
function plaque(scene, name, w, h, xyz, angle, fill, ink) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = Math.round((1024 * h) / w)
  const ctx = c.getContext('2d')
  ctx.fillStyle = fill
  ctx.fillRect(0, 0, c.width, c.height)
  const hotel = name === 'Marriott'
  ctx.fillStyle = ink
  ctx.font = hotel ? 'bold 144px Georgia' : 'bold 85px Arial'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(name, 512, c.height * 0.54, 919)
  const map = new T.CanvasTexture(c)
  map.anisotropy = 8
  map.colorSpace = T.SRGBColorSpace
  const plate = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }))
  plate.position.set(...xyz)
  plate.rotation.y = angle
  plate.name = name
  scene.add(plate)
}

export function waterStreet({
  stone,
  site,
  box,
  profile,
  offsetRing,
  scene,
  geo,
  point,
  frames,
  sides,
  oval,
  metal,
  slate,
}) {
  const cream = 0xeadcbe,
    trim = 0xeae2d1,
    glassBlue = 0x809ab2,
    blue = 0x204876
  const ledge = 0xb7ac95
  const roadAngle = Math.atan2(19, 76)
  const towerAngle = -0.535
  // Use the surveyed parcel outlines at grade. Their common diagonal
  // runs through the atrium, so the upper floors step back on each side.
  const parcel = (x, z) => {
    const match = geo.buildings.find(([, p]) => p[0][0] === x && p[0][1] === z)
    return match?.[1].slice().reverse()
  }
  const hotel = parcel(-190, -68),
    office = parcel(-140, -59)
  // If the map extract changes, let the normal skyline pass fill this block.
  if (!hotel || !office) return
  site(-202, -110, 42, roadAngle)
  site(-144, -87, 32, towerAngle)
  site(0, 0, 0, 0)
  for (const outline of [hotel, office]) {
    profile(offsetRing(outline, 0.32), 0, 0.29, ledge)
    profile(offsetRing(outline, -0.21), 0.29, 5.05, glassBlue, { floors: 1 })
    profile(outline, 5.05, 5.76, cream)
    profile(offsetRing(outline, 0.19), 5.76, 5.92, trim)
  }

  // Marriott Jacksonville Downtown. Guest floors 4–16 flank the west stair
  // and the illuminated crown above its tall central glass strip.
  // https://www.marriott.com/en-us/hotels/jaxmd-marriott-jacksonville-downtown/overview/
  // https://www.jaxdailyrecord.com/news/2025/jan/08/city-permits-6-million-marriott-jacksonville-downtown-room-renovations/
  site(-202, -110, 0, roadAngle)
  const podium = hotel.map(([x, z]) => [
    (x + 202) * Math.cos(roadAngle) + (z + 110) * Math.sin(roadAngle),
    (z + 110) * Math.cos(roadAngle) - (x + 202) * Math.sin(roadAngle),
  ])
  profile(podium, 5.92, 13.15, cream, { skin: stone })
  profile(offsetRing(podium, 0.18), 12.68, 13.22, trim)
  box(25.7, 75.3, 13.22, 56.9, glassBlue, { x: -1.7, z: -0.8, floors: 13 })
  for (let j = 0; j <= 13; j++) {
    const y = 13.21 + j * 3.36
    box(26.2, 75.8, y - 0.06, y + 1.34, cream, { x: -1.7, z: -0.8 })
    box(26.31, 75.93, y + 1.34, y + 1.49, trim, { x: -1.7, z: -0.8 })
  }
  // Solid returns on the ends of the guest-room slab.
  for (const s of sides) {
    box(7, 76.3, 13.24, 59.02, cream, { x: -1.8 + 5 * s, z: -0.8 })
    box(0.32, 75.87, 13.24, 58.18, metal, { x: -1.8 + 8.62 * s, z: -0.8 })
  }
  box(26.2, 43, 58.37, 60.06, cream, { x: -1.7, z: -0.8 })
  box(16.45, 25.4, 60.06, 62.3, cream, { x: -6.49, z: -0.8 })
  box(2.74, 11.85, 13.27, 58.4, 0x596f84, { x: -16.09, z: -0.8, floors: 13 })
  const arch = (r, x) =>
    Array.from({ length: 37 }, (_, i) => {
      const t = (Math.PI * i) / 36
      return point(x, 58.4 + r * Math.sin(t), -0.8 + r * Math.cos(t))
    })
  const inner = arch(5.94, -17.49)
  frames.sides(
    inner.map(([x, , z]) => [x, 58.39, z]),
    inner,
    0x374b60,
    0,
    false,
    false,
  )
  frames.sides(inner, arch(9.82, -17.49), cream, 0, false, false)
  frames.sides(arch(9.82, -17.49), arch(9.82, -12.8), trim, 0, false, false)
  for (let i = -4; i <= 4; i++)
    box(0.12, 0.09, 13.4, 58.4 + Math.sqrt(35.3 - (i * 1.39) ** 2), metal, { x: -17.56, z: i * 1.39 - 0.8 })
  for (let i = 1; i <= 15; i++) box(0.12, 11.88, 13.2 + i * 3, 13.28 + i * 3, metal, { x: -17.57, z: -0.8 })
  // Terrace, waterline and coping over the rear function rooms.
  box(10.6, 20.8, 13.23, 13.63, trim, { x: 18.4, z: -8.7, bevel: 1 })
  box(9.3, 19.6, 13.63, 13.7, 0x3b929e, { x: 18.4, z: -8.7, bevel: 0.9 })
  for (let i = 0; i < 6; i++) box(1.04, 2.23, 13.28, 13.62, trim, { x: 12.1, z: -17.3 + i * 3.26 })
  // Water Street arrival canopy, door frames, and west-facing awnings.
  box(19, 6.55, 4.33, 4.92, slate, { x: 9.35, z: 40.79 })
  box(19.22, 6.67, 4.89, 5.14, trim, { x: 9.35, z: 40.79 })
  for (const s of sides) box(0.44, 0.44, 0, 4.34, metal, { x: 9.35 + s * 8.61, z: 43.42 })
  for (let i = -5; i <= 5; i++) box(0.16, 0.23, 0.24, 4.38, slate, { x: 9.35 + i * 1.53, z: 38.18 })
  plaque(scene, 'Marriott', 10.1, 1.94, point(9.35, 5.09, 44.19), -roadAngle, '#f2ecda', '#a52038')
  for (let i = -4; i <= 4; i++) {
    box(0.51, 0.56, 0, 5.06, cream, { x: -17.19, z: i * 8.25 })
    box(1.54, 7.97, 3.89, 4.6, blue, { x: -17.89, z: i * 8.25 })
  }

  // The 22-storey office tower has a pointed glass penthouse and clipped
  // corners, facing the river at a different angle to the hotel.
  // https://www.globenewswire.com/news-release/2017/06/28/1030107/0/en/one-enterprise-center-in-jacksonville-trades-for-15-2m.html
  // https://www.jaxdailyrecord.com/news/2020/jul/27/california-owner-updates-one-enterprise-center-downtown/
  site(-144, -87, 0, towerAngle)
  const tower = [
    [-18, -19],
    [17, -19],
    [21, -15],
    [21, 15.8],
    [12.5, 24.7],
    [-10.7, 24.7],
    [-22.1, 14.82],
    [-22.1, -14.2],
  ]
  profile(tower, 5.92, 84.8, 0x769ac2, { floors: 21 })
  const projecting = offsetRing(tower, 0.31)
  for (let i = 1; i <= 20; i++) {
    const y = 5.92 + i * 3.756
    profile(projecting, y - 1.17, y, trim, { cover: false })
  }
  for (const [x, z] of tower) box(0.42, 0.42, 5.93, 84.84, 0x4b6377, { x, z })
  box(36, 36, 84.8, 91.14, 0x7093b9, { bevel: 8, taper: 0.43, floors: 2, z: 1 })
  box(15.6, 15.6, 91.14, 91.39, slate, { bevel: 3.2, z: 1 })

  // Four-storey glazed link and its closely spaced steel roof ribs.
  site(-155, -104, 0, -0.512)
  box(36.6, 11.4, 5.94, 17.2, 0x94bdd3, { floors: 3 })
  box(35.5, 10.4, 17.2, 19.77, 0x7998ac, { taper: 0.64, floors: 1 })
  for (let i = -7; i <= 7; i++) box(0.14, 11.59, 5.97, 17.52, metal, { x: i * 2.53 })
  for (let i = 0; i <= 3; i++) box(36.94, 11.58, 6.04 + i * 3.7, 6.23 + i * 3.7, trim)
  // Blue drum above the shared entry, and low stone address sign.
  site(-177, -83, 0, roadAngle)
  profile(oval(0, 0, 8, 6), 4.36, 5.35, blue, { smooth: true })
  profile(oval(0, 0, 8.13, 6.15), 5.35, 5.58, trim, { smooth: true })
  for (const s of sides) box(0.31, 0.31, 0, 4.36, metal, { x: s * 5, z: 3.9 })
  box(12.2, 0.89, 0, 1.84, slate, { x: 12.5, z: 9 })
  plaque(
    scene,
    'ONE ENTERPRISE CENTER',
    11.86,
    1.31,
    point(12.5, 1.04, 9.49),
    -roadAngle,
    '#1b3149',
    '#f7f0d9',
  )
}
