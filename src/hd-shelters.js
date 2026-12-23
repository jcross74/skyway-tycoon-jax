import {
  BoxGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { roadSurvey } from './road-cost.js'
import { crossPoint, pierRadius } from './viaduct-supports.js'

// The existing survey uses the same road widths and finite junctions as the
// route planner. Only use local streets, never a bridge deck or freeway.
export function shelterSurvey(roads) {
  const at = roadSurvey(roads)
  const elevated = new WeakSet()
  for (const [kind, bridge, line] of roads)
    if (bridge || kind === 'motorway') for (const p of line) elevated.add(p)

  return function sites(w) {
    const clear = w.planner?.supportSite
    if (!clear) return []
    const stops = w.trackState.stops
    const result = []
    const obstacles = []
    for (const p of w.network.userData.supports ?? [])
      for (const off of p.offsets) obstacles.push({ ...crossPoint(p, off), gap: 3 + p.legScale * pierRadius })
    for (const mesh of w.scene.userData.treeBatches ?? []) {
      if (mesh.userData.treeKind !== 'trunk') continue
      const m = mesh.instanceMatrix.array
      for (let i = 0; i < mesh.count * 16; i += 16) {
        if (m[i + 13] >= 0) obstacles.push({ x: m[i + 12], z: m[i + 14], gap: 5 })
      }
    }
    for (const stop of stops) {
      const near = obstacles.filter((p) => Math.abs(stop.x - p.x) < 62 && Math.abs(stop.z - p.z) < 62)
      const segments = new Set()
      for (const dx of [-50, 50])
        for (const dz of [-50, 50])
          for (const road of at(stop.x + dx, stop.z + dz)?.roads ?? []) segments.add(road)
      let score = Infinity,
        best
      for (const { a, b, width, rail } of segments) {
        if (rail || elevated.has(a) || width > 18) continue
        const len = Math.hypot(b[0] - a[0], b[1] - a[1])
        if (len < 17) continue
        const ux = (b[0] - a[0]) / len,
          uz = (b[1] - a[1]) / len
        const projection = ux * (stop.x - a[0]) + uz * (stop.z - a[1])
        for (let t = Math.max(projection - 54, 8); t <= Math.min(projection + 54, len - 8); t += 3)
          for (const side of [-1, 1]) {
            const nx = -side * uz,
              nz = side * ux
            const x = a[0] + t * ux + nx * (width / 2 + 3.4),
              z = a[1] + t * uz + nz * (width / 2 + 3.4)
            const dist = Math.hypot(x - stop.x, z - stop.z)
            if (dist < 37 || dist > 51) continue
            // Prefer the same curb as the station entrance, leaving a clear
            // walking lane between the pad and the edge of the roadway.
            const cost =
              Math.abs(dist - 42) +
              (width === 11 ? 3 : 0) +
              (nx * (stop.x - x) + nz * (stop.z - z) < 0 ? 9 : 0)
            if (cost >= score || near.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < p.gap ** 2)) continue
            if (stops.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < 37 ** 2)) continue
            if (result.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < 10 ** 2)) continue
            if (
              ![-2, -1, 0, 1, 2].every((d) => {
                const px = x + d * ux,
                  pz = z + d * uz
                return clear(px, pz, 1.42) && !w.isWater?.({ x: px, z: pz })
              })
            )
              continue
            best = { x, z, yaw: Math.atan2(-nx, -nz), stop }
            score = cost
          }
      }
      if (best) result.push(best)
    }
    return result
  }
}

function marker(name) {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 96
  const c = canvas.getContext('2d')
  c.fillStyle = '#0f3548'
  c.fillRect(0, 0, 768, 96)
  c.fillStyle = '#efb452'
  c.fillRect(0, 0, 156, 96)
  c.fillStyle = '#0f3548'
  c.font = 'bold 55px Arial, sans-serif'
  c.fillText('BUS', 19, 68)
  c.fillStyle = '#fff4da'
  c.font = 'bold 47px Arial, sans-serif'
  c.fillText(name, 183, 65, 557)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return new MeshBasicMaterial({ map })
}

// Add a slatted seat with a clear end bay for wheelchair users. Merge
// everything opaque into the frame so each stop shares the same draw.
function waitingArea(shelter) {
  const parts = [shelter]
  function add(x, y, z, width, height, depth, hex) {
    const shape = new BoxGeometry(width, height, depth).toNonIndexed().translate(x, y, z)
    shape.deleteAttribute('uv')
    const c = new Color(hex),
      count = shape.attributes.position.count
    const tint = new Float32BufferAttribute(new Float32Array(count * 3), 3)
    for (let i = 0; i < count; i++) tint.setXYZ(i, c.r, c.g, c.b)
    parts.push(shape.setAttribute('color', tint))
  }
  add(0, -0.04, 0, 5.2, 0.08, 2.42, 0xbbb4a9)
  add(0, 2.47, 0.883, 3.21, 0.44, 0.106, 0x19333a)
  for (const x of [-1.46, 0.16]) {
    add(x, 0.22, -0.237, 0.078, 0.44, 0.43, 0x26414c)
    add(x, 0.495, -0.452, 0.073, 0.88, 0.052, 0x26414c)
  }
  for (let i = 0; i < 5; i++) {
    const color = i % 2 ? 0xa8643c : 0xc0834b
    add(-0.65, 0.458, -0.426 + i * 0.104, 2.27, 0.066, 0.091, color)
    if (i < 3) add(-0.65, 0.66 + i * 0.11, -0.404, 2.27, 0.092, 0.052, color)
  }
  return mergeGeometries(parts)
}

export function shelters(w, geo, props) {
  const group = new Group()
  group.name = 'Skyway bus shelters'
  group.visible = false
  w.scene.add(group)
  const find = shelterSurvey(geo.roads)
  const envMap = w.scene.userData.cityReflection ?? null
  const frame = new MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.26, envMap })
  const glass = new MeshStandardMaterial({
    color: 0xa3c6cd,
    roughness: 0.124,
    envMap,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    side: DoubleSide,
  })
  glass.forceSinglePass = true
  const area = waitingArea(props.shelter)
  const face = new PlaneGeometry(3.16, 0.395).translate(0, 2.47, 0.94)
  const signs = new Map()
  let previous
  return (camera) => {
    group.visible = !!camera
    if (!camera) return
    if (w.stations !== previous) {
      previous = w.stations
      for (const material of signs.values()) {
        material.map.dispose()
        material.dispose()
      }
      group.clear()
      signs.clear()
      for (const { x, z, yaw, stop } of find(w)) {
        const site = new Group()
        site.position.set(x, 0.075, z)
        site.rotation.y = yaw
        site.name = stop.id
        const shell = new Mesh(area, frame)
        shell.castShadow = shell.receiveShadow = true
        const sign = marker(stop.name)
        signs.set(site, sign)
        site.add(shell, new Mesh(props.shelterGlass, glass), new Mesh(face, sign))
        group.add(site)
      }
    }
    const eye = camera.isOrthographicCamera ? w : camera.position
    const night = w.scene.userData.windowLight?.value ?? 0
    for (const [site, sign] of signs) {
      site.visible = (site.position.x - eye.x) ** 2 + (site.position.z - eye.z) ** 2 < 175 ** 2
      sign.color.setScalar(0.91 + night * 0.6)
    }
  }
}
