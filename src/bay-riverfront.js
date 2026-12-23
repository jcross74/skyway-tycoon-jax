import { parkedCar } from './parked-cars.js'

// Pier 1, 610 E Bay. The ship's surveyed axis is already the site's local
// +Z, with the stern facing Bay and Catherine and the bow facing the river.
// https://www.jaxnavalmuseum.org/
// https://www.jaxnavalmuseum.org/wp-content/uploads/16DEC2021-JNM-Press-Release-Orleck-Headed-to-Drydock.pdf
// https://commons.wikimedia.org/wiki/File:USS_Orleck_panorama.jpg
const gray = 0x9caab2,
  zinc = 0xc4cdd1,
  deck = 0x53616b,
  haze = 0x808d97,
  gunmetal = 0x24313a
const white = 0xf6f4e8,
  navy = 0x172e49,
  amber = 0xffe690,
  yellow = 0xe9b435,
  red = 0xb63035
const concrete = 0xb5b0a4,
  pale = 0xd8cfbb,
  glass = 0x38758d,
  sides = [-1, 1]
const pi = Math.PI

function destroyer({ wall, point, cap, beam, box, block, sign, disk, terrace, lamp }) {
  // Half-breadths in plan. The sheer rises progressively forward of the
  // breakwater. A narrow black boot stripe follows the level waterline.
  const lines = [
    [-59.4, 3.3],
    [-58.6, 4.45],
    [-55, 5.22],
    [-41, 6.14],
    [-22, 6.4],
    [14, 6.4],
    [24, 6.14],
    [33, 5.67],
    [39, 4.93],
    [48, 3.3],
    [55, 1.65],
    [59.45, 0.11],
  ]
  const sheer = (z) => 4.05 + Math.max(0, z - 17) ** 1.4 * 0.013
  const rim = (width, height, stem = 0) => {
    const row = (s) => lines.map(([z, w]) => point(s * width * w, height(z), z - Math.max(0, z - 43) * stem))
    return [...row(1), ...row(-1).reverse()]
  }
  const boot = rim(0.9, () => 0.4, 0.13),
    lip = rim(1, sheer)
  wall(
    rim(0.82, () => -1.3, 0.2),
    boot,
    gunmetal,
  )
  wall(boot, lip, haze)
  wall(
    lip,
    rim(1, (z) => sheer(z) + 0.14),
    gray,
  )
  // Panel by station so the foredeck bends with the sheer on both sides.
  for (let i = 1; i < lines.length; i++) cap([lip[i - 1], lip[i], lip.at(-1 - i), lip.at(-i)], deck)
  for (const side of sides) {
    sign('886', side * 5.52, 3.42, 36, 6.28, 2.68, (side * pi) / 2 - 0.122 * side, white)
    for (let i = 1; i < lines.length; i++) {
      const [a, u] = lines[i - 1],
        [b, v] = lines[i]
      const rail = (t, h) => [side * (u + (v - u) * t) * 0.99, sheer(a + (b - a) * t) + h, a + (b - a) * t]
      beam(rail(0, 1), rail(1, 1), 0.072, 0.075, zinc)
      const n = Math.ceil((b - a) / 4)
      for (let j = 0; j < n; j++) beam(rail(j / n, 0), rail(j / n, 1), 0.07, 0.07, gray)
    }
    // Scuttles below the open bridge wings and paired deck hatches.
    for (let z = 9; z <= 20; z += 1.65) box(side * 5.23, z, 0.09, 0.82, 5.1, 5.93, gunmetal)
    for (let z = -18; z <= 4; z += 4.3) {
      box(side * 4.85, z, 0.21, 1.38, 4.23, 6.4, deck)
      box(side * 4.97, z, 0.1, 1.12, 4.3, 6.29, zinc)
      box(side * 5.038, z, 0.052, 0.44, 5.54, 5.98, gunmetal)
    }
    for (const z of [-13, 1, 23]) {
      box(side * 4.91, z, 0.18, 0.49, 6.57, 6.79, amber)
    }
  }
  // Stacked deckhouses, glazed wheelhouse and narrow signal bridges.
  block(9.7, 43, 4, 7.06, gray, { z: -11, bevel: 1 })
  block(10.43, 16, 4, 7.06, gray, { z: 15, bevel: 1.5 })
  block(10.81, 52, 7.06, 7.27, deck, { z: -3, bevel: 1.6 })
  block(8.9, 13.8, 7.27, 10.1, gray, { z: 15, bevel: 1.34 })
  block(11.6, 11.84, 10.1, 10.46, deck, { z: 14.7, bevel: 1.55 })
  block(9.55, 9.52, 10.45, 11.61, gray, { z: 15.74, bevel: 1.21 })
  block(9.68, 9.63, 11.6, 12.88, glass, { z: 15.74, bevel: 1.2, scale: 1.035 })
  block(10.53, 10.32, 12.86, 13.16, zinc, { z: 15.74, bevel: 1.49 })
  for (let i = -3; i <= 3; i++) beam([i * 1.12, 11.56, 20.58], [i * 1.16, 12.9, 20.76], 0.095, 0.095, zinc)
  for (const s of sides) {
    for (let i = 0; i < 6; i++)
      beam([s * 4.84, 11.56, 12.68 + i * 1.22], [s * 5.01, 12.9, 12.68 + i * 1.22], 0.1, 0.1, zinc)
    for (const z of [12, 18]) {
      disk(s * 4.35, z, 0.24, 13.15, 13.89, gray, 6)
      disk(s * 4.35, z, 0.34, 13.89, 14.24, amber, 8)
    }
    beam([s * 5.55, 4.11, 2.7], [s * 5.55, 7.29, 7], 1.07, 0.19, gray)
    beam([s * 6.02, 5.1, 2.7], [s * 6.02, 8.25, 7], 0.09, 0.09, zinc)
    for (let j = 0; j < 9; j++)
      box(s * 5.55, 2.95 + j * 0.47, 1.04, 0.43, 4.19 + j * 0.35, 4.39 + j * 0.35, deck)
    terrace(s * 4, -6, 2.11, 6.9, 0.94, 0, 7.45, 1.09, zinc)
    terrace(s * 4, -6, 1.65, 5.86, 0.75, 0, 8.54, 0.06, deck)
    for (const z of [-8, -4]) beam([s * 3.6, 7.25, z], [s * 5.16, 9.62, z], 0.17, 0.17, gray)
  }
  for (const z of [4, -12.4]) {
    const oval = (r, y) =>
      Array.from({ length: 16 }, (_, j) =>
        point(2.08 * r * Math.cos((j * pi) / 8), y, z + 2.92 * r * Math.sin((j * pi) / 8) - 0.106 * (y - 7)),
      )
    wall(oval(1.08, 7.27), oval(0.92, 14.7), gray)
    wall(oval(0.92, 14.7), oval(0.93, 15.31), gunmetal)
    cap(oval(0.93, 15.31), gunmetal)
    for (const y of [8.79, 13.39, 14.54]) {
      const r = 1.08 - 0.0215 * (y - 7.27) + 0.035
      wall(oval(r, y), oval(r, y + 0.16), zinc)
    }
    beam([0, 7.4, z - 3.25], [0, 14.7, z - 3.65], 0.49, 0.11, deck)
  }
  // Open lattice foremast with yardarms and recognition radar. The smaller
  // aft platform stands above the hangar and supports the radio stays.
  function mast(z, base, h, w) {
    for (const s of sides) {
      const leg = (t) => [s * w * (1 - 0.87 * t), base + t * h, z - 1.4 * t]
      beam(leg(0), leg(1), 0.26, 0.26, deck)
      beam([w * s, base, z - 3], leg(0.86), 0.19, 0.19, gray)
      for (let j = 0; j < 5; j++) {
        const p = leg((j + 1) / 5)
        beam(leg(j / 5), [-p[0], p[1], p[2]], 0.13, 0.13, gray)
      }
    }
    for (const k of [0.47, 0.78, 1]) {
      const y = base + h * k
      box(0, z - 1.4 * k, w * (5 - 3 * k), 1.7, y, y + 0.26, deck)
    }
    const y = base + h
    disk(0, z - 1.4, 0.12, y, y + 2.1, gray, 8)
    disk(0, z - 1.4, 0.23, y + 2.1, y + 2.43, amber, 8)
    box(0, z - 0.2, w * 1.7, 0.32, y + 0.34, y + 1.11, gunmetal)
    for (let i = -3; i < 4; i++)
      beam([w * i * 0.24, y + 0.35, z - 0.03], [w * i * 0.24, y + 1.11, z - 0.03], 0.068, 0.068, gray)
  }
  mast(10.2, 12.9, 12.75, 2.51)
  mast(-19.5, 10.1, 7.58, 1.73)
  for (const s of sides) {
    beam([s * 2.9, 22.96, 9], [s * 1.94, 15.79, -20.4], 0.046, 0.046, deck)
    beam([s * 0.77, 25.69, 8.84], [s * 4.1, 14, 18], 0.048, 0.048, deck)
  }
  // Restored DASH hangar and flight deck forward of the aft twin mount.
  // https://jaxtoday.org/2024/03/26/uss-orleck-celebrates-2nd-anniversary-with-historic-refit/
  block(8.6, 9, 7.25, 10.28, gray, { z: -20, bevel: 0.43 })
  box(0, -24.53, 6.7, 0.16, 7.22, 9.92, gunmetal)
  box(0, -31, 11.43, 13.32, 7.12, 7.39, deck)
  for (const s of sides) {
    for (let j = -36; j < -25; j += 3.4) box(5 * s, j, 0.3, 0.39, 4.07, 7.15, gray)
    box(s * 5.34, -31, 0.15, 12.51, 7.39, 7.42, yellow)
  }
  for (let j = 0; j < 16; j++) {
    const mark = (i) => [3.72 * Math.cos((i * pi) / 8), 7.435, -31 + 3.72 * Math.sin((i * pi) / 8)]
    beam(mark(j), mark(j + 1), 0.16, 0.04, white)
  }
  box(0, -31, 0.16, 11, 7.39, 7.43, white)
  for (const z of [33, -45]) {
    const y = sheer(z),
      s = Math.sign(z)
    disk(0, z, 3.19, y - 0.4, y + 0.85, haze, 14)
    block(5.84, 5.58, y + 0.85, y + 3.68, gray, { z, bevel: 0.84, scale: 0.86 })
    block(5.1, 4.9, y + 3.68, y + 3.8, zinc, { z, bevel: 0.74 })
    for (const x of [-1, 1]) {
      box(x, z + s * 2.59, 1, 0.42, y + 1.64, y + 3.35, gunmetal)
      beam([x, y + 2.72, z + s * 2.54], [x, y + 3.5, z + s * 8.43], 0.285, 0.285, haze)
      beam([x, y + 3.5, z + s * 8.43], [x, y + 3.54, z + s * 8.65], 0.32, 0.32, gunmetal)
    }
  }
  // Stern ensign reads against the sky from the boarding ramp and the train.
  disk(0, -57.2, 0.088, 4, 10.8, gray, 6)
  for (let j = 0; j < 13; j++)
    box(-1.52, -57.2, 3.04, 0.066, 8.88 + j * 0.125, 9.005 + j * 0.125, j % 2 ? white : red)
  box(-0.65, -57.2, 1.38, 0.088, 9.63, 10.53, navy)
  sign('ORLECK', 0, 2.85, -59.48, 5.25, 1.04, pi, white)
  lamp(0, 25.99, 8.88, 0xffae63)
}

