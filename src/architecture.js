import * as T from 'three'
import { courses } from './showcase-stone.js'
import { cladding } from './showcase-glass.js'
import { signArtwork } from './sign-art.js'

const sides = [-1, 1]
const pale = 0xdddcd5,
  limestone = 0xbeb9ad,
  metal = 0x61666c,
  slate = 0x383f48
const offwhite = 0xf2f2ef

// Batch by façade type rather than drawing each floor and window separately.
// Ring coordinates wind clockwise on the map, with south at the bottom.
function shell(material) {
  const positions = [],
    colors = [],
    coords = [],
    arcs = []
  const color = new T.Color()
  function put(p, u, v, shade = 1) {
    positions.push(...p)
    colors.push(color.r * shade, color.g * shade, color.b * shade)
    coords.push(u, v)
  }
  function sides(bottom, roof, tint, floors, smooth = false, closed = true) {
    color.setHex(tint)
    const v = material.userData.pitch ? (roof[0][1] - bottom[0][1]) / material.userData.pitch : floors / 8
    const pitch = material.userData.pitch ?? (material.name === 'Limestone' ? 28 : 26)
    const shade = bottom[0][1] < 1 ? 0.55 : 0.89
    // For a bowed curtain wall, carry texture distance around the bend.
    // Interpolate normals along arcs only. A stepped wall needs a hard
    // reflection break at every return, even when the returns are short.
    if (smooth) arcs.push([positions.length / 3, bottom.length])
    let offset = 0
    for (let j = 0; j < bottom.length - (closed ? 0 : 1); j++) {
      const k = (j + 1) % bottom.length
      const a = bottom[j],
        b = roof[j],
        c = roof[k],
        d = bottom[k]
      const w = Math.hypot(c[0] - b[0], c[2] - b[2])
      const u = smooth ? offset + w / pitch : Math.max(1, Math.round((w * 8) / pitch)) / 8
      put(a, offset, 0, shade)
      put(b, offset, v)
      put(c, u, v)
      put(c, u, v)
      put(d, u, 0, shade)
      put(a, offset, 0, shade)
      if (smooth) offset = u
    }
  }
  function cap(ring, tint, complex) {
    color.setHex(tint)
    if (complex) {
      const contour = ring.map((p) => new T.Vector2(p[0], p[2]))
      for (const [a, b, c] of T.ShapeUtils.triangulateShape(contour, [])) {
        put(ring[a], 0, 0)
        put(ring[c], 0, 0)
        put(ring[b], 0, 0)
      }
    } else {
      for (let j = 2; j < ring.length; j++) {
        put(ring[0], 0, 0)
        put(ring[j], 0, 0)
        put(ring[j - 1], 0, 0)
      }
    }
  }
  function build(scene) {
    if (!positions.length) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
    g.computeVertexNormals()
    const normals = g.getAttribute('normal')
    for (const [base, count] of arcs) {
      const faces = Array.from({ length: count }, (_, j) =>
        new T.Vector3().fromBufferAttribute(normals, base + j * 6),
      )
      for (let i = 0; i < count; i++) {
        const prev = (i + count - 1) % count
        if (faces[i].dot(faces[prev]) < 0.935) continue
        const n = faces[i].clone().add(faces[prev]).normalize()
        for (const j of [0, 1, 5]) normals.setXYZ(base + i * 6 + j, n.x, n.y, n.z)
        for (const j of [2, 3, 4]) normals.setXYZ(base + prev * 6 + j, n.x, n.y, n.z)
      }
    }
    const mesh = new T.Mesh(g, material)
    mesh.name = 'Riverfront • ' + material.name
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
  }
  return { sides, cap, build, tiled: Boolean(material.userData.pitch) }
}

