import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Vector3,
} from 'three'

// Keep light runs independent of the static bridge batches. No lights are
// present in the daylight tiles, and every city owns its own palette.
const systems = new WeakMap()
const up = new Vector3(0, 1, 0),
  across = new Vector3(1, 0, 0)
const gameTints = { cable: 0x23ffdd, accent: 0xffb632 }
const tints = {
  cable: 0x4c96ff,
  accent: 0x86dfff,
  main: 0x318fff,
  mint: 0x5ce6ac,
  red: 0xff5342,
  amber: 0xffce83,
  pearl: 0xfff3ce,
}
const tint = (key, home) => (home && gameTints[key]) || tints[key]

export function installBridgeLights(scene, roads, runs) {
  if (!scene) {
    systems.set(roads, { runs })
    return
  }
  const geometry = new BoxGeometry()
  const layer = (halo) => {
    const material = new MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      ...(halo ? { blending: AdditiveBlending } : {}),
    })
    const mesh = new InstancedMesh(geometry, material, runs.length)
    mesh.name = halo ? 'Bridge halos' : 'Bridge lights'
    mesh.visible = false
    runs.forEach(({ a, b, size, key }, i) => {
      const diameter = size * (halo ? 3 : 1)
      const dir = a.x === b.x && a.z === b.z ? across : up
      const m = new Matrix4().lookAt(b, a, dir)
      m.scale(new Vector3(diameter, diameter, a.distanceTo(b) + diameter * 0.65))
      m.setPosition(a.clone().lerp(b, 0.5))
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, new Color(tints[key]))
    })
    scene.add(mesh)
    return mesh
  }
  systems.set(scene, { runs, lamps: layer(false), halo: layer(true), game: false })
}

export function updateBridgeLights(w) {
  const system = systems.get(w.scene)
  if (!system) return
  const { lamps, halo, runs } = system
  const night = w.night || 0
  lamps.visible = halo.visible = night > 0.01
  if (!lamps.visible) return
  lamps.material.opacity = night
  halo.material.opacity = night ** 2 * 0.135
  if (system.game !== !!w.homeGame) {
    const color = new Color()
    system.game = !!w.homeGame
    runs.forEach(({ key }, i) => {
      if (!gameTints[key]) return
      color.setHex(tint(key, system.game))
      lamps.setColorAt(i, color)
      halo.setColorAt(i, color)
    })
    lamps.instanceColor.needsUpdate = halo.instanceColor.needsUpdate = true
  }
}

// A fixed heading and pitch allow the fallback to pan and zoom the same
// projected paths. Group them by color and profile to minimize canvas draws.
export function paintBridgeLights(ctx, w) {
  if (!(w.night > 0.01)) return
  const system = systems.get(w.bridges)
  if (!system) return
  if (!system.paths) {
    system.paths = new Map()
    const project = ({ x, y, z }) => [x * w.co - z * w.si, (x * w.si + z * w.co) * w.st - w.ct * y]
    for (const { a, b, size, key } of system.runs) {
      const id = key + size
      if (!system.paths.has(id)) system.paths.set(id, { key, size, path: new Path2D() })
      const { path } = system.paths.get(id)
      path.moveTo(...project(a))
      path.lineTo(...project(b))
    }
  }
  const origin = w.screen({ x: 0, z: 0 })
  ctx.save()
  ctx.translate(origin.x, origin.y)
  ctx.scale(w.scale, w.scale)
  ctx.lineCap = 'round'
  ctx.globalCompositeOperation = 'screen'
  for (const { path, key, size } of system.paths.values()) {
    ctx.strokeStyle = '#' + tint(key, w.homeGame).toString(16).padStart(6, '0')
    const width = Math.max(0.78 / w.scale, size)
    ctx.globalAlpha = w.night * 0.16
    ctx.lineWidth = width * 3
    ctx.stroke(path)
    ctx.globalAlpha = w.night * 0.91
    ctx.lineWidth = width
    ctx.stroke(path)
  }
  ctx.restore()
}
