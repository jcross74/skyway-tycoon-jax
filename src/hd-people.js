import {
  BufferAttribute,
  Frustum,
  Group,
  CircleGeometry,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Sphere,
  Vector3,
} from 'three'
import { visibleVisitors, visitorLimit } from './hd-visitors.js'
import { commuter } from './commuter.js'
import { stationSize as rigSize } from './commuter-motion.js'
import { roadSurvey } from './road-cost.js'
import { streetSites } from './hd-street-sites.js'
import { fanOutfits, streetOutfits } from './riders.js'
import { mapRiders } from './map-riders.js'

// Walkers occupy short stretches of surveyed sidewalks between crossings.
// Keep clear of signal poles, street trees, bridge decks and driveways.
function sidewalks(world, geo) {
  const survey = roadSurvey(geo.roads)
  // A regular sidewalk walker stands at street height. Leave raised
  // forecourts to the site-specific paths, including the curb approach.
  const entries = world.scene.userData.visitorSites?.map((site) => site.entry)
  const { street, span } = streetSites(world, geo)
  const excluded = new WeakSet(),
    cache = new Map()
  for (const [type, bridge, line] of geo.roads)
    if (bridge || type === 'motorway' || type === 'rail') for (const v of line) excluded.add(v)
  function tile(i, j) {
    const key = i + j * 2048
    if (cache.has(key)) return cache.get(key)
    const paths = []
    for (const { a, b, width, rail } of survey(span * i, span * j)?.roads ?? []) {
      if (rail || excluded.has(a) || width > 18) continue
      const length = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (length < 23) continue
      const dx = (b[0] - a[0]) / length,
        dz = (b[1] - a[1]) / length
      const count = Math.max(1, Math.round(length / (width >= 14 ? 24 : 43)))
      for (let k = 0; k < count; k++)
        for (const side of [-1, 1]) {
          const u = ((k + 0.5) * length) / count
          const cx = a[0] + dx * u,
            cz = a[1] + dz * u
          if (Math.floor(cx / span) !== i || Math.floor(cz / span) !== j) continue
          const nx = -dz * side,
            nz = dx * side
          const x = cx + nx * (width / 2 + 1.04),
            z = cz + nz * (width / 2 + 1.04)
          const limit = Math.min(15, (0.5 * length) / count - 1)
          let start = -limit,
            best = 0,
            low
          for (let t = -limit; t < limit + 0.01; t += 1.5) {
            const px = x + t * dx,
              pz = z + t * dz
            const clear = world.planner?.supportSite
            if (
              (clear && !clear(px + 0.84 * nx, pz + 0.84 * nz, 0.49)) ||
              world.isWater?.({ x: px, z: pz }) ||
              entries?.some(([x, , z]) => (px - x) ** 2 + (pz - z) ** 2 < 12 ** 2) ||
              street(Math.floor(px / span), Math.floor(pz / span)).some(
                (s) => (px - s.x) ** 2 + (pz - s.z) ** 2 < 1.55,
              )
            ) {
              start = t + 1.5
            } else if (t - start > best) {
              low = start
              best = t - start
            }
          }
          if (best < 7.5) continue
          const seed = Math.abs(Math.imul(Math.floor(x), 92821) ^ Math.imul(Math.floor(z), 33911))
          paths.push({ x: x + low * dx, z: z + low * dz, dx, dz, length: best, seed })
        }
    }
    if (cache.size >= 128) cache.delete(cache.keys().next().value)
    cache.set(key, paths)
    return paths
  }
  return { tile, span }
}