// Navy Pier. The public brow is 70 feet long, with a second brow forward.
// https://jaxtoday.org/2023/05/11/uss-orleck-will-reopen-to-public-on-memorial-day-weekend/
function pier({ box, disk, beam, lamp, sign }) {
  box(-15, -21, 9, 109, 0.47, 1.14, concrete)
  box(-15, -21, 9.12, 109.1, 1.14, 1.27, pale)
  for (let i = 0; i < 8; i++) {
    const z = -65 + i * 13
    for (const x of [-18.7, -11.3]) {
      disk(x, z, 0.57, -1.2, 1.57, deck, 8)
      disk(x, z, 0.66, 1.57, 1.75, gunmetal, 8)
      disk(x, z, 0.68, 1.75, 1.87, yellow, 8)
    }
    if (i > 0) {
      box(-15, z, 8.96, 0.083, 1.27, 1.3, haze)
      disk(-10.32, z, 0.62, -0.7, 3.14, gunmetal, 9)
      disk(-10.32, z, 0.64, 3.14, 3.25, white, 9)
    }
    if (i % 2 === 0) {
      disk(-18.7, z, 0.12, 1.8, 6, deck, 6)
      box(-18.7, z, 0.61, 0.62, 5.69, 6, amber)
      lamp(-18.7, 5.84, z, 0xffdfa3)
    }
  }
  for (const z of [-51, -29, 6, 24]) beam([-11.3, 1.7, z], [-5.92, 4.23, z - 3.3], 0.11, 0.11, 0x837567)
  for (const end of [-34, 22]) {
    // Deck rail and triangulated handrails follow the gangway slope.
    const interval = end < 0 ? 20.45 : 12,
      steps = end < 0 ? 9 : 6
    const at = (t, dx = 0, h = 0) => [
      -12.35 + t * 6.08 + dx,
      1.54 + t * 2.65 + h,
      end - (1 - t) * interval - (dx * 6.08) / interval,
    ]
    beam(at(0), at(1), 2.22, 0.25, zinc)
    for (const side of sides) {
      beam(at(0, side), at(1, side), 0.18, 0.29, yellow)
      beam(at(0, side, 1.27), at(1, side, 1.27), 0.1, 0.1, white)
      for (let j = 0; j < steps; j++) {
        beam(at(j / steps, side), at(j / steps, side, 1.27), 0.085, 0.08, white)
        beam(at(j / steps, side), at((j + 1) / steps, side, 1.27), 0.09, 0.08, zinc)
      }
    }
  }
  // Pile-supported ramp up from the river walk.
  beam([-15, 0.3, -87], [-15, 1.36, -74], 4.6, 0.29, 0xb19370)
  for (const s of sides) {
    const x = -15 + s * 2.2
    beam([x, 1.4, -87], [x, 2.47, -74], 0.16, 0.16, white)
    for (let i = 0; i < 7; i++) box(x, -87 + 2 * i, 0.135, 0.135, 0.1, 1.4 + i * 0.165, white)
  }
  box(-15, -68, 8, 0.38, 4.49, 5.73, navy)
  for (const s of sides) box(-15 + 3.7 * s, -68, 0.19, 0.24, 1.27, 4.53, gray)
  sign('USS ORLECK', -15, 5.1, -68.22, 7.86, 1.17, pi, white)
}

