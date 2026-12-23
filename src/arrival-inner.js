// Riverside, Avondale, Springfield and the west end of downtown. Model centres
// follow the local street grid and the footprints in geo.json. See STATION-GUIDE.md.
const cream = 0xffeed1, white = 0xfffbee, gold = 0xffbf38, ink = 0x203756
const glass = 0x36627b, turquoise = 0x48baba, tile = 0xb94d34, slate = 0x395967
const leaf = 0x347557, lawn = 0x86c267, red = 0xd53736, sand = 0xe5c89d
const both = [-1, 1]

// A low hip and a steep gable use the same four slopes. The ridge runs along z.
function roof(k, x, z, width, depth, y, rise, color, hip = 0.65) {
  const corners = (w, d, top) => [[w,d],[-w,d],[-w,-d],[w,-d]]
    .map(([u,v]) => k.point(x + u / 2, top, z + v / 2))
  const ridge = corners(.12, depth * hip, y + rise)
  k.wall(corners(width, depth, y), ridge, color)
  k.cap(ridge, color)
}

function arch(k, x, z, base, radius, tint) {
  for (let i = 0; i < 10; i++) {
    const p = t => [x + radius * Math.cos(t * Math.PI / 10), base + radius * Math.sin(t * Math.PI / 10), z]
    k.beam(p(i), p(i + 1), .56, .62, tint)
  }
}

function bench(k, x, z) {
  for (const s of both) k.box(x + s * 1.5, z, .3, 1, .1, 1, ink)
  k.box(x, z, 4, 1, .9, 1.12, tile)
  k.box(x, z - .44, 4, .2, 1.12, 1.9, tile)
}

function market(k) {
  // The last row of tents spills out from under the Fuller Warren deck.
  k.terrace(0, 0, 72, 29, 4, 0, .04, .18, sand)
  for (const side of both) for (let i = -4; i <= 4; i++) {
    const x = i * 7.2, z = side * 8
    const color = [white, turquoise, white, gold, white, tile][(i + 5 + side) % 6]
    for (const s of both) k.box(x + s * 3, z, .24, .24, .2, 3.65, slate)
    k.box(x, z - side * 1.8, 5, 1.7, .23, 1.6, color)
    k.box(x, z, 7, 7, 3.3, 3.9, color)
    roof(k, x, z, 7, 7, 3.9, 2, color, .02)
  }
  for (const s of both) k.box(s * 10, 13, .6, .6, .2, 6.85, slate)
  k.sign('RIVERSIDE ARTS MARKET', 0, 5.7, 13.4, 21, 2.5, 0, white, 0x007c7b)
}

function cummer(k) {
  // Italian Garden. The long pools flank the lawn and lead to the riverside arcade.
  // https://www.cummermuseum.org/cummer-museum-gardens/
  k.box(0, 0, 94, 80, 0, .27, lawn)
  k.box(0, -19, 90, 33, .27, 9, cream)
  for (const s of both) {
    k.box(33 * s, -18, 21, 36, .3, 11, 0xdba472)
    k.box(33 * s, -18, 22, 37, 11, 11.5, white)
    k.box(33 * s, -18, 20, 35, 11.5, 11.68, sand)
    k.box(16 * s, 17, 11, 33, .3, .49, sand)
    k.box(16 * s, 17, 7, 29, .49, .62, white)
    k.box(16 * s, 17, 6, 28, .62, .68, turquoise)
    k.box(24 * s, 17, 2, 29, .28, 1.7, leaf)
    for (let i = 0; i < 5; i++) {
      const z = 4 + i * 6.4
      k.disk(28 * s, z, 1.7, .25, 6, leaf, 7)
      roof(k, 28 * s, z, 3, 3, 6, 5, leaf, .01)
    }
    k.tree(s * 39, 12, 14)
    k.palm(s * 36, 33, .25, 10)
  }
  k.facade(36, 38, .27, 8, 2, glass, white, { z: -18 })
  k.box(0, -18, 38, 40, 8.4, 9.5, cream)
  k.sign('CUMMER', 0, 6.1, 1.05, 21, 3.2, 0, white, ink)
  k.disk(0, 21, 5, .32, 1.25, white)
  k.disk(0, 21, 4.4, 1.25, 1.32, turquoise)
  k.disk(0, 21, .85, 1.3, 4, cream)
  for (let i = -2; i <= 2; i++) {
    k.box(i * 7, 35, .85, 1.5, .25, 4, cream)
    if (i < 2) arch(k, 3.5 + i * 7, 35, 4, 3.5, cream)
  }
}

