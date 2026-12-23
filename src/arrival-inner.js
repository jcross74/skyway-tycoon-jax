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

// The 1927 theatre kept its Park Street marquee when FIVE opened in 2025.
// https://fivejax.com/ and https://www.visitjacksonville.com/directory/five/
function five(k) {
  const brick=0x994f39, cast=0xedd9ae, metal=0x222528, wine=0x9b3027
  k.box(0,-2,31,29,0,13.82,brick)
  k.box(0,-2,31.64,29.7,13.82,14.16,cast)
  k.box(0,-2,30.52,28.5,14.15,14.21,slate)
  k.box(0,11.95,31,.92,14.12,14.77,brick)
  k.box(0,11.95,31.4,1.2,14.74,14.98,cast)
  for(const x of [-9.2,7.8]) {
    k.box(x,-6,5,4.3,14.18,15.6,0xb0b0a7)
    for(const s of both)k.disk(x+s*1.2,-6,.97,15.6,15.78,metal,14)
  }
  for(const y of [5.06,9.16,13.45])k.box(0,12.58,31.45,.6,y,y+.29,cast)
  for (let i = -3; i <= 3; i++) {
    const x=i*4.36
    // Cast-stone reveals, recessed double-hung windows and brick piers.
    k.box(x,12.63,4.1,.31,.18,4.98,metal)
    for(const s of both){
      k.box(x+1.02*s,12.81,1.91,.07,.58,3.69,0x336070)
      k.box(x+1.02*s,12.81,1.91,.07,3.8,4.71,0x76a2a4)
      k.box(x+s*.27,12.95,.06,.14,1.12,1.99,cast)
    }
    k.box(x+2.17,12.76,.36,.84,.15,13.47,brick)
    k.box(x+2.17,12.76,.64,.89,.15,1.03,cast)
    for (const y of [5.99,10.01]){
      k.box(x,12.72,3.14,.66,y-.21,y+.01,cast)
      k.box(x,12.55,2.83,.17,y,y+2.75,metal)
      for(const side of both)for(const j of [0,1]) k.box(x+side*.68,12.66,1.19,.1,y+.1+j*1.33,y+1.3+j*1.33,j?0x669894:0x356176)
      for(const side of both)k.box(x+side*1.47,12.74,.19,.49,y,y+2.72,cast)
      k.box(x,12.79,3.12,.63,y+2.66,y+2.84,cast)
    }
  }
  // A projecting changeable letter board, three rows of incandescent
  // lamps under the valance and an illuminated 5 on each return.
  k.box(0,14.68,11.7,4.4,4.04,6.78,metal)
  k.box(0,14.68,11.98,4.57,4.21,6.64,wine)
  k.box(0,14.68,12.14,4.67,6.57,6.78,cast)
  k.box(0,14.68,11.83,4.73,4.63,6.32,0xffe690)
  k.sign('FREE HIGH FIVES GIVEN HERE',0,5.46,17.1,11.78,1.69,0,metal,0xffefce)
  for(const side of both){
    k.sign('5',side*6.01,5.45,14.91,2.5,2.21,side*Math.PI/2,white,metal)
    k.beam([side*4.38,6.77,16.6],[side*4.38,9.62,12.54],.069,.071,metal)
    k.box(side*6.59,12.97,1.92,.28,.86,3.46,metal)
    k.box(side*6.59,13.19,1.8,.21,1,3.32,side>0?wine:0x29706e)
    k.sign('FIVE',side*6.59,2.83,13.31,1.54,.5,0,0xffefd7)
    for(let i=0;i<4;i++)k.box(side*6.59,13.32,1.25-i*.11,.07,1.21+i*.31,1.29+i*.31,gold)
    k.lamp(3.5*side,3.91,15.4,0xffc974)
  }
  for(let j=0;j<3;j++)for(let i=-13;i<=13;i++){
    k.box(i*.43,16.91,.15,.15,4.08+j*.16,4.20+j*.16,0xffe690)
  }
  k.box(0,14.78,31,4.5,0,.2,0xccc7b9)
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
    place('Riverside Arts Market', -1503, 995, 92, 77, 7, .40),
    place('Cummer Museum of Art and Gardens', -1568, 1106, 120, 135, 15, -1.19),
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
    place('St. Johns Avenue shops', -4237, 3106, 53, 23, 9, -.79),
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