export function architecture(scene, geo, carModels, { includeLimestone = true } = {}) {
  let seed = 1989
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const glass = shell(Object.assign(cladding(random, false), { name: 'Curtain walls' }))
  const masonry = includeLimestone
    ? shell(Object.assign(cladding(random, true), { name: 'Limestone' }))
    : glass
  const stone = shell(courses(false)),
    faceBrick = shell(courses(true))
  const frames = shell(new T.MeshStandardMaterial({ name: 'Spandrels', vertexColors: true, roughness: 0.77 }))
  const exclusions = []
  let x0, z0, yaw, cos, sin
  function site(x, z, radius, angle = 0.247) {
    x0 = x
    z0 = z
    yaw = angle
    cos = Math.cos(yaw)
    sin = Math.sin(yaw)
    if (radius) exclusions.push({ x, z, radius })
  }
  const point = (x, y, z) => [x0 + x * cos - z * sin, y, z0 + x * sin + z * cos]
  function profile(
    outline,
    bottom,
    top,
    tint,
    { floors = 0, skin = glass, smooth = false, cover = true } = {},
  ) {
    const ring = (y) => outline.map(([x, z]) => point(x, y, z))
    const roof = ring(top)
    ;(floors || skin.tiled ? skin : frames).sides(ring(bottom), roof, tint, floors, smooth)
    if (cover) frames.cap(roof, floors ? metal : tint, true)
  }
  // Retrieve distinctive building outlines from the same fixed map extract
  // as the game. The chosen heights distinguish these two office buildings
  // from their lower parking decks. Keep the stepped bays at full scale.
  function surveyedOutline(height) {
    const shell = geo.buildings.find(
      ([h, line]) => h === height && Math.hypot(line[0][0] - x0, line[0][1] - z0) < 115,
    )
    if (!shell) return
    const outline = shell[1].map(([x, z]) => [x - x0, z - z0])
    const area = outline.reduce((sum, [x, z], i) => {
      const [a, b] = outline[(i + 1) % outline.length]
      return sum + x * b - z * a
    }, 0)
    return area < 0 ? outline.reverse() : outline
  }
  // A uniform floor ledge at every bay, including the concave corners.
  // Scaling around the centre of the block would bury some window returns.
  function offsetRing(outline, metres) {
    const vectors = outline.map(([x, z], i) => {
      const [a, b] = outline[(i + 1) % outline.length],
        len = Math.hypot(a - x, b - z)
      return [(b - z) / len, (x - a) / len]
    })
    return outline.map(([x, z], i) => {
      const [px, pz] = vectors.at(i - 1),
        [nx, nz] = vectors[i]
      const s = metres / Math.max(0.45, 1 + px * nx + pz * nz)
      return [x + (px + nx) * s, z + (pz + nz) * s]
    })
  }
  function oval(x, z, w, d, steps = 20) {
    return Array.from({ length: steps }, (_, i) => {
      const a = (2 * Math.PI * i) / steps
      return [x + w * Math.cos(a), z + d * Math.sin(a)]
    })
  }
  function box(w, d, base, top, tint, { x = 0, z = 0, bevel = 0, floors = 0, skin = glass, taper = 1 } = {}) {
    const a = w / 2,
      b = d / 2,
      r = bevel
    const outline = r
      ? [
          [-a + r, -b],
          [a - r, -b],
          [a, -b + r],
          [a, b - r],
          [a - r, b],
          [-a + r, b],
          [-a, b - r],
          [-a, -b + r],
        ]
      : [
          [-a, -b],
          [a, -b],
          [a, b],
          [-a, b],
        ]
    const bottom = outline.map(([u, v]) => point(x + u, base, z + v))
    const roof = outline.map(([u, v]) => point(x + u * taper, top, z + v * taper))
    ;(floors || skin.tiled ? skin : frames).sides(bottom, roof, tint, floors)
    frames.cap(roof, floors ? metal : tint)
  }
  function logo(name, width, height, x, y, z, facing, ink, background) {
    let canvas = signArtwork(name, width / height, ink, background)
    if (name === 'FIS') {
      canvas = document.createElement('canvas')
      canvas.width = 630
      canvas.height = 298
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#ecf6ef'
      ctx.font = 'italic bold 324px Arial'
      ctx.fillText('FIS', 36, 268, 550)
      ctx.fillStyle = '#9edc30'
      ctx.beginPath()
      ctx.ellipse(303, 28, 36, 15, -0.17, 0, Math.PI * 2)
      ctx.fill()
    }
    if (name === 'One Call') {
      // Stylised wordmark on the broad limestone elevations of 841.
      canvas = document.createElement('canvas')
      canvas.width = 960
      canvas.height = 220
      const ctx = canvas.getContext('2d')
      ctx.lineWidth = 25
      for (const x of [93, 182]) {
        ctx.strokeStyle = x === 93 ? '#12639b' : '#158abf'
        ctx.beginPath()
        const angle = x === 93 ? 0 : 0.64
        ctx.arc(x, 113, 67, angle, 2 * Math.PI - angle)
        ctx.stroke()
      }
      ctx.fillStyle = '#0a4b7d'
      ctx.font = 'bold 213px Arial'
      ctx.fillText('onecall', 268, 183, 668)
    }
    if (!canvas) return
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 8
    const plate = new T.Mesh(
      new T.PlaneGeometry(width, height),
      new T.MeshBasicMaterial({ map, toneMapped: false, alphaTest: 0.2 }),
    )
    plate.position.set(...point(x, y, z))
    plate.rotation.y = facing - yaw
    plate.name = name
    scene.add(plate)
  }
  // Outside the curtain wall, these spandrels catch the sun independently.
  function ribbons(w, d, low, high, count, band, color, bevel = 0) {
    for (let i = 1; i <= count; i++) {
      const y = low + (i * (high - low)) / count
      box(w + 0.38, d + 0.38, y - band, y, color, { bevel })
    }
  }
  function plant(w, d, roof) {
    box(w * 0.56, d * 0.48, roof, roof + 3.5, limestone)
    box(w * 0.57, d * 0.49, roof + 3.5, roof + 3.8, pale)
    for (const x of [-5, 0, 5]) {
      box(4, 5, roof + 3.8, roof + 5, metal, { x })
      box(3.2, 4.3, roof + 5, roof + 5.12, slate, { x, bevel: 0.9 })
    }
  }

  return {
    random,
    exclusions,
    finish() {
      for (const part of new Set([frames, glass, masonry, stone, faceBrick])) part.build(scene)
    },
    stone,
    faceBrick,
    carModels,
    site,
    box,
    profile,
    logo,
    offsetRing,
    glass,
    masonry,
    metal,
    pale,
    offwhite,
    slate,
    limestone,
    scene,
    geo,
    plant,
    ribbons,
    surveyedOutline,
    point,
    frames,
    sides,
    oval,
  }
}