function riverside(k) {
  k.terrace(0, 0, 87, 59, 24, 0, 0, .34, cream)
  k.terrace(0, 0, 80, 52, 21, 0, .34, .1, lawn)
  k.terrace(0, 0, 65, 36, 16, 0, .44, .13, 0x53b8c5)
  for (const s of both) {
    for (let j = -2; j <= 2; j++) k.tree(j * 15, s * (31 - j * j * 1.3), 10 + (j + 2) % 3)
    bench(k, s * 18, 21)
  }
  // Stone bridge, with a slight camber and a pair of raised parapets.
  for (const s of both) {
    k.beam([9, 1, 21 * s], [9, 4, 0], 6, 1.1, sand)
    for (const x of [6.3, 11.7]) k.beam([x, 2.2, 21 * s], [x, 5.2, 0], .55, 1.4, cream)
  }
  for (let i = 0; i < 6; i++) {
    const x = -18 + i * 3, z = (i % 3) * 2
    k.box(x, z, 1.7, .87, .56, 1.2, white)
    k.disk(x + .6, z, .41, 1.1, 1.72, leaf, 6)
    k.box(x + 1, z, .45, .4, 1.31, 1.47, gold)
  }
}

function five(k) {
  k.box(0, -2, 31, 29, 0, 12, 0xbf754c)
  k.box(0, -2, 32, 30, 12, 12.6, cream)
  k.box(0, -2, 30, 28, 12.6, 12.8, slate)
  for (let i = -3; i <= 3; i++) {
    k.box(i * 4.35, 12.58, 2.8, .24, 7.6, 10.9, glass)
    k.box(i * 4.35, 12.6, 3.66, .5, .3, 4.5, ink)
    k.box(i * 4.35, 12.75, 3.5, .45, 7.25, 7.6, sand)
  }
  k.box(0, 14.4, 17, 5.5, 4.5, 7.45, red)
  k.sign('LIVE MUSIC', 0, 5.96, 17.24, 16, 2.1, 0, ink, cream)
  for (let i = -8; i <= 8; i++) k.box(i, 17.22, .28, .16, 4.57, 4.84, 0xffe690)
  k.box(0, 13, 4.2, 2.2, 7.4, 19, ink)
  for (const s of both) k.box(1.95 * s, 14.2, .3, .35, 7.4, 19, 0x41d6da)
  for (let i = 0; i < 4; i++) k.sign('FIVE'[i], 0, 17.3 - i * 2.54, 14.2, 3.2, 2.6, 0, gold)
  k.lamp(0, 4.25, 15, 0xffc973)
}

