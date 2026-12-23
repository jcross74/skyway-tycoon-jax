import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { scenicCommuter } from './scenic-commuter.js'

function canvas(width, height, draw) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  draw(c.getContext('2d'))
  const texture = new T.CanvasTexture(c)
  texture.anisotropy = 8
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

// Project the whole Jacksonville waterfront onto a closed-up car so that
// the skyline splits at the leaves when passengers step onto the platform.
export function waterfront(scale = 1) {
  return canvas(2048 * scale, 512 * scale, (ctx) => {
    ctx.scale(scale, scale)
    ctx.translate(1024, 512)
    ctx.scale(125, -112)
    const blue = ctx.createLinearGradient(0, 0.6, 0, 4.32)
    for (const [k, c] of [
      [0, '#004e95'],
      [0.24, '#0074cd'],
      [0.57, '#006bbd'],
      [0.94, '#0096ec'],
      [1, '#006dbb'],
    ])
      blue.addColorStop(k, c)
    ctx.fillStyle = blue
    ctx.fillRect(-9, 0, 18, 5)
    function line(points, color = '#ddf4ff', width = 0.018) {
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.beginPath()
      for (const [x, y] of points) ctx.lineTo(x, y)
      ctx.stroke()
    }
    line(
      [
        [-8.1, 1.14],
        [7.8, 1.14],
      ],
      '#e4faff',
      0.027,
    )
    line(
      [
        [-8.1, 1.095],
        [7.8, 1.095],
      ],
      '#91cdea',
      0.01,
    )
    function tower(x, w, h, i) {
      ctx.fillStyle = i % 2 ? '#edfbff' : '#b2dcf8'
      ctx.fillRect(x, 1.18, w, h)
      ctx.fillStyle = '#4075a4'
      for (let y = 0.047; y < h - 0.03; y += 0.055)
        for (let u = 0.024; u < w - 0.026; u += 0.049)
          ctx.fillRect(x + u, 1.18 + y, 0.031, i % 3 ? 0.021 : 0.042)
    }
    const blocks = [
      [-7.96, 0.31, 0.23],
      [-7.63, 0.38, 0.39],
      [-7.22, 0.24, 0.29],
      [-6.95, 0.53, 0.61],
      [-6.39, 0.26, 0.51],
      [-6.1, 0.28, 0.33],
      [-5.76, 0.38, 0.67],
      [-5.35, 0.35, 0.32],
      [-4.97, 0.51, 0.42],
      [-4.44, 0.23, 0.32],
      [-4.19, 0.36, 0.52],
      [-1.73, 0.27, 0.23],
      [-1.43, 0.33, 0.55],
      [-1.07, 0.18, 0.63],
      [-0.86, 0.47, 0.3],
      [0.37, 0.13, 0.31],
      [0.53, 0.42, 0.58],
      [0.98, 0.23, 0.34],
      [1.23, 0.47, 0.91],
      [1.73, 0.27, 0.32],
      [2.03, 0.35, 0.41],
      [2.4, 0.4, 0.63],
      [2.83, 0.32, 0.22],
      [3.18, 0.48, 0.36],
      [3.82, 0.35, 0.59],
      [4.2, 0.25, 0.31],
      [4.48, 0.54, 0.52],
      [5.05, 0.29, 0.25],
      [5.37, 0.38, 0.19],
    ]
    blocks.forEach(([x, w, h], i) => tower(x, w, h, i))
    // The stepped tower crown and three banks of pilasters on the Northbank.
    tower(-0.35, 0.68, 1.0, 1)
    line(
      [
        [-0.225, 1.2],
        [-0.225, 2.16],
      ],
      '#4284c7',
      0.038,
    )
    line(
      [
        [0.205, 1.2],
        [0.205, 2.16],
      ],
      '#4284c7',
      0.038,
    )
    ctx.fillStyle = '#f7fcff'
    ctx.fillRect(-0.24, 2.18, 0.46, 0.12)
    ctx.fillRect(-0.17, 2.3, 0.32, 0.085)
    ctx.fillRect(-0.082, 2.385, 0.144, 0.05)
    line([
      [-0.01, 2.41],
      [-0.01, 2.53],
    ])
    line(
      [
        [-0.21, 2.22],
        [0.19, 2.22],
      ],
      '#4284c7',
    )
    line(
      [
        [-0.21, 2.267],
        [0.19, 2.267],
      ],
      '#4284c7',
    )
    // The taper of the Independent Life Building's sloped roof.
    for (let i = 0; i < 11; i++) {
      const y = 2.09 + i * 0.014
      line(
        [
          [1.23 + i * 0.041, y],
          [1.7, y],
        ],
        '#e9f7ff',
      )
    }
    for (const x of [-3.56, -1.99]) {
      tower(x, 0.18, 0.66, 1)
      line(
        [
          [x - 0.05, 1.85],
          [x + 0.23, 1.85],
        ],
        '#fff',
        0.038,
      )
    }
    for (const y of [1.29, 1.54])
      line([
        [-3.77, y],
        [-1.66, y],
      ])
    line(Array.from({ length: 13 }, (_, i) => [-3.39 + i * 0.118, 1.3 + (i % 2) * 0.23]))
    line([
      [5.8, 1.71],
      [6.21, 1.64],
      [6.35, 1.52],
      [6.82, 1.78],
      [7.11, 1.5],
      [7.85, 1.72],
    ])
    line([
      [5.8, 1.38],
      [6.04, 1.35],
      [6.35, 1.52],
      [6.67, 1.21],
      [7.11, 1.5],
      [7.33, 1.26],
      [7.78, 1.34],
    ])
    line([
      [-8, 3.97],
      [-7.6, 4.18],
      [-7.13, 3.98],
      [-7, 4.21],
      [-6.58, 4.08],
      [-6.49, 3.86],
      [-6.1, 4.2],
      [-5.86, 4.18],
    ])
    for (const x of [-4.79, 4.79]) {
      for (const d of [-1, 1]) {
        ctx.fillStyle = '#f2f5f6'
        ctx.fillRect(x + d * 0.505 - 0.334, 3.702, 0.668, 0.111)
        ctx.fillStyle = '#10283e'
        ctx.save()
        ctx.translate(x + d * 0.505, 3.732)
        ctx.scale(0.001, -0.001)
        ctx.textAlign = 'center'
        ctx.font = 'bold 63px Arial'
        ctx.fillText('STAND CLEAR', 0, 0)
        ctx.restore()
      }
    }
  })
}