function catherine(kit) {
  const { box, sign, disk, palm, lamp, beam } = kit
  // Catherine's surveyed centre line is x=-29. Stop the bulb and the
  // angled spaces short of the bulkhead (z=-72) and the ticket office.
  const asphalt = 0x59626a
  box(-29, -134, 26, 72, 0.012, 0.14, concrete)
  box(-29, -136, 21.9, 67, 0.14, 0.161, asphalt)
  box(-29, -170, 10.65, 7, 0.014, 0.176, asphalt)
  disk(-29, -99, 12.53, 0.08, 0.179, pale, 26)
  disk(-29, -99, 11.58, 0.18, 0.204, asphalt, 26)
  for (const s of sides) {
    for (let i = 0; i <= 13; i++) {
      const z = -158 + i * 3.6
      beam([-29 + s * 5.29, 0.183, z], [-29 + s * 10.85, 0.183, z + 2.91 * s], 0.118, 0.033, white)
      if (i === 13 || (3 * i + s) % 5 === 0) continue
      parkedCar(
        kit,
        -29 + s * 8.1,
        z + 1.8 + 1.45 * s,
        0.17,
        (s * pi) / 2 - 0.48,
        [white, navy, gray, red, deck, white][(i + 3 * s + 6) % 6],
      )
    }
    for (const z of [-156, -127, -105]) {
      const x = -29 + s * 12.08
      disk(x, z, 0.145, 0.14, 6.05, deck, 7)
      box(x, z, 0.79, 0.74, 5.65, 6, amber)
      lamp(x, 5.7, z, 0xffdaa6)
    }
    for (const z of [-143, -114]) palm(-29 + s * 14.3, z, 0, 7.6)
  }
  box(-19, -78, 119, 7, 0.01, 0.21, pale)
  for (let n = 0; n < 24; n++) box(-76 + 5 * n, -78, 0.047, 6.96, 0.21, 0.227, concrete)
  box(-8, -98, 18.3, 36.1, 0.01, 0.18, concrete)
  box(-14, -90, 5.3, 18, 0.18, 0.227, pale)
  box(-7, -98, 13.17, 5.02, 0.18, 0.7, deck)
  box(-7, -98, 13.44, 5.21, 0.7, 3.38, 0xe0dcd3)
  box(-7, -98.61, 14.17, 6.86, 3.38, 3.74, navy)
  for (const x of [-12, -8, -5]) {
    box(x, -100.64, 2.12, 0.12, 1.48, 2.93, glass)
    box(x, -100.78, 2.25, 0.23, 1.4, 1.54, white)
  }
  box(-2, -100.65, 1.29, 0.16, 0.65, 2.99, navy)
  box(-7, -102.04, 14, 0.18, 3.13, 4.57, navy)
  sign('JACKSONVILLE NAVAL MUSEUM', -7, 3.84, -102.16, 13.94, 1.37, pi, white)
  for (const x of [-13.54, -0.46]) box(x, -101.87, 0.12, 0.14, 0.18, 3.43, white)
  for (let i = 0; i < 3; i++) box(-2, -101.48, 2.64, 1.89 - 0.5 * i, 0.19, 0.36 + 0.16 * i, pale)
}