function church(k, spanish) {
  // Good Shepherd's tall Gothic window contrasts with the low tiled tower
  // of Addison Mizner's Riverside Baptist. https://jaxhistory.org/riverside_baptist_church/
  const masonry = spanish ? 0xeac389 : 0xc2a688
  const color = spanish ? tile : slate
  k.box(0, 0, 20, 45, 0, 14, masonry)
  roof(k, 0, 0, 22, 47, 14, spanish ? 4 : 11, color, .98)
  for (const s of both) {
    k.box(14 * s, -7, 11, 18, 0, 10, masonry)
    roof(k, 14 * s, -7, 12, 19, 10, 5, color)
    for (const z of [-20, 5, 11, 17]) {
      k.box(10 * s, z, 1.6, 1, 0, 13.5, cream)
      k.box(10.1 * s, z + 2.6, .45, 2.4, 4, 12, glass)
    }
    for (const x of [5, 9]) k.box(s * x, 22.7, 1, 1.2, 0, 14.8, cream)
    k.palm(s * 15, 20, 0, 13)
  }
  if (spanish) {
    k.box(0, -7, 17, 17, 12, 23, masonry)
    k.box(0, -7, 18, 18, 22.8, 23.8, cream)
    roof(k, 0, -7, 19, 19, 23.8, 3.5, tile, .14)
    for (let n = -2; n <= 2; n++) k.box(n * 2.85, 1.6, 1.55, .3, 18, 22, ink)
  }
  k.box(0, 22.63, 6, .44, .4, 11.3, glass)
  for (const x of [-2, 0, 2]) k.box(x, 22.92, .28, .36, 3, 11.7, cream)
  arch(k, 0, 23, 11, 3.2, cream)
  for (let i = 0; i < 4; i++) k.box(0, 26 - .7 * i, 9, 1, 0, .26 + i * .31, cream)
  k.box(0, 23, 4, .9, 1.2, 5.24, ink)
  arch(k, 0, 23.4, 4.75, 2.3, cream)
  k.box(0, 20, .42, .5, spanish ? 17 : 24, spanish ? 21 : 28, gold)
  k.box(0, 20, 2.5, .5, spanish ? 19.8 : 26.8, spanish ? 20.22 : 27.22, gold)
}

function dining(k) {
  k.shops(0, -4, 43, 14, 'KING STREET', 0xb23f31)
  for (const x of [-16,-8,8,16]) {
    k.disk(x, 8, .26, 0, 3.45, slate, 5)
    k.disk(x, 8, 1.55, 1.2, 1.45, cream, 8)
    k.disk(x, 8, 2.68, 3.4, 3.7, x > 0 ? turquoise : gold, 8)
    for (const s of both) k.box(x + s * 2, 8, 1, 1, 0, 1, tile)
  }
}

function hospital(k, uf) {
  const accent = uf ? 0x174488 : 0x007674
  const h = uf ? 53 : 43
  k.facade(88, 27, 0, h, uf ? 12 : 10, uf ? glass : 0x427689, cream, { z: -10, band: .54 })
  for (const s of both) {
    k.facade(21, 65, 0, h * .56, 6, glass, cream, { x: s * 36, z: -4, band: .53 })
    k.box(s * 31, -10, 6.8, 29, 0, h + 1, uf ? sand : cream)
    k.box(s * 22, -10, 10, 15, h + .31, h + 2.75, slate)
    k.palm(s * 19, 29, .4, 10)
  }
  k.facade(47, 21, 0, 12, 3, 0x609cab, white, { z: 12 })
  k.terrace(0, 27, 30, 14, 5, 0, 5, 1.1, accent)
  for (const x of [-11, 11]) k.disk(x, 31, .65, 0, 5, white)
  k.box(0, 3.75, 46, .8, h - 7, h + .2, accent)
  k.sign(uf ? 'UF HEALTH' : 'ST. VINCENT’S', 0, h - 3.4, 4.24, 40, 6, 0, white, accent)
  for (const s of both) k.box(0, 22.7, s > 0 ? 6 : 1.7, .6, s > 0 ? 8 : 5.85, s > 0 ? 9.7 : 11.85, red)
  k.lamp(0, 4.55, 30, 0xfff0c9)
}

function proton(k) {
  k.box(0, -5, 81, 42, 0, 14, 0xcf9b77)
  k.box(0, -5, 82, 43, 14, 14.6, white)
  for (let i = -2; i <= 2; i++) {
    k.box(i * 14, -8, 10, 18, 14.61, 16.7, 0x99a5a6)
    for (const y of [2, 8]) k.box(i * 14, 16.1, 12, .38, y, y + 3, glass)
  }
  k.terrace(-12, 15, 26, 23, 11, 0, 0, 17, 0x286e88)
  for (const h of [5, 11, 17]) k.terrace(-12, 15, 28, 25, 12, 0, h, 1, white)
  k.box(10, 20, 28, 11, 4.8, 5.8, cream)
  k.sign('PROTON THERAPY', 14, 13, 16.2, 29, 3, 0, white, 0x174488)
  for (const x of [4, 21]) k.disk(x, 23, .5, 0, 5, slate, 8)
}