export function cabTexture(number, scale = 1) {
  return canvas(512 * scale, 256 * scale, (ctx) => {
    ctx.scale(scale, scale)
    ctx.textAlign = 'center'
    ctx.font = 'italic 900 102px Arial'
    ctx.fillStyle = '#fff8f3'
    ctx.fillText(String(number), 256, 100)
    ctx.fillStyle = '#d41832'
    ctx.fillRect(83, 142, 346, 114)
    ctx.fillStyle = 'white'
    ctx.font = 'italic 900 93px Arial'
    ctx.fillText('JTA', 256, 222)
  })
}

export function cabDecals() {
  const face = new T.BufferGeometry()
  const points = [],
    uv = [],
    index = []
  for (const [x, y, w, h, tilt] of [
    [7.562, 3.7, 1.7, 0.346, 0.463],
    [8.319, 1.635, 0.511, 0.337, 0],
  ]) {
    const base = points.length / 3
    for (const [s, d] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      points.push(x - d * h * 0.5 * tilt, y + d * h * 0.5, -s * w * 0.5)
      uv.push((s + 1) / 2, (d + 1) * 0.232 + (base === 0 ? 0.536 : 0))
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  face.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  face.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  face.setIndex(index)
  return face
}

function markings(number) {
  const material = new T.MeshBasicMaterial({ map: cabTexture(number), alphaTest: 0.4, toneMapped: false })
  return new T.Mesh(cabDecals(), material)
}

// The independent ride owns its own passengers. Coaches in the simulation
// are boarded by throughRiders after the shell is fitted to the guideway.
function passengers(car, number, index) {
  const people = new T.Group()
  const outfits = [4, 11, 7, 1, 3, 6, 0, 9, 2, 5, 8]
  for (const [i, x] of [-6.85, -2.91, -1.75, -0.35, 1.23, 2.91, 6.32].entries()) {
    const seed = i + index * 7 + number
    const actor = scenicCommuter(outfits[seed % outfits.length], seed, true)
    if (!actor) continue
    actor.rotation.y = (i % 2 ? Math.PI : 0) + Math.sin(i * 17)
    actor.position.set(x, 1.035, i % 2 ? -0.44 : 0.44)
    people.add(actor)
  }
  const level = new T.LOD()
  level.addLevel(people, 0)
  level.addLevel(new T.Group(), 128)
  car.add(level)
  car.userData.ride = (time) => {
    if (people.visible && car.visible) for (const actor of people.children) actor.userData.stand(time)
  }
}

export function wrapCoordinates(geometry, name) {
  const p = geometry.attributes.position
  const uv = new T.Float32BufferAttribute(new Float32Array(p.count * 2), 2)
  const panel = /^Panel-1(-?1)$/.exec(name)
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i)
    // Reverse the warning label on the far side, keeping the wrap continuous.
    if (panel && p.getY(i) > 3.66) x = 2 * (Math.sign(x) * 4.79 + Number(panel[1]) * 0.5) - x
    uv.setXY(i, 0.5 + (x * 125) / 2048, (p.getY(i) * 112) / 512)
  }
  return uv
}

