import * as T from 'three'
import { treeGeometry } from './showcase-canopy.js'
import { leafAtlas } from './showcase-leaves.js'
import { streetSites } from './hd-street-sites.js'
import { fixtures } from './hd-street-props.js'
import { verge } from './hd-verge.js'
import { palmAtlas, sunlight } from './hd-palm.js'

// Bent branches and fronds share the showcase's bark and leaf cutout atlas.
// Keep the crown normals continuous across the back of a spray of leaves.
function foliage(low, breeze, dusk, palm) {
  const material = new T.MeshLambertMaterial({
    map: palm ?? leafAtlas(low),
    vertexColors: true,
    alphaTest: 0.27,
    side: T.DoubleSide,
  })
  material.customProgramCacheKey = () => (palm ? 'near-fan-palm' : 'street-tree')
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { breeze, dusk })
    shader.vertexShader =
      'uniform float breeze;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float wind = uv.y > .5 || uv.x < .5 ? fract(uv.y * 2.) : 0.;
        float phase = dot(instanceMatrix[3].xz, vec2(.22,.11)) + position.y*.36;
        transformed.xz += wind * vec2(.096*sin(phase + breeze*1.3), .057*cos(phase + breeze*.81));
      `,
      )
    shader.fragmentShader =
      'uniform float dusk;\n' +
      shader.fragmentShader
        .replace(
          '#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\nnormal *= faceDirection;',
        )
        .replace(
          '#include <opaque_fragment>',
          `
        float leaf = ${palm ? 'vMapUv.x < .5' : 'vMapUv.y > .5 || vMapUv.x < .5'} ? 1. : 0.;
        float sky = clamp(inverseTransformDirection(normal,viewMatrix).y*.42+.67,.24,1.);
        outgoingLight += diffuseColor.rgb * mix(vec3(.12,.14,.19),vec3(.28,.38,.37),leaf) * sky * (1.-dusk*.85);
        #include <opaque_fragment>
      `,
        )
    if (palm) sunlight(shader)
  }
  return material
}

function shadeMaterial(glow = false) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  const stops = glow
    ? [
        [0, 1],
        [0.25, 0.84],
        [0.56, 0.38],
        [0.85, 0.07],
        [1, 0],
      ]
    : [
        [0, 0.84],
        [0.14, 0.46],
        [0.31, 0.23],
        [0.65, 0.13],
        [1, 0],
      ]
  for (const [position, value] of stops)
    gradient.addColorStop(position, 'rgba(' + (glow ? '255,204,141' : '18,23,12') + ',' + value + ')')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
}

const tile = (i, j) => i + 1024 * j
const hash = (x, z) => {
  const n = Math.imul(Math.round(10 * x), 73856093) ^ Math.imul(Math.round(10 * z), 19349663)
  return (n ^ (n >>> 16)) >>> 0
}

// Retain references to the source matrices. When players lay new track or
// the riding camera cuts away scenery, its Y translation changes in place.
function treesByTile(batches, span) {
  const grid = new Map()
  for (const mesh of batches) {
    const kind = mesh.userData.treeKind
    if (kind === 'trunk') continue
    const m = mesh.instanceMatrix.array
    for (let i = 0; i < mesh.count * 16; i += 16) {
      const x = m[i + 12],
        z = m[i + 14]
      const id = tile(Math.floor(x / span), Math.floor(z / span))
      if (!grid.has(id)) grid.set(id, [])
      grid.get(id).push({ x, z, palm: kind === 'palm', m, i })
    }
  }
  return grid
}

export function streetscape(world, geo) {
  const { scene, low } = world
  const { treeBatches = [], windowLight = { value: 0 } } = scene.userData
  const { street, span } = streetSites(world, geo)
  const district = treesByTile(treeBatches, span)
  const group = new T.Group()
  group.name = 'River City streetscape'
  group.visible = false
  scene.add(group)

  const breeze = { value: 0 }
  const foliageMaterial = foliage(low, breeze, windowLight)
  const pools = []
  function pool(name, geometry, material, limit, shadow = true, tinted = false) {
    const mesh = new T.InstancedMesh(geometry, material, limit)
    mesh.name = name
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    if (tinted) {
      mesh.setColorAt(0, new T.Color())
      mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    }
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.castShadow = shadow
    mesh.receiveShadow = !material.transparent
    group.add(mesh)
    pools.push(mesh)
    return mesh
  }
  const contact = pool(
    'Tree root shading',
    new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    shadeMaterial(),
    750,
    false,
  )
  const light = pool('Light on paving', contact.geometry, shadeMaterial(true), 140, false)
  light.material.blending = T.AdditiveBlending
  // installLighting appends the overhead street points after the venue
  // bulbs. Preserve those first entries while the close-up fixtures run.
  const bulbs = world.lights?.geometry
  const originalRange = bulbs && { ...bulbs.drawRange }
  const venueCount = scene.userData.lamps?.findLastIndex(([, y, , c]) => y !== 4.5 || c !== 0xffc775) ?? -1
  const models = fixtures(windowLight)
  const streetFurniture = {}
  const limits = { lamp: 140, signal: 64, bench: 50, hydrant: 50, grate: 120 }
  for (const [kind, limit] of Object.entries(limits))
    streetFurniture[kind] = pool('Sidewalk ' + kind, models[kind], models.material, limit, kind !== 'grate')
  streetFurniture.garden = pool(
    'Verge planting',
    verge(),
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    48,
    false,
  )

  const trees = [false, true].map((palm) =>
    [0, 1, 2].map((variant) =>
      [true, false].map((near) =>
        pool(
          (palm ? 'Sabal palms' : 'Live oaks') + (near ? ' · detailed' : ' · distant'),
          treeGeometry(palm, variant, near),
          foliageMaterial,
          near ? 42 : 512,
          near,
          true,
        ),
      ),
    ),
  )
  let fans,
    loading = false
  const candidates = []
  // Lazy even within HD. Never request a close-up atlas in a map view.
  async function loadPalms() {
    loading = true
    const atlas = await palmAtlas().catch(() => null)
    if (!atlas) return
    const material = foliage(low, breeze, windowLight, atlas)
    fans = trees[1].map(([mesh]) => pool('Sabal palms · fan', mesh.geometry, material, 6, true, true))
    lastX = Infinity
    if (group.visible) {
      // A paused street view otherwise keeps the first frame until the camera moves.
      world.dirty = true
      if (world.renderer?.shadowMap) world.renderer.shadowMap.needsUpdate = true
    }
  }
  const matrix = new T.Matrix4(),
    scale = new T.Vector3(),
    color = new T.Color()
  function put(batch, x, y, z, yaw = 0, sx = 1, sy = 1, sz = 1) {
    if (batch.count >= batch.instanceMatrix.count) return
    matrix
      .makeRotationY(yaw)
      .scale(scale.set(sx, sy, sz))
      .setPosition(x, y, z)
    if (batch.instanceColor) batch.setColorAt(batch.count, color)
    batch.setMatrixAt(batch.count++, matrix)
  }
  function tree(x, z, d, near, palm, size, curb) {
    const n = hash(x, z)
    const roll = (n % 997) / 997
    const tight = curb && curb.setback < 7
    const variant = tight && palm ? 2 : n % 3
    const pair = trees[+palm][variant]
    const sx = curb ? size : palm ? size / 7.35 : size / 7.6
    const sy = sx * (0.92 + roll * 0.16) * (palm ? 1.11 : 1)
    const yaw = tight ? curb.yaw + Math.PI / 2 : (n % 187) * 0.0336
    const across = tight ? Math.min(sx, curb.setback / (palm ? 2.4 : 8.2)) : sx
    const detail = d < near * (0.84 + roll * 0.3) && pair[0].count < pair[0].instanceMatrix.count
    const intensity = 0.64 + (n % 53) / 218
    // In linear light, a cool understory below the olive and laurel crowns.
    color.setRGB(intensity * (0.72 + roll * 0.23), intensity * 1.02, intensity * (0.68 + roll * 0.37))
    if (detail && palm && !lastCamera.isOrthographicCamera && d < 55) {
      if (!loading) loadPalms()
      if (fans)
        candidates.push({ d, variant, x, y: curb ? 0.047 : 0, z, yaw, across, sy, sx, tint: color.clone() })
      else put(pair[0], x, curb ? 0.047 : 0, z, yaw, across, sy, sx)
    } else put(pair[detail ? 0 : 1], x, curb ? 0.047 : 0, z, yaw, across, sy, sx)
    if (d < 277) {
      const width = (palm ? 2.72 : 5.9) * sx
      put(contact, x, curb ? 0.085 : 0.032, z, 0, width, 1, width)
      if (curb && d < 89) put(streetFurniture.grate, x, 0.049, z)
    }
  }

  const frustum = new T.Frustum()
  const bounds = new T.Sphere()
  const projection = new T.Matrix4()
  const previous = new T.Quaternion()
  let lastX = Infinity,
    lastZ = Infinity,
    lastCamera,
    lastScale,
    lastWidth,
    lastHeight,
    lastVersion,
    lastStops
  const inView = (x, z, size) => {
    bounds.center.set(x, 8, z)
    bounds.radius = size
    return frustum.intersectsSphere(bounds)
  }
  return function update(camera) {
    const active = !!world.hdActive
    if (group.visible !== active) {
      group.visible = active
      for (const item of treeBatches) item.visible = !active
      if (bulbs && scene.userData.lamps)
        bulbs.setDrawRange(originalRange.start, active ? venueCount + 1 : originalRange.count)
      lastX = Infinity
      if (world.renderer?.shadowMap) world.renderer.shadowMap.needsUpdate = true
    }
    if (!active) return
    breeze.value = world.reduce ? 0 : (world.clock ?? 0)
    light.material.opacity = 0.19 * windowLight.value
    light.material.visible = windowLight.value > 0.015
    const ortho = camera.isOrthographicCamera
    const x = ortho ? world.x : camera.position.x,
      z = ortho ? world.z : camera.position.z
    const zoom = ortho ? world.scale * camera.zoom : camera.fov
    let version = 0
    for (const mesh of treeBatches) version += mesh.instanceMatrix.version
    if (
      camera === lastCamera &&
      (x - lastX) ** 2 + (z - lastZ) ** 2 < 16 &&
      lastStops === world.stations &&
      lastWidth === world.w &&
      lastHeight === world.h &&
      version === lastVersion &&
      Math.abs(zoom - lastScale) < 0.03 &&
      Math.abs(camera.quaternion.dot(previous)) > 0.99996
    )
      return
    lastX = x
    lastZ = z
    lastCamera = camera
    lastScale = zoom
    lastWidth = world.w
    lastHeight = world.h
    lastVersion = version
    lastStops = world.stations
    previous.copy(camera.quaternion)
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    const radius = ortho
      ? Math.min(1950, 80 + (Math.hypot(world.w, world.h / Math.max(0.28, world.st)) * 0.55) / zoom)
      : world.follow === 'river'
        ? 1970
        : 980
    const near = ortho ? Math.min(123, zoom * 13) : low ? 83 : 143
    const propRange = ortho ? Math.min(411, 118 + 14 * zoom) : 284
    const smallRange = ortho ? Math.min(141, zoom * 13) : 96
    const stations = [...(world.stations?.values() ?? [])]
    candidates.length = 0
    for (const pool of pools) pool.count = 0
    for (let i = Math.floor((x - radius) / span); i <= Math.floor((x + radius) / span); i++)
      for (let j = Math.floor((z - radius) / span); j <= Math.floor((z + radius) / span); j++) {
        const u = (i + 0.5) * span,
          v = (j + 0.5) * span
        const range = Math.hypot(u - x, v - z) - span * 0.71
        if (range > radius || !inView(u, v, span * 0.71 + 45)) continue
        const originals = district.get(tile(i, j))
        if (originals)
          for (const p of originals) {
            if (p.m[p.i + 13] < 0 || !inView(p.x, p.z, 41)) continue
            const d = Math.hypot(p.x - x, p.z - z)
            if (d > radius) continue
            tree(p.x, p.z, d, near, p.palm, Math.hypot(p.m[p.i], p.m[p.i + 2]), false)
          }
        if (range > propRange + 90) continue
        for (const p of street(i, j)) {
          if (!inView(p.x, p.z, 26)) continue
          const d = Math.hypot(p.x - x, p.z - z)
          if (stations.some((s) => (s.position.x - p.x) ** 2 + (s.position.z - p.z) ** 2 < 55 ** 2)) continue
          if (p.kind === 'tree') {
            if (d > propRange + 90) continue
            const n = hash(p.x, p.z)
            const palm = p.setback < 2 || n % 10 < 7
            tree(p.x, p.z, d, near, palm, (palm ? 0.82 : 0.67) + (n % 39) * 0.006, p)
          } else if (p.kind === 'garden') {
            if (d > smallRange * 1.45) continue
            const n = hash(p.x, p.z)
            put(
              streetFurniture.garden,
              p.x,
              0,
              p.z,
              p.yaw + (n % 2) * Math.PI,
              0.93,
              0.72 + (n % 32) * 0.022,
              1,
            )
            put(contact, p.x, 0.027, p.z, p.yaw, 4.75, 1, 1.93)
          } else if (d < (p.kind === 'lamp' || p.kind === 'signal' ? propRange : smallRange)) {
            put(streetFurniture[p.kind], p.x, 0.041, p.z, p.yaw)
            if (p.kind === 'lamp')
              put(light, p.x - 3 * Math.sin(p.yaw), 0.109, p.z - 3 * Math.cos(p.yaw), p.yaw, 8.4, 1, 6.3)
          }
        }
      }
    candidates.sort((a, b) => a.d - b.d)
    for (let i = 0; i < candidates.length; i++) {
      const { variant, x, y, z, yaw, across, sy, sx, tint } = candidates[i]
      const mesh = i < (low ? 3 : 6) ? fans[variant] : trees[1][variant][0]
      color.copy(tint)
      put(mesh, x, y, z, yaw, across, sy, sx)
    }
    for (const mesh of pools) {
      mesh.visible = mesh.count > 0
      if (!mesh.visible) continue
      for (const attribute of [mesh.instanceMatrix, mesh.instanceColor])
        if (attribute) {
          attribute.clearUpdateRanges()
          attribute.addUpdateRange(0, mesh.count * attribute.itemSize)
          attribute.needsUpdate = true
        }
    }
  }
}