// Station 3, 620 East Bay. Keep the salvaged red-brick front, stepped
// side parapets, green timber sash and red double doors of the 1902 station.
// https://digitalcommons.unf.edu/historical_architecture_main/2318/
// https://commons.wikimedia.org/wiki/File:Jax_FL_Catherine_Street_Fire_Station01.jpg
// https://www.jaxdailyrecord.com/news/2022/mar/31/work-to-install-jacksonville-fire-museum-to-continue-through-august/
function station({ site, box, beam, point, wall, cap, disk }) {
  // Move the footprint 8.5 m back from Bay along the lot axis. This leaves
  // the 23 m platform envelope clear for both Bay and Central approaches,
  // including the baked survey's 1 m margin and the entrance lamp posts.
  site(30.325 - 89.2 / 110900, 926.15 / 96150 - 81.66, 10, 0.25)
  box(0, -23.25, 5.6, 14.1, 0.01, 0.158, pale)
  for (let i = 0; i < 7; i++) box(0, -17.05 - i * 2.0, 5.6, 0.045, 0.158, 0.17, concrete)
  const brick = 0xb15a39,
    aged = 0x915642,
    trim = 0x49664b,
    sash = 0x76a2a4
  box(0, 0, 12.7, 33, 0.01, 0.21, concrete)
  box(0, -5, 9.14, 20, 0.21, 9.72, aged)
  box(0, 10, 8.66, 10, 0.21, 5.1, aged)
  box(0, 10, 8.85, 10.3, 5.1, 5.28, deck)
  box(0, -15, 9.4, 0.39, 0.21, 10.39, brick)
  box(0, -5, 9.16, 20, 9.72, 9.84, deck)
  for (let i = 0; i < 3; i++) {
    const y = 10.34 - i * 0.25
    for (const s of sides) box(s * 4.5, -11.67 + 6.67 * i, 0.27, 6.69, 9.72, y, aged)
  }
  for (const y of [9.5, 9.68, 10.36]) box(0, -15.19, 9.46, 0.18, y, y + 0.089, aged)
  // Segmental brickwork over the arched doors.
  const arch = (x, z, y, r, rise) =>
    Array.from({ length: 13 }, (_, i) =>
      point(x - r * Math.cos((i * pi) / 12), y + rise * Math.sin((i * pi) / 12), z),
    )
  const dx = 1.02
  box(dx, -15.24, 3.22, 0.16, 0.24, 2.92, red)
  const curve = arch(dx, -15.325, 2.91, 1.61, 1.48)
  cap(curve.toReversed(), red)
  wall(curve, arch(dx, -15.325, 2.91, 1.84, 1.73), aged)
  for (const s of sides) {
    box(dx + s * 1.71, -15.25, 0.22, 0.17, 0.24, 2.94, aged)
    for (let i = 0; i < 3; i++) box(dx + s * (0.31 + 0.49 * i), -15.35, 0.34, 0.064, 1.58, 2.43, glass)
  }
  box(dx, -15.36, 0.048, 0.057, 0.22, 4.37, 0x782b24)
  for (const y of [0.35, 1.47, 2.44]) box(dx, -15.36, 3.2, 0.068, y, y + 0.092, 0x571f1e)
  for (const x of [-3.57, -1.22, 1.22, 3.57]) {
    for (const y of x === 1.22 ? [5.74] : [0.31, 5.74]) {
      const door = y < 1 && Math.abs(x) > 3
      box(x, -15.23, 1.09, 0.14, y, y + 2.89, trim)
      box(x, -15.32, 0.86, 0.06, door ? 2.45 : y + 0.12, y + 2.79, sash)
      box(x, -15.37, 0.9, 0.043, y + 1.36, y + 1.47, trim)
      box(x, -15.32, 1.25, 0.27, y - 0.096, y + 0.04, pale)
      const a = arch(x, -15.36, y + 2.85, 0.56, 0.17)
      cap(a.toReversed(), trim)
      wall(a, arch(x, -15.36, y + 2.85, 0.69, 0.31), aged)
    }
  }
  for (const x of [-2.42, 0, 2.42]) box(x, -15.22, 0.3, 0.11, 9.12, 9.36, gunmetal)
  for (const s of sides)
    for (const z of [-12.58, -7.78, -2.98, 1.82, 7.35, 12.15]) {
      const x = (z < 5 ? 4.57 : 4.33) * s
      for (const y of z < 5 ? [1.02, 5.76] : [1.02]) {
        box(x, z, 0.13, 1.17, y, y + 2.71, trim)
        box(x + s * 0.082, z, 0.057, 0.97, y + 0.09, y + 2.58, sash)
        box(x + s * 0.131, z, 0.06, 1.06, y + 1.27, y + 1.37, trim)
        box(x + s * 0.11, z, 0.25, 1.34, y - 0.096, y + 0.04, pale)
      }
    }
  for (const s of sides) {
    disk(5.6 * s, -16, 0.105, 0.21, 3.91, gunmetal, 7)
    for (const x of [-0.38, 0.38]) {
      beam([5.6 * s, 3.31, -16], [5.6 * s + x, 3.84, -16], 0.11, 0.11, gunmetal)
      disk(5.6 * s + x, -16, 0.2, 3.81, 4.25, amber, 7)
      disk(5.6 * s + x, -16, 0.25, 4.25, 4.37, gunmetal, 7)
    }
  }
}

export function addBayRiverfront(kit) {
  destroyer(kit)
  pier(kit)
  catherine(kit)
  station(kit)
}