function willow(k) {
  k.box(0, 0, 84, 25, .08, .3, lawn)
  k.box(0, 0, 84, 9, .3, .34, sand)
  k.box(0, 0, 84, 7, .34, .42, turquoise)
  for (const s of both) {
    k.walk(-42, 7 * s, 42, 7 * s, 2.6, .49, cream)
    for (const x of [-33, -21, -10, 12, 26, 36]) k.tree(x, 10 * s, 9 + Math.cos(x) * 3)
    k.beam([-3 * s, 1.6, -7], [-3 * s, 1.6, 7], .5, .6, tile)
    for (const z of [-6, -2, 2, 6]) k.box(-3 * s, z, .42, .42, .7, 2.2, tile)
  }
  k.box(0, 0, 6, 14, .5, .95, sand)
}

function roses(k) {
  // The Rose Society's two timber-edged beds sit across from Willowbranch Park.
  k.terrace(0, 0, 36, 28, 4, 0, 0, .29, lawn)
  k.walk(0, -14, 0, 14, 4, .38, sand)
  for (const s of both) {
    k.box(s * 8, 0, 9, 17, .29, .95, 0x895737)
    k.box(s * 8, 0, 8, 16, .95, 1.47, leaf)
    for (let i = 0; i < 5; i++) for (const j of [-1, 0, 1]) {
      const color = [red, 0xf78278, 0xffdfa1][(i + j + 1) % 3]
      k.disk(s * 8 + j * 2.4, 3 * (i - 2), 1.08, 1.47, 2 + .33 * Math.sin(i + j), color, 6)
    }
    k.tree(s * 14, -10, 10)
  }
  bench(k, 0, -11)
  k.sign('ROSE GARDEN', 0, 1.75, 12, 9, 1.7, 0, cream, leaf)
  for (const x of [-3.8, 3.8]) k.box(x, 11.82, .33, .34, .2, 2.4, tile)
}

function adams(k) {
  // Triangular pocket park where Oak meets Edgewood.
  k.cap([[-19, 0], [18, -9], [-3, 15]].map(([x,z]) => k.point(x, .31, z)), lawn)
  k.walk(-14, 1, 12, -5, 2, .45, cream)
  k.walk(-3, 10, 12, -5, 2, .46, cream)
  k.tree(-9, 3, 12)
  k.tree(5, -4, 8)
  bench(k, -2, 3)
  k.box(-3, 7, 5, 1.5, 0, 2.1, sand)
  k.sign('ADAMS PARK', -3, 1.26, 7.84, 4.7, 1, 0, cream, leaf)
}

function boone(k) {
  k.terrace(0, 0, 71, 55, 16, 0, 0, .3, lawn)
  k.terrace(0, 0, 50, 38, 14, 0, .3, .14, sand)
  for (const s of both) {
    for (const x of [-24, -15, 0, 15, 24]) k.tree(x, s * (25 - x * x / 80), 14 + x % 6)
    const x = 9 * s
    for (const i of both) for (const j of both) k.box(x + 3*i, 3*j, .57, .57, .43, 6.5, slate)
    k.box(x, 0, 7, 7, 3, 3.5, tile)
    roof(k, x, 0, 8, 8, 6.45, 3, s < 0 ? turquoise : red, .1)
    k.beam([x, 3.4, 3], [x, .62, 12], 2.7, .52, gold)
    k.beam([-9, 5, 2*s], [9, 5, 2*s], .2, .22, slate)
    bench(k, 20 * s, 4)
  }
  for (let x = -6; x <= 6; x++) k.box(x, 0, .84, 4, 2.96, 3.33, 0x926041)
}

