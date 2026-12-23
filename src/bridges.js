import { BoxGeometry, Color, InstancedMesh, Matrix4, MeshLambertMaterial, Vector3 } from 'three'
import { installBridgeLights } from './bridgeLights.js'
import { acostaNorth, acostaSouth } from './acosta.js'
import { laneCenter } from './guideways.js'
export { updateBridgeLights, paintBridgeLights } from './bridgeLights.js'

// Local coordinates on each straight span run across, up from the roadway,
// then forward in meters. Survey points follow the centerlines in geo.json.
const both = [-1, 1]
const stone = 0xd8c6a3,
  ivory = 0xfff6dc,
  steel = 0x315973,
  asphalt = 0x77999d
const blue = 0x11558d,
  azure = 0x2b9ab8,
  gold = 0xffb936,
  white = 0xfffcf1

export function addBridges(scene, geo) {
  const geometry = new BoxGeometry()
  const material = new MeshLambertMaterial()
  const pieces = []
  const roads = []
  const lamps = []
  const up = new Vector3(0, 1, 0)
  const color = new Color()

  // Instance the deck, truss members and details together. Separate the
  // outlying bridges so zooming into downtown culls the two eastern crossings.
  function batch(name) {
    if (!scene) return
    const mesh = new InstancedMesh(geometry, material, pieces.length)
    pieces.forEach(([matrix, tint], i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, color.setHex(tint))
    })
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
    pieces.length = 0
  }

  function span([ax, az, h], [bx, bz, endH]) {
    const length = Math.hypot(bx - ax, bz - az)
    const dx = (bx - ax) / length,
      dz = (bz - az) / length
    const along = new Vector3(dx, 0, dz)
    const elevation = (z) => h + ((endH - h) * z) / length
    const point = ([x, y, z]) => new Vector3(ax + dz * x + dx * z, elevation(z) + y, az - dx * x + dz * z)

    function beam(from, to, width, height, tint) {
      if (!scene) return
      const a = point(from),
        b = point(to)
      const vertical = from[0] === to[0] && from[2] === to[2]
      const matrix = new Matrix4().lookAt(b, a, vertical ? along : up)
      matrix.scale(new Vector3(width, height, a.distanceTo(b)))
      matrix.setPosition(a.lerp(b, 0.5))
      pieces.push([matrix, tint])
    }
    function box(x, y, z, width, height, depth, tint) {
      beam([x, y, z - depth / 2], [x, y, z + depth / 2], width, height, tint)
    }
    function light(from, to, size, key) {
      lamps.push({ a: point(from), b: point(to), size, key })
    }
    function beacon(x, y, z, key, size = 1.35) {
      light([x, y, z - 0.5], [x, y, z + 0.5], size, key)
    }
    function pier(z, width) {
      const height = elevation(z)
      if (height < 6) return
      box(0, 1 - height, z, width + 4, 3.5, 13, stone)
      for (const side of both) {
        box(side * width * 0.29, -height / 2, z, 5.5, height - 3, 6.5, ivory)
      }
      box(0, -4, z, width, 4, 9.5, stone)
    }
    return { box, beam, pier, length, light, beacon, elevation, point }
  }

  function sidewalk({ box, beam, length }, side, edge, width) {
    const rail = side * (edge + width - 0.2)
    box(side * (edge + width / 2), -0.35, length / 2, width, 0.95, length, stone)
    for (const y of [0.65, 1.55]) box(rail, y, length / 2, 0.24, 0.24, length, steel)
    for (let z = 1; z < length; z += 7) {
      box(rail, 0.8, z, 0.25, 1.6, 0.26, steel)
      beam([side * (edge - 1), -3, z], [rail, -0.68, z], 0.59, 0.48, stone)
    }
  }

  function streetlights({ box, beam, length, light }, side, edge) {
    const n = Math.ceil(length / 68)
    for (let i = 0; i < n; i++) {
      const z = (length * (i + 0.5)) / n,
        x = side * (edge - 0.78)
      box(x, 5, z, 0.39, 9, 0.39, steel)
      beam([x, 9.1, z], [x - side * 2.8, 10.8, z], 0.33, 0.33, steel)
      box(x - side * 3.3, 10.8, z, 2.1, 0.56, 0.87, ivory)
      light([x - side * 2.5, 10.68, z], [x - side * 4, 10.68, z], 0.93, 'pearl')
    }
  }

  function road(a, b, width, lanes, singleDirection = false, name) {
    const deck = span(a, b)
    const { box, length } = deck
    const lane = (width - 4) / lanes
    box(0, -2.6, length / 2, width - 3, 3, length, stone)
    box(0, -0.8, length / 2, width, 1.6, length, asphalt)
    for (const side of both) {
      box(side * (width / 2 - 0.75), 0, length / 2, 1.5, 3, length, ivory)
      box(side * (width / 2 - 2), 0.15, length / 2, 0.55, 0.25, length, white)
    }
    for (let n = 1; n < lanes; n++) {
      const x = (n - lanes / 2) * lane
      if (x === 0 && !singleDirection) box(0, 0.25, length / 2, 1, 0.5, length, gold)
      else for (let z = 9; z < length - 3; z += 18) box(x, 0.15, z, 0.55, 0.25, 6.5, ivory)
    }
    roads.push({ a, b, width, lanes, singleDirection, length, name })
    return deck
  }

  function viaduct(path, width, lanes, singleDirection, spacing = 78) {
    for (let i = 1; i < path.length; i++) {
      const deck = road(path[i - 1], path[i], width, lanes, singleDirection)
      const { pier, length, box } = deck
      const count = Math.max(1, Math.round(length / spacing))
      for (let j = 0; j < count; j++) pier(((j + 0.5) * length) / count, width)
      if (singleDirection) {
        const side = path[0][0] < -600 ? -1 : 1
        sidewalk(deck, side, width / 2, 2.8)
        streetlights(deck, side, width / 2)
      } else {
        streetlights(deck, 1, width / 2)
        if (lanes === 8) {
          sidewalk(deck, -1, width / 2, 4.3)
          box(0, 0.65, length / 2, 1.3, 1.6, length, ivory)
        }
      }
      for (const side of both) box(side * (width / 2 - 1.6), -3.8, length / 2, 1.2, 1.1, length, 0x829aab)
    }
  }

  // Polygonal Warren through trusses. Braces weave between the upper and
  // lower chords. Cross beams over the roadway read from a top-down camera.
  function truss({ beam, box, light }, from, to, width, top, panels, tint, trim, size, illumination) {
    const half = width / 2
    const step = (to - from) / panels
    for (let n = 0; n <= panels; n++) {
      const z = from + n * step,
        y = top(n / panels)
      box(0, y, z, width + size, size, size, tint)
      if (n === panels) break
      const next = top((n + 1) / panels)
      const sign = n % 2 ? -1 : 1
      beam([sign * half, y, z], [-sign * half, next, z + step], size * 0.62, size * 0.62, trim)
      for (const x of [-half, half]) {
        beam([x, y, z], [x, next, z + step], size, size, tint)
        beam([x, n % 2 ? y : 1, z], [x, n % 2 ? 1 : next, z + step], size * 0.71, size * 0.71, tint)
        box(x, y, z, size * 1.17, size * 1.35, size * 1.5, tint)
        beam([x, 0, z], [x, y, z], size * 0.39, size * 0.43, trim)
        if (illumination)
          light([x, y + size * 0.54, z], [x, next + size * 0.54, z + step], 0.85, illumination)
      }
    }
    for (const x of [-half, half]) {
      box(x, 0, (from + to) / 2, size, size * 2, to - from, tint)
      if (illumination)
        light(
          [x + Math.sign(x) * size * 0.51, -0.35, from],
          [x + Math.sign(x) * size * 0.51, -0.35, to],
          0.7,
          illumination,
        )
      for (const z of [from, to]) beam([x, 0, z], [x, top(z === from ? 0 : 1), z], size, size, tint)
    }
  }

  // Main Street Bridge. The 118 m central lift is flanked by two steel towers
  // and fixed approach trusses. The control house sits above the center span.
  function mainStreet() {
    const north = [151, 79, 15],
      south = [114, 533, 15]
    const deck = road(north, south, 28, 4)
    const { box, beam, pier, length, light, beacon } = deck
    const mid = length / 2
    const entry = road([172, -39, 0.4], north, 24, 4, false, 'Main Street')
    const exit = road(south, [106, 638, 0.4], 26, 4)
    // Three independent trusses form a single continuous top profile.
    // https://historicbridges.org/bridges/browser/?bridgebrowser=florida/mainstreetbridge/
    const crown = (z) => 23 - 13.2 * ((z - mid) / 169) ** 2
    function arch(start, end, panels) {
      truss(deck, start, end, 26, (t) => crown(start + t * (end - start)), panels, blue, azure, 1.65, 'main')
      for (let i = 0; i <= panels; i++) {
        const z = start + ((end - start) * i) / panels
        const y = crown(z)
        for (const side of both) {
          beam([13 * side, y - 4, z], [8.6 * side, y, z], 0.84, 0.84, azure)
          box(13 * side, 1.4, z, 2, 2.6, 2.2, blue)
        }
      }
    }
    arch(mid - 59, mid + 59, 10)
    box(0, 23.6, mid, 18, 1.4, 14, blue)
    box(0, 27, mid, 12, 6, 10, ivory)
    box(0, 28, mid, 12.25, 2, 10.25, steel)
    for (let x = -6; x <= 6; x += 3) box(x, 28, mid, 0.32, 2.1, 10.6, ivory)
    for (let z = -4.8; z <= 5; z += 2.4) box(0, 28, mid + z, 12.6, 2.1, 0.32, ivory)
    box(0, 30.4, mid, 14, 0.85, 12, azure)
    box(0, 30.92, mid, 12, 0.28, 10, white)
    box(-4, 32, mid, 2.8, 2, 3, steel)
    box(3, 33, mid, 0.25, 5, 0.25, steel)
    for (const side of both) {
      sidewalk(deck, side, 14, 2.75)
      sidewalk(entry, side, 12, 2.75)
      sidewalk(exit, side, 13, 2.75)
      streetlights(entry, side, 12)
      streetlights(exit, side, 13)
      light([-5, 28, mid + side * 5.3], [5, 28, mid + side * 5.3], 1.15, 'amber')
      box(13 * side, -1.8, mid, 1.7, 2.8, length, blue)
    }
    // Cable sheaves, lift ropes and the counterweights hanging below them.
    function pulley(x, z) {
      const rim = (i) => [x, 55 + 3.3 * Math.cos((i * Math.PI) / 6), z + 3.3 * Math.sin((i * Math.PI) / 6)]
      for (let i = 0; i < 12; i++) beam(rim(i), rim(i + 1), 0.95, 0.56, 0x294e71)
      for (let i = 0; i < 6; i += 2) beam(rim(i), rim(i + 6), 0.62, 0.53, azure)
      box(x, 55, z, 1.65, 1.6, 1.6, stone)
    }
    for (const sign of both) {
      const z = mid + sign * 68
      pier(z, 33)
      pier(mid + sign * 169, 28)
      pier(mid + sign * 210, 26)
      const end = mid + sign * 169
      const start = mid + sign * 77
      arch(Math.min(start, end), Math.max(start, end), 8)
      // Timbers protect each caisson where the navigation channel narrows.
      for (const side of both) {
        const x = side * 13
        const edge = end + sign * 28
        beam([x, -6, end], [x, -2, edge], 1.35, 1.45, blue)
        beam([x, -6, end + sign * 41], [x, -2, edge], 1.35, 1.45, blue)
        box(21 * side, -12, z, 1.5, 6, 4, steel)
        beacon(21 * side, -8.5, z, 'red')
        box(0, -12, z + side * 9.4, 51, 1.5, 1.1, 0x82634b)
        for (let j = -24; j <= 24; j += 6) box(j, -13.6, z + side * 9.4, 1.5, 5.7, 1.5, 0x73533a)
      }
      for (const x of [-13, 13]) {
        for (const post of [-8, 8]) {
          box(x, 27, z + post, 2.1, 55, 2.2, blue)
          light([x + Math.sign(x) * 1.15, 1, z + post], [x + Math.sign(x) * 1.15, 54, z + post], 0.84, 'main')
          for (const y of [1, 14, 28, 42, 53]) box(x, y, z + post, 2.65, 1.35, 2.8, azure)
        }
        for (let n = 0; n < 4; n++) {
          const y = n * 13
          for (const d of both) beam([x, y, z + d * 8], [x, y + 13, z - d * 8], 1.14, 1.14, azure)
          box(x, y + 13, z, 1.4, 0.98, 16, blue)
        }
        const sheave = x + Math.sign(x) * 1.8
        pulley(sheave, z - 5 * sign)
        box(sheave, 42, z - 1.7 * sign, 1.7, 12, 5, 0x66849c)
        for (const offset of [-0.42, 0.42]) {
          box(sheave + offset, 28, z - 8.3 * sign, 0.3, 54, 0.3, steel)
          box(sheave + offset, 51, z - 1.7 * sign, 0.3, 8, 0.3, steel)
        }
        box(x, 54.1, z, 3.4, 1.6, 19, blue)
        box(x, 56.2, z + sign * 6, 2.4, 3, 2.4, blue)
        box(x, 58.3, z + sign * 6, 1.3, 1.4, 1.3, 0xff6c42)
        beacon(x, 58.9, z + sign * 6, 'red')
      }
      for (const side of both) {
        const edge = z + side * 8
        for (const y of [21, 37, 52]) box(0, y, edge, 27, 1.8, 1.8, blue)
        for (const d of both) {
          beam([d * 13, 21, edge], [-d * 13, 37, edge], 1.3, 1.3, azure)
          beam([d * 13, 37, edge], [-d * 13, 52, edge], 1.3, 1.3, azure)
          beam([d * 13, 13, edge], [d * 5, 21, edge], 1.15, 1.15, blue)
        }
      }
      box(0, 53.5, z, 27, 1.5, 18, blue)
      box(0, 55.6, z, 17, 3, 12, azure)
      box(0, 57.4, z, 18, 0.7, 13, ivory)
      for (const side of both) light([-13, 54.5, z + 9 * side], [13, 54.5, z + 9 * side], 1, 'main')
    }
  }

  // The FEC bridge is shown closed for a short freight train.
  function railway() {
    const north = [-623, 95, 7],
      south = [-250, 743, 7]
    const deck = span(north, south)
    const { box, beam, pier, length } = deck
    const mid = length / 2
    for (const section of [span([-695, -30, 0.4], north), deck, span(south, [-180, 862, 0.4])]) {
      const center = section.length / 2
      section.box(0, -1.75, center, 14, 3.5, section.length, steel)
      for (let z = 1; z < section.length; z += 2) section.box(0, 0.09, z, 11, 0.21, 1, 0x65554b)
      for (const x of [-4.5, -2, 2, 4.5]) section.box(x, 0.38, center, 0.48, 0.47, section.length, stone)
    }
    for (let n = -5; n <= 5; n++) pier(mid + n * 65, 15)
    for (let n = -1; n < 3; n++) {
      truss(
        deck,
        mid + n * 65,
        mid + (n + 1) * 65,
        13,
        (t) => (n === 0 ? 19 - 9 * t : 10 + 3 * Math.sin(Math.PI * t)),
        6,
        steel,
        0x79909c,
        1.08,
      )
    }
    // The Strauss heel-trunnion bascule carries a concrete weight on each wing.
    // https://historicbridges.org/bridges/browser/?bridgebrowser=florida/jacksonvillerailroadbridge/
    for (const sign of both) {
      const x = sign * 6.5
      beam([x, 0, mid], [x, 33, mid - 6], 1.8, 1.8, steel)
      beam([x, 0, mid - 23], [x, 33, mid - 6], 1.8, 1.8, steel)
      beam([x, 33, mid - 6], [x, 14.5, mid + 33], 1.45, 1.45, steel)
      beam([x, 33, mid - 6], [sign * 9, 26, mid - 23], 1.8, 1.8, steel)
      box(sign * 9, 23, mid - 22, 5.7, 9, 12, stone)
      box(sign * 9, 25.7, mid - 22, 6, 1.35, 12.4, steel)
      box(x, 1, mid + 260, 1, 4, 65, steel)
      deck.beacon(x, 35, mid - 6, 'red')
    }
    box(0, 33, mid - 6, 16, 2, 3, steel)
    box(-9, 6, mid - 44, 5, 12, 8, stone)
    box(-9, 10, mid - 44, 5.4, 2, 8.5, steel)
    box(-9, 12, mid - 44, 6, 0.7, 9, ivory)
    deck.light([-11.8, 10, mid - 47], [-11.8, 10, mid - 41], 1, 'amber')
    const cargo = [0xcd6345, 0x3c8d9f, ivory, 0xca6246, gold, steel]
    cargo.forEach((tint, n) => {
      const z = 109 + n * 20
      box(3, 1.4, z, 4.9, 1.6, 19, 0x334758)
      box(3, 4, z, 4.6, 4.3, 17, tint)
      for (let i = -7; i <= 7; i += 2) box(3, 4, z + i, 4.73, 4.43, 0.22, tint)
    })
    box(3, 1.6, 89, 5.2, 1.85, 19, 0x273849)
    box(3, 4, 90, 3.8, 3.9, 17, 0xd5462c)
    box(3, 5, 85, 4.8, 4.7, 6, gold)
    box(3, 6.25, 85, 4.96, 1.26, 6.2, steel)
    box(3, 7.45, 85, 5.15, 0.35, 6.4, ivory)
    deck.beacon(3, 4.6, 81.35, 'pearl')
    for (const z of [90, 93, 96]) box(3, 6, z, 3.44, 0.25, 1.6, steel)
  }

  mainStreet()
  railway()
  batch('Main Street lift and FEC railway')

  // Keep the two Acosta carriageways parallel to the surveyed rail
  // alignment. Use the same crest points for the ramps and the girders.
  const median = span(acostaNorth, acostaSouth)
  const crest = 169, descent = 635, offset = 17
  const abutments = [
    [[-643, 9, 0.4], [-165, 809, 0.4]],
    [[-590, -33, 0.4], [-148, 798, 0.4]],
  ]
  const carriageways = both.map((side, i) => {
    const [north, south] = abutments[i]
    const station = (z) => {
      const p = median.point([side * offset, 17, z])
      return [p.x, p.z, p.y]
    }
    viaduct([north, station(crest), station(descent), south], 19, 3, true, 98)
    // Project each end of the sloping road onto the rail axis. The
    // approaches fan out so the girder lengths change along the ramps.
    const origin = median.point([0, 0, 0])
    const axis = median.point([0, 0, 1]).sub(origin)
    const lateral = median.point([1, 0, 0]).sub(origin)
    return z => {
      const d = Math.max(crest, Math.min(z, descent))
      const [x, v, h] = z < crest ? north : south
      const end = new Vector3(x, 0, v).sub(origin)
      const t = (z - d) / (end.dot(axis) - d)
      return { x: side * offset * (1 - t) + t * end.dot(lateral), y: 17 + (h - 17) * t }
    }
  })
  batch('Acosta road decks')

  // Join the road decks from below. Only a short median plinth and its
  // bearing pads rise to rail height, leaving all six traffic lanes open.
  const bay = (descent - crest) / 10
  for (let i = -3; i <= 11; i++) {
    const z = crest + i * bay
    const [a, b] = carriageways.map(at => at(z))
    const top = Math.min(a.y, b.y) - 1.65
    const x = (a.x + b.x) / 2
    median.box(x, top - 2, z, b.x - a.x, 4, 4.5, stone)
    median.box(x, top - 3.8, z, b.x - a.x, 0.4, 4.8, steel)
    median.box(0, (16.82 + top) / 2, z, 4.8, 16.82 - top, 3.85, ivory)
    median.box(0, 17.51, z, 9.8, 1.38, 3.9, stone)
    for (const side of both) median.box(side * laneCenter, 18.55, z, 2.55, 0.7, 1.82, steel)
  }
  // Acosta's LED strips hang on steel cables flanking the Skyway.
  // https://www.ggled.net/our-work/infrastructure-acosta-bridge-2/
  const spacing = (median.length - 22) / 9
  for (const side of both) {
    const x = side * 6.15
    for (let i = 0; i <= 9; i++) {
      const z = 11 + i * spacing
      median.box(x, 28, z, 0.43, 17.3, 0.43, steel)
      median.box(x, 19.65, z, 3.6, 1.1, 1.1, stone)
      median.box(x, 36.4, z, 0.83, 0.76, 0.83, white)
      median.beacon(x, 36.62, z, 'accent', 0.84)
      if (i === 9) break
      const cable = (t) => [x, 36 - 15 * t * (1 - t), z + t * spacing]
      for (let n = 0; n < 8; n++) {
        const a = cable(n / 8),
          b = cable((n + 1) / 8)
        median.beam(a, b, 0.25, 0.25, steel)
        median.light(a, b, 0.54, i % 3 === 1 ? 'accent' : 'cable')
      }
      median.light([side * 5.47, 21.8, z], [side * 5.47, 21.8, z + spacing], 0.87, 'cable')
    }
  }
  batch('Acosta Skyway median')
  // I-95 on the Fuller Warren Bridge follows a broad bend as it reaches San Marco.
  viaduct(
    [
      [-1640, 895, 0.4],
      [-1415, 990, 21],
      [-1253, 1037, 30],
      [-866, 1146, 30],
      [-717, 1187, 26],
      [-628, 1206, 23],
      [-531, 1220, 19],
      [-396, 1225, 13],
      [-215, 1225, 0.4],
    ],
    41,
    8,
    false,
  )
  batch('Fuller Warren Bridge')

  // Beyond the stadium, the green Hart arch contrasts with the red steel
  // of the Mathews Bridge over the northern reach of the St. Johns.
  function steelBridge(start, end, centerSpan) {
    const deck = road(start, end, 30, 4)
    const { pier, length, box, beacon } = deck
    const a = length / 2 - centerSpan / 2,
      b = a + centerSpan
    for (let z = a; z > 0; z -= 88) {
      pier(z, 32)
      pier(length - z, 32)
    }
    for (const z of [a, b]) {
      box(0, -39, z, 44, 6, 21, stone)
      for (const side of both) {
        box(side * 14, -23, z, 6, 34, 10, stone)
        box(side * 19, -35, z, 2, 6, 2, steel)
        beacon(side * 19, -31.8, z, 'red')
      }
    }
    for (const side of both) streetlights(deck, side, 15)
    return { deck, a, b }
  }
  // The Hart's deck is suspended beneath a shallow arch. Its lower chord
  // drops below traffic on the approaches and rises above the central lanes.
  function hartBridge(start, end) {
    const { deck, a, b } = steelBridge(start, end, 330)
    const { box, beam, light } = deck
    const tint = 0x168064,
      trim = 0x47b68b
    const node = (i) => {
      const t = Math.abs(i - 12) / 8
      return {
        y: t < 1 ? 39 - 26 * t * t : 13,
        low: t < 1 ? 25 - 42 * t * t : -17 + 28 * (t - 1),
        z: a + ((i - 4) * (b - a)) / 16,
      }
    }
    for (let i = 0; i < 24; i++) {
      const p = node(i),
        q = node(i + 1)
      const d = i % 2 ? 1 : -1
      box(0, p.y, p.z, 30, 1.8, 1.8, tint)
      beam([14 * d, p.y, p.z], [-14 * d, q.y, q.z], 1.3, 1.3, trim)
      if (p.low > 9) box(0, p.low, p.z, 30, 1.5, 1.7, tint)
      for (const x of [-14, 14]) {
        beam([x, p.y, p.z], [x, q.y, q.z], 2.5, 2.65, tint)
        beam([x, p.low, p.z], [x, q.low, q.z], 2.45, 2.65, tint)
        beam([x, d > 0 ? p.y : p.low, p.z], [x, d > 0 ? q.low : q.y, q.z], 1.7, 1.55, trim)
        beam([x, Math.min(0, p.low), p.z], [x, p.y, p.z], 0.78, 0.85, tint)
        if (p.low > 0 && q.low > 0) {
          box(x, (p.low + q.low) / 4, (p.z + q.z) / 2, 0.55, (p.low + q.low) / 2, 0.55, steel)
        }
        light([x, p.y + 1.42, p.z], [x, q.y + 1.42, q.z], 0.97, 'mint')
      }
    }
    box(0, 13, node(24).z, 30, 1.8, 1.8, tint)
    for (const x of [-14, 14]) {
      box(x, 4.9, node(24).z, 1.3, 16.2, 1.3, tint)
      box(x, -1, (a + b) / 2, 2.4, 3.6, 495, tint)
      light([x, -0.4, node(0).z], [x, -0.4, node(24).z], 0.9, 'mint')
    }
  }

  // Mathews has twin cantilever peaks and two lower spans on its east end.
  function mathewsBridge(west, east) {
    const { deck, a, b } = steelBridge(west, east, 250)
    const tint = 0xaf493a,
      trim = 0xdd7053
    const peak = (t) => 16 + 31 * (1 - Math.abs(((t * 2) % 1) - 0.5) * 2) ** 1.7
    truss(deck, a - 125, b + 125, 28, peak, 32, tint, trim, 2.6, 'red')
    for (const z of [a, b]) {
      for (const side of both) {
        const x = side * 14
        deck.box(x, 11, z, 3.4, 72, 3.4, tint)
        deck.beacon(x, 47.9, z, 'red')
        for (const dir of both) {
          deck.beam([x, -22, z], [x, 0, z + dir * 62.5], 2.5, 2.5, tint)
          deck.beam([x, -11, z + dir * 31.25], [x, 0, z + dir * 15.625], 1.35, 1.35, trim)
          deck.beam([x, -11, z + dir * 31.25], [x, 0, z + dir * 31.25], 1.35, 1.35, trim)
        }
      }
    }
    truss(
      deck,
      b + 125,
      b + 301,
      28,
      (t) => 16 + 3 * Math.sin(t * Math.PI * 2) ** 2,
      12,
      tint,
      trim,
      1.95,
      'red',
    )
  }
  const hartNorth = [2910, 690, 42],
    hartSouth = [3425, 1518, 42]
  viaduct([[2568, 483, 0.4], [2695, 506, 12], [2788, 552, 23], [2851, 611, 32], hartNorth], 30, 4)
  hartBridge(hartNorth, hartSouth)
  viaduct([hartSouth, [3470, 1587, 33], [3512, 1631, 26], [3590, 1696, 14], [3690, 1750, 0.4]], 30, 4)

  // The two long straight motorway lines carry Mathews over both river channels.
  const approaches = geo.roads.filter(
    ([kind, bridge, path]) =>
      bridge && kind === 'motorway' && path.length === 2 && Math.abs(path[0][0] - path[1][0]) > 2000,
  )
  if (approaches.length === 2) {
    const ends = approaches.map(([, , line]) => (line[0][0] < line[1][0] ? line : line.slice().reverse()))
    const endpoint = (i) => [(ends[0][i][0] + ends[1][i][0]) / 2, (ends[0][i][1] + ends[1][i][1]) / 2, 0.4]
    const west = [3220, -244, 41],
      east = [4230, -251, 41]
    viaduct([endpoint(0), west], 30, 4)
    mathewsBridge(west, east)
    viaduct([east, endpoint(1)], 30, 4)
  }
  batch('Hart and Mathews bridges')
  installBridgeLights(scene, roads, lamps)
  return roads
}
