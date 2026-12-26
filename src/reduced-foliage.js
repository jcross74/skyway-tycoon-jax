import * as T from 'three'
import { treeGeometry } from './showcase-canopy.js'
import { paintFan } from './hd-palm.js'
import { leafAtlas } from './showcase-leaves.js'
import { streetSites } from './hd-street-sites.js'
import { crossPoint, pierRadius } from './viaduct-supports.js'
import { reducedSidewalk } from './reduced-sidewalk.js'

// Match the HD street planting so changing graphics keeps the same species,
// shade and lean at each curb. The compact meshes include their own trunks.
function seedAt(x, z) {
  const n = Math.imul(Math.round(10 * x), 73856093) ^ Math.imul(Math.round(10 * z), 19349663)
  return (n ^ (n >>> 16)) >>> 0
}

export function reducedFoliage(world, geo) {
  const { scene } = world
  const batches = scene.userData.treeBatches ?? []
  const crowns = batches.filter(mesh => mesh.userData.treeKind !== 'trunk')
  const landmarks = []
  scene.traverse(mesh => {
    if (mesh.userData.palmBeds)
      landmarks.push({ mesh, ...mesh.userData.palmBeds, offset: new T.Vector3() })
  })
  const sites = geo?.roads?.length ? streetSites(world, geo) : null
  if (!crowns.length && !sites && !landmarks.length) return () => {}

  const group = new T.Group()
  group.name = 'Reduced street trees'
  group.visible = false
  scene.add(group)
  // Paint the full mode's sabal fan into the existing 768 px atlas.
  // Neither a bark download nor a second foliage material is needed.
  const atlas = leafAtlas(true, paintFan)
  atlas.anisotropy = 1
  // The traffic camera cuts through the near buildings. Keep the curb
  // trees whole on both sides of the road, as in the full streetscape.
  const material = new T.MeshLambertMaterial({
    map: atlas, vertexColors: true, side: T.DoubleSide, alphaTest: 0.27,
  })
  // Leaf normals already follow the outside of the crown, including the
  // reverse of each spray. Keep those normals on the shaded side too.
  material.onBeforeCompile = shader => {
    shader.uniforms.dusk = scene.userData.windowLight ?? { value: 0 }
    // Borrow the sky fill from the street trees in full mode. Compute it
    // on the existing vertices instead of adding a translucent leaf pass.
    const varying = 'varying float skyFill;\n'
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float leaf = uv.y > .5 || uv.x < .5 ? 1. : 0.;
      skyFill = leaf * clamp(normal.y * .42 + .67, .24, 1.);
    `)
    shader.fragmentShader = varying + 'uniform float dusk;\n' + shader.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal *= faceDirection;')
      .replace('#include <opaque_fragment>', `
        outgoingLight += diffuseColor.rgb * vec3(.21,.31,.34) * skyFill * (1.-dusk*.85);
        #include <opaque_fragment>
      `)
  }
  const trees = [false, true].map(palm => {
    const mesh = new T.InstancedMesh(treeGeometry(palm, 0, false, { overhead: true }), material, 2048)
    mesh.name = palm ? 'Reduced sabal palms' : 'Reduced live oaks'
    mesh.count = 0
    mesh.setColorAt(0, new T.Color())
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.receiveShadow = mesh.castShadow = true
    group.add(mesh)
    return mesh
  })
  const matrix = new T.Matrix4(), scale = new T.Vector3(), color = new T.Color()
  function plant(x, z, palm, size, seed, curb, base) {
    const mesh = trees[+palm]
    if (mesh.count >= mesh.instanceMatrix.count) return
    const roll = (seed % 997) / 997
    const tight = curb && curb.setback < 7
    const yaw = tight ? curb.yaw + Math.PI / 2 : (seed % 187) * 0.0336
    // The compact palm's crown begins eleven metres above its root.
    const sx = base != null ? size / 11 : curb ? size : size / (palm ? 7.35 : 7.6)
    const sy = base != null ? sx : sx * (0.92 + roll * 0.16) * (palm ? 1.11 : 1)
    const across = tight ? Math.min(sx, curb.setback / (palm ? 2.4 : 8.2)) : sx
    const light = 0.72 + (seed % 53) / 218
    color.setRGB(light * (0.72 + roll * 0.23), light * 1.02, light * (0.68 + roll * 0.37))
    matrix.makeRotationY(yaw).scale(scale.set(across, sy, sx)).setPosition(x, base ?? (curb ? 0.047 : 0), z)
    mesh.setColorAt(mesh.count, color)
    mesh.setMatrixAt(mesh.count++, matrix)
  }

  const frustum = new T.Frustum(), bounds = new T.Sphere()
  const focus = new T.Vector3(), previous = new T.Vector3(), rotation = new T.Quaternion()
  const projection = new T.Matrix4(), bed = new T.Vector3()
  const originalVisibility = new Map()
  let version, stations, deck, riverEye, sidewalk, close, economical
  const fixtures = []
  const piers = []
  function inView(x, z, radius, y = 8) {
    // The low Acosta lens can see several kilometres downriver. Stop
    // before the fog hides the foliage, prioritizing both nearby banks.
    if (riverEye && (x - riverEye.x) ** 2 + (z - riverEye.z) ** 2 > 1050 ** 2) return false
    bounds.center.set(x, y, z)
    bounds.radius = radius
    return frustum.intersectsSphere(bounds)
  }
  return function update(camera, underLoad = false) {
    if (!camera) {
      if (!group.visible) return
      group.visible = false
      sidewalk?.update(null)
      for (const [mesh, visible] of originalVisibility) mesh.visible = visible
      for (const { mesh, range } of landmarks) mesh.geometry.setDrawRange(range.start, range.count)
      originalVisibility.clear()
      return
    }
    // Use the active lens, including the close-up of the fans.
    camera.updateMatrixWorld()
    riverEye = camera.isPerspectiveCamera ? camera.position : null
    const detail = camera.isOrthographicCamera && world.scale * camera.zoom >= 5
    camera.getWorldDirection(focus)
    focus.multiplyScalar((8 - camera.position.y) / Math.min(-0.1, focus.y)).add(camera.position)
    let revision = 0
    for (const mesh of crowns) revision += mesh.instanceMatrix.version
    let changed = false
    for (const site of landmarks) {
      const { mesh, offset } = site
      let visible = mesh.visible
      for (let node = mesh.parent; node && visible; node = node.parent) visible = node.visible
      if (visible !== site.visible) changed = true
      site.visible = visible
      if (!visible) continue
      mesh.getWorldPosition(scale)
      if (!offset.equals(scale)) changed = true
      offset.copy(scale)
    }
    if (
      group.visible && close === detail && economical === underLoad && !changed &&
      revision === version && stations === world.stations && deck === world.deck &&
      focus.distanceToSquared(previous) < 16 && Math.abs(rotation.dot(camera.quaternion)) > 0.99996 &&
      projection.equals(camera.projectionMatrix)
    ) return sidewalk?.light()
    if (!group.visible) {
      for (const mesh of batches) {
        originalVisibility.set(mesh, mesh.visible)
        mesh.visible = false
      }
      for (const site of landmarks) {
        const g = site.mesh.geometry
        site.range = { ...g.drawRange }
        g.setDrawRange(0, site.start)
      }
      group.visible = true
    }
    version = revision
    close = detail
    economical = underLoad
    stations = world.stations
    if (deck !== world.deck) {
      deck = world.deck
      // Portal legs can be a whole street away from the alignment.
      piers.length = 0
      for (const support of deck?.userData?.supports ?? []) {
        for (const offset of support.offsets) {
          const point = crossPoint(support, offset)
          const radius = pierRadius * support.legScale + 0.65
          point.clearance = radius ** 2
          point.gardenClearance = (radius + 3.2) ** 2
          piers.push(point)
        }
      }
    }
    previous.copy(focus)
    rotation.copy(camera.quaternion)
    projection.copy(camera.projectionMatrix)
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(projection, camera.matrixWorldInverse))
    for (const mesh of trees) mesh.count = 0
    for (const { beds, visible, offset } of landmarks) {
      if (!visible) continue
      for (const p of beds) {
        bed.copy(p).add(offset)
        if (inView(bed.x, bed.z, 32, bed.y + p.h))
          plant(bed.x, bed.z, true, p.h, seedAt(p.x, p.z), null, bed.y)
      }
    }

    // The city already partitions its canopies by district. Read only
    // visible districts and respect the live Y offsets from clearTracks.
    for (const mesh of crowns) {
      if (!originalVisibility.get(mesh)) continue
      if (!mesh.boundingSphere) mesh.computeBoundingSphere()
      bounds.copy(mesh.boundingSphere)
      bounds.radius += 45
      if (!frustum.intersectsSphere(bounds)) continue
      const palm = mesh.userData.treeKind === 'palm'
      const m = mesh.instanceMatrix.array
      for (let i = 0; i < mesh.count * 16; i += 16) {
        const x = m[i + 12], z = m[i + 14]
        if (m[i + 13] < 0 || !inView(x, z, close ? 26 : 38)) continue
        plant(x, z, palm, Math.hypot(m[i], m[i + 2]), seedAt(x, z))
      }
    }
    if (sites) {
      fixtures.length = 0
      const { street, span } = sites
      const range = Math.min(340, 208 + 14 * world.scale * camera.zoom)
      const fixtureRange = (economical ? 70 : 135) ** 2
      const stops = [...(stations?.values() ?? [])]
      const nearby = piers.filter(p => inView(p.x, p.z, 32))
      for (let i = Math.floor((focus.x - range) / span); i <= Math.floor((focus.x + range) / span); i++)
        for (let j = Math.floor((focus.z - range) / span); j <= Math.floor((focus.z + range) / span); j++) {
          if (!inView((i + 0.5) * span, (j + 0.5) * span, 0.71 * span + 26)) continue
          for (const p of street(i, j)) {
            const { x, z, kind } = p
            const tree = kind === 'tree'
            const tall = kind === 'lamp' || kind === 'signal'
            const decorate = close && (!economical || tall)
            if (!tree && !decorate) continue
            const distance = (x - focus.x) ** 2 + (z - focus.z) ** 2
            if (tree) {
              if (distance > range ** 2 || !inView(x, z, close ? 16 : 26)) continue
            } else if (distance > fixtureRange || !inView(x, z, tall ? 15 : 11, tall ? 4 : 1)) continue
            if (stops.some(s => (s.position.x - x) ** 2 + (s.position.z - z) ** 2 < 55 ** 2)) continue
            if (nearby.some(leg => (leg.x - x) ** 2 + (leg.z - z) ** 2 <
              (kind === 'garden' ? leg.gardenClearance : leg.clearance))) continue
            const n = seedAt(x, z)
            if (decorate && distance <= fixtureRange) fixtures.push({ site: p, distance, seed: n })
            if (!tree) continue
            const palm = p.setback < 2 || n % 10 < 7
            plant(x, z, palm, (palm ? 0.82 : 0.67) + (n % 39) * 0.006, n, p)
          }
        }
      if (fixtures.length) sidewalk ??= reducedSidewalk(world)
      sidewalk?.update(fixtures)
      sidewalk?.light()
    }
    for (const mesh of trees) {
      mesh.visible = mesh.count > 0
      if (!mesh.visible) continue
      for (const data of [mesh.instanceMatrix, mesh.instanceColor]) {
        data.clearUpdateRanges()
        data.addUpdateRange(0, data.itemSize * mesh.count)
        data.needsUpdate = true
      }
    }
  }
}