function trolley(k) {
  k.box(0, 0, 35, 8, .18, .48, 0xc99878)
  for (let x = -15; x <= 15; x += 1.75) k.box(x, 0, .79, 5, .48, .59, 0x67462f)
  for (const s of both) k.box(0, s * 1.25, 32, .43, .59, .94, slate)
  for (const x of [-4, 4]) k.box(x, -3, .42, .42, .36, 4.15, ink)
  k.sign('MAIN STREET TROLLEY', 0, 3.16, -2.75, 11, 2.3, 0, cream, leaf)
}

function discGolf(k) {
  // Yellow bands, hanging chains and a catching basket on each raised target.
  k.terrace(0, 0, 57, 28, 12, 0, 0, .26, lawn)
  for (const x of [-21, 0, 21]) {
    const z = x ? 5 : -6
    k.disk(x, z, .22, .26, 4, slate, 8)
    k.disk(x, z, 1.7, 1.2, 1.8, slate, 12)
    k.disk(x, z, 1.5, 3.75, 4.4, gold, 12)
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4
      const p = (h, r) => [x + r * Math.cos(a), h, z + r * Math.sin(a)]
      k.beam(p(1.8, .62), p(3.78, 1.3), .12, .11, white)
    }
    k.tree(x + 4, -z * 1.55, 9)
  }
}

function historicHomes(k) {
  for (const [index, color] of [0x97bbbc, 0xffcd7a, 0xee9977, 0xaec99c].entries()) {
    const x = (index - 1.5) * 20
    const height = index === 1 ? 5.1 : 8.6
    k.box(x, 0, 13, 14, .1, height, color)
    roof(k, x, 0, 14, 15, height, index === 2 ? 5 : 3.4, index % 2 ? slate : tile, .94)
    k.box(x + 4, -4, 1.4, 1.4, height, height + 3.4, tile)
    k.box(x, 8.7, 14, 4, .12, .9, cream)
    k.beam([x, 5.05, 7], [x, 4.28, 11], 14, .51, slate)
    for (const t of [-6, -2, 2, 6]) k.box(x + t, 10, .49, .49, .9, 4.56, white)
    for (const s of both) {
      for (let y = 1.4; y < height - 2; y += 4) {
        k.box(x + s * 4, 7, 2.6, .32, y, y + 2.45, white)
        k.box(x + s * 4, 7.2, 2, .17, y + .2, y + 2.25, glass)
      }
      k.box(x + s * 4, 10, 4, .26, 1.74, 2.04, white)
    }
    k.box(x, 7, 1.9, .36, .92, 3.8, ink)
    k.walk(x, 10.7, x, 14, 2.2)
    k.tree(x - 9, 4, 9 + index)
  }
}

function kluthoHouse(k) {
  // Low-pitched Prairie roof, deep eaves, horizontal bands and broad piers.
  k.box(0, 0, 19, 13, 0, 8, sand)
  for (const y of [1, 4.6]) {
    k.box(0, 0, 19.35, 13.4, y, y + 2.3, glass)
    k.box(0, 0, 19.7, 13.8, y + 2.3, y + 2.76, cream)
  }
  for (const x of [-8.9, -3, 3, 8.9]) k.box(x, 0, 1.4, 13.7, .2, 8, 0xb76645)
  k.box(0, 0, 23, 17, 7.72, 8.38, slate)
  k.block(23, 17, 8.38, 10.5, 0x5a6c64, { scale: .34 })
  k.box(-5, -3, 3, 2.3, 8.45, 11.9, tile)
  k.box(0, 8, 14, 4, .15, .86, sand)
  for (const x of [-5, 5]) k.box(x, 9, 1.25, 1.3, .85, 4, tile)
  k.box(0, 8, 15, 5, 3.92, 4.54, slate)
  k.palm(10, 8, 0, 9)
}