// The cast belongs to the city, independent of building and lighting
// quality. Reduced graphics keeps the choreography on compact meshes.
export function pedestrians(world, geo) {
  const root = new Group()
  root.name = 'City passengers and pedestrians'
  world.scene.add(root)
  const mapTrains = mapRiders(world)
  const focus = new Vector3(),
    frustum = new Frustum()
  const platformLimit = 24,
    gameLimit = 36
  let paths
  const maxSidewalk = 15
  const bounds = new Sphere(undefined, 1.6),
    matrix = new Matrix4()
  const shadows = (world.scene.userData.hdFootTraffic = [])
  // Reuse skeletons, even when the station walker pool is reordered by
  // arrivals. Only request an outfit when a person is large enough to see.
  const wardrobeRigs = new Map()
  const redraw = () => {
    world.dirty = true
  }
  function dress(outfit, motion, seed, station, full) {
    let racks = wardrobeRigs.get(outfit)
    if (!racks) wardrobeRigs.set(outfit, (racks = []))
    let actor = racks.find((m) => !m.visible)
    if (!actor) {
      actor = commuter(outfit, redraw, false, !full)
      if (!actor) return null
      root.add(actor)
      racks.push(actor)
    }
    actor.visible = true
    actor.userData.detail(full)
    const legs = actor.userData.pose({ ...motion, seed, time: world.clock, reduce: world.reduce, station })
    actor.userData.legs = legs
    shadows.push(actor)
    return actor
  }
  const disc = new CircleGeometry(1, 16).rotateX(-Math.PI / 2)
  const gradient = new BufferAttribute(new Float32Array(disc.attributes.position.count * 4).fill(1), 4)
  for (let i = 1; i < gradient.count; i++) gradient.setW(i, 0)
  disc.setAttribute('color', gradient)
  const shade = new InstancedMesh(
    disc,
    new MeshBasicMaterial({
      color: 0x101522,
      vertexColors: true,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
    (maxSidewalk + 192 + visitorLimit) * 2,
  )
  shade.count = 0
  shade.frustumCulled = false
  shade.name = 'Shoe contact shadows'
  root.add(shade)
  const contact = new Vector3(),
    contactSize = new Vector3()
  function groundActor(actor, stairs) {
    const scale = actor.scale.x
    for (const leg of actor.userData.legs) {
      if (shade.count === shade.instanceMatrix.count) return
      if (!leg.contact) continue
      contact.set(leg.ankle.x, leg.height, leg.center).multiplyScalar(scale)
      contact.applyQuaternion(actor.quaternion).add(actor.position)
      contact.y += 0.006
      matrix.makeRotationY(actor.rotation.y)
      const radius = scale * leg.contact
      matrix.scale(contactSize.set(0.17 * radius, 1, (stairs ? 0.158 : 0.31) * radius))
      shade.setMatrixAt(shade.count++, matrix.setPosition(contact))
    }
  }
  function placeWalker(walker, full) {
    const { outfit, motion, cheerSeed } = walker.userData
    const actor = dress(outfit, motion, cheerSeed ?? outfit, true, full)
    if (!actor) return
    actor.position.copy(walker.position)
    actor.rotation.y = walker.rotation.y
    actor.scale.setScalar(rigSize * walker.scale.x)
    groundActor(actor, motion.stairBlend)
  }
  return (camera) => {
    for (const actor of shadows) actor.visible = false
    shadows.length = 0
    shade.count = 0
    camera.updateMatrixWorld()
    camera.getWorldDirection(focus)
    const ortho = camera.isOrthographicCamera
    focus.multiplyScalar(ortho ? -camera.position.y / Math.min(-0.1, focus.y) : 16).add(camera.position)
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    const pixels = ortho ? world.scale * camera.zoom : Infinity
    const close = pixels >= 5
    const detailed = world.hdActive && !world.low
    const origin = ortho ? focus : camera.position
    const visitors = visibleVisitors(world, camera, origin, frustum, bounds)
    mapTrains(camera, frustum, pixels)
    // Only rank passengers when some can use the higher-detail mesh.
    const station = detailed ? [] : null
    const game = !!world.platformFans?.length
    if (pixels >= 2)
      for (const walker of world.walkers ?? []) {
        const { outfit, role } = walker.userData
        if (outfit == null) continue
        bounds.center.copy(walker.position)
        bounds.center.y += 1.1
        if (!frustum.intersectsSphere(bounds)) continue
        const distance = camera.isPerspectiveCamera ? bounds.center.distanceToSquared(origin) : 0
        if (distance > 160 ** 2) continue
        if (!station) {
          placeWalker(walker, false)
          continue
        }
        const waiting = role === 'platform' || role === 'waiting'
        const fan = fanOutfits.includes(outfit)
        // The orthographic lens points at the ground, well behind the
        // station roof. Rank actors in the actual picture instead.
        let rank = distance
        if (!camera.isPerspectiveCamera) {
          bounds.center.project(camera)
          rank = bounds.center.x ** 2 + bounds.center.y ** 2
        }
        const tier = fan && game && world.fanShot && waiting ? 0 : 1
        station.push({ walker, distance, tier, score: rank * (waiting ? 1 : 0.24) })
      }
    if (station) {
      const budget = game ? gameLimit : platformLimit
      station.sort((a, b) => a.tier - b.tier || a.score - b.score)
      for (const [i, { walker, distance }] of station.entries()) {
        placeWalker(walker, i < budget && (ortho ? pixels >= 13 : distance < 45 ** 2))
      }
    }
    const candidates = []
    const radius = world.low ? 42 : 68,
      limit = world.low ? 7 : maxSidewalk
    if (close) {
      const { tile, span } = (paths ??= sidewalks(world, geo))
      for (let j = Math.floor((focus.z - radius) / span); j <= Math.floor((focus.z + radius) / span); j++)
        for (let i = Math.floor((focus.x - radius) / span); i <= Math.floor((focus.x + radius) / span); i++)
          for (const path of tile(i, j)) {
            const { x, z, length, dx, dz, seed } = path
            const d = (x + dx * length * 0.5 - focus.x) ** 2 + (z + dz * length * 0.5 - focus.z) ** 2
            if (d > radius * radius) continue
            const speed = 1.09 + (seed % 43) / 100
            const leg = length / speed,
              pause = 1.1 + (seed % 17) * 0.17
            const time = ((world.reduce ? 0 : world.clock) + seed * 0.031) % (2 * (leg + pause))
            const reverse = time >= leg + pause
            const t = time % (leg + pause)
            const edge = Math.max(0, Math.min(t, leg - t))
            const ramp = Math.min(1, edge / 0.42)
            const stride = world.reduce ? 0 : ramp * ramp * (3 - 2 * ramp)
            const offset = edge * (1 - ramp) ** 3
            const distance = Math.min(length, (t + (t < leg * 0.5 ? -offset : offset)) * speed)
            const along = reverse ? length - distance : distance
            const px = x + dx * along,
              pz = z + dz * along
            bounds.center.set(px, 1, pz)
            if (!frustum.intersectsSphere(bounds)) continue
            const turn = Math.max(0, Math.min(1, (t - leg) / pause))
            const yaw = Math.atan2(dx, dz) + Math.PI * ((reverse ? 1 : 0) + turn * turn * (3 - 2 * turn))
            const phase = t > leg || world.reduce ? -1 : (distance / 1.24) % 1
            candidates.push({
              px,
              pz,
              phase,
              yaw,
              stride,
              seed,
              d: bounds.center.distanceToSquared(origin),
              outfit: seed % streetOutfits,
            })
          }
    }
    candidates.sort((a, b) => a.d - b.d)
    if (candidates.length > limit) candidates.length = limit
    const streetCount = candidates.length
    candidates.push(...visitors)
    for (let i = 0; i < candidates.length; i++) {
      const { px, py = 0.056, pz, phase, yaw, stride, seed, outfit, d } = candidates[i]
      // Use the compact version of the same character for distant stalls.
      const near =
        i >= streetCount
          ? !candidates[i].compact
          : i < 9 && (camera.isPerspectiveCamera ? d < 48 ** 2 : pixels >= 14)
      const actor = dress(
        outfit,
        { phase: Math.max(0, phase), stride, slope: 0 },
        seed,
        false,
        detailed && near,
      )
      if (!actor) continue
      actor.scale.setScalar(1)
      actor.position.set(px, py, pz)
      actor.rotation.y = yaw
      actor.visible = true
      groundActor(actor, false)
    }
    shade.instanceMatrix.needsUpdate = true
  }
}
