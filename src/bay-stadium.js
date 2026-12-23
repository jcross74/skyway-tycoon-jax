// The open bowl, field-facing banks of lights and white lattice frames
// are visible from Bay before the train reaches the south end zone.
// https://commons.wikimedia.org/wiki/File:EverBank_Stadium_aerial_view.jpg
export function addStadiumStructure({ block, beam, both }) {
  const white = 0xf5f6f2,
    frame = 0xcad4dc,
    dark = 0x263b49
  for (const side of both) {
    // Recessed galleries behind the concrete fins, with the glass press
    // level set back behind the outer railing.
    const at = (x, z, y, h, w, d, tint) => block(w, d, y, y + h, tint, { x: side * x, z })
    for (const end of both) {
      at(117.64, 49 * end, 0.1, 24.75, 0.38, 25, dark)
      for (const y of [6, 12.1, 18.2, 24.3]) {
        at(118.6, 49 * end, y, 0.87, 2.65, 25, white)
        at(119.92, 49 * end, y + 0.92, 1.02, 0.18, 25, frame)
      }
    }
    // Visible white trusses beneath the two long display housings.
    const strut = (x, y, u, v) => beam([x, y, side * 113.2], [u, v, side * 113.2], 0.58, 0.55, white)
    for (let i = -48; i < 48; i += 16) {
      strut(i, 25, i + 16, 25)
      strut(i, 25, i + 16, 15)
      strut(i, 15, i + 16, 25)
    }
  }
}

export function stadiumTowers({ block, beam, both }) {
  const white = 0xf5f6f2,
    frame = 0xcad4dc,
    dark = 0x263b49,
    shadow = 0x42515b
  for (const side of both) {
    const at = (x, z, y, h, w, d, tint) => block(w, d, y, y + h, tint, { x: side * x, z })
    at(117.12, 0, 32.9, 19.8, 0.35, 124, shadow)
    at(117.5, 0, 43.3, 7.3, 0.42, 122, 0x285671)
    for (const y of [33, 38.1, 43.2, 50.6]) {
      at(118.33, 0, y, 0.87, 3.4, 125, white)
      at(119.86, 0, y + 1, 0.85, 0.19, 124, 0x346681)
      at(119.86, 0, y + 1.85, 0.14, 0.27, 124, frame)
    }
    for (let z = -60; z <= 60; z += 6) {
      at(117.96, z, 43.9, 6.7, 0.48, 0.25, white)
      if (z % 12) at(118.43, z, 33, 19.8, 1.08, 1.27, frame)
    }
    block(12, 135, 25, 53, 0xffe4b2, { x: side * 111, bevel: 5 })
    block(15, 136, 53, 55, white, { x: side * 111, bevel: 5 })
    block(6, 117, 55, 58, frame, { x: side * 112 })
    for (let z = -54; z <= 54; z += 12) block(3.9, 2.2, 25, 52.9, frame, { x: side * 116.6, z })
    for (const z of [-44, 0, 44]) {
      const leg = (end, t) => [side * (115 - 6 * t), 55 + 16 * t, z + end * (3.1 - t)]
      for (const end of both) {
        beam(leg(end, 0), leg(end, 1), 0.65, 0.6, white)
        for (let i = 0; i < 4; i++) beam(leg(end, i / 4), leg(-end, (i + 1) / 4), 0.28, 0.28, frame)
      }
      at(109, z, 69.8, 4.6, 1.4, 18.7, white)
      at(108.27, z, 70.1, 4, 0.15, 18.2, dark)
      for (let i = -4; i <= 4; i++) {
        for (const y of [70.38, 72.25]) at(108.14, z + i * 1.99, y, 1.52, 0.19, 1.62, 0xeafaff)
      }
    }
  }
}