function strings(k) {
  // Former service station on Main Street, with tanks behind the glass.
  k.box(0, -2, 28, 15, 0, 7.75, 0xb56940)
  k.box(0, -2, 29, 16, 7.75, 8.26, cream)
  for (let i = -2; i <= 2; i++) {
    k.box(i * 5.4, 5.52, 4.9, .18, .26, 5.1, glass)
    for (const y of [1.4, 2.6, 3.8]) k.box(i * 5.4, 5.67, 4.9, .13, y, y + .15, slate)
  }
  for (const x of [-8, 8]) k.box(x, 10, .55, .55, .17, 4.5, ink)
  k.box(0, 8, 19, 6.7, 4.44, 5, gold)
  k.sign('STRINGS SPORTS BREWERY', 0, 6.51, 5.68, 23, 2.15, 0, cream, ink)
  for (const x of [-10,-5,0]) {
    k.disk(x, -12, 2, 0, 8.4, 0x9faeaf, 10)
    k.disk(x, -12, 1.78, 8.4, 8.86, white, 10)
  }
}

function school(k) {
  k.hall(0, -5, 110, 31, 11, '', ink, 0xc98562)
  for (const s of both) {
    k.hall(s * 46, .2, 25, 71, 13, '', 0xb45b41)
    for (const x of [17, 27, 38]) k.palm(s * x, 41, .32, 11)
    k.box(s * 16, 21, 6, 24, 0, 18, tile)
  }
  k.terrace(0, 13, 34, 36, 16, 0, 0, 15, glass)
  for (const h of [5, 10, 15]) k.terrace(0, 13, 36, 38, 17, 0, h, 1.1, white)
  k.box(0, 31, 31, 4, 9.5, 13, ink)
  k.sign('LaVILLA SCHOOL OF THE ARTS', 0, 11.25, 33.12, 30, 3.18, 0, white)
  for (const x of [-9, -3, 3, 9]) k.disk(x, 32, .62, 0, 9.5, white, 8)
  k.walk(0, 31, 0, 45, 16)
}

function trail(k) {
  k.walk(-31, 0, 31, 0, 7, .37, cream)
  k.walk(-31, 0, 31, 0, 6, .49, slate)
  for (let x = -29; x < 30; x += 5) k.box(x, 0, 2.7, .19, .56, .6, gold)
  for (const s of both) {
    k.tree(s * 18, 7, 10)
    k.box(10, 4.2 * s, .59, .59, 0, 4.1, leaf)
    bench(k, s * 8, -6)
  }
  k.box(10, 0, .8, 10, 4, 5.9, leaf)
  k.sign('S-LINE TRAIL', 10.47, 4.95, 0, 9, 1.73, Math.PI / 2, cream, leaf)
}

// Building A contains both venues. The entry canopies and exhibition panels
// attach to the State Street wing in campuses.js, sharing its local axes.
function buildingA(u, name, label, accent) {
  const a = .246, x = 25 + u * Math.cos(a) - 48 * Math.sin(a)
  const z = -1090 + u * Math.sin(a) + 48 * Math.cos(a)
  return place(name, x, z, 36, 28, 15, a, k => {
    k.box(0, 6.6, 34, 1.2, 5.6, 9.2, accent)
    k.sign('FSCJ ' + label, 0, 7.4, 7.31, 33, 3.2, 0, white, accent)
    k.box(0, 8.4, 26, 5, 5.2, 5.8, cream)
    for (const side of both) {
      k.box(11 * side, 10, .5, .5, .36, 5.2, slate)
      k.box(7 * side, 6.2, 3, .32, .56, 4.82, ink)
      for (let i = 0; i < 3; i++) k.box(7 * side, 6.41, 2.5 - i * .42, .16, .9 + i * 1.23, 2 + i * 1.23, [accent, gold, turquoise][i])
    }
  }, 0)
}

function place(name, x, z, w, d, h, angle = 0, draw, r) {
  return { name, x, z, w, d, h, angle, draw, r }
}

