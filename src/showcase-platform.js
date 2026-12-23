import * as T from 'three'
import { scenicCommuter } from './scenic-commuter.js'

function display(name, destination) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 192
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#071a2b'
  ctx.fillRect(0, 0, 1024, 192)
  ctx.fillStyle = '#0296b2'
  ctx.fillRect(0, 0, 18, 192)
  ctx.fillStyle = '#fff'
  ctx.font = 'bold 94px Arial'
  ctx.fillText(name, 44, 112)
  ctx.fillStyle = '#9dddff'
  ctx.font = 'bold 35px Arial'
  ctx.fillText(destination, 48, 163)
  ctx.fillStyle = '#ffbc4c'
  ctx.font = 'bold 85px Arial'
  ctx.fillText('→', 878, 122)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return new T.MeshBasicMaterial({ map, toneMapped: false })
}

// A repeating one-metre tread on each 53 m platform. The shallow edge
// highlights stay visible under the canopy without instancing thousands of dots.
function platformFinish(tactile) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = tactile ? 192 : 1024
  const ctx = c.getContext('2d')
  const pixels = ctx.createImageData(c.width, c.height)
  let seed = 11223
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const v = 226 + (seed >>> 26) * 0.46 - (seed % 89 === 0 ? 48 : 0)
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v
    pixels.data[i + 3] = 255
  }
  ctx.putImageData(pixels, 0, 0)
  if (tactile) {
    for (let y = 8; y < 192; y += 16)
      for (let x = 8; x < 256; x += 16) {
        const dot = ctx.createRadialGradient(x - 1, y - 1, 0.5, x, y, 4)
        dot.addColorStop(0, 'white')
        dot.addColorStop(0.64, '#ececec')
        dot.addColorStop(1, '#919191')
        ctx.fillStyle = dot
        ctx.fillRect(x - 4, y - 4, 8, 8)
      }
  } else {
    ctx.fillStyle = '#aaa'
    for (let y = 0; y <= 1024; y += 128) ctx.fillRect(0, y, 256, 1.5)
  }
  const map = new T.CanvasTexture(c)
  map.wrapS = T.RepeatWrapping
  map.repeat.x = 53
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return new T.MeshStandardMaterial({ map, roughness: 0.8 })
}