export async function loadExpress() {
  const { scene } = await new GLTFLoader().loadAsync('/showcase-train.glb')
  const standard = (metalness, roughness, extra) =>
    new T.MeshStandardMaterial({
      metalness,
      roughness,
      vertexColors: true,
      ...extra,
    })
  const glass = standard(0.42, 0.105, {
    transparent: true,
    opacity: 0.66,
    depthWrite: false,
    envMapIntensity: 1.8,
    side: T.DoubleSide,
    forceSinglePass: true,
  })
  const wrap = standard(0.39, 0.225, { map: waterfront(), side: T.DoubleSide })
  const materials = {
    Satin: standard(0.65, 0.36),
    Enamel: standard(0.4, 0.216),
    Wrap: wrap,
    Trim: standard(0.12, 0.51),
    Cabin: standard(0.05, 0.68),
    Windows: glass,
    Shield: standard(0.22, 0.081, {
      envMapIntensity: 3.4,
      transparent: true,
      opacity: 0.64,
      depthWrite: false,
    }),
    Lamps: new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(3, 3, 3) }),
  }
  scene.traverse((mesh) => {
    if (!mesh.isMesh) return
    mesh.material.dispose()
    mesh.material = materials[mesh.name] ?? (mesh.name.startsWith('Panel') ? wrap : glass)
    mesh.castShadow = !mesh.material.transparent
    mesh.receiveShadow = true
    if (mesh.material === wrap) mesh.geometry.setAttribute('uv', wrapCoordinates(mesh.geometry, mesh.name))
  })
  const fleet = new Map()
  return function createCoach(number = 102, index) {
    const car = scene.clone()
    if (!fleet.has(number)) fleet.set(number, markings(number))
    car.add(fleet.get(number).clone())
    const doors = []
    car.traverse((mesh) => {
      const match = /^Panel?(-?1)(-?1)$/.exec(mesh.name)
      if (match) doors.push({ mesh, side: Number(match[1]), direction: Number(match[2]) })
    })
    car.userData.doors = (fraction, side) => {
      for (const leaf of doors) {
        const opening = leaf.side === side ? fraction : 0
        leaf.mesh.position.x = leaf.direction * opening
        leaf.mesh.position.z = leaf.side * Math.min(opening * 4, 1) * 0.04
      }
    }
    if (index != null) passengers(car, number, index)
    return car
  }
}