export const inner = {
  brooklyn: [
    place('Winston Family YMCA', -1094, 421, 76, 72, 19, -.63),
    place('Northbank Riverwalk', -1050, 473, 140, 26, 10, -.63),
  ],
  arts: [
    place('Riverside Arts Market', -1500, 1004, 74, 30, 7, .41, market),
    place('Cummer Museum of Art and Gardens', -1591, 1097, 96, 81, 15, -1.19, cummer),
  ],
  fivepoints: [
    place('Riverside Park', -2041, 938, 98, 78, 13, .38, riverside),
    place('Five on Park Street', -2031, 1136, 33, 36, 19, -1.19, five),
  ],
  memorial: [
    place('Memorial Park riverfront', -1852, 1656, 163, 44, 15, -.25),
    place('Statue of Life', -1853, 1650, 24, 24, 15, -.25),
  ],
  stockton: [
    place('Church of the Good Shepherd', -2810, 1374, 49, 55, 28, -.25, k => church(k, false)),
  ],
  parkking: [
    place('Riverside Baptist Church', -3176, 1618, 49, 55, 28, 2.56, k => church(k, true)),
    place('King Street restaurants', -3281, 1470, 45, 23, 9, 1.01, dining),
  ],
  vincent: [
    place('St. Vincent’s Riverside', -2877, 1984, 99, 77, 46, .99, k => hospital(k, false)),
    place('King Street medical offices', -2930, 1912, 32, 37, 21, 1.01, k => k.hall(0, -2, 26, 29, 20, 'MEDICAL OFFICES'), 39),
  ],
  willow: [
    place('Willow Branch Park', -3618, 2186, 85, 32, 12, .72, willow, 15),
    place('Willow Branch Rose Garden', -3663, 2051, 39, 31, 10, .73, roses),
  ],
  edgewood: [
    place('Adams Park', -4091, 2839, 38, 30, 12, 0, adams, 11),
    place('St. Johns Avenue shops', -4237, 3106, 53, 23, 9, -.79, k => k.shops(0, 0, 52, 22, 'AVONDALE')),
  ],
  avondale: [
    place('Boone Park', -4618, 3328, 80, 70, 18, .77, boone),
    place('St. Johns Avenue cafés', -4286, 3234, 64, 30, 12, 2.34),
  ],
  klutho: [
    place('Klutho Park trolley tracks', -5, -1602, 38, 11, 5, .26, trolley, 0),
    place('Springfield disc golf course', -12, -1640, 60, 33, 10, -.15, discGolf, 0),
  ],
  main: [
    place('West Fourth Street homes', 295, -1758, 84, 30, 14, .09, historicHomes),
  ],
  eighth: [
    place('Henry John Klutho House', 481, -2403, 28, 25, 12, .09, kluthoHouse),
    place('Strings Sports Brewery', 557, -2421, 30, 29, 9, -1.48, strings),
  ],
  health: [
    place('UF Health Jacksonville', -448, -2605, 99, 77, 56, -.13, k => hospital(k, true)),
    place('Proton Therapy Institute', -294, -2697, 86, 58, 18, -.03, proton),
  ],
  ritz: [
    place('Ritz Theatre and Museum', -663, -1100, 57, 62, 23, 1.82),
    place('LaVilla School of the Arts', -655, -838, 122, 95, 18, 1.82, school),
  ],
  waters: [
    place('Centennial Hall Library', -2379, -2108, 60, 43, 17, 0, k => {
      k.box(0, 11.8, 5.8, .35, 5.45, 6.88, ink)
      k.sign('LIBRARY', 0, 6.17, 12.01, 5.7, 1.32, 0, cream, ink)
    }, 0),
  ],
  durkee: [
    place('S-Line Rail Trail', -1292, -1717, 64, 23, 11, -1.31, trail, 0),
    place('J. P. Small Memorial Stadium', -1427, -2388, 160, 157, 16, .785),
  ],
  'fscj-downtown': [
    buildingA(-20, 'Downtown Campus gallery', 'ART GALLERY', 0x18665e),
    buildingA(72, 'Downtown Campus auditorium', 'AUDITORIUM', 0x1c4469),
  ],
}