// Work in station coordinates, with +X pointing away from Central. Both
// outer platforms clear the 3.9 m door faces on the 6.27 m guideway centers.
export function platforms(scene, hop) {
  const shape = new T.BoxGeometry()
  const steel = new T.MeshStandardMaterial({ metalness: 0.43, roughness: 0.38 })
  const stone = new T.MeshStandardMaterial({ roughness: 0.8 })
  const paving = platformFinish(false),
    edge = platformFinish(true)
  const shadowCanvas = document.createElement('canvas')
  shadowCanvas.width = shadowCanvas.height = 64
  const ctx = shadowCanvas.getContext('2d')
  const fade = ctx.createRadialGradient(32, 32, 1, 32, 32, 32)
  fade.addColorStop(0, 'rgba(6,10,12,.7)')
  fade.addColorStop(0.46, 'rgba(6,10,12,.27)')
  fade.addColorStop(1, 'transparent')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 64, 64)
  const shade = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shadowCanvas),
    transparent: true,
    depthWrite: false,
  })
  const shadowPlane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const lit = new T.MeshBasicMaterial({ color: 0xffefdc })
  const signFace = new T.PlaneGeometry(4.95, 0.928)
  const wardrobe = [0, 5, 3, 4, 8, 7, 2, 11, 6, 9, 1]
  const groups = []
  const animations = []
  for (const start of [true, false]) {
    const { a, b } = start ? hop.spans[0] : hop.spans.at(-1)
    const p = start ? a : b
    const station = new T.Group()
    station.position.set(p.x, 23, p.z)
    station.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x)
    station.name = start ? 'Central Station' : 'San Marco Station'
    scene.add(station)
    groups.push(station)
    const parts = new Map()
    const unit = new T.Object3D()
    const box = (x, y, z, w, h, d, color, mat = steel, roll = 0, pitch = 0) => {
      if (!parts.has(mat)) parts.set(mat, [])
      unit.position.set(x, y, z)
      unit.rotation.set(pitch, 0, roll)
      unit.scale.set(w, h, d)
      unit.updateMatrix()
      parts.get(mat).push([unit.matrix.clone(), new T.Color(color)])
    }
    const porcelain = 0xe5e4db,
      teal = 0x157779,
      navy = 0x163449,
      grey = 0xa19b91
    const queues = new T.Group()
    station.add(queues)
    const shadows = []
    function contact(x, z, w, d) {
      shadows.push(new T.Matrix4().makeScale(w, 1, d).setPosition(x, 0.998, z))
    }
    for (const side of [-1, 1]) {
      const label = display(
        start ? 'Central' : 'San Marco',
        side === 1 ? 'Southbank   /   Kings Avenue' : 'Northbank   /   Central',
      )
      box(0, 0.46, side * 7.8, 53, 1.04, 5.28, 0xb9b5b0, paving)
      box(0, 0.68, side * 10.42, 53, 0.36, 0.16, navy)
      box(0, 0.992, side * 5.54, 53, 0.028, 0.73, 0xffb613, edge)
      for (let j = -26; j < 27; j++) {
        box(j, 1.008, side * 5.54, 0.013, 0.005, 0.73, 0x614815)
        box(j, 0.985, side * 8.13, 0.017, 0.01, 4.44, 0x545457)
      }
      for (const y of [1.25, 1.65, 2.12]) box(0, y, side * 10.3, 53, 0.065, 0.065, navy)
      for (let x = -26; x < 27; x += 2) box(x, 1.55, side * 10.3, 0.075, 1.18, 0.075, navy)
      for (const x of [-21, -14, -7, 0, 7, 14, 21]) {
        const z = side * 8.65
        contact(x, z, 2, 2)
        box(x, 3.46, z, 0.28, 5, 0.28, porcelain)
        box(x, 1.31, z, 0.36, 0.65, 0.36, navy)
        box(x, 5.85, side * 7.8, 0.24, 0.18, 6.1, porcelain)
        for (const d of [-1, 1]) box(x, 5.12, z + d * 0.74, 0.13, 0.13, 2.07, porcelain, steel, 0, -d * 0.76)
      }
      for (const x of [-17.5, 3.5, 17.5]) {
        box(x, 4.37, side * 7.16, 5.08, 1.05, 0.17, navy)
        for (const d of [-1, 1]) {
          box(x + 2 * d, 5.41, side * 7.16, 0.058, 1.23, 0.058, navy)
          const sign = new T.Mesh(signFace, label)
          sign.position.set(x, 4.37, side * 7.16 + d * 0.09)
          sign.rotation.y = d > 0 ? 0 : Math.PI
          station.add(sign)
        }
      }
      for (const x of [-10.5, 10.5]) {
        contact(x, side * 9.2, 5, 2.2)
        for (const d of [-1, 1]) box(x + d * 1.23, 1.22, side * 9.2, 0.14, 0.47, 0.52, navy)
        for (let j = 0; j < 6; j++)
          box(
            x,
            1.48 + (j >= 4 ? (j - 3) * 0.17 : 0),
            side * (9 + Math.min(j, 4) * 0.12),
            3.36,
            0.09,
            0.097,
            0x996245,
          )
      }
      const roof = start ? 0x146575 : 0x258887
      for (const d of [-1, 1]) {
        const z = side * 7.7 + d * 1.67
        box(0, 6.65, z, 46, 0.17, 3.71, roof, steel, 0, d * 0.43)
        box(0, 6.58, z, 45.9, 0.08, 3.64, 0xe6e3da, steel, 0, d * 0.43)
        for (let i = -46; i <= 46; i++) box(i * 0.495, 6.75, z, 0.034, 0.072, 3.67, teal, steel, 0, d * 0.43)
        box(0, 5.86, side * 7.7 + d * 3.34, 46, 0.28, 0.13, teal)
        for (let i = -20; i < 22; i += 4) box(i, 5.7, side * 7.7 + d * 1.23, 2.04, 0.074, 0.14, 0xffffff, lit)
      }
      box(0, 7.45, side * 7.7, 46, 0.128, 0.27, teal)
      for (const x of [-20, 0, 20]) {
        box(x, -11.9, side * 8, 1.36, 22.4, 1.7, grey, stone)
        box(x, -0.4, side * 7.8, 2.5, 0.85, 5.2, 0xc5bdae, stone)
      }
      // Spread riders along the benches, leaving the four doors clear.
      for (let i = 0; i < 13; i++) {
        const seed = i + (side + 1) * 7 + (start ? 0 : 26)
        const actor = scenicCommuter(wardrobe[seed % wardrobe.length], seed)
        if (!actor) continue
        actor.scale.setScalar(0.99 + 0.028 * Math.sin(i * 5))
        actor.rotation.y = (side > 0 ? Math.PI : 0) + 0.56 * Math.cos(i * 9)
        actor.position.set(i * 3.21 - 19.13, 1.01, side * (7.46 + 0.95 * Math.sin(i * 7)))
        contact(actor.position.x, actor.position.z, 1.15, 0.87)
        queues.add(actor)
      }
    }
    for (const [material, list] of parts) {
      const mesh = new T.InstancedMesh(shape, material, list.length)
      mesh.castShadow = mesh.receiveShadow = material !== lit
      list.forEach(([m, c], i) => {
        mesh.setMatrixAt(i, m)
        mesh.setColorAt(i, c)
      })
      station.add(mesh)
    }
    const occlusion = new T.InstancedMesh(shadowPlane, shade, shadows.length)
    shadows.forEach((m, i) => occlusion.setMatrixAt(i, m))
    station.add(occlusion)
    animations.push((time, duration, distance) => {
      const away = start ? hop.length - distance : distance
      queues.visible = away < 205
      if (away < 82) for (const actor of queues.children) actor.userData.stand(time)
    })
    // Walk out at Central and in at San Marco, timed to the door motor.
    for (const [i, x] of [-13.34, -3.76, 3.76, 13.34].entries()) {
      const actor = scenicCommuter(i * 5)
      if (!actor) continue
      actor.rotation.y = start ? Math.PI : 0
      station.add(actor)
      animations.push((time, duration) => {
        const t = start ? time - duration + 2.32 : time
        const phase = T.MathUtils.clamp((t - i * 0.14) / 1.64, 0, 1)
        actor.visible = start ? t > 0 : t < 2.2
        if (!actor.visible) return
        const stride = T.MathUtils.smoothstep(Math.min(phase, 1 - phase), 0, 0.09)
        actor.userData.pose({ time, seed: i, phase: (phase * 2.43) / 1.24, stride })
        actor.position.set(x, 1.01, start ? -4.13 - 2.43 * phase : -6.56 + 2.43 * phase)
      })
    }
  }
  const update = (time, duration, distance) => {
    groups[0].visible = distance > 360
    groups[1].visible = distance < hop.length - 360
    for (const step of animations) step(time, duration, distance)
  }
  return update
}
