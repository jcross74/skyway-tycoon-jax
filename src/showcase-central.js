import * as T from 'three'
import { signBatch } from './showcase-lettering.js'

export function central({
  site,
  box,
  profile,
  offsetRing,
  metal,
  pale,
  offwhite,
  slate,
  limestone,
  scene,
  plant,
  surveyedOutline,
  point,
  frames,
  sides,
}, includeGarage = true) {
  const { sign, finish } = signBatch(scene, point)

  // https://301wbay.com/Uploads/301%20W%20Bay%20Deck.pdf
  // https://www.301wbay.com/Home/BuildingSpecs
  // Sixteen corner offices. Two lobby levels, 26 office levels and the
  // windowless equipment floors on 29–30. Keep the surveyed stepped sides.
  site(-221, -295, 55, 0)
  const bay = surveyedOutline(130) ?? [
    [-43, -24],
    [43, -24],
    [43, 24],
    [-43, 24],
  ]
  const apron = offsetRing(bay, 1.2)
  const edge = offsetRing(bay, 0.33)
  profile(offsetRing(bay, -0.4), 0, 8.75, 0xb7cddd, { floors: 2 })
  profile(apron, 4.25, 4.83, limestone)
  profile(apron, 8.63, 9.42, pale)
  profile(bay, 9.42, 119.14, 0x94aebc, { floors: 26 })
  for (let i = 1; i <= 26; i++) {
    const y = 9.42 + i * 4.22
    profile(edge, y - 1.33, y, 0xd3d2ca, { cover: false })
  }
  profile(edge, 119.14, 129.5, 0xc5c7c7)
  profile(offsetRing(bay, 0.48), 129.5, 129.94, pale)
  for (const [x, z] of bay) {
    box(0.54, 0.54, 0, 9.42, limestone, { x, z })
    box(0.44, 0.44, 9.42, 129.7, pale, { x, z })
  }
  site(-221, -295, 0, -0.54)
  box(48, 29, 129.94, 130.24, metal)
  plant(55, 42, 130.24)

  // https://www.jaxdailyrecord.com/news/2023/jul/27/review-board-oks-plans-for-everbank-tower-signs-first-baptist-playground-downtown/
  // The long southeast wall is diagonal to Bay. Use its actual endpoints
  // for the wordmark so its letters stay outside the cladding at both ends.
  const wall = (a, b, c, d) => site((a + c) / 2, (b + d) / 2, 0, Math.atan2(d - b, c - a))
  wall(-260, -329, -228, -320)
  sign('EverBank', 0, 124.2, -0.52, 30.6, 4.67, Math.PI)
  wall(-226, -261, -170, -295)
  sign('EverBank', 0, 124.2, 0.52, 37.4, 5.6)
  for (let j = -9; j <= 9; j++) {
    box(0.085, 0.1, 119.4, 129.35, 0xa7adb2, { x: 3.27 * j, z: 0.37 })
    box(0.18, 0.28, 0, 8.64, metal, { x: 3.27 * j, z: -0.28 })
    if (j % 3 === 0) box(0.66, 0.74, 0, 8.72, pale, { x: 3.27 * j, z: 0.55 })
  }

  // The on-site eateries are in the second-floor atrium. The street
  // entrance stays a glazed office lobby.
  // https://www.301wbay.com/Home/Dining
  site(-211, -270.1, 0, Math.atan2(-34, 56))
  box(15.6, 4.5, 0.02, 0.18, limestone, { z: 2 })
  box(14.4, 4, 4, 4.48, slate, { z: 1.97 })
  box(14.5, 4.03, 4.41, 4.56, offwhite, { z: 1.97 })
  box(11, 0.21, 3.1, 4.03, 0x1e313e, { z: 3.92 })
  // Landing and the diagonal walk from the Bay Street sidewalk.
  box(11.5, 17.4, 0, 0.094, 0xb6aca0, { z: 12.85 })
  for (let j = 0; j < 7; j++) box(11.51, 0.048, 0.094, 0.103, 0x797267, { z: 4.38 + j * 2.58 })
  sign('301 WEST BAY', 0, 3.56, 4.05, 7.8, 0.84)
  for (const s of sides) {
    box(0.41, 0.41, 0.18, 4, pale, { x: s * 6.25, z: 3.54 })
    box(3.3, 0.44, 0.18, 3.96, 0x7696a7, { x: s * 1.68, z: 0.11, floors: 1 })
    for (const x of [0.08, 1.68, 3.28]) box(0.09, 0.12, 0.18, 4, metal, { x: x * s, z: 0.38 })
    box(3.31, 0.14, 2.79, 2.94, metal, { x: 1.68 * s, z: 0.38 })
    for (const x of [1.5, 1.86]) box(0.045, 0.08, 1.06, 1.76, pale, { x: s * x, z: 0.49 })
    box(2.84, 1.08, 0.18, 0.78, slate, { x: s * 5.28, z: 1.86, bevel: 0.17 })
    box(2.71, 0.96, 0.78, 1.19, 0x536231, { x: s * 5.28, z: 1.86, bevel: 0.25 })
  }
  if (!includeGarage) return finish()

  // The garage fronts Water Street and also admits vehicles at Clay.
  // https://www.jacksonville.gov/departments/office-of-public-parking/find-parking/downtown-parking
  // https://corpuslaw.us/city/FL-JACKSONVILLE/ordinances/122.201-definitions
  // https://www.parkme.com/lot/14647/water-street-garage-jacksonville-fl
  site(-477, -195, 55, 0.25)
  box(77, 56, 0, 23.3, 0x20262b, { bevel: 3 })
  for (let i = 1; i <= 7; i++) {
    const y = i * 3.4
    box(86, 70, y - 0.45, y, 0x939b9b, { bevel: 4 })
    // Parapets are open at the top so the upper parking stalls remain visible.
    profile(
      [
        [-39, -35],
        [39, -35],
        [43, -31],
        [43, 31],
        [39, 35],
        [-39, 35],
        [-43, 31],
        [-43, -31],
      ],
      y,
      y + 0.82,
      0x555d64,
      { cover: false },
    )
    for (const s of sides)
      for (let j = -3; j <= 3; j++) {
        box(2.6, 0.23, y - 1, y - 0.87, 0xffe0a8, { x: j * 11, z: s * 30.3 })
        box(0.18, 2.3, y - 1, y - 0.87, 0xf2cf8f, { x: s * 39.8, z: j * 8.7 })
      }
  }
  for (const s of sides) {
    for (let j = -4; j <= 4; j++) box(0.67, 1.1, 0, 24.5, 0x999d9b, { x: j * 9, z: s * 34.33 })
    for (let j = -3; j <= 3; j++) box(1.05, 0.7, 0, 24.5, 0x999d9b, { x: s * 42.32, z: j * 9.45 })
    box(7, 8, 0, 27.2, 0x788d97, { x: 37 * s, z: 28 * s, floors: 7, bevel: 1.4 })
    box(8, 9, 27.2, 27.6, 0xabafae, { x: 37 * s, z: 28 * s, bevel: 1.4 })
    for (let j = -12; j <= 12; j++)
      for (const z of [10, 28]) box(0.1, 5.34, 23.83, 23.85, 0xc6ba9b, { x: j * 3, z: s * z })
  }
  // Reuse the traffic models and their paint shader, with independent
  // static instance buffers so moving traffic cannot evict parked cars.
  for (const [family, row] of [
    ['Sedan', 1],
    ['Utility', -1],
  ]) {
    const source = scene.getObjectByName(family + 'Distance')
    if (!source) continue
    const slots = [
      [-10, 4],
      [-8, 3],
      [-4, 4],
      [1, 0],
      [2, 2],
      [4, 0],
      [6, 1],
      [7, 4],
      [10, 1],
    ]
    const colors = [0x893228, 0x26354a, 0xf7f6f0, 0x6a727b, 0xb8bbbe]
    const parked = new T.InstancedMesh(source.geometry, source.material, slots.length)
    parked.name = 'Water Street rooftop • ' + family
    parked.receiveShadow = parked.castShadow = true
    for (const [i, [slot, paint]] of slots.entries()) {
      const x = row * (slot + 0.5) * 3,
        z = row * (i % 3 === 0 ? 10 : 28)
      const m = new T.Matrix4().makeRotationY(((i % 4 === 1 ? -1 : 1) * row * Math.PI) / 2 - 0.25)
      m.setPosition(...point(x, 23.81, z))
      parked.setMatrixAt(i, m)
      parked.setColorAt(i, new T.Color(colors[paint]))
      box(2.04, 4.69, 23.811, 23.825, 0x44484a, { x, z, bevel: 0.27 })
    }
    scene.add(parked)
  }
  // Clear the first bay back to its ticket dispensers. A red clearance
  // pipe, paired barriers and a green OPEN indicator span the two lanes.
  for (const s of sides) {
    const x = s === 1 ? 13.5 : 31.5,
      facing = s === 1 ? 0 : Math.PI
    box(8.6, 9, 0.03, 0.13, 0x595e5e, { x, z: s * 32 })
    box(8.7, 0.54, 3.04, 4.11, 0x14354f, { x, z: s * 35.27 })
    sign('PUBLIC PARKING', x, 3.58, s * 35.57, 8, 1, facing)
    box(7.9, 0.1, 2.52, 2.65, 0xc13222, { x, z: s * 35.38 })
    for (const j of sides) {
      box(0.06, 0.06, 2.64, 3.16, metal, { x: x + j * 3.48, z: s * 35.38 })
      box(0.39, 0.54, 0.13, 1.27, 0xdda337, { x: x + j * 0.59, z: s * 33 })
      box(2.62, 0.09, 0.93, 1.03, offwhite, { x: x + j * 2, z: s * 33 })
      box(0.68, 0.68, 0.13, 1.48, 0x384552, { x: x + j * 3.24, z: s * 32 })
      for (let k = 1; k <= 3; k++)
        box(0.25, 0.11, 0.92, 1.04, 0xb92d24, { x: x + j * (k * 0.72 + 0.37), z: s * 33 })
    }
    sign('OPEN', x + 2 * s, 2.83, s * 35.33, 1.61, 0.38, facing, '#073928', '#b9ffd1')
  }
  box(16.4, 0.15, 3.28, 4.64, 0x142c37, { x: -10, z: 35.07 })
  sign('WATER STREET GARAGE', -10, 3.96, 35.17, 16, 1.23)
  // A small steel fan and flowing bands identify the southwest corner.
  // Interpret the silhouette of Emergence by Haddad/Drugan at passing speed.
  // https://haddad-drugan.com/emergence
  const petals = [0xf48a48, 0xc12d6e, 0xffb51e, 0xf5584c, 0xaf477d]
  const hub = (x, y, z) => point(-40 + 0.707 * (x - z), y, 32 + 0.707 * (x + z))
  const blade = (a, r, w, z) =>
    [
      [-w, -0.12],
      [w, -0.12],
      [w, 0.12],
      [-w, 0.12],
    ].map(([t, d]) => hub(r * Math.sin(a) + t * Math.cos(a), 29.4 + r * Math.cos(a) - t * Math.sin(a), z + d))
  for (let i = 0; i < 21; i++) {
    const a = (2 * Math.PI * i) / 21
    const tip = blade(a, 4.5 + 0.38 * Math.sin(4 * a), 0.07, 0.32)
    const widest = blade(a, 3.1, 0.46, 0.81)
    frames.sides(blade(a, 0.49, 0.072, 0), widest, petals[i % 5], 0)
    frames.sides(widest, tip, petals[(i + 2) % 5], 0)
  }
  for (const s of sides) box(0.28, 0.28, 23.8, 29.6, metal, { x: -40 + s * 0.58, z: 32 + s * 0.58 })
  for (let j = 0; j < 5; j++) {
    const line = (t, d) =>
      Array.from({ length: 48 }, (_, i) => {
        const u = i / 47,
          v = t ? u : 1 - u
        const y = 17 + j * 0.77 + Math.sin(8 * v + j * 0.26) * 2.3 - 9 * Math.exp(-6 * v)
        return t ? point(-43.12, y + d, 30 - 59 * u) : point(39 - 77 * u, y + d, 35.13)
      })
    for (const side of [true, false])
      frames.sides(line(side, 0), line(side, 0.16), j < 2 ? 0xb7bbc8 : 0xb1d3c8, 0, false, false)
  }

  finish()
}
